import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  ApiQuota,
  Event,
  Generation,
  Portfolio,
  Snapshot,
  Template,
  User,
} from '../src/models/index.js';

const ALL_MODELS = [User, Snapshot, Portfolio, Generation, Event, ApiQuota, Template];
import { env } from '../src/config/env.js';

function buildSampleWeeks() {
  const weeks = [];
  const now = new Date();
  for (let w = 25; w >= 0; w--) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(now.getTime() - (w * 7 + (6 - d)) * 86400000);
      const count = ((w * 7 + d) * 3) % 9;
      days.push({
        date: date.toISOString().slice(0, 10),
        contributionCount: count,
        color:
          count === 0
            ? '#161b22'
            : count < 3
              ? '#0e4429'
              : count < 6
                ? '#006d32'
                : '#39d353',
      });
    }
    weeks.push({ contributionDays: days });
  }
  return weeks;
}

const TEMPLATES = [
  {
    key: 'minimal',
    name: 'Minimal Editorial',
    description:
      'Crisp light typography with serif headings, generous whitespace, and laser focus on impact.',
    tagline: 'Clean & readable for engineering recruiters',
    thumbnail: '/templates/minimal.svg',
    defaultTheme: { accent: '#4F46E5', mode: 'light', fontPair: 'editorial' },
    isActive: true,
  },
  {
    key: 'bento',
    name: 'Bento Grid',
    description:
      'Modular bento cards, subtle indigo/lime gradients, and rich metrics arranged in a modern grid.',
    tagline: 'Visual showcase for full-stack builders',
    thumbnail: '/templates/bento.svg',
    defaultTheme: { accent: '#4F46E5', mode: 'dark', fontPair: 'modern' },
    isActive: true,
  },
  {
    key: 'terminal',
    name: 'Terminal Dev',
    description:
      'Monospace command-line aesthetic with typed hero prompt, ASCII badges, and keyboard-first clarity.',
    tagline: 'Built for systems, CLI & backend engineers',
    thumbnail: '/templates/terminal.svg',
    defaultTheme: { accent: '#A3E635', mode: 'dark', fontPair: 'mono' },
    isActive: true,
  },
  {
    key: 'aurora',
    name: 'Aurora Glass',
    description:
      'Drifting aurora colour field from your accent, gradient name, frosted-glass stats and project cards that tilt in 3D.',
    tagline: 'Show-stopping first impression for creative engineers',
    thumbnail: '/templates/aurora.svg',
    defaultTheme: { accent: '#8B5CF6', mode: 'dark', fontPair: 'modern' },
    isActive: true,
  },
];

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB Atlas');

  // Wipe demo data, then (re)build every index declared in the schemas -
  // including the TTL indexes on snapshots, events and apiquota.
  await Promise.all(ALL_MODELS.map((Model) => Model.deleteMany({})));
  await Promise.all(ALL_MODELS.map((Model) => Model.syncIndexes()));

  await Template.insertMany(TEMPLATES);

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const creatorHash = await bcrypt.hash('Creator@123', 10);

  const admin = await User.create({
    name: 'Platform Admin',
    email: 'admin@demo.com',
    passwordHash: adminHash,
    role: 'ADMIN',
    isActive: true,
  });

  const creatorsSeed = [
    {
      name: 'Krishna Koushik',
      email: 'kkpro@demo.com',
      githubUsername: 'kkpro2007',
      slug: 'kkpro2007',
      templateId: 'minimal',
      theme: { accent: '#4F46E5', mode: 'light', fontPair: 'editorial' },
      headline: 'Full-Stack Engineer & UI Systems Architect',
      bio: 'Building fast Next.js interfaces, cloud-native APIs, and developer tools that turn raw telemetry into effortless products.',
      location: 'Mathura, India',
      languages: { TypeScript: 482000, JavaScript: 194000, CSS: 64000, Python: 42000 },
      projects: [
        {
          id: '1001',
          repoId: 1001,
          title: 'gitfolio-studio',
          description: {
            value:
              'Automated GitHub-to-portfolio generator with Next.js SSR, Groq AI copywriting, and single-page ATS PDF export.',
            isEdited: true,
          },
          tags: ['Next.js', 'TypeScript', 'MongoDB'],
          liveUrl: 'https://gitfolio.demo.dev',
          repoUrl: 'https://github.com/KKPRO2007/gitfolio-studio',
          language: 'TypeScript',
          stars: 84,
          forks: 14,
          visible: true,
          order: 0,
          score: 89,
        },
        {
          id: '1002',
          repoId: 1002,
          title: 'schedul-ai',
          description: {
            value:
              'Smart calendar and viva preparation planner powered by conflict-free constraint scheduling and LLM study summaries.',
            isEdited: false,
          },
          tags: ['React', 'Node.js', 'Tailwind'],
          liveUrl: 'https://schedulai.demo.dev',
          repoUrl: 'https://github.com/KKPRO2007/schedul-ai',
          language: 'TypeScript',
          stars: 46,
          forks: 7,
          visible: true,
          order: 1,
          score: 76,
        },
        {
          id: '1003',
          repoId: 1003,
          title: 'edge-cache-proxy',
          description: {
            value:
              'Lightweight ETag-aware HTTP caching middleware reducing upstream REST API quota burn by 80% under burst traffic.',
            isEdited: false,
          },
          tags: ['Node.js', 'MongoDB', 'Express'],
          liveUrl: '',
          repoUrl: 'https://github.com/KKPRO2007/edge-cache-proxy',
          language: 'JavaScript',
          stars: 31,
          forks: 5,
          visible: true,
          order: 2,
          score: 64,
        },
      ],
    },
    {
      name: 'Aditya Singh',
      email: 'aditya@demo.com',
      githubUsername: 'adigogetit',
      slug: 'adigogetit',
      templateId: 'bento',
      theme: { accent: '#6366F1', mode: 'dark', fontPair: 'modern' },
      headline: 'Backend Systems & Distributed API Engineer',
      bio: 'Focused on resilient Node.js microservices, rate-limit-aware GitHub integrations, and deterministic ranking pipelines.',
      location: 'Bengaluru, India',
      languages: { JavaScript: 360000, TypeScript: 210000, Go: 120000, Shell: 18000 },
      projects: [
        {
          id: '2001',
          repoId: 2001,
          title: 'octo-rate-shield',
          description: {
            value:
              'Conditional ETag + GraphQL wrapper for GitHub APIs with real-time quota telemetry and automatic backoff.',
            isEdited: false,
          },
          tags: ['Octokit', 'GraphQL', 'Mongoose'],
          liveUrl: 'https://rateshield.demo.dev',
          repoUrl: 'https://github.com/adigogetit/octo-rate-shield',
          language: 'JavaScript',
          stars: 62,
          forks: 11,
          visible: true,
          order: 0,
          score: 84,
        },
        {
          id: '2002',
          repoId: 2002,
          title: 'sse-job-runner',
          description: {
            value:
              'Zero-dependency Server-Sent Events job queue streaming structured pipeline step timings to browser clients.',
            isEdited: false,
          },
          tags: ['Express', 'SSE', 'Node.js'],
          liveUrl: '',
          repoUrl: 'https://github.com/adigogetit/sse-job-runner',
          language: 'TypeScript',
          stars: 39,
          forks: 6,
          visible: true,
          order: 1,
          score: 71,
        },
      ],
    },
    {
      name: 'Agrim Gupta',
      email: 'agrim@demo.com',
      githubUsername: 'agrimguptaa',
      slug: 'agrimguptaa',
      templateId: 'terminal',
      theme: { accent: '#A3E635', mode: 'dark', fontPair: 'mono' },
      headline: 'Security, Auth & PDF Pipeline Engineer',
      bio: 'Designing zero-trust JWT/OAuth flows, AES-256-GCM token vaults, and pixel-clean ATS resume generation.',
      location: 'Noida, India',
      languages: { TypeScript: 295000, Python: 145000, JavaScript: 110000 },
      projects: [
        {
          id: '3001',
          repoId: 3001,
          title: 'vault-oauth-kit',
          description: {
            value:
              'Stateless JWT + GitHub OAuth starter implementing CSRF state verification and AES-256-GCM encrypted token storage.',
            isEdited: false,
          },
          tags: ['OAuth2', 'Crypto', 'Express'],
          liveUrl: 'https://vaultkit.demo.dev',
          repoUrl: 'https://github.com/agrimguptaa/vault-oauth-kit',
          language: 'TypeScript',
          stars: 53,
          forks: 9,
          visible: true,
          order: 0,
          score: 80,
        },
        {
          id: '3002',
          repoId: 3002,
          title: 'ats-pdf-engine',
          description: {
            value:
              'Single-column React-PDF template compiler producing machine-parseable one-page developer resumes with live links.',
            isEdited: false,
          },
          tags: ['React-PDF', 'Node.js', 'ATS'],
          liveUrl: '',
          repoUrl: 'https://github.com/agrimguptaa/ats-pdf-engine',
          language: 'JavaScript',
          stars: 28,
          forks: 4,
          visible: true,
          order: 1,
          score: 65,
        },
      ],
    },
    {
      name: 'Yashi Upadhyay',
      email: 'yashi@demo.com',
      githubUsername: 'yashi022006',
      slug: 'yashi022006',
      templateId: 'aurora',
      theme: { accent: '#8B5CF6', mode: 'dark', fontPair: 'modern' },
      headline: 'Database & Backend Data Engineer',
      bio: 'Designing MongoDB schemas, TTL-based caching and index strategies that keep APIs fast and within GitHub rate limits.',
      location: 'Mathura, India',
      languages: { JavaScript: 268000, TypeScript: 121000, Python: 87000, HTML: 23000 },
      projects: [
        {
          id: '4001',
          repoId: 4001,
          title: 'mongo-ttl-cache',
          description: {
            value:
              'Snapshot cache for third-party API responses using MongoDB TTL indexes with pinning for documents still in use.',
            isEdited: false,
          },
          tags: ['MongoDB', 'Mongoose', 'Node.js'],
          liveUrl: '',
          repoUrl: 'https://github.com/yashi022006/mongo-ttl-cache',
          language: 'JavaScript',
          stars: 22,
          forks: 3,
          visible: true,
          order: 0,
          score: 68,
        },
        {
          id: '4002',
          repoId: 4002,
          title: 'event-analytics-pipeline',
          description: {
            value:
              'Privacy-first page-view analytics with hashed visitor IDs, daily de-duplication and aggregation-pipeline reports.',
            isEdited: false,
          },
          tags: ['MongoDB', 'Aggregation', 'Express'],
          liveUrl: '',
          repoUrl: 'https://github.com/yashi022006/event-analytics-pipeline',
          language: 'TypeScript',
          stars: 17,
          forks: 2,
          visible: true,
          order: 1,
          score: 59,
        },
      ],
    },
  ];

  const expiresAt = new Date(
    Date.now() + env.snapshotTtlHours * 60 * 60 * 1000
  );
  const sampleWeeks = buildSampleWeeks();

  for (const item of creatorsSeed) {
    const user = await User.create({
      name: item.name,
      email: item.email,
      passwordHash: creatorHash,
      githubUsername: item.githubUsername,
      role: 'CREATOR',
      isActive: true,
    });

    const snapshot = await Snapshot.create({
      // pinned: this snapshot backs a published portfolio, so TTL must not delete it
      isPinned: true,
      githubUsername: item.githubUsername,
      profile: {
        name: item.name,
        bio: item.bio,
        avatarUrl: `https://avatars.githubusercontent.com/${item.githubUsername}`,
        location: item.location,
        blog: `https://github.com/${item.githubUsername}`,
        htmlUrl: `https://github.com/${item.githubUsername}`,
        followers: 120,
        following: 34,
        publicRepos: item.projects.length,
      },
      repos: item.projects.map((p) => ({
        id: p.repoId,
        name: p.title,
        fullName: `${item.githubUsername}/${p.title}`,
        description: p.description.value,
        homepage: p.liveUrl,
        htmlUrl: p.repoUrl,
        stars: p.stars,
        forks: p.forks,
        size: 1200,
        language: p.language,
        topics: p.tags.map((t) => t.toLowerCase()),
        isFork: false,
        archived: false,
        pushedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        readmeExcerpt: `# ${p.title}\n\n${p.description.value}`,
        readmeQuality: 0.85,
        score: p.score,
      })),
      languages: item.languages,
      contributions: {
        totalContributions: 642,
        weeks: sampleWeeks,
        source: 'seed',
      },
      etags: { profile: '', repos: '', readmes: {} },
      fetchedAt: new Date(),
      expiresAt,
    });

    const portfolio = await Portfolio.create({
      ownerId: user._id,
      githubUsername: item.githubUsername,
      slug: item.slug,
      status: 'PUBLISHED',
      headline: { value: item.headline, isEdited: true },
      bio: { value: item.bio, isEdited: false },
      contactEmail: item.email,
      location: item.location,
      avatarUrl: `https://avatars.githubusercontent.com/${item.githubUsername}`,
      displayName: item.name,
      projects: item.projects,
      sections: [
        {
          type: 'EXPERIENCE',
          items: [
            {
              id: 'exp-1',
              title: 'Full Stack Developer Intern',
              subtitle: 'Cloud & AI Systems Lab',
              period: 'May 2025 – Aug 2025',
              description:
                'Architected REST/SSE services, MongoDB caching layers, and Next.js SSR views.',
              url: '',
            },
          ],
        },
        {
          type: 'EDUCATION',
          items: [
            {
              id: 'edu-1',
              title: 'B.Tech in Computer Science & Engineering',
              subtitle: 'GLA University',
              period: '2024 – 2028',
              description: 'Coursework: Distributed Systems, DBMS, Full-Stack Engineering.',
              url: '',
            },
          ],
        },
        {
          type: 'SKILLS',
          items: [
            {
              id: 'sk-1',
              title: 'Core Stack',
              subtitle:
                'TypeScript, React, Next.js, Node.js, Express, MongoDB, Mongoose, Tailwind CSS',
              period: '',
              description: '',
              url: '',
            },
          ],
        },
        {
          type: 'LINKS',
          items: [
            {
              id: 'lnk-1',
              title: 'GitHub',
              subtitle: `github.com/${item.githubUsername}`,
              period: '',
              description: '',
              url: `https://github.com/${item.githubUsername}`,
            },
          ],
        },
      ],
      templateId: item.templateId,
      theme: item.theme,
      snapshotId: snapshot._id,
      lastSyncedAt: new Date(Date.now() - 2 * 3600 * 1000),
    });

    await Generation.create({
      userId: user._id,
      username: item.githubUsername,
      status: 'COMPLETED',
      steps: [
        { step: 'FETCH_PROFILE', status: 'done', ms: 310 },
        { step: 'FETCH_REPOS', status: 'done', ms: 420 },
        { step: 'SCORE_REPOS', status: 'done', ms: 15 },
        { step: 'FETCH_READMES', status: 'done', ms: 610 },
        { step: 'AI_DESCRIBE', status: 'done', ms: 840 },
        { step: 'BUILD_PORTFOLIO', status: 'done', ms: 45 },
      ],
      githubCalls: 6,
      cacheHits: 0,
      aiTokens: 780,
      portfolioId: portfolio._id,
      startedAt: new Date(Date.now() - 3600 * 1000),
      finishedAt: new Date(Date.now() - 3597 * 1000),
    });

    const eventsToInsert = [];
    for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
      const eventDate = new Date(Date.now() - dayOffset * 86400000);
      const viewsCount = 4 + ((7 - dayOffset) % 5);
      for (let v = 0; v < viewsCount; v++) {
        eventsToInsert.push({
          portfolioId: portfolio._id,
          type: 'VIEW',
          referrer: v % 2 === 0 ? 'github.com' : 'linkedin.com',
          visitorHash: crypto
            .createHash('sha256')
            .update(`seed-${item.slug}-${dayOffset}-${v}`)
            .digest('hex'),
          at: eventDate,
        });
      }
      eventsToInsert.push({
        portfolioId: portfolio._id,
        type: 'RESUME_DOWNLOAD',
        referrer: 'portfolio',
        visitorHash: crypto
          .createHash('sha256')
          .update(`dl-${item.slug}-${dayOffset}`)
          .digest('hex'),
        at: eventDate,
      });
      eventsToInsert.push({
        portfolioId: portfolio._id,
        type: 'PROJECT_CLICK',
        projectId: item.projects[0].id,
        referrer: 'portfolio',
        visitorHash: crypto
          .createHash('sha256')
          .update(`clk-${item.slug}-${dayOffset}`)
          .digest('hex'),
        at: eventDate,
      });
    }
    await Event.insertMany(eventsToInsert);
  }

  const quotaEntries = [];
  for (let i = 5; i >= 0; i--) {
    quotaEntries.push({
      tokenType: 'APP',
      remaining: 4990 - (5 - i) * 6,
      limit: 5000,
      resetAt: new Date(Date.now() + 45 * 60 * 1000),
      endpoint: 'repos.listForUser',
      sampledAt: new Date(Date.now() - i * 15 * 60 * 1000),
    });
  }
  await ApiQuota.insertMany(quotaEntries);

  console.log('Seeded Admin:', admin.email, '/ Admin@123');
  console.log(
    'Seeded Creators (password Creator@123):',
    creatorsSeed.map((c) => c.email).join(', ')
  );
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
