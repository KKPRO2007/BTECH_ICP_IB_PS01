import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { aiService } from './ai.service.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const improvePrompt = fs.readFileSync(path.resolve(__dirname, '../../prompts/improve-readme.md'), 'utf8');

export const MAX_README_CHARS = 6000;

export const ImprovedReadmeSchema = z.object({
  improvedReadme: z.string().trim().min(40).max(12000),
  summary: z.string().trim().min(1).max(300),
  changes: z.array(z.string().trim().min(1).max(160)).min(1).max(8),
});

/**
 * Markdown in, markdown out - but never executable HTML. Script/style blocks
 * and every raw tag are removed; HTML comments (used for TODO notes) stay.
 */
export function stripReadmeHtml(markdown = '') {
  return String(markdown)
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<(?!!--)\/?[a-z][^>]*>/gi, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const CHECKS = [
  { key: 'title', label: 'Title heading', weight: 10, test: (md) => /^#\s+\S/m.test(md) },
  {
    key: 'summary',
    label: 'Summary paragraph',
    weight: 15,
    test: (md) => md.split('\n').some((l) => l.trim().length > 60 && !/^[#>*\-|`!\[]/.test(l.trim())),
  },
  { key: 'features', label: 'Features list', weight: 15, test: (md) => /^#{2,3}\s*(features|highlights|what it does)/im.test(md) },
  { key: 'stack', label: 'Tech stack', weight: 10, test: (md) => /^#{2,3}\s*(tech|stack|built with|technologies)/im.test(md) },
  {
    key: 'setup',
    label: 'Install / setup steps',
    weight: 20,
    test: (md) => /^#{2,3}\s*(install|installation|setup|getting started|quick ?start)/im.test(md),
  },
  { key: 'usage', label: 'Usage section', weight: 10, test: (md) => /^#{2,3}\s*(usage|how to use|examples?|run)/im.test(md) },
  { key: 'code', label: 'Code block with commands', weight: 10, test: (md) => /```[\s\S]*?```/.test(md) },
  { key: 'visual', label: 'Screenshot or demo link', weight: 5, test: (md) => /!\[[^\]]*\]\(|demo|https?:\/\/\S+\.(png|gif|jpe?g)/i.test(md) },
  { key: 'license', label: 'License', weight: 5, test: (md) => /^#{2,3}\s*licen[sc]e/im.test(md) || /\bMIT\b|Apache|GPL/.test(md) },
];

/** Score a README 0-100 from a weighted checklist (same idea as GEN-3 readmeQuality). */
export function analyzeReadme(markdown = '') {
  const md = String(markdown || '');
  const checklist = CHECKS.map((c) => ({ key: c.key, label: c.label, passed: c.test(md) }));
  const score = CHECKS.reduce((sum, c, i) => sum + (checklist[i].passed ? c.weight : 0), 0);
  return { score, checklist, length: md.length };
}

function installCommands(language = '') {
  const lang = language.toLowerCase();
  if (['javascript', 'typescript'].includes(lang)) return 'npm install\nnpm run dev';
  if (lang === 'python') return 'python -m venv .venv\npip install -r requirements.txt\npython main.py';
  if (lang === 'go') return 'go mod download\ngo run .';
  if (lang === 'rust') return 'cargo build\ncargo run';
  if (lang === 'java') return './mvnw spring-boot:run';
  return '# add the commands to install and run the project';
}

/**
 * Deterministic improvement used when AI is unavailable or returns invalid
 * JSON twice: keeps the original text and adds only the sections it lacks.
 */
export function buildFallbackReadme(repo, original = '') {
  const md = stripReadmeHtml(original);
  const { checklist } = analyzeReadme(md);
  const missing = new Set(checklist.filter((c) => !c.passed).map((c) => c.key));
  const parts = [];
  const changes = [];

  if (missing.has('title')) {
    parts.push(`# ${repo.name}`);
    changes.push('Added a title heading');
  }
  if (md) parts.push(md);
  if (missing.has('summary')) {
    parts.push(
      repo.description
        ? `${repo.description}`
        : `<!-- TODO: one paragraph on what ${repo.name} does and who it is for -->`
    );
    changes.push('Added a summary paragraph');
  }
  if (missing.has('features')) {
    parts.push('## Features\n\n- <!-- TODO: key feature -->\n- <!-- TODO: key feature -->');
    changes.push('Added a Features section to fill in');
  }
  if (missing.has('stack')) {
    const stack = [repo.language, ...(repo.topics || [])].filter(Boolean);
    parts.push(`## Tech Stack\n\n${stack.length ? stack.map((s) => `- ${s}`).join('\n') : '- <!-- TODO -->'}`);
    changes.push('Listed the tech stack from the repo language and topics');
  }
  if (missing.has('setup')) {
    parts.push(
      `## Getting Started\n\n\`\`\`bash\ngit clone https://github.com/${repo.owner}/${repo.name}.git\ncd ${repo.name}\n${installCommands(repo.language)}\n\`\`\``
    );
    changes.push('Added clone, install and run commands');
  }
  if (missing.has('usage')) {
    parts.push(repo.homepage ? `## Usage\n\nLive demo: ${repo.homepage}` : '## Usage\n\n<!-- TODO: show a typical example -->');
    changes.push(repo.homepage ? 'Linked the live demo under Usage' : 'Added a Usage section to fill in');
  }

  return {
    improvedReadme: parts.join('\n\n').trim(),
    summary: changes.length
      ? `Added ${changes.length} missing section${changes.length > 1 ? 's' : ''} while keeping the original text.`
      : 'The README already covers every recommended section.',
    changes: changes.length ? changes : ['No structural changes needed'],
  };
}

/**
 * AI-2: suggest a better README. Groq in JSON mode validated by Zod, retried
 * once, then the deterministic fallback - so this never fails outright.
 */
export async function improveReadme(repo, originalReadme = '') {
  const original = stripReadmeHtml(originalReadme).slice(0, MAX_README_CHARS);
  const before = analyzeReadme(original);
  const client = aiService.getClient();
  let tokens = 0;

  if (client) {
    const userContent = JSON.stringify({
      name: repo.name,
      description: repo.description || '',
      language: repo.language || '',
      topics: repo.topics || [],
      homepage: repo.homepage || '',
      currentReadme: original,
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const completion = await aiService.complete(client, {
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: improvePrompt },
            { role: 'user', content: userContent },
          ],
        });
        tokens += completion.usage?.total_tokens || 0;
        const parsed = ImprovedReadmeSchema.parse(JSON.parse(completion.choices?.[0]?.message?.content || '{}'));
        const improved = stripReadmeHtml(parsed.improvedReadme);
        return {
          original,
          improved,
          summary: parsed.summary,
          changes: parsed.changes,
          before,
          after: analyzeReadme(improved),
          usedFallback: false,
          tokens,
        };
      } catch {
        // invalid JSON or schema mismatch - retry once, then fall back
      }
    }
  }

  const fallback = buildFallbackReadme(repo, original);
  return {
    original,
    improved: fallback.improvedReadme,
    summary: fallback.summary,
    changes: fallback.changes,
    before,
    after: analyzeReadme(fallback.improvedReadme),
    usedFallback: true,
    tokens,
  };
}

/** "https://github.com/owner/repo(.git)" -> { owner, repo } (null if not GitHub). */
export function parseGithubRepoUrl(url = '') {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(String(url).trim());
  return m ? { owner: m[1], repo: m[2] } : null;
}
