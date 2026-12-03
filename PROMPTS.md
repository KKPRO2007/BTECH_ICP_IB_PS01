# PROMPTS.md — Key Prompts Log (PS 01)

> Running log of the primary prompts used to architect, build, and verify GitFolio, along with what each prompt produced.

1. **Architecture & Specification Lock (`SPEC.md`)**
   - *Prompt*: "Analyze PS01_GitHub_Portfolio_Generator.pdf and define SPEC.md covering the two-layer MongoDB schema (snapshots with TTL + portfolios with isEdited flags), API v1 envelopes, scoring formula, and 11 UI routes."
   - *Output*: Created `SPEC.md`, `.gitignore`, `README.md`, and `docs/postman_collection.json`.

2. **Database Models & Seed Script (`feature/database-models`)**
   - *Prompt*: "Write Mongoose models for User (bcrypt + AES-256-GCM encrypted githubToken), Snapshot (TTL index on expiresAt, etags, contributions), Portfolio (unique ownerId, slug regex, isEdited flags), Generation, Event (180-day TTL), ApiQuota, and Template, plus scripts/seed.js with 1 admin and 3 published creators across Minimal, Bento, and Terminal templates."
   - *Output*: Created `server/src/config/db.js`, `server/src/config/env.js`, 7 models in `server/src/models/`, and `server/scripts/seed.js`.

3. **GitHub API Gatekeeper & ETag Caching (`feature/backend-github-ai`)**
   - *Prompt*: "Write server/src/services/github.service.js using @octokit/rest and @octokit/graphql as the single door for all GitHub calls. Paginate repos (100/page, max 300), support If-None-Match ETags, log remaining/reset headers to ApiQuota, fetch GraphQL contributionsCollection, and throw typed ApiErrors on 404/403."
   - *Output*: Created `server/src/services/github.service.js` and `server/src/utils/errors.js`.

4. **Project Ranking Algorithm (`feature/backend-github-ai`)**
   - *Prompt*: "Implement server/src/services/score.service.js as a pure, deterministic module matching the PS01 formula (stars log10, push recency, README quality heuristics, homepage, topics; excluding forks/archived/empty). Add unit tests with Node's native test runner."
   - *Output*: Created `server/src/services/score.service.js` and `server/tests/score.service.test.js`.

5. **Groq AI Service & README Cleaner (`feature/backend-github-ai`)**
   - *Prompt*: "Write server/src/services/ai.service.js using groq-sdk in JSON mode with prompt templates in server/prompts/. Strip HTML/badges and trim READMEs to 6,000 chars. Validate output with Zod (description <= 220 chars, 1..5 tags), retry once on invalid JSON, and fall back to repo.description on provider failure."
   - *Output*: Created `server/prompts/describe-project.md`, `server/prompts/write-bio.md`, and `server/src/services/ai.service.js`.

6. **Generation Pipeline & SSE Stream (`feature/backend-github-ai`)**
   - *Prompt*: "Implement generation.service.js and SSE progress emitter (FETCH_PROFILE, FETCH_REPOS, SCORE_REPOS, FETCH_READMES, AI_DESCRIBE, BUILD_PORTFOLIO) so repeat runs within snapshot TTL make 0 GitHub API calls."
   - *Output*: Created `server/src/services/generation.service.js`, `server/src/utils/sse.js`, and generation/preview controllers.

7. **Auth, GitHub OAuth & Encryption (`feature/backend-auth-sync-pdf`)**
   - *Prompt*: "Implement JWT auth (bcrypt cost 10), role-based middleware (CREATOR/ADMIN), ownership enforcement (403 on cross-user access), GitHub OAuth with CSRF state check, and AES-256-GCM token encryption in utils/crypto.js."
   - *Output*: Created `server/src/utils/crypto.js`, `server/src/middlewares/auth.middleware.js`, and `server/src/controllers/auth.controller.js`.

8. **Safe Sync Merge & One-Page ATS Resume PDF (`feature/backend-auth-sync-pdf`)**
   - *Prompt*: "Build sync.service.js with per-user single-job lock (409), 10-minute cooldown (429), isEdited-safe merge, and missing repo flagging. Build pdf.service.js using @react-pdf/renderer to stream a clean, single-column, clickable one-page ATS resume PDF."
   - *Output*: Created `server/src/services/sync.service.js`, `server/src/services/pdf.service.js`, and tests in `server/tests/sync.service.test.js`.

9. **Portfolio CRUD, Analytics & Admin API (`feature/backend-auth-sync-pdf`)**
   - *Prompt*: "Build controllers, Zod validators, and routes for /portfolios/me, /public/portfolios/:slug (404 when unpublished, deduped daily view hash), /events, /analytics, /templates, and /admin dashboards + takedown."
   - *Output*: Created routes, controllers, validators, central error handler, and rate limiters in `server/src/`.

10. **Next.js App Router Shell, Landing & Auth Pages (`feature/frontend-ui`)**
    - *Prompt*: "Scaffold client/ in Next.js App Router + Tailwind using the developer-premium dark palette (#0B0D12 background, #151922 surface, #4F46E5 primary, #A3E635 accent). Build /, /preview/[username], /login, and /signup with Zod form validation."
    - *Output*: Created `client/src/app/` layout, API client (`lib/api.ts`), landing page, preview banner page, and auth pages.

11. **3 Distinct Templates & Theme Engine (`feature/frontend-ui`)**
    - *Prompt*: "Build 3 visually distinct, responsive portfolio templates (Minimal with serif headings, Bento with grid cards/gradients, Terminal with monospace typed hero) sharing a single PortfolioData TypeScript type, theme controls (accent, light/dark, font pair), Recharts language donut, GitHub contribution heatmap, and DOMPurify sanitization."
    - *Output*: Created `client/src/components/templates/`, `LanguageDonut.tsx`, and `ContributionHeatmap.tsx`.

12. **Split-Screen Editor, Dashboard, Analytics, Admin & SEO (`feature/frontend-ui`)**
    - *Prompt*: "Implement /app dashboard, /app/generate live SSE progress checklist, /app/editor split-screen with dnd-kit drag-reorder + device toggle + autosave + undo, /app/templates, /app/analytics, /admin quota/logs/takedown, SSR /u/[slug] with Open Graph image route and sitemap.xml."
    - *Output*: Completed all 11 screens, SEO/OG route (`opengraph-image.tsx`), and `sitemap.ts`.
