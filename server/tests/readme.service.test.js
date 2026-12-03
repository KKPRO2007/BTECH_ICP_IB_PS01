import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeReadme,
  buildFallbackReadme,
  parseGithubRepoUrl,
  stripReadmeHtml,
} from '../src/services/readme.service.js';

const GOOD = `# Shiny App

Shiny App turns spreadsheets into dashboards for small teams who do not want to learn SQL.

## Features
- Drag and drop

## Tech Stack
- TypeScript

## Getting Started
\`\`\`bash
npm install
\`\`\`

## Usage
Open http://localhost:3000

## License
MIT`;

test('analyzeReadme scores a full README 95 (no screenshot) and an empty one 0', () => {
  assert.equal(analyzeReadme(GOOD).score, 95); // no screenshot or demo link
  assert.equal(analyzeReadme('').score, 0);
  const keys = analyzeReadme(GOOD).checklist.filter((c) => !c.passed).map((c) => c.key);
  assert.deepEqual(keys, ['visual']);
});

test('fallback keeps the original text and adds only missing sections', () => {
  const original = 'Tiny tool that renames files in bulk using regular expressions safely.';
  const out = buildFallbackReadme(
    { owner: 'octo', name: 'renamer', language: 'Python', topics: ['cli'], description: '' },
    original
  );
  assert.ok(out.improvedReadme.includes(original), 'original text must survive');
  assert.match(out.improvedReadme, /^# renamer/);
  assert.match(out.improvedReadme, /## Getting Started[\s\S]*pip install -r requirements\.txt/);
  assert.match(out.improvedReadme, /## Tech Stack\n\n- Python\n- cli/);
  assert.ok(analyzeReadme(out.improvedReadme).score > analyzeReadme(original).score);
  assert.ok(out.changes.length >= 3);
});

test('fallback on an already complete README changes nothing structural', () => {
  const out = buildFallbackReadme({ owner: 'o', name: 'shiny', language: 'TypeScript' }, GOOD);
  assert.deepEqual(out.changes, ['No structural changes needed']);
});

test('raw HTML and scripts are stripped but TODO comments survive', () => {
  const dirty = '<p align="center"><img src="x.png"></p>\n<script>alert(1)</script>\n# Title\n<!-- TODO: demo -->';
  const clean = stripReadmeHtml(dirty);
  assert.ok(!/<script|<p|<img/i.test(clean));
  assert.match(clean, /# Title/);
  assert.match(clean, /<!-- TODO: demo -->/);
});

test('parseGithubRepoUrl accepts github repo URLs only', () => {
  assert.deepEqual(parseGithubRepoUrl('https://github.com/KKPRO2007/gitfolio-studio'), {
    owner: 'KKPRO2007',
    repo: 'gitfolio-studio',
  });
  assert.deepEqual(parseGithubRepoUrl('https://github.com/a-b/c.d.git/'), { owner: 'a-b', repo: 'c.d' });
  assert.equal(parseGithubRepoUrl('https://gitlab.com/a/b'), null);
  assert.equal(parseGithubRepoUrl('javascript:alert(1)'), null);
});
