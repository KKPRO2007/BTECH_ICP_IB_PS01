import { prisma } from '../config/db.js';
import { ApiError, ok } from '../utils/errors.js';

function parsePagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, skip: (page - 1) * limit, search };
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
      prisma.user.count(),
      prisma.portfolio.count(),
      prisma.portfolio.count({ where: { status: 'PUBLISHED' } }),
      prisma.generation.count(),
      prisma.generation.aggregate({
        _sum: { githubCalls: true, cacheHits: true, aiTokens: true },
      }),
      prisma.apiQuota.findFirst({ orderBy: { sampledAt: 'desc' } }),
    ]);

    return ok(res, {
      totalUsers,
      totalPortfolios,
      publishedPortfolios,
      totalGenerations,
      totalGithubCalls: totalsAgg._sum.githubCalls || 0,
      totalCacheHits: totalsAgg._sum.cacheHits || 0,
      totalAiTokens: totalsAgg._sum.aiTokens || 0,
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
    const items = await prisma.apiQuota.findMany({
      orderBy: { sampledAt: 'desc' },
      take: 40,
    });
    return ok(res, { items: items.reverse() });
  } catch (err) {
    next(err);
  }
}

export async function getAdminGenerations(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const where = search
      ? { username: { contains: search, mode: 'insensitive' } }
      : {};

    const [items, total] = await Promise.all([
      prisma.generation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { name: true, email: true } },
        },
      }),
      prisma.generation.count({ where }),
    ]);

    return ok(res, {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminPortfolios(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const where = search
      ? {
          OR: [
            { slug: { contains: search, mode: 'insensitive' } },
            { githubUsername: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.portfolio.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        include: {
          owner: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.portfolio.count({ where }),
    ]);

    return ok(res, {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminUsers(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
            { githubUsername: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          githubUsername: true,
          isActive: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    return ok(res, {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function takedownOrRestorePortfolio(req, res, next) {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;

    const existing = await prisma.portfolio.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    if (action === 'TAKEDOWN' && (!reason || reason.trim().length < 3)) {
      throw new ApiError(
        400,
        'REASON_REQUIRED',
        'A takedown reason (at least 3 characters) is required.'
      );
    }

    const updated = await prisma.portfolio.update({
      where: { id },
      data:
        action === 'TAKEDOWN'
          ? { status: 'TAKEN_DOWN', takedownReason: reason.trim() }
          : { status: 'READY', takedownReason: '' },
    });

    return ok(
      res,
      { portfolio: updated },
      action === 'TAKEDOWN' ? 'Portfolio taken down.' : 'Portfolio restored.'
    );
  } catch (err) {
    next(err);
  }
}
