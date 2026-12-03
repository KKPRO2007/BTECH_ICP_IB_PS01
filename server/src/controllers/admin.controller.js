import mongoose from 'mongoose';
import {
  ApiQuota,
  Generation,
  GENERATION_STATUSES,
  Portfolio,
  Template,
  User,
} from '../models/index.js';
import {
  notifyRestore,
  notifyTakedown,
  notifyUser,
} from '../services/notification.service.js';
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

const QUOTA_WINDOWS = { '6h': 6, '24h': 24, '7d': 24 * 7 };

/**
 * GET /admin/quota/series?window=24h
 * Hourly buckets for the admin quota chart: the lowest `remaining` seen per
 * token type in each hour (the low point is what matters for rate limits),
 * plus how many GitHub calls were sampled in that hour.
 */
export async function getAdminQuotaSeries(req, res, next) {
  try {
    const windowKey = QUOTA_WINDOWS[req.query.window] ? req.query.window : '24h';
    const since = new Date(Date.now() - QUOTA_WINDOWS[windowKey] * 3600 * 1000);

    const rows = await ApiQuota.aggregate([
      { $match: { sampledAt: { $gte: since } } },
      {
        $group: {
          _id: {
            hour: { $dateTrunc: { date: '$sampledAt', unit: 'hour' } },
            tokenType: '$tokenType',
          },
          minRemaining: { $min: '$remaining' },
          limit: { $max: '$limit' },
          calls: { $sum: 1 },
        },
      },
      { $sort: { '_id.hour': 1 } },
    ]);

    // Pivot to one point per hour: { hour, APP, USER, ANON, calls }
    const byHour = new Map();
    for (const row of rows) {
      const key = row._id.hour.toISOString();
      const point = byHour.get(key) || { hour: key, calls: 0 };
      point[row._id.tokenType] = row.minRemaining;
      point[`${row._id.tokenType}_limit`] = row.limit;
      point.calls += row.calls;
      byHour.set(key, point);
    }

    const latest = await ApiQuota.findOne().sort({ sampledAt: -1 });
    return ok(res, {
      window: windowKey,
      points: Array.from(byHour.values()),
      latest,
      resetsInMinutes: latest
        ? Math.max(0, Math.ceil((new Date(latest.resetAt).getTime() - Date.now()) / 60000))
        : null,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /admin/generations/:id - one generation log with its full step timeline. */
export async function getAdminGenerationById(req, res, next) {
  try {
    const { id } = req.params;
    const generation = mongoose.isValidObjectId(id)
      ? await Generation.findById(id).populate({ path: 'user', select: 'name email' })
      : null;
    if (!generation) {
      throw new ApiError(404, 'GENERATION_NOT_FOUND', 'Generation not found.');
    }
    const durationMs =
      generation.finishedAt && generation.startedAt
        ? new Date(generation.finishedAt) - new Date(generation.startedAt)
        : null;
    return ok(res, { generation, durationMs });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /admin/users/:id - activate/deactivate an account or change its role.
 * An admin cannot change their own account, so the platform can never be
 * left without an active admin by accident.
 */
export async function updateAdminUser(req, res, next) {
  try {
    const { id } = req.params;
    if (String(id) === String(req.user.id)) {
      throw new ApiError(400, 'CANNOT_MODIFY_SELF', 'You cannot change your own admin account.');
    }
    const user = mongoose.isValidObjectId(id) ? await User.findById(id) : null;
    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const { isActive, role } = req.body;
    const wasActive = user.isActive;
    if (isActive !== undefined) user.isActive = isActive;
    if (role !== undefined) user.role = role;
    await user.save();

    if (isActive !== undefined && isActive !== wasActive) {
      await notifyUser({
        userId: user._id,
        type: 'ACCOUNT_STATUS',
        title: isActive ? 'Your account was re-activated' : 'Your account was deactivated',
        message: isActive
          ? 'An admin re-activated your account. You can sign in again.'
          : 'An admin deactivated your account. Contact support if this is a mistake.',
      });
    }

    return ok(
      res,
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          githubUsername: user.githubUsername,
        },
      },
      'User updated.'
    );
  } catch (err) {
    next(err);
  }
}

/** GET /admin/templates - every template, including disabled ones. */
export async function getAdminTemplates(_req, res, next) {
  try {
    const [items, usage] = await Promise.all([
      Template.find().sort({ key: 1 }),
      Portfolio.aggregate([{ $group: { _id: '$templateId', portfolios: { $sum: 1 } } }]),
    ]);
    const usageByKey = Object.fromEntries(usage.map((u) => [u._id, u.portfolios]));
    return ok(res, {
      items: items.map((t) => ({ ...t.toJSON(), portfolios: usageByKey[t.key] || 0 })),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /admin/templates/:key - edit a template's catalogue entry or hide it.
 * A disabled template disappears from the public gallery; portfolios already
 * using it keep rendering, so nothing published breaks.
 */
export async function updateAdminTemplate(req, res, next) {
  try {
    const template = await Template.findOne({ key: String(req.params.key).toLowerCase() });
    if (!template) {
      throw new ApiError(404, 'TEMPLATE_NOT_FOUND', 'Template not found.');
    }
    const { isActive, name, description, tagline } = req.body;
    if (isActive === false) {
      const stillActive = await Template.countDocuments({ isActive: true, key: { $ne: template.key } });
      if (stillActive === 0) {
        throw new ApiError(409, 'LAST_ACTIVE_TEMPLATE', 'At least one template must stay active.');
      }
    }
    if (isActive !== undefined) template.isActive = isActive;
    if (name !== undefined) template.name = name;
    if (description !== undefined) template.description = description;
    if (tagline !== undefined) template.tagline = tagline;
    await template.save();
    return ok(res, { template }, 'Template updated.');
  } catch (err) {
    next(err);
  }
}

export async function getAdminGenerations(req, res, next) {
  try {
    const { search, ...pagination } = parsePagination(req.query);
    const filter = searchFilter(search, ['username']);
    // optional filters for the log table: ?status=FAILED&preview=true
    if (GENERATION_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.preview === 'true' || req.query.preview === 'false') {
      filter.isPreview = req.query.preview === 'true';
    }
    const result = await paginate(Generation, {
      ...pagination,
      filter,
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
