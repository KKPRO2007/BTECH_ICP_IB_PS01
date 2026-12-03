import mongoose from 'mongoose';
import { Notification } from '../models/index.js';
import { ApiError, ok } from '../utils/errors.js';

/** GET /notifications/me - newest 30 plus the unread count for the bell badge. */
export async function listMyNotifications(req, res, next) {
  try {
    const [items, unread] = await Promise.all([
      Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ userId: req.user.id, readAt: null }),
    ]);
    return ok(res, { items, unread });
  } catch (err) {
    next(err);
  }
}

/** PATCH /notifications/:id/read - only the owner can mark their own notification. */
export async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    }
    // Filtering by userId as well as _id makes another user's id look like a 404
    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    }
    return ok(res, { notification });
  } catch (err) {
    next(err);
  }
}

/** POST /notifications/me/read-all */
export async function markAllNotificationsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { userId: req.user.id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return ok(res, { updated: result.modifiedCount });
  } catch (err) {
    next(err);
  }
}
