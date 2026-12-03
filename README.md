# GitFolio — PS 01 | Team BTECH_ICP_IB_PS01

Type a GitHub username. Get a live, customizable developer portfolio website and a one-page ATS-friendly resume PDF in under a minute — cached, ranked, AI-enhanced, and kept up to date via smart Sync.

> Disclaimer: Generated portfolios include the footer note *"Generated from public GitHub data."*

---

## Team

| Name | Roll No. | GitHub | Primary Responsibility | Branch |
| :--- | :--- | :--- | :--- | :--- |
| Mallavarapu Krishna Koushik Reddy | `[12515990021]` | `@KKPRO2007` | Full Frontend UI, Templates, Editor, SEO/OG, Charts | `feature/frontend-ui` |
| Aditya Singh | `[Update Roll No.]` | `@adigogetit` | Backend 50%: GitHub Service (ETag/GraphQL/Quota), Scoring, Groq AI, SSE Generation | `feature/backend-github-ai` |
| Agrim Gupta | `[Update Roll No.]` | `@agrimguptaa` | Backend 50%: Auth/JWT/OAuth, Sync Merge, ATS Resume PDF, Analytics, Admin, Security | `feature/backend-auth-sync-pdf` |
| Yashi Upadhyay | `[Update Roll No.]` | `@yashi022006` | Database Design (MongoDB Schemas, TTL Indexes), Seed Script, Data Validation | `feature/database-models` |

---

## Live Links
- **Frontend**: `https://gitfolio-web.vercel.app`
- **Backend API**: `https://gitfolio-api.vercel.app/api/v1`
- **Demo Video**: `https://...` *(3–5 min end-to-end walkthrough + cache proof)*

---

## Tech Stack
- **Frontend**: Next.js (App Router, TypeScript), Tailwind CSS, Lucide Icons, Recharts, `@dnd-kit/core` + `@dnd-kit/sortable`, `react-hook-form` + Zod, `isomorphic-dompurify`
- **Backend**: Node.js, Express 4, Mongoose (MongoDB), `@octokit/rest`, `@octokit/graphql`, `groq-sdk`, `@react-pdf/renderer`, `zod`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `sanitize-html`

---

## Features
- [x] **AUTH-1 / AUTH-2**: Email/Password Auth (bcrypt + JWT) + GitHub OAuth (`state` CSRF protection, AES-256-GCM encrypted token)
- [x] **GEN-1 / GEN-2**: Paginated GitHub REST + GraphQL fetch (`contributionsCollection`) with real-time SSE generation checklist
- [x] **GEN-3**: Documented repo scoring algorithm picking top 6 featured repos (excludes forks, archived, empty)
- [x] **GEN-4**: Groq AI descriptions (`<= 220` chars) & 1–5 tech tags validated with Zod + retry + fallback
- [x] **CACHE-1 / CACHE-2**: MongoDB TTL snapshots (0 GitHub calls on repeat) + conditional `If-None-Match` ETag requests + `ApiQuota` tracking
- [x] **ED-1 / ED-2**: Split-screen editor with live mobile/desktop preview, drag-reorder (`dnd-kit`), custom projects, extra sections, autosave & undo
- [x] **TPL-1 / TPL-2**: 3 visually distinct responsive templates (**Minimal**, **Bento**, **Terminal**) + accent color, light/dark mode, and font-pair controls
- [x] **PUB-1 / PUB-2**: Publish/unpublish to `/u/:slug` (`404` when unpublished), unique slug validation with 3 suggestions, SEO meta, OG card image, `sitemap.xml`
- [x] **PDF-1**: One-page, single-column, ATS-friendly resume PDF with clickable links via `@react-pdf/renderer`; creators can download their private draft directly from the editor before publishing, with an in-editor readiness checklist for missing resume details
- [x] **EXP-1**: Export the editable portfolio as a standalone HTML page and hosting README in a downloadable ZIP
- [x] **SYNC-1**: `isEdited`-preserving merge, 10-min cooldown (`429`), single-job lock (`409 SYNC_IN_PROGRESS`), deleted repo `isMissing` marking
- [x] **AN-1 / ADM-1 / PRE-1**: Deduped daily view analytics, Admin KPIs + quota chart + takedown/restore, IP rate-limited visitor `/preview/:username`

---

## Project Scoring Formula (`server/src/services/score.service.js`)
Repositories are excluded if `fork === true`, `archived === true`, or `size === 0`.
```text
score =
    30 * (log10(stars + 1) / log10(101))   // 0..30, saturates at 100 stars
  + 25 * recency(pushedAt)                  // 1.0 if < 30 days, linear decay to 0 at 2 years
  + 20 * readmeQuality                      // 0..1 (length, headings, images, setup section)
  + 15 * (homepage ? 1 : 0)                 // Live demo bonus
  + 10 * (topics.length > 0 ? 1 : 0)        // Discoverability bonus
```
1. All non-excluded repos (up to 300 most recent) are pre-scored without READMEs.
2. READMEs are fetched **only** for the top 12 pre-scored candidates (trimmed to 6,000 chars, stripped of HTML/badges).
3. Final top 6 repos by score are marked featured (`visible: true`).

---

## Architecture
```text
[Next.js Client :3000]  ──(REST + SSE /api/v1)──▶  [Express API :5000]
   │  SSR /u/[slug] + OG                               │
   │  Editor + Recharts + dnd-kit                      ├──▶ [MongoDB] (users, snapshots[TTL], portfolios, generations, events[TTL], apiquota, templates)
   │                                                   ├──▶ [GitHub REST + GraphQL] (via single github.service.js gatekeeper + ETags)
   └─ /u/[slug]/resume.pdf ◀───(@react-pdf/renderer)───├──▶ [Groq LLM API] (JSON mode + Zod validation)
```

---

## Local Setup

### 1. Clone the repository
```bash
git clone https://github.com/KKPRO2007/BTECH_ICP_IB_PS01.git
cd BTECH_ICP_IB_PS01
```

### 2. Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET, TOKEN_ENC_KEY (64 hex chars), GROQ_API_KEY, and optional GITHUB_APP_TOKEN
npm run seed
npm run dev
```

### 3. Frontend Setup
```bash
cd ../client
npm install
cp .env.example .env.local
# Confirm NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
npm run dev
```

### 4. Run Tests
```bash
cd server
npm test
```

---

## Test Credentials (from `npm run seed`)
| Role | Email | Password | Portfolio Slug |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@demo.com` | `Admin@123` | — |
| **Creator 1** (Minimal) | `kkpro@demo.com` | `Creator@123` | `/u/kkpro2007` |
| **Creator 2** (Bento) | `aditya@demo.com` | `Creator@123` | `/u/adigogetit` |
| **Creator 3** (Terminal) | `agrim@demo.com` | `Creator@123` | `/u/agrimguptaa` |

---

## API Documentation
Import `docs/postman_collection.json` into Postman, or see `SPEC.md` for all `/api/v1` endpoints and request/response envelopes.

---

## Known Limitations
- **GitHub Contribution Heatmap**: Requires a GitHub token (`GITHUB_APP_TOKEN` or user OAuth token) for GraphQL `contributionsCollection`; when no token is configured, the heatmap gracefully shows a placeholder/zero-token fallback notice.
- **P2 Bonus Features**: AI "Improve my README" diff (`AI-2`) is not included in this release.

The editor's **Export ZIP** action downloads `index.html` plus a short hosting guide. The exported page has no application runtime dependency; remote avatar images and portfolio links still require internet access.
