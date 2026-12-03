import { Event, Portfolio, Template } from '../models/index.js';
import { generateResumePdfBuffer } from '../services/pdf.service.js';
import { hashVisitor } from '../utils/crypto.js';
import { ApiError, ok } from '../utils/errors.js';

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || '0.0.0.0';
}

function visitorHashFor(req) {
  return hashVisitor(getClientIp(req), req.headers['user-agent'] || '');
}

function cleanReferrer(raw) {
  try {
    return String(raw).startsWith('http')
      ? new URL(String(raw)).hostname
      : String(raw).slice(0, 80);
  } catch {
    return 'direct';
  }
}

/**
 * Only PUBLISHED portfolios are visible. Unpublished, taken-down and unknown
 * slugs all return the same 404 so a visitor cannot tell which slugs exist.
 */
async function findPublishedBySlug(slug, { withSnapshot = false } = {}) {
  const query = Portfolio.findOne({
    slug: String(slug || '').toLowerCase(),
    status: 'PUBLISHED',
  });
  if (withSnapshot) query.populate('snapshot');
  const portfolio = await query;
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
  }
  return portfolio;
}

export async function getPublicPortfolio(req, res, next) {
  try {
    const portfolio = await findPublishedBySlug(req.params.slug, {
      withSnapshot: true,
    });

    // Count a view once per visitor per UTC day (hash, never the raw IP)
    const visitorHash = visitorHashFor(req);
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const alreadyViewed = await Event.exists({
      portfolioId: portfolio._id,
      type: 'VIEW',
      visitorHash,
      at: { $gte: startOfDay },
    });

    if (!alreadyViewed) {
      await Event.create({
        portfolioId: portfolio._id,
        type: 'VIEW',
        referrer: cleanReferrer(req.headers.referer || req.query.ref || 'direct'),
        visitorHash,
      }).catch(() => {});
    }

    return ok(res, { portfolio });
  } catch (err) {
    next(err);
  }
}

export async function downloadPublicResumePdf(req, res, next) {
  try {
    const portfolio = await findPublishedBySlug(req.params.slug, {
      withSnapshot: true,
    });

    const pdfBuffer = await generateResumePdfBuffer(portfolio.toJSON(), { layout: req.query.layout });

    await Event.create({
      portfolioId: portfolio._id,
      type: 'RESUME_DOWNLOAD',
      referrer: 'resume.pdf',
      visitorHash: visitorHashFor(req),
    }).catch(() => {});

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${portfolio.slug}-resume.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

export async function recordPublicEvent(req, res, next) {
  try {
    const portfolio = await findPublishedBySlug(req.params.slug);
    const { type, projectId, referrer } = req.body;

    await Event.create({
      portfolioId: portfolio._id,
      type,
      projectId: projectId || null,
      referrer: referrer || 'portfolio',
      visitorHash: visitorHashFor(req),
    });

    return ok(res, { recorded: true }, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function listPublicSlugs(_req, res, next) {
  try {
    const items = await Portfolio.find({
      status: 'PUBLISHED',
      slug: { $type: 'string' },
    })
      .select('slug displayName headline templateId updatedAt')
      .sort({ updatedAt: -1 })
      .limit(200);
    return ok(res, { items });
  } catch (err) {
    next(err);
  }
}

export async function listTemplates(_req, res, next) {
  try {
    const items = await Template.find({ isActive: true }).sort({ key: 1 });
    return ok(res, { items });
  } catch (err) {
    next(err);
  }
}
