import mongoose from 'mongoose';
import { toClientJSON } from './plugins.js';

export const NOTIFICATION_TYPES = ['PORTFOLIO_TAKEN_DOWN', 'PORTFOLIO_RESTORED', 'ACCOUNT_STATUS'];
const NOTIFICATION_TTL_DAYS = 90;

/** In-app message to one user, e.g. "an admin took your portfolio down because ...". */
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 600 },
    portfolioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Portfolio', default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'notifications' }
);

// "my unread notifications, newest first"
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
// old notifications clean themselves up
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: NOTIFICATION_TTL_DAYS * 24 * 60 * 60 }
);

toClientJSON(notificationSchema);

export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
