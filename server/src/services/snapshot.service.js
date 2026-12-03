import { Portfolio, Snapshot } from '../models/index.js';

/**
 * The snapshots TTL index only deletes documents with isPinned:false.
 * When a portfolio switches to a new snapshot, pin the new one (its charts
 * depend on it) and unpin the old one so MongoDB can expire it normally -
 * unless another portfolio still points at the old snapshot (two creators can
 * share one cached snapshot of the same GitHub user).
 */
export async function pinSnapshot(newSnapshotId, previousSnapshotId = null) {
  await Snapshot.updateOne({ _id: newSnapshotId }, { $set: { isPinned: true } });

  if (!previousSnapshotId || String(previousSnapshotId) === String(newSnapshotId)) {
    return;
  }
  const stillUsed = await Portfolio.exists({ snapshotId: previousSnapshotId });
  if (!stillUsed) {
    await Snapshot.updateOne(
      { _id: previousSnapshotId },
      { $set: { isPinned: false } }
    ).catch(() => {});
  }
}
