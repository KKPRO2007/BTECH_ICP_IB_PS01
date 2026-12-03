import { prisma } from '../config/db.js';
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

export async function getPublicPortfolio(req, res, next) {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    const portfolio = await prisma.portfolio.findUnique({
      where: { slug },
      include: { snapshot: true },
    });

    // Return 404 (not 403) when unpublished or taken down so existence is not leaked
    if (!portfolio || portfolio.status !== 'PUBLISHED') {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    // Deduplicated daily view tracking
    const visitorHash = hashVisitor(
      getClientIp(req),
      req.headers['user-agent'] || ''
    );
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const alreadyViewed = await prisma.event.findFirst({
      where: {
        portfolioId: portfolio.id,
        type: 'VIEW',
        visitorHash,
        at: { gte: startOfDay },
      },
      select: { id: true },
    });

    if (!alreadyViewed) {
      const refHeader = req.headers.referer || req.query.ref || 'direct';
      let cleanRef = 'direct';
      try {
        cleanRef =
          String(refHeader).startsWith('http')
            ? new URL(String(refHeader)).hostname
            : String(refHeader).slice(0, 80);
      } catch {
        cleanRef = 'direct';
      }

      await prisma.event
        .create({
          data: {
            portfolioId: portfolio.id,
            type: 'VIEW',
            referrer: cleanRef,
            visitorHash,
          },
        })
        .catch(() => {});
    }

    return ok(res, { portfolio });
  } catch (err) {
    next(err);
  }
}

export async function downloadPublicResumePdf(req, res, next) {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    const portfolio = await prisma.portfolio.findUnique({
      where: { slug },
      include: { snapshot: true },
    });

    if (!portfolio || portfolio.status !== 'PUBLISHED') {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    const pdfBuffer = await generateResumePdfBuffer(portfolio);

    const visitorHash = hashVisitor(
      getClientIp(req),
      req.headers['user-agent'] || ''
    );
    await prisma.event
      .create({
        data: {
          portfolioId: portfolio.id,
          type: 'RESUME_DOWNLOAD',
          referrer: 'resume.pdf',
          visitorHash,
        },
      })
      .catch(() => {});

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
    const slug = String(req.params.slug || '').toLowerCase();
    const portfolio = await prisma.portfolio.findUnique({
      where: { slug },
      select: { id: true, status: true },
    });

    if (!portfolio || portfolio.status !== 'PUBLISHED') {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
    }

    const { type, projectId, referrer } = req.body;
    const visitorHash = hashVisitor(
      getClientIp(req),
      req.headers['user-agent'] || ''
    );

    await prisma.event.create({
      data: {
        portfolioId: portfolio.id,
        type,
        projectId: projectId || null,
        referrer: referrer || 'portfolio',
        visitorHash,
      },
    });

    return ok(res, { recorded: true }, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function listPublicSlugs(_req, res, next) {
  try {
    const items = await prisma.portfolio.findMany({
      where: { status: 'PUBLISHED', slug: { not: null } },
      select: {
        slug: true,
        displayName: true,
        headline: true,
        templateId: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return ok(res, { items });
  } catch (err) {
    next(err);
  }
}

export async function listTemplates(_req, res, next) {
  try {
    const items = await prisma.template.findMany({
      where: { isActive: true },
      orderBy: { key: 'asc' },
    });
    return ok(res, { items });
  } catch (err) {
    next(err);
  }
}
