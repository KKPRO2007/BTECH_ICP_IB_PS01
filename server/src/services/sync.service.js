import { Portfolio, Snapshot } from '../models/index.js';
import { env } from '../config/env.js';
import { githubService } from './github.service.js';
import {
  computeReadmeQuality,
  rankReposFinal,
  selectTopCandidates,
} from './score.service.js';
import { aiService, cleanReadme } from './ai.service.js';
import { pinSnapshot } from './snapshot.service.js';
import { ApiError } from '../utils/errors.js';

const SYNC_COOLDOWN_MS = 10 * 60 * 1000;
// A lock older than this belongs to a crashed/timed-out serverless run.
const SYNC_LOCK_STALE_MS = 2 * 60 * 1000;

/**
 * Pure merge helper (unit-tested in sync.service.test.js):
 * - Keeps manual headline/bio if isEdited === true
 * - Keeps manual project descriptions if description.isEdited === true
 * - Marks deleted GitHub repos with isMissing = true (never silently deleted)
 * - Appends brand-new repos at bottom with visible = false unless they rank in top 6
 * - Preserves custom projects (isCustom === true)
 */
export function mergePortfolioWithRepos(
  portfolio,
  { profile, allScoredRepos, featuredIds, aiByRepoId, bioAi }
) {
  const existingProjects = Array.isArray(portfolio.projects)
    ? portfolio.projects
    : [];

  const freshByRepoId = new Map(allScoredRepos.map((r) => [r.id, r]));
  const seenRepoIds = new Set();

  const mergedExisting = existingProjects.map((proj) => {
    if (proj.isCustom || !proj.repoId) {
      return proj;
    }

    const fresh = freshByRepoId.get(proj.repoId);
    if (!fresh) {
      return {
        ...proj,
        isMissing: true,
      };
    }

    seenRepoIds.add(proj.repoId);
    const aiRes = aiByRepoId.get(proj.repoId);

    return {
      ...proj,
      title: fresh.name,
      liveUrl: fresh.homepage || proj.liveUrl || '',
      repoUrl: fresh.htmlUrl,
      language: fresh.language || '',
      stars: fresh.stars || 0,
      forks: fresh.forks || 0,
      score: fresh.score || 0,
      isMissing: false,
      description: proj.description?.isEdited
        ? proj.description
        : {
            value:
              aiRes?.description ||
              proj.description?.value ||
              fresh.description ||
              `${fresh.name} repository`,
            isEdited: false,
          },
      tags: proj.description?.isEdited
        ? proj.tags
        : aiRes?.tags || proj.tags || [],
    };
  });

  let nextOrder = mergedExisting.length;
  const newProjects = [];
  for (const repo of allScoredRepos) {
    if (seenRepoIds.has(repo.id)) continue;
    const isTopSix = featuredIds.has(repo.id);
    const aiRes = aiByRepoId.get(repo.id);

    newProjects.push({
      id: String(repo.id),
      repoId: repo.id,
      title: repo.name,
      description: {
        value:
          aiRes?.description ||
          repo.description ||
          `${repo.name} (${repo.language || 'Software'})`,
        isEdited: false,
      },
      tags:
        aiRes?.tags ||
        [repo.language, ...(repo.topics || [])].filter(Boolean).slice(0, 5),
      liveUrl: repo.homepage || '',
      repoUrl: repo.htmlUrl,
      image: '',
      language: repo.language || '',
      stars: repo.stars || 0,
      forks: repo.forks || 0,
      visible: isTopSix,
      order: nextOrder++,
      score: repo.score || 0,
      isCustom: false,
      isMissing: false,
      lowConfidence: Boolean(aiRes?.lowConfidence),
    });
  }

  return {
    headline: portfolio.headline?.isEdited
      ? portfolio.headline
      : { value: bioAi.headline, isEdited: false },
    bio: portfolio.bio?.isEdited
      ? portfolio.bio
      : { value: bioAi.bio, isEdited: false },
    displayName: profile?.name || portfolio.displayName,
    avatarUrl: profile?.avatarUrl || portfolio.avatarUrl,
    location: profile?.location || portfolio.location,
    projects: [...mergedExisting, ...newProjects],
  };
}

