import { prisma } from '../config/db.js';
import { generateResumePdfBuffer } from '../services/pdf.service.js';
import { syncCreatorPortfolio } from '../services/sync.service.js';
import { decryptToken } from '../utils/crypto.js';
import { ApiError, ok } from '../utils/errors.js';

async function suggestAvailableSlugs(base) {
  const clean = base.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 22);
  const candidates = [
    `${clean}-dev`,
    `${clean}-io`,
    `${clean}-2026`,
    `${clean}-gh`,
    `${clean}-pro`,
  ];
  const existing = await prisma.portfolio.findMany({
    where: { slug: { in: candidates } },
    select: { slug: true },
  });
  const taken = new Set(existing.map((e) => e.slug));
  return candidates.filter((c) => !taken.has(c)).slice(0, 3);
}

export async function getMyPortfolio(req, res, next) {
  try {
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
      include: { snapshot: true },
    });

    const latestGeneration = await prisma.generation.findFirst({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });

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
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
      include: { snapshot: true },
    });
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio before creating a resume.');
    }
    if (portfolio.status === 'GENERATING') {
      throw new ApiError(409, 'PORTFOLIO_GENERATING', 'Your portfolio is still being generated. Try again shortly.');
    }

    const pdfBuffer = await generateResumePdfBuffer(portfolio);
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
    const conflict = await prisma.portfolio.findUnique({
      where: { slug: body.slug },
      select: { id: true },
    });
    if (conflict && conflict.id !== portfolio.id) {
      const suggestions = await suggestAvailableSlugs(body.slug);
      throw new ApiError(
        409,
        'SLUG_TAKEN',
        `Slug '${body.slug}' is already taken.`,
        suggestions.map((s) => ({ suggestion: s }))
      );
    }
  }

  return prisma.portfolio.update({
    where: { id: portfolio.id },
    data: {
      ...(body.slug !== undefined ? { slug: body.slug } : {}),
      ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
      ...(body.contactEmail !== undefined
        ? { contactEmail: body.contactEmail }
        : {}),
      ...(body.location !== undefined ? { location: body.location } : {}),
      ...(body.headline !== undefined ? { headline: body.headline } : {}),
      ...(body.bio !== undefined ? { bio: body.bio } : {}),
      ...(body.projects !== undefined ? { projects: body.projects } : {}),
      ...(body.sections !== undefined ? { sections: body.sections } : {}),
      ...(body.templateId !== undefined ? { templateId: body.templateId } : {}),
      ...(body.theme !== undefined ? { theme: body.theme } : {}),
    },
    include: { snapshot: true },
  });
}

export async function updateMyPortfolio(req, res, next) {
  try {
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
    });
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
    const portfolio = await prisma.portfolio.findUnique({ where: { id } });
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }
    if (portfolio.ownerId !== req.user.id) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'You do not own this portfolio.'
      );
    }

    const updated = await applyPortfolioPatch(portfolio, req.body);
    return ok(res, { portfolio: updated }, 'Portfolio updated.');
  } catch (err) {
    next(err);
  }
}

export async function syncMyPortfolio(req, res, next) {
  try {
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
    });
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio first.');
    }

    const userToken = req.user.githubToken
      ? decryptToken(req.user.githubToken)
      : '';

    const result = await syncCreatorPortfolio({
      portfolioId: portfolio.id,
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
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
    });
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

    const desiredSlug = req.body?.slug || portfolio.slug || portfolio.githubUsername;
    if (!desiredSlug || !/^[a-z0-9-]{3,30}$/.test(desiredSlug)) {
      throw new ApiError(
        400,
        'INVALID_SLUG',
        'Provide a valid slug (3-30 lowercase alphanumeric characters or hyphens).'
      );
    }

    const conflict = await prisma.portfolio.findUnique({
      where: { slug: desiredSlug },
      select: { id: true },
    });
    if (conflict && conflict.id !== portfolio.id) {
      const suggestions = await suggestAvailableSlugs(desiredSlug);
      throw new ApiError(
        409,
        'SLUG_TAKEN',
        `Slug '${desiredSlug}' is already taken.`,
        suggestions.map((s) => ({ suggestion: s }))
      );
    }

    const updated = await prisma.portfolio.update({
      where: { id: portfolio.id },
      data: {
        slug: desiredSlug,
        status: 'PUBLISHED',
      },
      include: { snapshot: true },
    });

    return ok(res, { portfolio: updated }, 'Portfolio published.');
  } catch (err) {
    next(err);
  }
}

export async function unpublishMyPortfolio(req, res, next) {
  try {
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
    });
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    const updated = await prisma.portfolio.update({
      where: { id: portfolio.id },
      data: {
        status: portfolio.status === 'TAKEN_DOWN' ? 'TAKEN_DOWN' : 'READY',
      },
      include: { snapshot: true },
    });

    return ok(res, { portfolio: updated }, 'Portfolio unpublished.');
  } catch (err) {
    next(err);
  }
}

export async function getMyAnalytics(req, res, next) {
  try {
    const portfolio = await prisma.portfolio.findUnique({
      where: { ownerId: req.user.id },
    });
    if (!portfolio) {
      return ok(res, {
        totals: { views: 0, resumeDownloads: 0, projectClicks: 0 },
        viewsSeries: [],
        topProjects: [],
        referrers: [],
      });
    }

    const since = new Date(Date.now() - 30 * 86400000);
    const events = await prisma.event.findMany({
      where: {
        portfolioId: portfolio.id,
        at: { gte: since },
      },
      orderBy: { at: 'asc' },
    });

    const dailyMap = new Map();
    const projectClickMap = new Map();
    const referrerMap = new Map();
    let views = 0;
    let resumeDownloads = 0;
    let projectClicks = 0;

    for (const ev of events) {
      const day = ev.at.toISOString().slice(0, 10);
      if (!dailyMap.has(day)) {
        dailyMap.set(day, { date: day, views: 0, downloads: 0, clicks: 0 });
      }
      const bucket = dailyMap.get(day);

      if (ev.type === 'VIEW') {
        views += 1;
        bucket.views += 1;
        const ref = ev.referrer || 'direct';
        referrerMap.set(ref, (referrerMap.get(ref) || 0) + 1);
      } else if (ev.type === 'RESUME_DOWNLOAD') {
        resumeDownloads += 1;
        bucket.downloads += 1;
      } else if (ev.type === 'PROJECT_CLICK') {
        projectClicks += 1;
        bucket.clicks += 1;
        if (ev.projectId) {
          projectClickMap.set(
            ev.projectId,
            (projectClickMap.get(ev.projectId) || 0) + 1
          );
        }
      }
    }

    const projectsById = new Map(
      (Array.isArray(portfolio.projects) ? portfolio.projects : []).map((p) => [
        p.id,
        p.title,
      ])
    );

    const topProjects = Array.from(projectClickMap.entries())
      .map(([projectId, clicks]) => ({
        projectId,
        title: projectsById.get(projectId) || projectId,
        clicks,
      }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 6);

    const referrers = Array.from(referrerMap.entries())
      .map(([referrer, count]) => ({ referrer, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return ok(res, {
      totals: { views, resumeDownloads, projectClicks },
      viewsSeries: Array.from(dailyMap.values()),
      topProjects,
      referrers,
    });
  } catch (err) {
    next(err);
  }
}
