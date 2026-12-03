import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

/**
 * One repo as fetched from GitHub. strict:false keeps extra computed fields
 * (score, readmeQuality, size, htmlUrl...) that the services attach.
 */
const repoSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    homepage: { type: String, default: '' },
    stars: { type: Number, default: 0 },
    forks: { type: Number, default: 0 },
    language: { type: String, default: '' },
    topics: { type: [String], default: [] },
    isFork: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    pushedAt: { type: Date },
    readmeExcerpt: { type: String, default: '' },
    etag: { type: String, default: '' },
  },
  { _id: false, strict: false }
);

const snapshotSchema = new mongoose.Schema(
  {
    githubUsername: { type: String, required: true, lowercase: true, trim: true },
    profile: { type: mongoose.Schema.Types.Mixed, default: {} },
    repos: { type: [repoSchema], default: [] },
    // { TypeScript: 412300, Python: 98000 } - bytes aggregated over non-fork repos
    languages: { type: mongoose.Schema.Types.Mixed, default: {} },
    contributions: { type: mongoose.Schema.Types.Mixed, default: {} },
    // per-endpoint ETags for conditional (If-None-Match) requests
    etags: { type: mongoose.Schema.Types.Mixed, default: {} },
    fetchedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    // true while a portfolio points at this snapshot -> excluded from TTL cleanup
    isPinned: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'snapshots', minimize: false }
);

// Cache lookup: latest snapshot for a username
snapshotSchema.index({ githubUsername: 1, fetchedAt: -1 });

// TTL index: MongoDB deletes an unpinned snapshot once expiresAt passes.
// Pinned snapshots back a live portfolio's charts, so they are never deleted.
snapshotSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { isPinned: false } }
);

toClientJSON(snapshotSchema);

export const Snapshot =
  mongoose.models.Snapshot || mongoose.model('Snapshot', snapshotSchema);
