import { Event } from '../models/index.js';

export const ANALYTICS_RANGES = [7, 30, 90];
const DAY_MS = 86400000;

export function parseRangeDays(raw) {
  const days = Number(raw);
  return ANALYTICS_RANGES.includes(days) ? days : 30;
}

/** UTC day key 'YYYY-MM-DD' - the same format $dateToString produces. */
function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/** Every day in [since, now] so the chart shows zero days instead of gaps. */
export function fillDailySeries(rows, since, now = new Date()) {
  const byDay = new Map(rows.map((r) => [r.date, r]));
  const series = [];
  for (let t = Date.parse(dayKey(since)); t <= now.getTime(); t += DAY_MS) {
    const date = dayKey(t);
    series.push(byDay.get(date) || { date, views: 0, downloads: 0, clicks: 0 });
  }
  return series;
}

/** Percentage change, null when there is nothing to compare against. */
export function percentChange(current, previous) {
  if (!previous) return current ? null : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * All creator analytics for one portfolio over the last `days` days, computed
 * inside MongoDB with a single $facet pipeline (one round-trip, no events
 * loaded into Node).
 */
export async function buildPortfolioAnalytics(portfolio, days = 30, now = new Date()) {
  const since = new Date(now.getTime() - days * DAY_MS);
  const previousSince = new Date(since.getTime() - days * DAY_MS);

  const [facets] = await Event.aggregate([
    { $match: { portfolioId: portfolio._id, at: { $gte: previousSince } } },
    { $addFields: { inRange: { $gte: ['$at', since] } } },
    {
      $facet: {
        totals: [
          { $match: { inRange: true } },
          { $group: { _id: '$type', count: { $sum: 1 } } },
        ],
        previousTotals: [
          { $match: { inRange: false } },
          { $group: { _id: '$type', count: { $sum: 1 } } },
        ],
        uniqueVisitors: [
          { $match: { inRange: true, type: 'VIEW' } },
          { $group: { _id: '$visitorHash' } },
          { $count: 'count' },
        ],
        daily: [
          { $match: { inRange: true } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$at' } },
              views: { $sum: { $cond: [{ $eq: ['$type', 'VIEW'] }, 1, 0] } },
              downloads: { $sum: { $cond: [{ $eq: ['$type', 'RESUME_DOWNLOAD'] }, 1, 0] } },
              clicks: { $sum: { $cond: [{ $eq: ['$type', 'PROJECT_CLICK'] }, 1, 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ],
        topProjects: [
          { $match: { inRange: true, type: 'PROJECT_CLICK', projectId: { $ne: null } } },
          { $group: { _id: '$projectId', clicks: { $sum: 1 } } },
          { $sort: { clicks: -1 } },
          { $limit: 6 },
        ],
        referrers: [
          { $match: { inRange: true, type: 'VIEW' } },
          { $group: { _id: { $ifNull: ['$referrer', 'direct'] }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ],
      },
    },
  ]);

  const count = (list, type) => list.find((t) => t._id === type)?.count || 0;
  const views = count(facets.totals, 'VIEW');
  const resumeDownloads = count(facets.totals, 'RESUME_DOWNLOAD');
  const projectClicks = count(facets.totals, 'PROJECT_CLICK');
  const titleById = new Map((portfolio.projects || []).map((p) => [String(p.id), p.title]));

  return {
    rangeDays: days,
    since: since.toISOString(),
    totals: {
      views,
      resumeDownloads,
      projectClicks,
      uniqueVisitors: facets.uniqueVisitors[0]?.count || 0,
      // share of views that led to a resume download
      downloadRate: views ? Math.round((resumeDownloads / views) * 1000) / 10 : 0,
    },
    change: {
      views: percentChange(views, count(facets.previousTotals, 'VIEW')),
      resumeDownloads: percentChange(resumeDownloads, count(facets.previousTotals, 'RESUME_DOWNLOAD')),
      projectClicks: percentChange(projectClicks, count(facets.previousTotals, 'PROJECT_CLICK')),
    },
    viewsSeries: fillDailySeries(
      facets.daily.map((d) => ({
        date: d._id,
        views: d.views,
        downloads: d.downloads,
        clicks: d.clicks,
      })),
      since,
      now
    ),
    topProjects: facets.topProjects.map((p) => ({
      projectId: p._id,
      title: titleById.get(String(p._id)) || p._id,
      clicks: p.clicks,
    })),
    referrers: facets.referrers.map((r) => ({ referrer: r._id, count: r.count })),
  };
}

/** Quote a CSV cell only when needed (commas, quotes, newlines). */
function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function analyticsToCsv(analytics) {
  const lines = [['date', 'views', 'resume_downloads', 'project_clicks'].join(',')];
  for (const day of analytics.viewsSeries) {
    lines.push([day.date, day.views, day.downloads, day.clicks].map(csvCell).join(','));
  }
  lines.push('');
  lines.push(['referrer', 'views'].join(','));
  for (const r of analytics.referrers) lines.push([r.referrer, r.count].map(csvCell).join(','));
  return lines.join('\n') + '\n';
}
