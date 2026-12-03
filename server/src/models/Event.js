import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const EVENT_TYPES = ['VIEW', 'RESUME_DOWNLOAD', 'PROJECT_CLICK'];
export const EVENT_TTL_DAYS = 180;

const eventSchema = new mongoose.Schema(
  {
    portfolioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Portfolio',
      required: true,
    },
    type: { type: String, enum: EVENT_TYPES, required: true },
    projectId: { type: String, default: null },
    referrer: { type: String, default: 'direct', maxlength: 120 },
    // sha256(ip + user-agent + date) - raw IPs are never stored
    visitorHash: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { collection: 'events' }
);

// Dedup lookup: "has this visitor already viewed this portfolio today?"
eventSchema.index({ portfolioId: 1, type: 1, visitorHash: 1, at: -1 });
// Analytics range scans
eventSchema.index({ portfolioId: 1, at: -1 });
// TTL: analytics events are deleted automatically after 180 days
eventSchema.index({ at: 1 }, { expireAfterSeconds: EVENT_TTL_DAYS * 24 * 60 * 60 });

toClientJSON(eventSchema);

export const Event = mongoose.models.Event || mongoose.model('Event', eventSchema);
