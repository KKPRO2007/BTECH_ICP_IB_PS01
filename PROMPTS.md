# PROMPTS.md — key prompts used to build GitFolio (PS 01)

The most important prompts our team gave AI coding assistants, in build order, with what each produced. Runtime LLM prompts live in [`server/prompts/`](server/prompts).

| # | Owner | Prompt (summary) | What it produced |
|---|---|---|---|
| 1 | Krishna | "Read the PS01 PDF and write SPEC.md: data models, every `/api/v1` endpoint, pages, P0/P1/P2 list and our folder structure." | `SPEC.md` used as context for every later prompt |
| 2 | Krishna | "Scaffold an Express API + Next.js App Router client talking to each other, with the success/error envelope from the spec, helmet, CORS and a central error middleware." | Project skeleton, `errors.js`, error middleware |
| 3 | Aditya | "Write `github.service.js` with Octokit: getProfile, paginated listRepos (per_page=100, cap 300), getReadme trimmed to 6000 chars, If-None-Match ETags, read x-ratelimit headers into ApiQuota, throw ApiError on 404/403." | Single GitHub gateway with quota tracking |
| 4 | Aditya | "Implement `score.service.js` exactly as the formula in SPEC.md as a pure function, with unit tests for a fork, an archived repo and tie-breaking by pushedAt." | Ranking algorithm + tests |
| 5 | Aditya | "Write `describeProject(repo, readme)` calling Groq in JSON mode validated by Zod {description ≤ 220, tags 1..5}; retry once on invalid JSON, then fall back to the GitHub description. Strip all HTML." | AI copy with retry + fallback (GEN-4) |
| 6 | Krishna | "Build the generation pipeline as a job that streams each step over SSE (FETCH_PROFILE … BUILD_PORTFOLIO) and persists steps so a reconnecting client can replay them." | Live progress page (GEN-2) |
| 7 | Yashi | "Migrate the backend from Prisma/Postgres to Mongoose. Snapshots need a TTL on expiresAt, but a snapshot used by a live portfolio must never expire — design that." | 7 Mongoose models, partial TTL index with `isPinned` |
| 8 | Yashi | "Make sync safe on serverless: an atomic lock so two clicks give 409, and a lock left by a crashed function must not block sync forever." | `findOneAndUpdate` lock with stale-lock takeover |
| 9 | Yashi | "Write tests on mongodb-memory-server for every index, the secret fields and the sync lock." | 18 DB tests |
| 10 | Krishna | "Redesign the app shell in black + lime like the attached Higgsfield screenshot; add a react-three-fiber hero that renders a contribution graph as 3D bars, lazy-loaded, still under reduced motion." | Design system + 3D skyline hero |
| 11 | Agrim | "On a GitHub 404, suggest real usernames: search logins, rank by Levenshtein distance, max 2 calls, never hide the 404." | "Did you mean…" suggestions |
| 12 | Agrim | "Takedown must require a reason and notify the owner. Add owner-only notification endpoints and a navbar bell." | Notifications (spec state table) |
| 13 | Agrim | "Write an OpenAPI 3 spec for every route, serve Swagger UI at /api/v1/docs, and a test that fails if a route is undocumented." | Swagger docs that cannot drift |
| 14 | Agrim | "Write supertest integration tests for every unhappy path the evaluator will try: 403 on another creator's PATCH, takedown → 404, slug 409, preview 429." | 17 API tests |
| 15 | Aditya | "Redesign all templates so they look premium, not minimal: Editorial, rich Bento, an interactive Terminal shell, and a new Aurora template with glass cards and 3D tilt. Every project needs cover art without image hosting." | 4 templates + generated SVG covers |
| 16 | Aditya | "Add AI-2 'Improve my README': score the README with a checklist, rewrite it in JSON mode with Zod, fall back to adding only missing sections, and show a git-style diff." | README improver (bonus) |
| 17 | Aditya | "Our AI descriptions all use the fallback — find out why." → found the Groq model was retired; "make the AI service skip retired models automatically." | Model fallback chain + tests |

## Runtime prompts (sent to the LLM by the app)

| File | Used by | Output contract |
|---|---|---|
| [`describe-project.md`](server/prompts/describe-project.md) | Generation + Sync | `{ description ≤ 220, tags[1..5], lowConfidence }` |
| [`write-bio.md`](server/prompts/write-bio.md) | Generation + Sync | `{ headline ≤ 120, bio ≤ 400 }` |
| [`improve-readme.md`](server/prompts/improve-readme.md) | AI-2 README improver | `{ improvedReadme, summary, changes[1..8] }` |

Every response is validated with Zod; invalid JSON is retried once and then replaced by a deterministic fallback, so a generation never fails because of the AI.
