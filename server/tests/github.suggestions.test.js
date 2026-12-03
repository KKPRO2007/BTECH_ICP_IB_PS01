import test from 'node:test';
import assert from 'node:assert/strict';
import {
  editDistance,
  githubService,
  rankSuggestions,
} from '../src/services/github.service.js';

test('editDistance counts single-letter edits, ignoring case', () => {
  assert.equal(editDistance('torvalds', 'torvalds'), 0);
  assert.equal(editDistance('torvaldz', 'torvalds'), 1); // substitution
  assert.equal(editDistance('torvald', 'torvalds'), 1); // insertion
  assert.equal(editDistance('Torvalds', 'torvalds'), 0);
  assert.equal(editDistance('', 'abc'), 3);
});

test('rankSuggestions puts the closest spelling first and drops the typed name', () => {
  const ranked = rankSuggestions('kkpro207', ['kkpro', 'KKPRO2007', 'kkpro207', 'kpro2077']);
  assert.equal(ranked[0], 'KKPRO2007');
  assert.ok(!ranked.map((r) => r.toLowerCase()).includes('kkpro207'));
});

test('a missing user becomes 404 GITHUB_USER_NOT_FOUND with suggestions in details', async () => {
  const originalSuggest = githubService.suggestUsernames;
  githubService.suggestUsernames = async () => ['torvalds'];
  try {
    const err = await githubService.notFoundError('torvaldz');
    assert.equal(err.statusCode, 404);
    assert.equal(err.code, 'GITHUB_USER_NOT_FOUND');
    assert.match(err.message, /Did you mean "torvalds"\?/);
    assert.deepEqual(err.details, [{ suggestion: 'torvalds' }]);
  } finally {
    githubService.suggestUsernames = originalSuggest;
  }
});

test('no suggestions means a plain not-found message', async () => {
  const originalSuggest = githubService.suggestUsernames;
  githubService.suggestUsernames = async () => [];
  try {
    const err = await githubService.notFoundError('zzzz-no-such-user-zzzz');
    assert.equal(err.message, "No GitHub user 'zzzz-no-such-user-zzzz' found.");
    assert.deepEqual(err.details, []);
  } finally {
    githubService.suggestUsernames = originalSuggest;
  }
});
