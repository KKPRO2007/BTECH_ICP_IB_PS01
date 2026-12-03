import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const PORTFOLIO_STATUSES = [
  'DRAFT',
  'GENERATING',
  'READY',
  'FAILED',
  'PUBLISHED',
  'TAKEN_DOWN',
];

export const SLUG_PATTERN = /^[a-z0-9-]{3,30}$/;

// { value, isEdited } - isEdited:true means sync must never overwrite the value
const editableTextSchema = new mongoose.Schema(
  {
    value: { type: String, default: '' },
    isEdited: { type: Boolean, default: false },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    repoId: { type: Number, default: null }, // null for custom projects
    title: { type: String, required: true },
    description: { type: editableTextSchema, default: () => ({}) },
    tags: { type: [String], default: [] },
    liveUrl: { type: String, default: '' },
    repoUrl: { type: String, default: '' },
    image: { type: String, default: '' },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    isCustom: { type: Boolean, default: false },
    isMissing: { type: Boolean, default: false },
    lowConfidence: { type: Boolean, default: false },
  },
  { _id: false, strict: false }
);

const sectionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS'],
      required: true,
    },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { _id: false }
);

const portfolioSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // one portfolio per creator
    },
    githubUsername: { type: String, default: '', lowercase: true, trim: true },
    slug: {
      type: String,
      lowercase: true,
      trim: true,
      match: [SLUG_PATTERN, 'Slug must be 3-30 lowercase letters, digits or hyphens.'],
      default: undefined,
    },
    status: { type: String, enum: PORTFOLIO_STATUSES, default: 'DRAFT' },
    failureReason: { type: String, default: '' },
    takedownReason: { type: String, default: '' },
    aiPendingRetry: { type: Boolean, default: false },
    headline: { type: editableTextSchema, default: () => ({}) },
    bio: { type: editableTextSchema, default: () => ({}) },
    contactEmail: { type: String, default: '' },
    location: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    displayName: { type: String, default: '' },
    projects: { type: [projectSchema], default: [] },
    sections: { type: [sectionSchema], default: [] },
    templateId: { type: String, default: 'minimal' },
    // which resume PDF style visitors download (pdf.service RESUME_LAYOUTS)
    resumeLayout: { type: String, enum: ['classic', 'modern'], default: 'classic' },
    theme: {
      accent: { type: String, default: '#4F46E5' },
      mode: { type: String, enum: ['light', 'dark'], default: 'dark' },
      fontPair: { type: String, default: 'modern' },
    },
    snapshotId: { type: mongoose.Schema.Types.ObjectId, ref: 'Snapshot', default: null },
    lastSyncedAt: { type: Date, default: null },
    // single-job lock: second concurrent sync gets 409 SYNC_IN_PROGRESS
    syncInProgress: { type: Boolean, default: false },
    syncLockedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'portfolios', minimize: false }
);

// Slug is optional until publish, but must be unique once set.
portfolioSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { slug: { $type: 'string' } } }
);
portfolioSchema.index({ status: 1, updatedAt: -1 });

// `portfolio.snapshot` / `portfolio.owner` keep the old API shape via populate()
portfolioSchema.virtual('snapshot', {
  ref: 'Snapshot',
  localField: 'snapshotId',
  foreignField: '_id',
  justOne: true,
});
portfolioSchema.virtual('owner', {
  ref: 'User',
  localField: 'ownerId',
  foreignField: '_id',
  justOne: true,
});

toClientJSON(portfolioSchema);

export const Portfolio =
  mongoose.models.Portfolio || mongoose.model('Portfolio', portfolioSchema);
