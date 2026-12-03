import { Generation, Portfolio, Snapshot, User } from '../models/index.js';
import { env } from '../config/env.js';
import { githubService } from './github.service.js';
import {
  computeReadmeQuality,
  rankReposFinal,
  selectTopCandidates,
} from './score.service.js';
import { aiService, cleanReadme } from './ai.service.js';
import { pinSnapshot } from './snapshot.service.js';
import { jobBus } from '../utils/sse.js';
import { ApiError } from '../utils/errors.js';

function createInitialSteps() {
  return [
    { step: 'FETCH_PROFILE', status: 'pending', ms: 0 },
    { step: 'FETCH_REPOS', status: 'pending', ms: 0 },
    { step: 'SCORE_REPOS', status: 'pending', ms: 0 },
    { step: 'FETCH_READMES', status: 'pending', ms: 0 },
    { step: 'AI_DESCRIBE', status: 'pending', ms: 0 },
    { step: 'BUILD_PORTFOLIO', status: 'pending', ms: 0 },
  ];
}

function buildUniqueSlugCandidate(username) {
  const clean = String(username || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return clean.length >= 3 ? clean : `dev-${clean || 'user'}`;
}

export async function resolveAvailableSlug(baseUsername, excludePortfolioId = null) {
  const base = buildUniqueSlugCandidate(baseUsername);
  const candidates = [
    base,
    `${base}-dev`.slice(0, 30),
    `${base}-gh`.slice(0, 30),
    `${base}-${Math.floor(100 + Math.random() * 899)}`.slice(0, 30),
  ];

  for (const candidate of candidates) {
    const existing = await Portfolio.findOne({ slug: candidate }).select('_id').lean();
    if (!existing || String(existing._id) === String(excludePortfolioId)) {
      return candidate;
    }
  }
  return `${base.slice(0, 20)}-${Date.now().toString().slice(-6)}`;
}

async function fetchOrReuseSnapshot({
  username,
  userToken,
  onStep,
}) {
  const normalized = username.toLowerCase().trim();
  let githubCalls = 0;
  let cacheHits = 0;

  // Check valid TTL snapshot first -> 0 GitHub calls on repeat!
  const cached = await Snapshot.findOne({
    githubUsername: normalized,
    expiresAt: { $gt: new Date() },
  })
    .sort({ fetchedAt: -1 })
    .lean(); // plain objects: the scoring code spreads repos ({ ...repo })

  if (cached) {
    cacheHits += 1;
    await onStep('FETCH_PROFILE', 'done', 5, { cacheHit: true, apiCalls: 0 });
    await onStep('FETCH_REPOS', 'done', 5, {
      count: Array.isArray(cached.repos) ? cached.repos.length : 0,
      cacheHit: true,
      apiCalls: 0,
    });
    const ranked = rankReposFinal(Array.isArray(cached.repos) ? cached.repos : []);
    await onStep('SCORE_REPOS', 'done', 4, {
      featured: ranked.featured.length,
      cacheHit: true,
    });
    await onStep('FETCH_READMES', 'done', 4, {
      count: 0,
      cacheHit: true,
      apiCalls: 0,
    });
    return {
      snapshot: cached,
      featuredRepos: ranked.featured,
      allScoredRepos: ranked.allEligible,
      githubCalls,
      cacheHits,
    };
  }

  // Step 1: Fetch Profile
  const tProfile = Date.now();
  await onStep('FETCH_PROFILE', 'running', 0);
  let profileRes;
  try {
    profileRes = await githubService.getProfile(normalized, { userToken });
    githubCalls += profileRes.apiCalls;
  } catch (err) {
    // Graceful stale cache fallback if GitHub is rate limited
    if (err?.code === 'GITHUB_RATE_LIMITED') {
      const stale = await Snapshot.findOne({ githubUsername: normalized })
        .sort({ fetchedAt: -1 })
        .lean();
      if (stale) {
        cacheHits += 1;
        await onStep('FETCH_PROFILE', 'done', Date.now() - tProfile, {
          staleFallback: true,
        });
        await onStep('FETCH_REPOS', 'done', 5, { staleFallback: true });
        const ranked = rankReposFinal(Array.isArray(stale.repos) ? stale.repos : []);
        await onStep('SCORE_REPOS', 'done', 5, { featured: ranked.featured.length });
        await onStep('FETCH_READMES', 'done', 5, { staleFallback: true });
        return {
          snapshot: stale,
          featuredRepos: ranked.featured,
          allScoredRepos: ranked.allEligible,
          githubCalls,
          cacheHits,
        };
      }
    }
    throw err;
  }
  await onStep('FETCH_PROFILE', 'done', Date.now() - tProfile, {
    apiCalls: profileRes.apiCalls,
  });

  // Step 2: Fetch paginated repos (100/page, cap 300)
  const tRepos = Date.now();
  await onStep('FETCH_REPOS', 'running', 0);
  const reposRes = await githubService.listRepos(normalized, { userToken });
  githubCalls += reposRes.apiCalls;
  const rawRepos = reposRes.data || [];
  await onStep('FETCH_REPOS', 'done', Date.now() - tRepos, {
    count: rawRepos.length,
    apiCalls: reposRes.apiCalls,
  });

  // Step 3: Pre-score & select top 12 candidates for README fetching
  const tScore = Date.now();
  await onStep('SCORE_REPOS', 'running', 0);
  const candidates = selectTopCandidates(rawRepos, 12);
  await onStep('SCORE_REPOS', 'done', Date.now() - tScore, {
    candidates: candidates.length,
  });

  // Step 4: Fetch READMEs ONLY for top ~12 candidates + contributions GraphQL
  const tReadmes = Date.now();
  await onStep('FETCH_READMES', 'running', 0, { total: candidates.length });
  const readmeEtags = {};
  const candidateMap = new Map();

  const readmeResults = await Promise.all(
    candidates.map(async (repo) => {
      const res = await githubService.getReadme(
        profileRes.data.login || normalized,
        repo.name,
        { userToken }
      );
      return { repoId: repo.id, repoName: repo.name, res };
    })
  );

  for (const item of readmeResults) {
    githubCalls += item.res.apiCalls;
    if (item.res.etag) readmeEtags[item.repoName] = item.res.etag;
    const cleaned = cleanReadme(item.res.data || '');
    candidateMap.set(item.repoId, {
      readmeExcerpt: cleaned,
      readmeQuality: computeReadmeQuality(cleaned),
      etag: item.res.etag || '',
    });
  }

  const contribRes = await githubService.getContributions(
    profileRes.data.login || normalized,
    { userToken }
  );
  githubCalls += contribRes.apiCalls;

  const enrichedRepos = rawRepos.map((repo) => {
    const extra = candidateMap.get(repo.id);
    if (!extra) return { ...repo, readmeExcerpt: '', readmeQuality: 0 };
    return { ...repo, ...extra };
  });

  const rankedFinal = rankReposFinal(enrichedRepos, 6);
  const scoredById = new Map(
    rankedFinal.allEligible.map((r) => [r.id, r.score])
  );
  const finalReposForSnapshot = enrichedRepos.map((r) => ({
    ...r,
    score: scoredById.get(r.id) ?? 0,
  }));

  await onStep('FETCH_READMES', 'done', Date.now() - tReadmes, {
    count: candidates.length,
    apiCalls: readmeResults.reduce((acc, r) => acc + r.res.apiCalls, 0),
  });

  const languages = githubService.aggregateLanguages(finalReposForSnapshot);
  const expiresAt = new Date(
    Date.now() + env.snapshotTtlHours * 60 * 60 * 1000
  );

  const snapshot = await Snapshot.create({
    githubUsername: normalized,
    profile: profileRes.data,
    repos: finalReposForSnapshot,
    languages,
    contributions: contribRes.data,
    etags: {
      profile: profileRes.etag || '',
      repos: reposRes.etag || '',
      readmes: readmeEtags,
    },
    fetchedAt: new Date(),
    expiresAt,
  });

  return {
    snapshot,
    featuredRepos: rankedFinal.featured,
    allScoredRepos: rankedFinal.allEligible,
    githubCalls,
    cacheHits,
  };
}

/**
 * Start a Creator generation job and persist progress in MongoDB + SSE bus.
 */
export async function createGenerationJob({ userId, username, userToken = '' }) {
  const normalized = username.toLowerCase().trim();

  // Atomic claim: flip the portfolio to GENERATING only if it is not already.
  // Two parallel requests cannot both pass, unlike a read-then-write check.
  const existingPortfolio = await Portfolio.findOne({ ownerId: userId }).select('_id').lean();
  // findOneAndUpdate returns the document *before* the update, so we learn the
  // status it had before GENERATING - needed to keep a published site live.
  let previousStatus = null;
  if (existingPortfolio) {
    const claimed = await Portfolio.findOneAndUpdate(
      { _id: existingPortfolio._id, status: { $ne: 'GENERATING' } },
      { $set: { status: 'GENERATING', failureReason: '' } }
    );
    if (!claimed) {
      throw new ApiError(
        409,
        'GENERATION_IN_PROGRESS',
        'A portfolio generation is already running for your account.'
      );
    }
    previousStatus = claimed.status;
  }

  const job = await Generation.create({
    userId,
    username: normalized,
    isPreview: false,
    status: 'RUNNING',
    steps: createInitialSteps(),
    startedAt: new Date(),
  });

  const runner = () =>
    executeGenerationJob({
      jobId: String(job.id),
      userId,
      username: normalized,
      userToken,
      previousStatus,
    });

  // On Vercel serverless, complete before returning so SSE stream reads persisted steps immediately.
  if (env.isVercel) {
    await runner();
  } else {
    setImmediate(runner);
  }

  return job;
}

export async function executeGenerationJob({
  jobId,
  userId,
  username,
  userToken = '',
  previousStatus = null,
}) {
  const wasPublished = previousStatus === 'PUBLISHED';
  const stepsState = createInitialSteps();
  let aiTokens = 0;

  const emitStep = async (stepName, status, ms = 0, meta = {}) => {
    const idx = stepsState.findIndex((s) => s.step === stepName);
    if (idx !== -1) {
      stepsState[idx] = { step: stepName, status, ms, meta };
    }
    jobBus.emitJobEvent(jobId, 'step', {
      step: stepName,
      status,
      ms,
      ...meta,
    });
    // Persist every step so the SSE endpoint can replay progress from MongoDB
    // even if this serverless instance is not the one serving the stream.
    await Generation.updateOne({ _id: jobId }, { $set: { steps: stepsState } }).catch(
      () => {}
    );
  };

  try {
    const {
      snapshot,
      featuredRepos,
      allScoredRepos,
      githubCalls,
      cacheHits,
    } = await fetchOrReuseSnapshot({
      username,
      userToken,
      onStep: emitStep,
    });

    // Step 5: AI describe featured projects + bio
    const tAi = Date.now();
    await emitStep('AI_DESCRIBE', 'running', 0, {
      done: 0,
      total: featuredRepos.length,
    });

    let aiPendingRetry = false;
    const featuredIds = new Set(featuredRepos.map((r) => r.id));
    const aiResults = new Map();

    for (let i = 0; i < featuredRepos.length; i++) {
      const repo = featuredRepos[i];
      const aiRes = await aiService.describeProject(repo, repo.readmeExcerpt);
      aiTokens += aiRes.tokens;
      if (aiRes.usedFallback) aiPendingRetry = true;
      aiResults.set(repo.id, aiRes);

      jobBus.emitJobEvent(jobId, 'step', {
        step: 'AI_DESCRIBE',
        status: 'running',
        done: i + 1,
        total: featuredRepos.length,
      });
    }

    const bioAi = await aiService.writeBio(snapshot.profile, featuredRepos);
    aiTokens += bioAi.tokens;
    if (bioAi.usedFallback) aiPendingRetry = true;

    await emitStep('AI_DESCRIBE', 'done', Date.now() - tAi, {
      done: featuredRepos.length,
      total: featuredRepos.length,
    });

    // Step 6: Build & save portfolio
    const tBuild = Date.now();
    await emitStep('BUILD_PORTFOLIO', 'running', 0);

    const projectsPayload = allScoredRepos.map((repo, idx) => {
      const isFeatured = featuredIds.has(repo.id);
      const aiData = aiResults.get(repo.id);
      return {
        id: String(repo.id),
        repoId: repo.id,
        title: repo.name,
        description: {
          value:
            aiData?.description ||
            repo.description ||
            `${repo.name} (${repo.language || 'Software'})`,
          isEdited: false,
        },
        tags:
          aiData?.tags ||
          [repo.language, ...(repo.topics || [])].filter(Boolean).slice(0, 5),
        liveUrl: repo.homepage || '',
        repoUrl: repo.htmlUrl,
        image: '',
        language: repo.language || '',
        stars: repo.stars || 0,
        forks: repo.forks || 0,
        visible: isFeatured,
        order: idx,
        score: repo.score || 0,
        isCustom: false,
        isMissing: false,
        lowConfidence: Boolean(aiData?.lowConfidence),
      };
    });

    const user = await User.findById(userId);
    const existingPortfolio = await Portfolio.findOne({ ownerId: userId });
    const previousSnapshotId = existingPortfolio?.snapshotId || null;

    const slug =
      existingPortfolio?.slug ||
      (await resolveAvailableSlug(username, existingPortfolio?._id));

    const savedPortfolio = existingPortfolio
      ? await Portfolio.findByIdAndUpdate(
          existingPortfolio._id,
          {
            githubUsername: username,
            // Regenerating must not take a live portfolio offline
            status: wasPublished ? 'PUBLISHED' : 'READY',
            failureReason: '',
            aiPendingRetry,
            headline: existingPortfolio.headline?.isEdited
              ? existingPortfolio.headline
              : { value: bioAi.headline, isEdited: false },
            bio: existingPortfolio.bio?.isEdited
              ? existingPortfolio.bio
              : { value: bioAi.bio, isEdited: false },
            displayName: snapshot.profile?.name || username,
            avatarUrl: snapshot.profile?.avatarUrl || '',
            location: snapshot.profile?.location || '',
            contactEmail: existingPortfolio.contactEmail || user?.email || '',
            projects: projectsPayload,
            snapshotId: snapshot._id,
            lastSyncedAt: new Date(),
          },
          { new: true, runValidators: true }
        )
      : await Portfolio.create({
          ownerId: userId,
          githubUsername: username,
          slug,
          status: 'READY',
          aiPendingRetry,
          headline: { value: bioAi.headline, isEdited: false },
          bio: { value: bioAi.bio, isEdited: false },
          displayName: snapshot.profile?.name || username,
          avatarUrl: snapshot.profile?.avatarUrl || '',
          location: snapshot.profile?.location || '',
          contactEmail: user?.email || '',
          projects: projectsPayload,
          sections: [
            { type: 'EXPERIENCE', items: [] },
            { type: 'EDUCATION', items: [] },
            { type: 'ACHIEVEMENT', items: [] },
            { type: 'SKILLS', items: [] },
            {
              type: 'LINKS',
              items: [
                {
                  id: 'github-link',
                  title: 'GitHub',
                  subtitle: `github.com/${username}`,
                  url: `https://github.com/${username}`,
                },
              ],
            },
          ],
          templateId: 'minimal',
          theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'modern' },
          snapshotId: snapshot._id,
          lastSyncedAt: new Date(),
        });

    await pinSnapshot(snapshot._id, previousSnapshotId);

    if (user && !user.githubUsername) {
      user.githubUsername = username;
      await user.save();
    }

    await emitStep('BUILD_PORTFOLIO', 'done', Date.now() - tBuild);

    await Generation.updateOne(
      { _id: jobId },
      {
        $set: {
          status: 'COMPLETED',
          steps: stepsState,
          githubCalls,
          cacheHits,
          aiTokens,
          portfolioId: savedPortfolio._id,
          finishedAt: new Date(),
        },
      }
    );

    jobBus.emitJobEvent(jobId, 'complete', {
      portfolioId: String(savedPortfolio._id),
      featured: featuredRepos.length,
      githubCalls,
      cacheHits,
    });
  } catch (err) {
    const errorCode = err?.code || 'GENERATION_FAILED';
    const errorMessage = err?.message || 'Generation failed.';

    await Generation.updateOne(
      { _id: jobId },
      {
        $set: {
          status: 'FAILED',
          steps: stepsState,
          aiTokens,
          errorCode,
          errorMessage,
          finishedAt: new Date(),
        },
      }
    ).catch(() => {});

    await Portfolio.updateMany(
      { ownerId: userId, status: 'GENERATING' },
      // A failed regeneration keeps a published site live; only drafts become FAILED
      { $set: { status: wasPublished ? 'PUBLISHED' : 'FAILED', failureReason: errorMessage } }
    ).catch(() => {});

    jobBus.emitJobEvent(jobId, 'error', {
      code: errorCode,
      message: errorMessage,
    });
  }
}

