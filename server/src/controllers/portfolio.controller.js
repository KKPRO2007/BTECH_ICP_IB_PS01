import mongoose from 'mongoose';
import { Event, Generation, Portfolio, SLUG_PATTERN } from '../models/index.js';
import { generateResumePdfBuffer } from '../services/pdf.service.js';
import { syncCreatorPortfolio } from '../services/sync.service.js';
import { decryptToken } from '../utils/crypto.js';
import { ApiError, ok } from '../utils/errors.js';

const EDITABLE_FIELDS = [
  'slug',
  'displayName',
  'contactEmail',
  'location',
  'headline',
  'bio',
  'projects',
  'sections',
  'templateId',
  'theme',
];

function findOwnPortfolio(userId) {
  return Portfolio.findOne({ ownerId: userId });
}

async function suggestAvailableSlugs(base) {
  const clean = base.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 22);
  const candidates = [
    `${clean}-dev`,
    `${clean}-io`,
    `${clean}-2026`,
    `${clean}-gh`,
    `${clean}-pro`,
  ];
  const existing = await Portfolio.find({ slug: { $in: candidates } })
    .select('slug')
    .lean();
  const taken = new Set(existing.map((e) => e.slug));
  return candidates.filter((c) => !taken.has(c)).slice(0, 3);
}

/** 409 SLUG_TAKEN with 3 free suggestions if another portfolio already owns the slug. */
async function assertSlugAvailable(slug, portfolioId) {
  const conflict = await Portfolio.findOne({
    slug,
    _id: { $ne: portfolioId },
  })
    .select('_id')
    .lean();
  if (conflict) {
    const suggestions = await suggestAvailableSlugs(slug);
    throw new ApiError(
      409,
      'SLUG_TAKEN',
      `Slug '${slug}' is already taken.`,
      suggestions.map((s) => ({ suggestion: s }))
    );
  }
}

export async function getMyPortfolio(req, res, next) {
  try {
    const [portfolio, latestGeneration] = await Promise.all([
      findOwnPortfolio(req.user.id).populate('snapshot'),
      Generation.findOne({ userId: req.user.id }).sort({ createdAt: -1 }),
    ]);

    return ok(res, {
      portfolio: portfolio || null,
      latestGeneration: latestGeneration || null,
    });
  } catch (err) {
    next(err);
  }
}

/** Generates a private draft resume; it never records public visitor analytics. */
export async function downloadMyResumePdf(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id).populate('snapshot');
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio before creating a resume.');
    }
    if (portfolio.status === 'GENERATING') {
      throw new ApiError(409, 'PORTFOLIO_GENERATING', 'Your portfolio is still being generated. Try again shortly.');
    }

    const pdfBuffer = await generateResumePdfBuffer(portfolio.toJSON());
    const baseName = String(portfolio.slug || portfolio.githubUsername || 'gitfolio-resume')
      .replace(/[^a-z0-9-]/gi, '-')
      .replace(/^-+|-+$/g, '') || 'gitfolio-resume';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}-resume.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

async function applyPortfolioPatch(portfolio, body) {
  if (body.slug && body.slug !== portfolio.slug) {
    await assertSlugAvailable(body.slug, portfolio._id);
  }

  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) portfolio.set(field, body[field]);
  }
  await portfolio.save();
  await portfolio.populate('snapshot');
  return portfolio;
}

export async function updateMyPortfolio(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id);
    if (!portfolio) {
      throw new ApiError(
        404,
        'PORTFOLIO_NOT_FOUND',
        'Generate a portfolio first before editing.'
      );
    }

    const updated = await applyPortfolioPatch(portfolio, req.body);
    return ok(res, { portfolio: updated }, 'Portfolio updated.');
  } catch (err) {
    next(err);
  }
}

/**
 * Explicit :id endpoint verifying strict server-side ownership (PS01 Section 5).
 * Calling PATCH /api/v1/portfolios/:id with another creator's token MUST return 403.
 */
export async function updatePortfolioById(req, res, next) {
  try {
    const { id } = req.params;
    const portfolio = mongoose.isValidObjectId(id)
      ? await Portfolio.findById(id)
      : null;
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }
    // ownerId is an ObjectId, req.user.id a string -> compare as strings
    if (String(portfolio.ownerId) !== String(req.user.id)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not own this portfolio.');
    }

    const updated = await applyPortfolioPatch(portfolio, req.body);
    return ok(res, { portfolio: updated }, 'Portfolio updated.');
  } catch (err) {
    next(err);
  }
}

