/**
 * OpenAPI 3.0 description of every /api/v1 endpoint, served by Swagger UI at
 * /api/v1/docs and as JSON at /api/v1/openapi.json.
 * Small builder helpers keep each route entry to the parts that differ.
 */

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

/** Success envelope { success: true, data, message? } around a data schema. */
const envelope = (data) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    data,
    message: { type: 'string' },
  },
});

const json = (schema, description = 'OK') => ({
  description,
  content: { 'application/json': { schema } },
});

const errorResponse = (description) => json(ref('Error'), description);

/** Error responses most protected routes can return. */
const authErrors = {
  401: errorResponse('Missing, invalid or expired token'),
  403: errorResponse('Authenticated but not allowed (wrong role or not the owner)'),
};

const body = (schema, required = true) => ({
  required,
  content: { 'application/json': { schema } },
});

const pathParam = (name, description, example) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', example },
});

const queryParam = (name, description, schema = { type: 'string' }) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
});

const paginationParams = [
  queryParam('page', 'Page number (1-based)', { type: 'integer', default: 1 }),
  queryParam('limit', 'Items per page (max 100)', { type: 'integer', default: 20 }),
  queryParam('search', 'Case-insensitive contains filter'),
];

const op = (tag, summary, extra = {}) => ({ tags: [tag], summary, ...extra });
const secured = { security: [{ bearerAuth: [] }] };

const schemas = {
  Error: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      error: {
        type: 'object',
        properties: {
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Enter a valid GitHub username' },
          details: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
  User: {
    type: 'object',
    properties: {
      id: { type: 'string', example: '6b11794be6811e7de6e8b1f4' },
      name: { type: 'string', example: 'Krishna Koushik' },
      email: { type: 'string', format: 'email' },
      role: { type: 'string', enum: ['ADMIN', 'CREATOR'] },
      githubUsername: { type: 'string', example: 'kkpro2007' },
      isActive: { type: 'boolean' },
    },
  },
  AuthResult: {
    type: 'object',
    properties: {
      user: ref('User'),
      accessToken: { type: 'string', description: 'JWT, send as Authorization: Bearer <token>' },
    },
  },
  EditableText: {
    type: 'object',
    description: 'isEdited:true means Sync never overwrites the value',
    properties: { value: { type: 'string' }, isEdited: { type: 'boolean' } },
  },
  Project: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      repoId: { type: 'integer', nullable: true, description: 'null for custom projects' },
      title: { type: 'string' },
      description: ref('EditableText'),
      tags: { type: 'array', items: { type: 'string' }, maxItems: 5 },
      liveUrl: { type: 'string' },
      repoUrl: { type: 'string' },
      visible: { type: 'boolean' },
      order: { type: 'integer' },
      score: { type: 'number' },
      isCustom: { type: 'boolean' },
      isMissing: { type: 'boolean', description: 'repo deleted on GitHub since last sync' },
      lowConfidence: { type: 'boolean' },
    },
  },
  Section: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: ['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS'] },
      items: { type: 'array', items: { type: 'object' } },
    },
  },
  Theme: {
    type: 'object',
    properties: {
      accent: { type: 'string', example: '#C6FF3D' },
      mode: { type: 'string', enum: ['light', 'dark'] },
      fontPair: { type: 'string', enum: ['modern', 'editorial', 'mono'] },
    },
  },
  Portfolio: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      ownerId: { type: 'string' },
      githubUsername: { type: 'string' },
      slug: { type: 'string', pattern: '^[a-z0-9-]{3,30}$' },
      status: {
        type: 'string',
        enum: ['DRAFT', 'GENERATING', 'READY', 'FAILED', 'PUBLISHED', 'TAKEN_DOWN'],
      },
      headline: ref('EditableText'),
      bio: ref('EditableText'),
      displayName: { type: 'string' },
      avatarUrl: { type: 'string' },
      projects: { type: 'array', items: ref('Project') },
      sections: { type: 'array', items: ref('Section') },
      templateId: { type: 'string', enum: ['minimal', 'bento', 'terminal', 'aurora'] },
      theme: ref('Theme'),
      lastSyncedAt: { type: 'string', format: 'date-time', nullable: true },
      snapshot: { type: 'object', description: 'Populated GitHub snapshot (profile, languages, contributions)' },
    },
  },
  PortfolioUpdate: {
    type: 'object',
    description: 'Any subset of editable fields',
    properties: {
      slug: { type: 'string' },
      displayName: { type: 'string' },
      contactEmail: { type: 'string' },
      location: { type: 'string' },
      headline: ref('EditableText'),
      bio: ref('EditableText'),
      projects: { type: 'array', items: ref('Project') },
      sections: { type: 'array', items: ref('Section') },
      templateId: { type: 'string', enum: ['minimal', 'bento', 'terminal', 'aurora'] },
      theme: ref('Theme'),
      resumeLayout: { type: 'string', enum: ['classic', 'modern'] },
    },
  },
  GenerationStep: {
    type: 'object',
    properties: {
      step: {
        type: 'string',
        enum: ['FETCH_PROFILE', 'FETCH_REPOS', 'SCORE_REPOS', 'FETCH_READMES', 'AI_DESCRIBE', 'BUILD_PORTFOLIO'],
      },
      status: { type: 'string', enum: ['pending', 'running', 'done', 'error'] },
      ms: { type: 'integer' },
    },
  },
  Generation: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      username: { type: 'string' },
      isPreview: { type: 'boolean' },
      status: { type: 'string', enum: ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'] },
      steps: { type: 'array', items: ref('GenerationStep') },
      githubCalls: { type: 'integer' },
      cacheHits: { type: 'integer' },
      aiTokens: { type: 'integer' },
      errorCode: { type: 'string' },
      startedAt: { type: 'string', format: 'date-time' },
      finishedAt: { type: 'string', format: 'date-time', nullable: true },
    },
  },
  Analytics: {
    type: 'object',
    properties: {
      rangeDays: { type: 'integer', enum: [7, 30, 90] },
      totals: {
        type: 'object',
        properties: {
          views: { type: 'integer' },
          uniqueVisitors: { type: 'integer' },
          resumeDownloads: { type: 'integer' },
          projectClicks: { type: 'integer' },
          downloadRate: { type: 'number', description: '% of views that downloaded the resume' },
        },
      },
      change: { type: 'object', description: '% change vs the previous period (null = no data)' },
      viewsSeries: { type: 'array', items: { type: 'object' } },
      topProjects: { type: 'array', items: { type: 'object' } },
      referrers: { type: 'array', items: { type: 'object' } },
    },
  },
  Notification: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      type: { type: 'string', enum: ['PORTFOLIO_TAKEN_DOWN', 'PORTFOLIO_RESTORED', 'ACCOUNT_STATUS'] },
      title: { type: 'string' },
      message: { type: 'string' },
      readAt: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  Template: {
    type: 'object',
    properties: {
      key: { type: 'string', example: 'bento' },
      name: { type: 'string' },
      description: { type: 'string' },
      isActive: { type: 'boolean' },
      portfolios: { type: 'integer', description: 'admin list only: portfolios using it' },
    },
  },
  Page: {
    type: 'object',
    properties: {
      items: { type: 'array', items: { type: 'object' } },
      page: { type: 'integer' },
      limit: { type: 'integer' },
      total: { type: 'integer' },
      totalPages: { type: 'integer' },
    },
  },
};

