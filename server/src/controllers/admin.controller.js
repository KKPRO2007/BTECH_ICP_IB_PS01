import mongoose from 'mongoose';
import { ApiQuota, Generation, Portfolio, User } from '../models/index.js';
import { notifyRestore, notifyTakedown } from '../services/notification.service.js';
import { ApiError, ok } from '../utils/errors.js';

function parsePagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, skip: (page - 1) * limit, search };
}

/** Case-insensitive "contains" match. User input is escaped so it can't inject regex. */
function containsRegex(search) {
  return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function searchFilter(search, fields) {
  if (!search) return {};
  const rx = containsRegex(search);
  return { $or: fields.map((f) => ({ [f]: rx })) };
}

async function paginate(Model, { filter, sort, page, limit, skip, select, populate }) {
  const query = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select) query.select(select);
  if (populate) query.populate(populate);
  const [items, total] = await Promise.all([query, Model.countDocuments(filter)]);
  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAdminStats(_req, res, next) {
  try {
    const [
      totalUsers,
      totalPortfolios,
      publishedPortfolios,
      totalGenerations,
      totalsAgg,
      latestQuota,
    ] = await Promise.all([
      User.countDocuments(),
      Portfolio.countDocuments(),
      Portfolio.countDocuments({ status: 'PUBLISHED' }),
      Generation.countDocuments(),
      Generation.aggregate([
        {
          $group: {
            _id: null,
            githubCalls: { $sum: '$githubCalls' },
            cacheHits: { $sum: '$cacheHits' },
            aiTokens: { $sum: '$aiTokens' },
          },
        },
      ]),
      ApiQuota.findOne().sort({ sampledAt: -1 }),
    ]);

    const totals = totalsAgg[0] || {};
    return ok(res, {
      totalUsers,
      totalPortfolios,
      publishedPortfolios,
      totalGenerations,
      totalGithubCalls: totals.githubCalls || 0,
      totalCacheHits: totals.cacheHits || 0,
      totalAiTokens: totals.aiTokens || 0,
      latestQuota: latestQuota || {
        tokenType: 'APP',
        remaining: 5000,
        limit: 5000,
        resetAt: new Date(Date.now() + 3600000),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminQuota(_req, res, next) {
  try {
    const items = await ApiQuota.find().sort({ sampledAt: -1 }).limit(40);
    return ok(res, { items: items.reverse() });
  } catch (err) {
    next(err);
  }
}

export async function getAdminGenerations(req, res, next) {
  try {
    const { search, ...pagination } = parsePagination(req.query);
    const result = await paginate(Generation, {
      ...pagination,
      filter: searchFilter(search, ['username']),
      sort: { createdAt: -1 },
      populate: { path: 'user', select: 'name email' },
    });
    return ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getAdminPortfolios(req, res, next) {
  try {
    const { search, ...pagination } = parsePagination(req.query);
    const result = await paginate(Portfolio, {
      ...pagination,
      filter: searchFilter(search, ['slug', 'githubUsername', 'displayName']),
      sort: { updatedAt: -1 },
      populate: { path: 'owner', select: 'name email' },
    });
    return ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getAdminUsers(req, res, next) {
  try {
    const { search, ...pagination } = parsePagination(req.query);
    const result = await paginate(User, {
      ...pagination,
      filter: searchFilter(search, ['email', 'name', 'githubUsername']),
      sort: { createdAt: -1 },
      select: 'name email role githubUsername isActive createdAt',
    });
    return ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function takedownOrRestorePortfolio(req, res, next) {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;

    const portfolio = mongoose.isValidObjectId(id)
      ? await Portfolio.findById(id)
      : null;
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    if (action === 'TAKEDOWN' && (!reason || reason.trim().length < 3)) {
      throw new ApiError(
        400,
        'REASON_REQUIRED',
        'A takedown reason (at least 3 characters) is required.'
      );
    }

    if (action === 'TAKEDOWN') {
      portfolio.status = 'TAKEN_DOWN';
      portfolio.takedownReason = reason.trim();
    } else {
      if (portfolio.status !== 'TAKEN_DOWN') {
        throw new ApiError(409, 'NOT_TAKEN_DOWN', 'Only a taken-down portfolio can be restored.');
      }
      portfolio.status = 'READY';
      portfolio.takedownReason = '';
    }
    await portfolio.save();

    // Spec: "Reason required; owner notified"
    if (action === 'TAKEDOWN') {
      await notifyTakedown(portfolio, portfolio.takedownReason);
    } else {
      await notifyRestore(portfolio);
    }

    return ok(
      res,
      { portfolio },
      action === 'TAKEDOWN' ? 'Portfolio taken down.' : 'Portfolio restored.'
    );
  } catch (err) {
    next(err);
  }
}