export async function syncCreatorPortfolio({
  portfolioId,
  userToken = '',
  bypassCooldown = false,
}) {
  const portfolio = await Portfolio.findById(portfolioId).populate('snapshot').lean();

  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found.');
  }
  if (!portfolio.githubUsername) {
    throw new ApiError(
      400,
      'GITHUB_USERNAME_MISSING',
      'Link and generate a GitHub username before syncing.'
    );
  }

  if (
    !bypassCooldown &&
    portfolio.lastSyncedAt &&
    Date.now() - new Date(portfolio.lastSyncedAt).getTime() < SYNC_COOLDOWN_MS
  ) {
    const minsLeft = Math.ceil(
      (SYNC_COOLDOWN_MS -
        (Date.now() - new Date(portfolio.lastSyncedAt).getTime())) /
        60000
    );
    throw new ApiError(
      429,
      'SYNC_COOLDOWN',
      `Sync cooldown active. Try again in ${minsLeft} min.`
    );
  }

  // Atomic lock: a single findOneAndUpdate both checks and takes the lock,
  // so two simultaneous Sync clicks cannot both get through.
  const staleBefore = new Date(Date.now() - SYNC_LOCK_STALE_MS);
  const locked = await Portfolio.findOneAndUpdate(
    {
      _id: portfolio._id,
      $or: [
        { syncInProgress: false },
        { syncLockedAt: null },
        { syncLockedAt: { $lt: staleBefore } },
      ],
    },
    { $set: { syncInProgress: true, syncLockedAt: new Date() } }
  );

  if (!locked) {
    throw new ApiError(
      409,
      'SYNC_IN_PROGRESS',
      'A sync is already in progress for this portfolio.'
    );
  }

  try {
    const username = portfolio.githubUsername.toLowerCase();
    const prevSnap = portfolio.snapshot;
    const prevEtags = prevSnap?.etags || {};

    let githubCalls = 0;
    let cacheHits = 0;

    // Conditional profile request with ETag
    const profileRes = await githubService.getProfile(username, {
      userToken,
      etag: prevEtags.profile || '',
    });
    githubCalls += profileRes.apiCalls;
    if (profileRes.notModified) cacheHits += 1;
    const profileData = profileRes.notModified
      ? prevSnap?.profile
      : profileRes.data;

    // Conditional repos request with ETag
    const reposRes = await githubService.listRepos(username, {
      userToken,
      etag: prevEtags.repos || '',
    });
    githubCalls += reposRes.apiCalls;
    if (reposRes.notModified) cacheHits += 1;
    const rawRepos = reposRes.notModified ? prevSnap?.repos || [] : reposRes.data;

    const candidates = selectTopCandidates(rawRepos, 12);
    const prevRepoMap = new Map(
      (Array.isArray(prevSnap?.repos) ? prevSnap.repos : []).map((r) => [
        r.id,
        r,
      ])
    );
    const prevReadmeEtags = prevEtags.readmes || {};
    const nextReadmeEtags = { ...prevReadmeEtags };
    const candidateExtras = new Map();

    await Promise.all(
      candidates.map(async (repo) => {
        const res = await githubService.getReadme(username, repo.name, {
          userToken,
          etag: prevReadmeEtags[repo.name] || '',
        });
        githubCalls += res.apiCalls;
        if (res.notModified) {
          cacheHits += 1;
          const prevRepo = prevRepoMap.get(repo.id);
          candidateExtras.set(repo.id, {
            readmeExcerpt: prevRepo?.readmeExcerpt || '',
            readmeQuality: prevRepo?.readmeQuality || 0,
            etag: prevRepo?.etag || '',
          });
        } else {
          if (res.etag) nextReadmeEtags[repo.name] = res.etag;
          const cleaned = cleanReadme(res.data || '');
          candidateExtras.set(repo.id, {
            readmeExcerpt: cleaned,
            readmeQuality: computeReadmeQuality(cleaned),
            etag: res.etag || '',
          });
        }
      })
    );

    const enrichedRepos = rawRepos.map((r) => {
      const extra = candidateExtras.get(r.id);
      return extra ? { ...r, ...extra } : { ...r, readmeExcerpt: '', readmeQuality: 0 };
    });

    const ranked = rankReposFinal(enrichedRepos, 6);
    const featuredIds = new Set(ranked.featured.map((r) => r.id));

    const contribRes = await githubService.getContributions(username, {
      userToken,
    });
    githubCalls += contribRes.apiCalls;

    const newSnapshot = await Snapshot.create({
      githubUsername: username,
      profile: profileData,
      repos: enrichedRepos,
      languages: githubService.aggregateLanguages(enrichedRepos),
      contributions: contribRes.data,
      etags: {
        profile: profileRes.etag || prevEtags.profile || '',
        repos: reposRes.etag || prevEtags.repos || '',
        readmes: nextReadmeEtags,
      },
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + env.snapshotTtlHours * 60 * 60 * 1000),
    });

    // Only invoke AI for newly discovered repos or unedited featured ones
    const existingByRepoId = new Map(
      (Array.isArray(portfolio.projects) ? portfolio.projects : [])
        .filter((p) => p.repoId)
        .map((p) => [p.repoId, p])
    );

    const aiByRepoId = new Map();
    for (const repo of ranked.featured) {
      const prev = existingByRepoId.get(repo.id);
      if (prev && prev.description?.isEdited) continue;
      if (prev && prev.description?.value && !reposRes.notModified) {
        aiByRepoId.set(repo.id, {
          description: prev.description.value,
          tags: prev.tags,
          lowConfidence: prev.lowConfidence,
        });
        continue;
      }
      const aiRes = await aiService.describeProject(repo, repo.readmeExcerpt);
      aiByRepoId.set(repo.id, aiRes);
    }

    const bioAi =
      portfolio.headline?.isEdited && portfolio.bio?.isEdited
        ? {
            headline: portfolio.headline.value,
            bio: portfolio.bio.value,
          }
        : await aiService.writeBio(profileData, ranked.featured);

    const merged = mergePortfolioWithRepos(portfolio, {
      profile: profileData,
      allScoredRepos: ranked.allEligible,
      featuredIds,
      aiByRepoId,
      bioAi,
    });

    const updated = await Portfolio.findByIdAndUpdate(
      portfolio._id,
      {
        $set: {
          ...merged,
          snapshotId: newSnapshot._id,
          lastSyncedAt: new Date(),
          syncInProgress: false,
          syncLockedAt: null,
        },
      },
      { new: true, runValidators: true }
    ).populate('snapshot');

    await pinSnapshot(newSnapshot._id, portfolio.snapshotId);

    return {
      portfolio: updated,
      stats: { githubCalls, cacheHits },
    };
  } finally {
    // Always release the lock, even if GitHub or the AI call threw
    await Portfolio.updateOne(
      { _id: portfolio._id },
      { $set: { syncInProgress: false, syncLockedAt: null } }
    ).catch(() => {});
  }
}