export async function syncMyPortfolio(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id).select('_id').lean();
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio first.');
    }

    const userToken = req.user.githubToken
      ? decryptToken(req.user.githubToken)
      : '';

    const result = await syncCreatorPortfolio({
      portfolioId: portfolio._id,
      userToken,
      bypassCooldown: req.user.role === 'ADMIN',
    });

    return ok(res, result, 'Portfolio synced with GitHub.');
  } catch (err) {
    next(err);
  }
}

export async function publishMyPortfolio(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id);
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio first.');
    }
    if (portfolio.status === 'TAKEN_DOWN') {
      throw new ApiError(
        403,
        'PORTFOLIO_TAKEN_DOWN',
        `This portfolio was taken down by an admin: ${portfolio.takedownReason}`
      );
    }
    if (portfolio.status === 'GENERATING') {
      throw new ApiError(409, 'PORTFOLIO_GENERATING', 'Wait for generation to finish before publishing.');
    }

    const desiredSlug = req.body?.slug || portfolio.slug || portfolio.githubUsername;
    if (!desiredSlug || !SLUG_PATTERN.test(desiredSlug)) {
      throw new ApiError(
        400,
        'INVALID_SLUG',
        'Provide a valid slug (3-30 lowercase alphanumeric characters or hyphens).'
      );
    }
    await assertSlugAvailable(desiredSlug, portfolio._id);

    portfolio.slug = desiredSlug;
    portfolio.status = 'PUBLISHED';
    await portfolio.save();
    await portfolio.populate('snapshot');

    return ok(res, { portfolio }, 'Portfolio published.');
  } catch (err) {
    next(err);
  }
}

export async function unpublishMyPortfolio(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id);
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    if (portfolio.status !== 'TAKEN_DOWN') {
      portfolio.status = 'READY';
      await portfolio.save();
    }
    await portfolio.populate('snapshot');

    return ok(res, { portfolio }, 'Portfolio unpublished.');
  } catch (err) {
    next(err);
  }
}

/**
 * Last-30-days analytics. Counting is done inside MongoDB with an aggregation
 * pipeline instead of loading every event into Node.
 */
export async function getMyAnalytics(req, res, next) {
  try {
    const portfolio = await findOwnPortfolio(req.user.id).select('projects').lean();
    if (!portfolio) {
      return ok(res, {
        totals: { views: 0, resumeDownloads: 0, projectClicks: 0 },
        viewsSeries: [],
        topProjects: [],
        referrers: [],
      });
    }

    const since = new Date(Date.now() - 30 * 86400000);
    const match = { portfolioId: portfolio._id, at: { $gte: since } };

    const [facets] = await Event.aggregate([
      { $match: match },
      {
        $facet: {
          totals: [{ $group: { _id: '$type', count: { $sum: 1 } } }],
          daily: [
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$at' } },
                views: { $sum: { $cond: [{ $eq: ['$type', 'VIEW'] }, 1, 0] } },
                downloads: {
                  $sum: { $cond: [{ $eq: ['$type', 'RESUME_DOWNLOAD'] }, 1, 0] },
                },
                clicks: {
                  $sum: { $cond: [{ $eq: ['$type', 'PROJECT_CLICK'] }, 1, 0] },
                },
              },
            },
            { $sort: { _id: 1 } },
          ],
          topProjects: [
            { $match: { type: 'PROJECT_CLICK', projectId: { $ne: null } } },
            { $group: { _id: '$projectId', clicks: { $sum: 1 } } },
            { $sort: { clicks: -1 } },
            { $limit: 6 },
          ],
          referrers: [
            { $match: { type: 'VIEW' } },
            { $group: { _id: { $ifNull: ['$referrer', 'direct'] }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 8 },
          ],
        },
      },
    ]);

    const totalsByType = Object.fromEntries(
      facets.totals.map((t) => [t._id, t.count])
    );
    const titleById = new Map(
      (portfolio.projects || []).map((p) => [String(p.id), p.title])
    );

    return ok(res, {
      totals: {
        views: totalsByType.VIEW || 0,
        resumeDownloads: totalsByType.RESUME_DOWNLOAD || 0,
        projectClicks: totalsByType.PROJECT_CLICK || 0,
      },
      viewsSeries: facets.daily.map((d) => ({
        date: d._id,
        views: d.views,
        downloads: d.downloads,
        clicks: d.clicks,
      })),
      topProjects: facets.topProjects.map((p) => ({
        projectId: p._id,
        title: titleById.get(String(p._id)) || p._id,
        clicks: p.clicks,
      })),
      referrers: facets.referrers.map((r) => ({
        referrer: r._id,
        count: r.count,
      })),
    });
  } catch (err) {
    next(err);
  }
}
