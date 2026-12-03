import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const USER_ROLES = ['ADMIN', 'CREATOR'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // select:false -> only loaded when a query explicitly asks for '+passwordHash'
    passwordHash: { type: String, default: null, select: false },
    githubId: { type: String, default: undefined },
    githubUsername: { type: String, default: '', lowercase: true, trim: true },
    // AES-256-GCM ciphertext (utils/crypto.js); never returned to the client
    githubToken: { type: String, default: null, select: false },
    role: { type: String, enum: USER_ROLES, default: 'CREATOR' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'users' }
);

// unique + sparse: many email-only users have no githubId, but a linked one is unique
userSchema.index({ githubId: 1 }, { unique: true, sparse: true });
userSchema.index({ githubUsername: 1 });

toClientJSON(userSchema);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
