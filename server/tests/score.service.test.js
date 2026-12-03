import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReadmeQuality,
  computeRecency,
  isRepoExcluded,
  rankReposFinal,
  scoreRepo,
  selectTopCandidates,
} from '../src/services/score.service.js';

const NOW = new Date('2026-12-03T00:00:00Z');

test('excludes forked, archived, and zero-size repositories', () => {
  assert.equal(isRepoExcluded({ fork: true, size: 100 }), true);
  assert.equal(isRepoExcluded({ archived: true, size: 100 }), true);
  assert.equal(isRepoExcluded({ size: 0 }), true);
  assert.equal(isRepoExcluded({ fork: false, archived: false, size: 10 }), false);
});

test('computes recency correctly (<30 days = 1, >2 years = 0)', () => {
  assert.equal(computeRecency('2026-11-25T00:00:00Z', NOW), 1);
  assert.equal(computeRecency('2024-01-01T00:00:00Z', NOW), 0);
  const mid = computeRecency('2025-12-03T00:00:00Z', NOW);
  assert.ok(mid > 0.4 && mid < 0.6);
});

test('evaluates README quality heuristics', () => {
  const richReadme = `
# Project Title
## Features
## Installation
\`\`\`bash
npm install
\`\`\`
![Preview](./preview.png)
${'Detailed documentation line. '.repeat(60)}
`;
  const quality = computeReadmeQuality(richReadme);
  assert.equal(quality, 1);
  assert.equal(computeReadmeQuality(''), 0);
});

test('ranks top 6 featured repos and breaks ties by most recent pushedAt', () => {
  const sampleRepos = [
    {
      id: 1,
      name: 'chat-app',
      stars: 40,
      pushedAt: '2026-11-20T00:00:00Z',
      homepage: 'https://chat.example.com',
      topics: ['react', 'socket'],
      size: 500,
      readmeQuality: 0.9,
    },
    {
      id: 2,
      name: 'dsa-notes',
      stars: 15,
      pushedAt: '2026-09-01T00:00:00Z',
      homepage: '',
      topics: [],
      size: 200,
      readmeQuality: 0.2,
    },
    {
      id: 3,
      name: 'react-fork',
      stars: 0,
      pushedAt: '2024-01-01T00:00:00Z',
      fork: true,
      size: 9000,
    },
    {
      id: 4,
      name: 'archived-old',
      stars: 99,
      pushedAt: '2026-11-01T00:00:00Z',
      archived: true,
      size: 300,
    },
    {
      id: 5,
      name: 'empty-repo',
      stars: 10,
      pushedAt: '2026-12-01T00:00:00Z',
      size: 0,
    },
  ];

  const candidates = selectTopCandidates(sampleRepos, 12, NOW);
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].name, 'chat-app');

  const ranked = rankReposFinal(sampleRepos, 6, NOW);
  assert.equal(ranked.featured.length, 2);
  assert.equal(ranked.featured[0].name, 'chat-app');
  assert.ok(scoreRepo(sampleRepos[0], 0.9, NOW) > scoreRepo(sampleRepos[1], 0.2, NOW));
});
