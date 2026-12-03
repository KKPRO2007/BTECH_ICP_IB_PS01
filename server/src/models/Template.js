import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

const templateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    tagline: { type: String, default: '' },
    thumbnail: { type: String, default: '' },
    defaultTheme: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'templates' }
);

toClientJSON(templateSchema);

export const Template =
  mongoose.models.Template || mongoose.model('Template', templateSchema);
