/**
 * Pure deterministic repository ranking & README quality scoring (PS 01 Section 12).
 *
 * Formula:
 *   if (repo.fork || repo.archived || repo.size === 0) -> excluded
 *   score =
 *       30 * (Math.log10(stars + 1) / Math.log10(101))  // 0..30, saturates at 100 stars
 *     + 25 * recency(pushedAt)                           // 1.0 if < 30 days, linear to 0 at 2 years
 *     + 20 * readmeQuality                               // 0..1 (length, headings, images, setup section)
 *     + 15 * (repo.homepage ? 1 : 0)
 *     + 10 * (repo.topics.length > 0 ? 1 : 0)
 */

const TWO_YEARS_DAYS = 730;
const THIRTY_DAYS = 30;

/**
 * Compute recency score in [0, 1].
 * @param {string|Date} pushedAt
 * @param {Date} [now]
 */
export function computeRecency(pushedAt, now = new Date()) {
  if (!pushedAt) return 0;
  const pushedMs = new Date(pushedAt).getTime();
  if (Number.isNaN(pushedMs)) return 0;

  const days = Math.max(0, (now.getTime() - pushedMs) / 86400000);
  if (days <= THIRTY_DAYS) return 1;
  if (days >= TWO_YEARS_DAYS) return 0;
  return Number(
    ((TWO_YEARS_DAYS - days) / (TWO_YEARS_DAYS - THIRTY_DAYS)).toFixed(4)
  );
}

/**
 * Compute README quality heuristic in [0, 1] from cleaned README text.
 * Rewards substantive length, markdown headings, screenshots/images, and setup/usage sections.
 * @param {string} readmeText
 */
export function computeReadmeQuality(readmeText = '') {
  const text = String(readmeText || '').trim();
  if (!text) return 0;

  let quality = 0;

  // Length component (0..0.40)
  if (text.length >= 1500) quality += 0.4;
  else if (text.length >= 500) quality += 0.25;
  else if (text.length >= 120) quality += 0.1;

  // Headings component (0..0.20)
  const headingMatches = text.match(/^#{1,3}\s+.+/gm) || [];
  if (headingMatches.length >= 3) quality += 0.2;
  else if (headingMatches.length >= 1) quality += 0.1;

  // Media / diagram / image references (0..0.20)
  if (/!\[.*?\]\(.*?\)|<img\s+/i.test(text)) {
    quality += 0.2;
  }

  // Setup / installation / usage section (0..0.20)
  if (
    /(^|\n)#{1,4}\s*(install|installation|setup|getting started|usage|run locally)/i.test(
      text
    )
  ) {
    quality += 0.2;
  }

  return Number(Math.min(1, quality).toFixed(4));
}

export function isRepoExcluded(repo) {
  return Boolean(repo.fork || repo.isFork || repo.archived || !repo.size || repo.size === 0);
}

/**
 * Score a repository using the documented PS01 formula.
 * @param {object} repo
 * @param {number} [readmeQuality]
 * @param {Date} [now]
 */
export function scoreRepo(repo, readmeQuality = 0, now = new Date()) {
  if (isRepoExcluded(repo)) {
    return 0;
  }

  const stars = Math.max(0, Number(repo.stars ?? repo.stargazers_count ?? 0));
  const starScore = 30 * Math.min(1, Math.log10(stars + 1) / Math.log10(101));
  const recencyScore = 25 * computeRecency(repo.pushedAt ?? repo.pushed_at, now);
  const readmeScore = 20 * Math.max(0, Math.min(1, readmeQuality));
  const homepageScore = repo.homepage && String(repo.homepage).trim() ? 15 : 0;
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  const topicsScore = topics.length > 0 ? 10 : 0;

  return Math.round(
    starScore + recencyScore + readmeScore + homepageScore + topicsScore
  );
}

/**
 * Pre-score repos (cap at 300 most recently pushed) and return top N candidates for README fetching.
 * @param {Array<object>} repos
 * @param {number} [candidateLimit=12]
 * @param {Date} [now]
 */
export function selectTopCandidates(repos, candidateLimit = 12, now = new Date()) {
  const eligible = repos
    .filter((r) => !isRepoExcluded(r))
    .sort(
      (a, b) =>
        new Date(b.pushedAt || b.pushed_at || 0).getTime() -
        new Date(a.pushedAt || a.pushed_at || 0).getTime()
    )
    .slice(0, 300);

  return eligible
    .map((repo) => ({
      ...repo,
      preScore: scoreRepo(repo, 0, now),
    }))
    .sort((a, b) => {
      if (b.preScore !== a.preScore) return b.preScore - a.preScore;
      return (
        new Date(b.pushedAt || b.pushed_at || 0).getTime() -
        new Date(a.pushedAt || a.pushed_at || 0).getTime()
      );
    })
    .slice(0, candidateLimit);
}

/**
 * Final ranking once candidate READMEs are fetched; picks top 6 featured repos.
 * Ties broken by most recent pushedAt.
 * @param {Array<object>} repos
 * @param {number} [featuredCount=6]
 * @param {Date} [now]
 */
export function rankReposFinal(repos, featuredCount = 6, now = new Date()) {
  const scored = repos.map((repo) => {
    if (isRepoExcluded(repo)) {
      return { ...repo, excluded: true, score: 0 };
    }
    const rq =
      typeof repo.readmeQuality === 'number'
        ? repo.readmeQuality
        : computeReadmeQuality(repo.readmeExcerpt || '');
    return {
      ...repo,
      excluded: false,
      readmeQuality: rq,
      score: scoreRepo(repo, rq, now),
    };
  });

  const nonExcluded = scored
    .filter((r) => !r.excluded)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (
        new Date(b.pushedAt || b.pushed_at || 0).getTime() -
        new Date(a.pushedAt || a.pushed_at || 0).getTime()
      );
    });

  return {
    featured: nonExcluded.slice(0, featuredCount),
    allEligible: nonExcluded,
  };
}
