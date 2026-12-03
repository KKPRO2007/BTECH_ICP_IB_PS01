import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const GENERATION_STATUSES = ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'];

// One line of the live progress checklist (persisted so SSE can replay it)
const stepSchema = new mongoose.Schema(
  {
    step: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'running', 'done', 'error'],
      default: 'pending',
    },
    ms: { type: Number, default: 0 },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    error: { type: String, default: '' },
  },
  { _id: false }
);

const generationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    username: { type: String, required: true, lowercase: true, trim: true },
    isPreview: { type: Boolean, default: false },
    status: { type: String, enum: GENERATION_STATUSES, default: 'QUEUED' },
    steps: { type: [stepSchema], default: [] },
    githubCalls: { type: Number, default: 0 },
    cacheHits: { type: Number, default: 0 },
    aiTokens: { type: Number, default: 0 },
    portfolioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Portfolio', default: null },
    errorCode: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'generations' }
);

generationSchema.index({ createdAt: -1 });
generationSchema.index({ userId: 1, createdAt: -1 });

generationSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

toClientJSON(generationSchema);

export const Generation =
  mongoose.models.Generation || mongoose.model('Generation', generationSchema);
