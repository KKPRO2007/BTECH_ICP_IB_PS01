import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiQuota,
  Event,
  EVENT_TTL_DAYS,
  Portfolio,
  Snapshot,
  User,
} from '../src/models/index.js';
import { createCreator, startMemoryMongo } from './helpers/memoryMongo.js';

let db;
before(async () => {
  db = await startMemoryMongo();
});
beforeEach(() => db.reset());
after(() => db.stop());

function findIndex(indexes, field) {
  return indexes.find((i) => Object.keys(i.key).length === 1 && i.key[field] !== undefined);
}

test('snapshots TTL index expires only unpinned snapshots at expiresAt', async () => {
  const ttl = findIndex(await Snapshot.collection.indexes(), 'expiresAt');
  assert.ok(ttl, 'expected an index on expiresAt');
  assert.equal(ttl.expireAfterSeconds, 0);
  assert.deepEqual(ttl.partialFilterExpression, { isPinned: false });
});

test('events are deleted automatically after 180 days', async () => {
  const ttl = findIndex(await Event.collection.indexes(), 'at');
  assert.equal(ttl.expireAfterSeconds, EVENT_TTL_DAYS * 24 * 60 * 60);
});

test('apiquota samples have a 30 day TTL', async () => {
  const ttl = findIndex(await ApiQuota.collection.indexes(), 'sampledAt');
  assert.equal(ttl.expireAfterSeconds, 30 * 24 * 60 * 60);
});

test('user email is stored lowercase and must be unique', async () => {
  const user = await createCreator({ email: 'Mixed.Case@Test.DEV' });
  assert.equal(user.email, 'mixed.case@test.dev');

  await assert.rejects(
    () => createCreator({ email: 'MIXED.case@test.dev' }),
    (err) => err.code === 11000
  );
});

test('many users may have no githubId, but a linked githubId is unique', async () => {
  await createCreator();
  await createCreator(); // two users without githubId: allowed by the sparse index
  await createCreator({ githubId: '42' });
  await assert.rejects(
    () => createCreator({ githubId: '42' }),
    (err) => err.code === 11000
  );
});

test('passwordHash and githubToken are not loaded by default and never serialised', async () => {
  const created = await createCreator();

  const plain = await User.findById(created._id);
  assert.equal(plain.passwordHash, undefined);
  assert.equal(plain.githubToken, undefined);

  const withSecrets = await User.findById(created._id).select('+passwordHash +githubToken');
  assert.equal(withSecrets.passwordHash, 'hash');
  const json = withSecrets.toJSON();
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.githubToken, undefined);
  assert.equal(json.id, String(created._id));
  assert.equal(json._id, undefined);
  assert.equal(json.__v, undefined);
});

test('one portfolio per creator (unique ownerId)', async () => {
  const owner = await createCreator();
  await Portfolio.create({ ownerId: owner._id });
  await assert.rejects(
    () => Portfolio.create({ ownerId: owner._id }),
    (err) => err.code === 11000
  );
});

test('slug is optional before publish but unique once set', async () => {
  const [a, b, c] = await Promise.all([createCreator(), createCreator(), createCreator()]);
  // Drafts without a slug do not collide with each other
  await Portfolio.create({ ownerId: a._id });
  await Portfolio.create({ ownerId: b._id });

  await Portfolio.updateOne({ ownerId: a._id }, { slug: 'taken-slug' });
  await assert.rejects(
    () => Portfolio.create({ ownerId: c._id, slug: 'taken-slug' }),
    (err) => err.code === 11000
  );
});

test('slug must match ^[a-z0-9-]{3,30}$', async () => {
  const owner = await createCreator();
  await assert.rejects(
    () => Portfolio.create({ ownerId: owner._id, slug: 'no spaces!' }),
    (err) => err.name === 'ValidationError' && Boolean(err.errors.slug)
  );
  await assert.rejects(
    () => Portfolio.create({ ownerId: owner._id, slug: 'ab' }),
    (err) => err.name === 'ValidationError'
  );
  const ok = await Portfolio.create({ ownerId: owner._id, slug: 'Valid-Slug-01' });
  assert.equal(ok.slug, 'valid-slug-01', 'slug is lowercased before validation');
});

test('portfolio status and section types are restricted to the spec enums', async () => {
  const owner = await createCreator();
  await assert.rejects(
    () => Portfolio.create({ ownerId: owner._id, status: 'LIVE' }),
    (err) => err.name === 'ValidationError'
  );
  await assert.rejects(
    () => Portfolio.create({ ownerId: owner._id, sections: [{ type: 'HOBBIES', items: [] }] }),
    (err) => err.name === 'ValidationError'
  );
});

test('populate("snapshot") keeps the old portfolio.snapshot API shape', async () => {
  const owner = await createCreator();
  const snapshot = await Snapshot.create({
    githubUsername: 'OctoCat',
    languages: { Go: 10 },
    expiresAt: new Date(Date.now() + 1000),
  });
  await Portfolio.create({ ownerId: owner._id, snapshotId: snapshot._id });

  const loaded = await Portfolio.findOne({ ownerId: owner._id }).populate('snapshot');
  const json = loaded.toJSON();
  assert.equal(json.snapshot.githubUsername, 'octocat');
  assert.deepEqual(json.snapshot.languages, { Go: 10 });
  assert.equal(typeof json.id, 'string');
});
