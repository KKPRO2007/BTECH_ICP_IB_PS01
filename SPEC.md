# SPEC.md — GitFolio (PS 01: GitHub → Portfolio Generator)

> Single source of truth for data models, API contracts, scoring rules, UI routes, and security requirements.

## 1. Architecture Overview
- **Frontend (`client/`)**: Next.js App Router (TypeScript + Tailwind CSS), Recharts, `@dnd-kit`, `react-hook-form` + Zod, DOMPurify.
- **Backend (`server/`)**: Node.js + Express (ESM), Mongoose (MongoDB), Octokit (`@octokit/rest`, `@octokit/graphql`), Groq SDK (JSON mode + Zod), `@react-pdf/renderer` (one-page ATS resume PDF), SSE (`text/event-stream`).
- **Two-Layer Persistence**:
  - `snapshots`: Raw GitHub API data cached with a MongoDB TTL (`SNAPSHOT_TTL_HOURS=24`). Repeat generation within TTL performs **0 GitHub API calls**.
  - `portfolios`: Editable user layer (`headline`, `bio`, `projects`, `sections`, `templateId`, `theme`) with field-level `isEdited` booleans so `Sync` merges updates without overwriting manual edits.

## 2. Project Ranking Formula (`server/src/services/score.service.js`)
Repos are excluded if `repo.fork || repo.archived || repo.size === 0`.
Remaining repos (capped to 300 most recently pushed) are scored:
```js
score =
  30 * (Math.log10(stars + 1) / Math.log10(101)) // 0..30, saturates at 100 stars
  + 25 * recency(pushedAt)                         // 1.0 if < 30 days, linear decay to 0 at 2 years
  + 20 * readmeQuality                             // 0..1 (length, headings, images, setup section)
  + 15 * (repo.homepage ? 1 : 0)
  + 10 * (repo.topics.length > 0 ? 1 : 0)
```
- Pre-score (without README quality) selects the **top 12** candidates.
- READMEs are fetched **only** for those top 12 candidates (trimmed to ~6,000 chars, stripped of HTML/badges).
- Final **top 6** by score become featured projects (`visible: true`, ties broken by most recent `pushedAt`).

## 3. API Specification (`/api/v1`)
- **Success Envelope**: `{ "success": true, "data": ..., "message"?: string }`
- **Error Envelope**: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] } }`
- **Auth**: `Authorization: Bearer <accessToken>` (JWT)
- **Endpoints**:
  - `POST /api/v1/auth/register` — Email + password signup
  - `POST /api/v1/auth/login` — Email + password login
  - `GET /api/v1/auth/github` & `GET /api/v1/auth/github/callback` — GitHub OAuth (`state` CSRF check, AES-256-GCM encrypted `githubToken`)
  - `GET /api/v1/auth/me` — Current authenticated user
  - `POST /api/v1/generations` — Start generation job `{ username }` → `{ jobId }`
  - `GET /api/v1/generations/:jobId/stream` — SSE progress stream (`step`, `complete`, `error`)
  - `POST /api/v1/preview` — Public unsaved preview generation (IP rate-limited 3/hour)
  - `GET /api/v1/portfolios/me` — Creator's portfolio + snapshot
  - `PATCH /api/v1/portfolios/me` — Update bio/headline/projects/sections/theme/template/slug (`isEdited` preserved)
  - `PATCH /api/v1/portfolios/:id` — Creator-only update with strict ownership check (`403` for other creators)
  - `POST /api/v1/portfolios/me/sync` — ETag-aware re-fetch & merge (`429` if < 10 min, `409 SYNC_IN_PROGRESS` lock)
  - `POST /api/v1/portfolios/me/publish` & `/unpublish` — Validates unique slug (`409` + 3 suggestions)
  - `GET /api/v1/public/portfolios/:slug` — Public published portfolio (`404` if unpublished/taken down); records deduped daily view
  - `GET /api/v1/public/portfolios/:slug/resume.pdf` — One-page ATS PDF stream
  - `POST /api/v1/public/portfolios/:slug/events` — Track `RESUME_DOWNLOAD` / `PROJECT_CLICK`
  - `GET /api/v1/portfolios/me/analytics` — Views series, downloads, top clicked projects, referrers
  - `GET /api/v1/templates` — Active templates list
  - `GET /api/v1/admin/stats`, `/admin/quota`, `/admin/generations`, `/admin/users`, `/admin/portfolios`
  - `PATCH /api/v1/admin/portfolios/:id` — Admin takedown / restore with reason

## 4. MongoDB Collections
1. `users`: `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), `githubId`, `githubUsername`, `githubToken` (AES-256-GCM encrypted, `select: false`), `role` (`ADMIN | CREATOR`), `isActive`
2. `snapshots`: `githubUsername` (indexed lowercase), `profile`, `repos[]`, `languages`, `contributions`, `etags`, `fetchedAt`, `expiresAt` (TTL index)
3. `portfolios`: `ownerId` (unique ref `users`), `slug` (unique `^[a-z0-9-]{3,30}$`), `status` (`DRAFT | GENERATING | READY | FAILED | PUBLISHED | TAKEN_DOWN`), `failureReason`, `takedownReason`, `headline { value, isEdited }`, `bio { value, isEdited }`, `projects[]`, `sections[]`, `templateId`, `theme`, `snapshotId`, `lastSyncedAt`
4. `generations`: `userId`, `username`, `status`, `steps[]`, `githubCalls`, `cacheHits`, `aiTokens`, `startedAt`, `finishedAt`
5. `events`: `portfolioId`, `type` (`VIEW | RESUME_DOWNLOAD | PROJECT_CLICK`), `projectId`, `referrer`, `visitorHash`, `at` (TTL 180 days)
6. `apiquota`: `tokenType` (`APP | USER`), `remaining`, `resetAt`, `sampledAt`
7. `templates`: `key`, `name`, `description`, `thumbnail`, `isActive`

## 5. Frontend Routes (11 Screens)
`/`, `/preview/[username]`, `/login`, `/signup`, `/app`, `/app/generate`, `/app/editor`, `/app/templates`, `/app/analytics`, `/u/[slug]`, `/u/[slug]/resume.pdf`, `/admin`.