/**
 * Public unsaved preview generation (rate-limited by IP).
 */
export async function runPreviewGeneration(username) {
  const normalized = username.toLowerCase().trim();
  let aiTokens = 0;

  const { snapshot, featuredRepos, githubCalls, cacheHits } =
    await fetchOrReuseSnapshot({
      username: normalized,
      userToken: '',
      onStep: async () => {},
    });

  const projects = [];
  let aiPendingRetry = false;

  for (let i = 0; i < featuredRepos.length; i++) {
    const repo = featuredRepos[i];
    const aiRes = await aiService.describeProject(repo, repo.readmeExcerpt);
    aiTokens += aiRes.tokens;
    if (aiRes.usedFallback) aiPendingRetry = true;

    projects.push({
      id: String(repo.id),
      repoId: repo.id,
      title: repo.name,
      description: { value: aiRes.description, isEdited: false },
      tags: aiRes.tags,
      liveUrl: repo.homepage || '',
      repoUrl: repo.htmlUrl,
      language: repo.language || '',
      stars: repo.stars || 0,
      forks: repo.forks || 0,
      visible: true,
      order: i,
      score: repo.score || 0,
      lowConfidence: Boolean(aiRes.lowConfidence),
    });
  }

  const bioAi = await aiService.writeBio(snapshot.profile, featuredRepos);
  aiTokens += bioAi.tokens;

  await Generation.create({
    userId: null,
    username: normalized,
    isPreview: true,
    status: 'COMPLETED',
    steps: [],
    githubCalls,
    cacheHits,
    aiTokens,
    startedAt: new Date(),
    finishedAt: new Date(),
  });

  return {
    isPreview: true,
    githubUsername: normalized,
    slug: normalized,
    displayName: snapshot.profile?.name || normalized,
    avatarUrl: snapshot.profile?.avatarUrl || '',
    location: snapshot.profile?.location || '',
    headline: { value: bioAi.headline, isEdited: false },
    bio: { value: bioAi.bio, isEdited: false },
    aiPendingRetry,
    projects,
    sections: [],
    templateId: 'bento',
    theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'modern' },
    snapshot: {
      profile: snapshot.profile,
      languages: snapshot.languages,
      contributions: snapshot.contributions,
      fetchedAt: snapshot.fetchedAt,
    },
    meta: { githubCalls, cacheHits },
  };
}
