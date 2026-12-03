import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePortfolioWithRepos } from '../src/services/sync.service.js';

test('sync merge preserves isEdited fields, custom projects, marks missing, and hides new non-top-6 repos', () => {
  const existingPortfolio = {
    headline: { value: 'My Custom Headline', isEdited: true },
    bio: { value: 'Old AI Bio', isEdited: false },
    displayName: 'Krishna',
    avatarUrl: 'https://avatars.githubusercontent.com/kkpro',
    location: 'India',
    projects: [
      {
        id: '101',
        repoId: 101,
        title: 'repo-one',
        description: { value: 'Hand-written project pitch', isEdited: true },
        tags: ['Next.js'],
        visible: true,
        order: 0,
        score: 80,
        isCustom: false,
      },
      {
        id: '102',
        repoId: 102,
        title: 'deleted-repo',
        description: { value: 'Was deleted on GitHub', isEdited: false },
        tags: ['Node.js'],
        visible: true,
        order: 1,
        score: 50,
        isCustom: false,
      },
      {
        id: 'custom-1',
        repoId: null,
        title: 'Freelance Client App',
        description: { value: 'Private client work', isEdited: true },
        tags: ['React'],
        visible: true,
        order: 2,
        isCustom: true,
      },
    ],
  };

  const merged = mergePortfolioWithRepos(existingPortfolio, {
    profile: { name: 'Krishna Koushik', avatarUrl: 'https://a.test/1', location: 'Mathura' },
    allScoredRepos: [
      {
        id: 101,
        name: 'repo-one',
        htmlUrl: 'https://github.com/u/repo-one',
        homepage: 'https://repo-one.dev',
        language: 'TypeScript',
        stars: 55,
        forks: 8,
        score: 88,
      },
      {
        id: 103,
        name: 'new-top-repo',
        htmlUrl: 'https://github.com/u/new-top-repo',
        homepage: '',
        language: 'Go',
        stars: 22,
        forks: 2,
        score: 72,
      },
      {
        id: 104,
        name: 'new-minor-repo',
        htmlUrl: 'https://github.com/u/new-minor-repo',
        homepage: '',
        language: 'Python',
        stars: 1,
        forks: 0,
        score: 20,
      },
    ],
    featuredIds: new Set([101, 103]),
    aiByRepoId: new Map([
      [103, { description: 'AI generated summary', tags: ['Go'], lowConfidence: false }],
      [104, { description: 'Minor utility', tags: ['Python'], lowConfidence: false }],
    ]),
    bioAi: { headline: 'Fresh AI Headline', bio: 'Updated AI Bio' },
  });

  // Headline was isEdited=true -> preserved; bio was isEdited=false -> updated
  assert.equal(merged.headline.value, 'My Custom Headline');
  assert.equal(merged.bio.value, 'Updated AI Bio');

  // Edited repo 101 kept manual description while stars updated
  const p101 = merged.projects.find((p) => p.repoId === 101);
  assert.equal(p101.description.value, 'Hand-written project pitch');
  assert.equal(p101.stars, 55);

  // Deleted repo 102 marked isMissing instead of deleted
  const p102 = merged.projects.find((p) => p.repoId === 102);
  assert.equal(p102.isMissing, true);

  // Custom project preserved
  const custom = merged.projects.find((p) => p.id === 'custom-1');
  assert.equal(custom.isCustom, true);

  // New top-6 repo visible=true; new non-top-6 repo visible=false
  assert.equal(merged.projects.find((p) => p.repoId === 103).visible, true);
  assert.equal(merged.projects.find((p) => p.repoId === 104).visible, false);
});
