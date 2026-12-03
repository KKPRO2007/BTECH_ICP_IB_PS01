import { Notification } from '../models/index.js';

/**
 * Creating a notification must never break the action that triggered it
 * (a takedown still succeeds even if the notification insert fails).
 */
export async function notifyUser({ userId, type, title, message, portfolioId = null }) {
  try {
    return await Notification.create({ userId, type, title, message, portfolioId });
  } catch (err) {
    console.error('[notify] failed to create notification:', err?.message);
    return null;
  }
}

export function notifyTakedown(portfolio, reason) {
  return notifyUser({
    userId: portfolio.ownerId,
    portfolioId: portfolio._id,
    type: 'PORTFOLIO_TAKEN_DOWN',
    title: 'Your portfolio was taken down',
    message: `An admin unpublished /u/${portfolio.slug || portfolio.githubUsername}. Reason: ${reason}`,
  });
}

export function notifyRestore(portfolio) {
  return notifyUser({
    userId: portfolio.ownerId,
    portfolioId: portfolio._id,
    type: 'PORTFOLIO_RESTORED',
    title: 'Your portfolio was restored',
    message: 'An admin restored your portfolio. It is ready again - publish it whenever you like.',
  });
}