const usernameBody = body({
  type: 'object',
  required: ['username'],
  properties: { username: { type: 'string', example: 'torvalds' } },
});

const paths = {
  '/auth/register': {
    post: op('Auth', 'Create a creator account', {
      requestBody: body({
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 2 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 6 },
        },
      }),
      responses: {
        201: json(envelope(ref('AuthResult')), 'Account created'),
        400: errorResponse('Validation error'),
        409: errorResponse('Email already registered'),
        429: errorResponse('Too many auth attempts'),
      },
    }),
  },
  '/auth/login': {
    post: op('Auth', 'Sign in with email and password', {
      requestBody: body({
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', example: 'kkpro@demo.com' },
          password: { type: 'string', example: 'Creator@123' },
        },
      }),
      responses: {
        200: json(envelope(ref('AuthResult'))),
        401: errorResponse('Invalid email or password'),
        403: errorResponse('Account disabled'),
      },
    }),
  },
  '/auth/github': {
    get: op('Auth', 'Start GitHub OAuth (redirects to GitHub with a signed state)', {
      responses: { 302: { description: 'Redirect to github.com' }, 501: errorResponse('OAuth not configured') },
    }),
  },
  '/auth/github/callback': {
    get: op('Auth', 'GitHub OAuth callback - verifies state, links the account, redirects with a JWT', {
      parameters: [queryParam('code', 'OAuth code'), queryParam('state', 'Signed CSRF state')],
      responses: { 302: { description: 'Redirect to the client /login?token=...' }, 400: errorResponse('Bad state') },
    }),
  },
  '/auth/me': {
    get: op('Auth', 'Current user', {
      ...secured,
      responses: { 200: json(envelope({ type: 'object', properties: { user: ref('User') } })), 401: authErrors[401] },
    }),
  },

  '/generations': {
    post: op('Generation', 'Start generating my portfolio from a GitHub username', {
      ...secured,
      requestBody: usernameBody,
      responses: {
        202: json(envelope({ type: 'object', properties: { jobId: { type: 'string' }, status: { type: 'string' } } }), 'Job started'),
        409: errorResponse('GENERATION_IN_PROGRESS'),
        429: errorResponse('Rate limited'),
        ...authErrors,
      },
    }),
  },
  '/generations/{jobId}/stream': {
    get: op('Generation', 'Server-Sent Events stream of generation progress', {
      ...secured,
      description:
        'Events: `step` {step,status,ms,...}, `complete` {portfolioId,githubCalls,cacheHits}, `error` {code,message}. EventSource cannot send headers, so `?token=` is also accepted.',
      parameters: [pathParam('jobId', 'Generation id'), queryParam('token', 'JWT (for EventSource)')],
      responses: {
        200: { description: 'text/event-stream', content: { 'text/event-stream': { schema: { type: 'string' } } } },
        404: errorResponse('Job not found'),
        ...authErrors,
      },
    }),
  },
  '/preview': {
    post: op('Generation', 'Unsaved preview for any username (3 per hour per IP)', {
      requestBody: usernameBody,
      responses: {
        200: json(envelope(ref('Portfolio')), 'Preview data (not stored)'),
        404: errorResponse('GITHUB_USER_NOT_FOUND - details lists "Did you mean" suggestions'),
        429: errorResponse('Preview limit reached'),
      },
    }),
  },

  '/portfolios/me': {
    get: op('Portfolio', 'My portfolio and latest generation', {
      ...secured,
      responses: { 200: json(envelope({ type: 'object', properties: { portfolio: ref('Portfolio'), latestGeneration: ref('Generation') } })), ...authErrors },
    }),
    patch: op('Portfolio', 'Edit my portfolio (bio, projects, sections, template, theme, slug)', {
      ...secured,
      requestBody: body(ref('PortfolioUpdate')),
      responses: {
        200: json(envelope({ type: 'object', properties: { portfolio: ref('Portfolio') } })),
        400: errorResponse('Validation error'),
        409: errorResponse('SLUG_TAKEN - details holds 3 free suggestions'),
        ...authErrors,
      },
    }),
  },
  '/portfolios/{id}': {
    patch: op('Portfolio', 'Edit a portfolio by id - 403 unless you own it', {
      ...secured,
      parameters: [pathParam('id', 'Portfolio id')],
      requestBody: body(ref('PortfolioUpdate')),
      responses: { 200: json(envelope({ type: 'object' })), 404: errorResponse('Not found'), ...authErrors },
    }),
  },
  '/portfolios/me/sync': {
    post: op('Portfolio', 'Re-fetch from GitHub and merge without overwriting edits', {
      ...secured,
      responses: {
        200: json(envelope({ type: 'object', properties: { portfolio: ref('Portfolio'), stats: { type: 'object' } } })),
        409: errorResponse('SYNC_IN_PROGRESS'),
        429: errorResponse('SYNC_COOLDOWN - synced less than 10 minutes ago'),
        ...authErrors,
      },
    }),
  },
  '/portfolios/me/publish': {
    post: op('Portfolio', 'Publish to /u/:slug', {
      ...secured,
      requestBody: body({ type: 'object', properties: { slug: { type: 'string' } } }, false),
      responses: {
        200: json(envelope({ type: 'object', properties: { portfolio: ref('Portfolio') } })),
        400: errorResponse('INVALID_SLUG'),
        403: errorResponse('PORTFOLIO_TAKEN_DOWN'),
        409: errorResponse('SLUG_TAKEN'),
      },
    }),
  },
  '/portfolios/me/unpublish': {
    post: op('Portfolio', 'Unpublish (back to READY)', { ...secured, responses: { 200: json(envelope({ type: 'object' })), ...authErrors } }),
  },
  '/portfolios/me/resume.pdf': {
    get: op('Portfolio', 'Private draft resume PDF (no analytics recorded)', {
      ...secured,
      parameters: [queryParam('layout', 'Override the saved layout', { type: 'string', enum: ['classic', 'modern'] })],
      responses: { 200: { description: 'application/pdf', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } }, ...authErrors },
    }),
  },
  '/portfolios/me/projects/{projectId}/readme': {
    post: op('Portfolio', 'AI-2: suggest an improved README for one of my GitHub projects', {
      ...secured,
      description:
        'Fetches the current README (1 GitHub call), asks the AI for a better version (Zod-validated JSON, one retry) and falls back to a rule-based improver that only adds missing sections. Nothing is written to GitHub.',
      parameters: [pathParam('projectId', 'Project id from my portfolio')],
      responses: {
        200: json(
          envelope({
            type: 'object',
            properties: {
              repo: { type: 'string', example: 'kkpro2007/gitfolio' },
              original: { type: 'string' },
              improved: { type: 'string' },
              summary: { type: 'string' },
              changes: { type: 'array', items: { type: 'string' } },
              before: { type: 'object', description: '{ score 0-100, checklist[] }' },
              after: { type: 'object', description: '{ score 0-100, checklist[] }' },
              usedFallback: { type: 'boolean' },
            },
          })
        ),
        400: errorResponse('NOT_A_GITHUB_REPO - custom projects have no README'),
        404: errorResponse('Portfolio or project not found'),
        429: errorResponse('Rate limited'),
        ...authErrors,
      },
    }),
  },
  '/portfolios/me/analytics': {
    get: op('Analytics', 'My views, unique visitors, downloads, clicks and referrers', {
      ...secured,
      parameters: [queryParam('days', 'Range in days', { type: 'integer', enum: [7, 30, 90], default: 30 })],
      responses: { 200: json(envelope(ref('Analytics'))), ...authErrors },
    }),
  },
  '/portfolios/me/analytics.csv': {
    get: op('Analytics', 'Download my analytics as CSV', {
      ...secured,
      parameters: [queryParam('days', 'Range in days', { type: 'integer', enum: [7, 30, 90], default: 30 })],
      responses: { 200: { description: 'text/csv', content: { 'text/csv': { schema: { type: 'string' } } } }, ...authErrors },
    }),
  },

  '/notifications/me': {
    get: op('Notifications', 'My latest notifications and unread count', {
      ...secured,
      responses: {
        200: json(envelope({ type: 'object', properties: { items: { type: 'array', items: ref('Notification') }, unread: { type: 'integer' } } })),
        401: authErrors[401],
      },
    }),
  },
  '/notifications/me/read-all': {
    post: op('Notifications', 'Mark all my notifications read', { ...secured, responses: { 200: json(envelope({ type: 'object' })), 401: authErrors[401] } }),
  },
  '/notifications/{id}/read': {
    patch: op('Notifications', 'Mark one of my notifications read (404 for anyone else\'s)', {
      ...secured,
      parameters: [pathParam('id', 'Notification id')],
      responses: { 200: json(envelope({ type: 'object', properties: { notification: ref('Notification') } })), 404: errorResponse('Not found') },
    }),
  },

  '/public/portfolios': {
    get: op('Public', 'Published slugs (used by sitemap.xml)', { responses: { 200: json(envelope({ type: 'object' })) } }),
  },
  '/public/portfolios/{slug}': {
    get: op('Public', 'Render data for a published portfolio; counts one view per visitor per day', {
      parameters: [pathParam('slug', 'Portfolio slug', 'kkpro2007')],
      responses: { 200: json(envelope({ type: 'object', properties: { portfolio: ref('Portfolio') } })), 404: errorResponse('Unpublished, taken down or unknown (never 403)') },
    }),
  },
  '/public/portfolios/{slug}/resume.pdf': {
    get: op('Public', 'One-page ATS resume PDF in the layout the creator chose', {
      parameters: [pathParam('slug', 'Portfolio slug', 'kkpro2007'), queryParam('layout', 'Override the layout', { type: 'string', enum: ['classic', 'modern'] })],
      responses: { 200: { description: 'application/pdf' }, 404: errorResponse('Not published') },
    }),
  },
  '/public/portfolios/{slug}/events': {
    post: op('Public', 'Track a click or download event', {
      parameters: [pathParam('slug', 'Portfolio slug', 'kkpro2007')],
      requestBody: body({
        type: 'object',
        required: ['type'],
        properties: {
          type: { type: 'string', enum: ['VIEW', 'RESUME_DOWNLOAD', 'PROJECT_CLICK'] },
          projectId: { type: 'string' },
          referrer: { type: 'string' },
        },
      }),
      responses: { 201: json(envelope({ type: 'object' }), 'Recorded'), 404: errorResponse('Not published') },
    }),
  },
  '/templates': {
    get: op('Public', 'Active templates for the gallery', { responses: { 200: json(envelope({ type: 'object', properties: { items: { type: 'array', items: ref('Template') } } })) } }),
  },

  '/admin/stats': {
    get: op('Admin', 'Platform KPIs: users, portfolios, generations, GitHub calls, cache hits', { ...secured, responses: { 200: json(envelope({ type: 'object' })), ...authErrors } }),
  },
  '/admin/quota': {
    get: op('Admin', 'Latest 40 GitHub rate-limit samples', { ...secured, responses: { 200: json(envelope({ type: 'object' })), ...authErrors } }),
  },
  '/admin/quota/series': {
    get: op('Admin', 'Hourly quota chart series (lowest remaining per token type)', {
      ...secured,
      parameters: [queryParam('window', 'Time window', { type: 'string', enum: ['6h', '24h', '7d'], default: '24h' })],
      responses: { 200: json(envelope({ type: 'object' })), ...authErrors },
    }),
  },
  '/admin/generations': {
    get: op('Admin', 'Generation logs (paginated)', {
      ...secured,
      parameters: [
        ...paginationParams,
        queryParam('status', 'Filter by status', { type: 'string', enum: ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'] }),
        queryParam('preview', 'true = visitor previews only, false = creator generations only', { type: 'boolean' }),
      ],
      responses: { 200: json(envelope(ref('Page'))), ...authErrors },
    }),
  },
  '/admin/generations/{id}': {
    get: op('Admin', 'One generation with its step timeline', {
      ...secured,
      parameters: [pathParam('id', 'Generation id')],
      responses: { 200: json(envelope({ type: 'object', properties: { generation: ref('Generation'), durationMs: { type: 'integer' } } })), 404: errorResponse('Not found'), ...authErrors },
    }),
  },
  '/admin/portfolios': {
    get: op('Admin', 'All portfolios with owners (paginated)', { ...secured, parameters: paginationParams, responses: { 200: json(envelope(ref('Page'))), ...authErrors } }),
  },
  '/admin/portfolios/{id}': {
    patch: op('Admin', 'Take down (reason required, owner notified) or restore a portfolio', {
      ...secured,
      parameters: [pathParam('id', 'Portfolio id')],
      requestBody: body({
        type: 'object',
        required: ['action'],
        properties: {
          action: { type: 'string', enum: ['TAKEDOWN', 'RESTORE'] },
          reason: { type: 'string', minLength: 3, maxLength: 300 },
        },
      }),
      responses: { 200: json(envelope({ type: 'object' })), 400: errorResponse('Reason missing'), 409: errorResponse('NOT_TAKEN_DOWN'), ...authErrors },
    }),
  },
  '/admin/users': {
    get: op('Admin', 'All users (paginated)', { ...secured, parameters: paginationParams, responses: { 200: json(envelope(ref('Page'))), ...authErrors } }),
  },
  '/admin/users/{id}': {
    patch: op('Admin', 'Activate/deactivate a user or change role (not yourself)', {
      ...secured,
      parameters: [pathParam('id', 'User id')],
      requestBody: body({
        type: 'object',
        properties: { isActive: { type: 'boolean' }, role: { type: 'string', enum: ['ADMIN', 'CREATOR'] } },
      }),
      responses: { 200: json(envelope({ type: 'object', properties: { user: ref('User') } })), 400: errorResponse('CANNOT_MODIFY_SELF'), 404: errorResponse('Not found'), ...authErrors },
    }),
  },
  '/admin/templates': {
    get: op('Admin', 'All templates with usage counts', { ...secured, responses: { 200: json(envelope({ type: 'object', properties: { items: { type: 'array', items: ref('Template') } } })), ...authErrors } }),
  },
  '/admin/templates/{key}': {
    patch: op('Admin', 'Edit or hide a template (at least one stays active)', {
      ...secured,
      parameters: [pathParam('key', 'Template key', 'bento')],
      requestBody: body({
        type: 'object',
        properties: {
          isActive: { type: 'boolean' },
          name: { type: 'string' },
          description: { type: 'string' },
          tagline: { type: 'string' },
        },
      }),
      responses: { 200: json(envelope({ type: 'object', properties: { template: ref('Template') } })), 409: errorResponse('LAST_ACTIVE_TEMPLATE'), ...authErrors },
    }),
  },
};

export function buildOpenApiSpec(serverUrl = '/api/v1') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'GitFolio API',
      version: '1.0.0',
      description:
        'GitHub → Portfolio Generator (PS01). All responses use `{ success, data }` or `{ success:false, error:{ code, message, details? } }`. ' +
        'Authorize with a token from **POST /auth/login** (demo: `kkpro@demo.com` / `Creator@123`, admin: `admin@demo.com` / `Admin@123`).',
    },
    servers: [{ url: serverUrl }],
    tags: ['Auth', 'Generation', 'Portfolio', 'Analytics', 'Notifications', 'Public', 'Admin'].map((name) => ({ name })),
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas,
    },
    paths,
  };
}
