import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Event, Portfolio, Snapshot } from '../src/models/index.js';
import { githubService } from '../src/services/github.service.js';
import { pinSnapshot } from '../src/services/snapshot.service.js';
import { syncCreatorPortfolio } from '../src/services/sync.service.js';
import { createCreator, createSnapshot, startMemoryMongo } from './helpers/memoryMongo.js';

let db;
before(async () => {
  db = await startMemoryMongo();
});
beforeEach(() => db.reset());
after(() => db.stop());

test('pinSnapshot pins the new snapshot and unpins the replaced one', async () => {
  const oldSnap = await createSnapshot({ isPinned: true });
  const newSnap = await createSnapshot();
  const owner = await createCreator();
  await Portfolio.create({ ownerId: owner._id, snapshotId: newSnap._id });

  await pinSnapshot(newSnap._id, oldSnap._id);

  assert.equal((await Snapshot.findById(newSnap._id)).isPinned, true);
  assert.equal((await Snapshot.findById(oldSnap._id)).isPinned, false);
});

test('pinSnapshot keeps the old snapshot pinned while another portfolio still uses it', async () => {
  const shared = await createSnapshot({ isPinned: true });
  const fresh = await createSnapshot();
  const [a, b] = await Promise.all([createCreator(), createCreator()]);
  await Portfolio.create({ ownerId: a._id, snapshotId: fresh._id });
  await Portfolio.create({ ownerId: b._id, snapshotId: shared._id });

  await pinSnapshot(fresh._id, shared._id);

  assert.equal((await Snapshot.findById(shared._id)).isPinned, true);
});

async function portfolioReadyToSync(extra = {}) {
  const owner = await createCreator();
  return Portfolio.create({
    ownerId: owner._id,
    githubUsername: 'octocat',
    status: 'READY',
    ...extra,
  });
}

test('sync within 10 minutes of the last one returns 429 SYNC_COOLDOWN', async () => {
  const portfolio = await portfolioReadyToSync({ lastSyncedAt: new Date() });
  await assert.rejects(
    () => syncCreatorPortfolio({ portfolioId: portfolio._id }),
    (err) => err.statusCode === 429 && err.code === 'SYNC_COOLDOWN'
  );
});

test('a second sync while one is running returns 409 SYNC_IN_PROGRESS', async () => {
  const portfolio = await portfolioReadyToSync({
    syncInProgress: true,
    syncLockedAt: new Date(),
  });
  await assert.rejects(
    () => syncCreatorPortfolio({ portfolioId: portfolio._id }),
    (err) => err.statusCode === 409 && err.code === 'SYNC_IN_PROGRESS'
  );
});

test('a stale sync lock (crashed serverless run) is taken over and then released', async () => {
  const portfolio = await portfolioReadyToSync({
    syncInProgress: true,
    syncLockedAt: new Date(Date.now() - 10 * 60 * 1000),
  });

  // Stub GitHub so it fails right after the lock is acquired. Reaching the
  // GitHub call at all proves the stale lock was taken (else: 409).
  const original = githubService.getProfile;
  githubService.getProfile = async () => {
    throw Object.assign(new Error('GitHub unavailable'), { code: 'GITHUB_DOWN' });
  };
  const err = await syncCreatorPortfolio({ portfolioId: portfolio._id })
    .catch((e) => e)
    .finally(() => {
      githubService.getProfile = original;
    });
  assert.equal(err?.code, 'GITHUB_DOWN');

  const after = await Portfolio.findById(portfolio._id);
  assert.equal(after.syncInProgress, false, 'finally{} must always release the lock');
  assert.equal(after.syncLockedAt, null);
});

test('only one of two simultaneous lock attempts succeeds', async () => {
  const portfolio = await portfolioReadyToSync();
  const takeLock = () =>
    Portfolio.findOneAndUpdate(
      { _id: portfolio._id, syncInProgress: false },
      { $set: { syncInProgress: true, syncLockedAt: new Date() } }
    );

  const results = await Promise.all([takeLock(), takeLock()]);
  assert.equal(results.filter(Boolean).length, 1);
});

test('view dedup lookup finds today\'s view for the same visitor hash only', async () => {
  const owner = await createCreator();
  const portfolio = await Portfolio.create({ ownerId: owner._id });
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  await Event.create([
    { portfolioId: portfolio._id, type: 'VIEW', visitorHash: 'a', at: new Date() },
    {
      portfolioId: portfolio._id,
      type: 'VIEW',
      visitorHash: 'b',
      at: new Date(startOfDay.getTime() - 60 * 1000), // yesterday
    },
  ]);

  const seen = (hash) =>
    Event.exists({
      portfolioId: portfolio._id,
      type: 'VIEW',
      visitorHash: hash,
      at: { $gte: startOfDay },
    });

  assert.ok(await seen('a'));
  assert.equal(await seen('b'), null);
});
