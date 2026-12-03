import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Groq from 'groq-sdk';
import { z } from 'zod';
import { env } from '../config/env.js';

function stripAllHtml(input = '') {
  return String(input)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectPromptTemplate = fs.readFileSync(
  path.resolve(__dirname, '../../prompts/describe-project.md'),
  'utf8'
);
const bioPromptTemplate = fs.readFileSync(
  path.resolve(__dirname, '../../prompts/write-bio.md'),
  'utf8'
);

export const ProjectAiSchema = z.object({
  description: z.string().trim().min(1).max(220),
  tags: z.array(z.string().trim().min(1).max(32)).min(1).max(5),
  lowConfidence: z.boolean().optional().default(false),
});

export const BioAiSchema = z.object({
  headline: z.string().trim().min(1).max(120),
  bio: z.string().trim().min(1).max(400),
});

/**
 * Strip HTML tags, markdown shields/badges, and trim README safely to ~6,000 chars.
 * @param {string} rawReadme
 */
export function cleanReadme(rawReadme = '') {
  if (!rawReadme) return '';
  let text = String(rawReadme)
    // Remove markdown badge images: [![alt](img)](link) or ![alt](shields.io...)
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')
    .replace(/!\[[^\]]*\]\([^)]*(shields\.io|badge|travis|codecov)[^)]*\)/gi, '')
    // Strip raw HTML
    .replace(/<[^>]+>/g, ' ')
    // Collapse excessive blank lines
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  text = stripAllHtml(text);
  return text.slice(0, 6000);
}

/**
 * Detect non-English / non-Latin script or absent README for low-confidence tagging.
 */
export function isLowConfidenceSource(cleanedReadme = '') {
  if (!cleanedReadme || cleanedReadme.length < 40) return true;
  // Detect Devanagari or high ratio of non-ASCII text
  if (/[\u0900-\u097F]/.test(cleanedReadme)) return true;
  const nonAscii = (cleanedReadme.match(/[^\x00-\x7F]/g) || []).length;
  return nonAscii / cleanedReadme.length > 0.35;
}

/**
 * Groq retires models (llama-3.3-70b-versatile disappeared and every call
 * silently fell back). Try the configured model first, then known-good
 * JSON-mode models, and remember the first one that answers.
 */
export const MODEL_CHAIN = [
  ...new Set([env.groqModel, 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b'].filter(Boolean)),
];

function isModelMissing(err) {
  return err?.status === 404 || /model_not_found|decommissioned|does not exist/i.test(err?.message || '');
}

class AiService {
  workingModel = null;

  /** chat.completions.create with automatic fallback past retired models. */
  async complete(client, params) {
    const models = this.workingModel
      ? [this.workingModel, ...MODEL_CHAIN.filter((m) => m !== this.workingModel)]
      : MODEL_CHAIN;
    let lastError;
    for (const model of models) {
      try {
        const completion = await client.chat.completions.create({ ...params, model });
        this.workingModel = model;
        return completion;
      } catch (err) {
        lastError = err;
        if (!isModelMissing(err)) throw err; // bad JSON, rate limits etc. bubble up
      }
    }
    throw lastError;
  }

  getClient() {
    if (!env.groqApiKey) return null;
    return new Groq({ apiKey: env.groqApiKey });
  }

  buildProjectFallback(repo, cleanedReadme = '') {
    const lowConfidence = isLowConfidenceSource(cleanedReadme);
    const rawDesc = stripAllHtml(repo.description || '');

    const tags = [
      repo.language,
      ...(Array.isArray(repo.topics) ? repo.topics : []),
    ]
      .filter(Boolean)
      .slice(0, 5);

    if (tags.length === 0) tags.push('Software');

    const fallbackDesc =
      rawDesc && !/[\u0900-\u097F]/.test(rawDesc)
        ? rawDesc.slice(0, 220)
        : `${repo.name} is a ${repo.language || 'software'} project${
            tags.length > 1 ? ` built with ${tags.slice(0, 3).join(', ')}` : ''
          }.`.slice(0, 220);

    return {
      description: fallbackDesc,
      tags,
      lowConfidence,
      usedFallback: true,
      tokens: 0,
    };
  }

  async describeProject(repo, rawReadme = '') {
    const cleaned = cleanReadme(rawReadme);
    const client = this.getClient();
    if (!client) {
      return this.buildProjectFallback(repo, cleaned);
    }

    const userContent = JSON.stringify({
      name: repo.name,
      githubDescription: repo.description || '',
      language: repo.language || '',
      topics: repo.topics || [],
      stars: repo.stars || 0,
      readmeExcerpt: cleaned,
    });

    let totalTokens = 0;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const completion = await this.complete(client, {
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: projectPromptTemplate },
            { role: 'user', content: userContent },
          ],
        });

        totalTokens += completion.usage?.total_tokens || 0;
        const content = completion.choices?.[0]?.message?.content || '{}';
        const parsed = JSON.parse(content);
        const validated = ProjectAiSchema.parse({
          ...parsed,
          description: stripAllHtml(String(parsed.description || '').slice(0, 220)),
        });

        return {
          description: validated.description,
          tags: validated.tags,
          lowConfidence:
            validated.lowConfidence || isLowConfidenceSource(cleaned),
          usedFallback: false,
          tokens: totalTokens,
        };
      } catch {
        // Retry once on invalid JSON / schema mismatch
      }
    }

    const fallback = this.buildProjectFallback(repo, cleaned);
    return { ...fallback, tokens: totalTokens };
  }

  async writeBio(profile, featuredRepos = []) {
    const client = this.getClient();
    const fallbackHeadline = profile.name
      ? `${profile.name} — Software Engineer`
      : 'Software Developer & Open-Source Builder';
    const fallbackBio =
      stripAllHtml(profile.bio || '') ||
      `Developer building projects in ${
        [...new Set(featuredRepos.map((r) => r.language).filter(Boolean))]
          .slice(0, 3)
          .join(', ') || 'modern web technologies'
      }.`;

    if (!client) {
      return {
        headline: fallbackHeadline.slice(0, 120),
        bio: fallbackBio.slice(0, 320),
        usedFallback: true,
        tokens: 0,
      };
    }

    const userContent = JSON.stringify({
      name: profile.name,
      existingBio: profile.bio,
      location: profile.location,
      topRepos: featuredRepos.slice(0, 6).map((r) => ({
        name: r.name,
        language: r.language,
        stars: r.stars,
        description: r.description,
      })),
    });

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const completion = await this.complete(client, {
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: bioPromptTemplate },
            { role: 'user', content: userContent },
          ],
        });

        const tokens = completion.usage?.total_tokens || 0;
        const parsed = JSON.parse(
          completion.choices?.[0]?.message?.content || '{}'
        );
        const validated = BioAiSchema.parse({
          headline: stripAllHtml(String(parsed.headline || '')),
          bio: stripAllHtml(String(parsed.bio || '')),
        });

        return {
          headline: validated.headline,
          bio: validated.bio,
          usedFallback: false,
          tokens,
        };
      } catch {
        // Retry once
      }
    }

    return {
      headline: fallbackHeadline.slice(0, 120),
      bio: fallbackBio.slice(0, 320),
      usedFallback: true,
      tokens: 0,
    };
  }
}

export const aiService = new AiService();
