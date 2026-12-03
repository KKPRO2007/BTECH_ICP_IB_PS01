import { Portfolio } from '../models/index.js';
import {
  analyticsToCsv,
  buildPortfolioAnalytics,
  parseRangeDays,
} from '../services/analytics.service.js';
import { ok } from '../utils/errors.js';

const EMPTY = (days) => ({
  rangeDays: days,
  totals: { views: 0, resumeDownloads: 0, projectClicks: 0, uniqueVisitors: 0, downloadRate: 0 },
  change: { views: 0, resumeDownloads: 0, projectClicks: 0 },
  viewsSeries: [],
  topProjects: [],
  referrers: [],
});

function findOwnPortfolio(userId) {
  return Portfolio.findOne({ ownerId: userId }).select('projects slug').lean();
}

/** GET /portfolios/me/analytics?days=7|30|90 */
export async function getMyAnalytics(req, res, next) {
  try {
    const days = parseRangeDays(req.query.days);
    const portfolio = await findOwnPortfolio(req.user.id);
    if (!portfolio) return ok(res, EMPTY(days));
    return ok(res, await buildPortfolioAnalytics(portfolio, days));
  } catch (err) {
    next(err);
  }
}

/** GET /portfolios/me/analytics.csv?days=... - same data as a spreadsheet download. */
export async function downloadMyAnalyticsCsv(req, res, next) {
  try {
    const days = parseRangeDays(req.query.days);
    const portfolio = await findOwnPortfolio(req.user.id);
    const analytics = portfolio ? await buildPortfolioAnalytics(portfolio, days) : EMPTY(days);
    const name = `${portfolio?.slug || 'portfolio'}-analytics-${days}d.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(analyticsToCsv(analytics));
  } catch (err) {
    next(err);
  }
}
