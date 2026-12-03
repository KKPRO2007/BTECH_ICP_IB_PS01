import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const TOKEN_TYPES = ['APP', 'USER', 'ANON'];
const QUOTA_SAMPLE_TTL_DAYS = 30;

/**
 * One sample of GitHub's x-ratelimit-* headers, written by github.service.js
 * after every call. The admin quota chart plots these over time.
 */
const apiQuotaSchema = new mongoose.Schema(
  {
    tokenType: { type: String, enum: TOKEN_TYPES, required: true },
    remaining: { type: Number, required: true },
    limit: { type: Number, default: 5000 },
    resetAt: { type: Date, required: true },
    endpoint: { type: String, default: '' },
    sampledAt: { type: Date, default: Date.now },
  },
  { collection: 'apiquota' }
);

// Also serves "latest sample first" sorts (an index can be walked backwards).
// Keeps the chart history bounded: samples older than 30 days are removed.
apiQuotaSchema.index(
  { sampledAt: 1 },
  { expireAfterSeconds: QUOTA_SAMPLE_TTL_DAYS * 24 * 60 * 60 }
);

toClientJSON(apiQuotaSchema);

export const ApiQuota =
  mongoose.models.ApiQuota || mongoose.model('ApiQuota', apiQuotaSchema);
