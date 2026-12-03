# GitFolio — GitHub → Portfolio Generator · PS 01

**Type a GitHub username. Get a live portfolio site and a one-page ATS resume PDF in seconds** — ranked, AI-written, cached and kept in sync.

[![Live App](https://img.shields.io/badge/Live_App-gitfolio--web.vercel.app-C6FF3D?style=for-the-badge&labelColor=050605)](https://gitfolio-web.vercel.app)
[![API](https://img.shields.io/badge/API-gitfolio--api.vercel.app-C6FF3D?style=for-the-badge&labelColor=050605)](https://gitfolio-api.vercel.app/health)

**🌐 Live:** https://gitfolio-web.vercel.app  **⚙️ API:** https://gitfolio-api.vercel.app/api/v1

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs) ![Express](https://img.shields.io/badge/Express-4-000?logo=express) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-r3f-000?logo=threedotjs) ![Tests](https://img.shields.io/badge/tests-70%20passing-C6FF3D)

> Generated portfolios carry the footer note *"Generated from public GitHub data."*

---

## Team — B.Tech ICP · Section IB · 3rd Year

| Name | Roll No. | GitHub | Owns |
| :--- | :--- | :--- | :--- |
| Mallavarapu Krishna Koushik Reddy *(Lead)* | 12515990021 | [@KKPRO2007](https://github.com/KKPRO2007) | Frontend, 3D UI & design system, templates, editor, SEO/OG, deployment |
| Yashi Upadhyay | 2415001842 | [@yashi022006](https://github.com/yashi022006) | MongoDB schemas & TTL indexes, data layer, sync lock, seed, DB tests |
| Aditya Kumar Singh | 2415000112 | [@adigogetit](https://github.com/adigogetit) | Scoring, README cleaning, AI prompts + Zod fallbacks, resume PDF |
| Agrim Gupta | 2415000127 | [@agrimguptaa](https://github.com/agrimguptaa) | Admin console, notifications, analytics, Swagger docs, API integration tests |

## Live Links

| | |
| :--- | :--- |
| 🌐 **App** | https://gitfolio-web.vercel.app |
| ⚙️ **API** | https://gitfolio-api.vercel.app/api/v1 |
| 👤 **Sample portfolios** | [/u/kkpro2007](https://gitfolio-web.vercel.app/u/kkpro2007) · [/u/adigogetit](https://gitfolio-web.vercel.app/u/adigogetit) · [/u/agrimguptaa](https://gitfolio-web.vercel.app/u/agrimguptaa) · [/u/yashi022006](https://gitfolio-web.vercel.app/u/yashi022006) |

## Test Credentials

| Role | Email | Password | Portfolio |
| :--- | :--- | :--- | :--- |
| Admin | `admin@demo.com` | `Admin@123` | — |
| Creator · Minimal | `kkpro@demo.com` | `Creator@123` | `/u/kkpro2007` |
| Creator · Bento | `aditya@demo.com` | `Creator@123` | `/u/adigogetit` |
| Creator · Terminal | `agrim@demo.com` | `Creator@123` | `/u/agrimguptaa` |
| Creator · Minimal | `yashi@demo.com` | `Creator@123` | `/u/yashi022006` |

---

## Features

| | ID | Feature |
| :-: | :-- | :-- |
| ✅ | AUTH-1/2 | Email + password (bcrypt, JWT), GitHub OAuth with `state` CSRF check, AES-256-GCM encrypted tokens |
| ✅ | GEN-1/2 | Paginated REST + GraphQL fetch, live **SSE** progress checklist |
| ✅ | GEN-3/4 | Documented scoring picks top 6 repos; Groq AI copy validated by Zod with retry + fallback |
| ✅ | CACHE-1/2 | MongoDB TTL snapshots (**0 GitHub calls on repeat**), ETag `If-None-Match`, quota tracking |
| ✅ | ED-1/2 | Split editor, live mobile/desktop preview, drag-reorder, custom projects, extra sections, autosave + undo |
| ✅ | TPL-1/2 | 4 distinct templates — **Editorial · Bento · Terminal (interactive shell) · Aurora (glass + 3D tilt)** — generated cover art per project, accent, light/dark and font controls |
| ✅ | PUB-1/2 | `/u/:slug` publish (404 when unpublished), slug suggestions on 409, SEO meta, OG image, `sitemap.xml` |
| ✅ | PDF-1 | One-page single-column ATS resume with clickable links, **Classic** or **Modern** layout |
| ✅ | SYNC-1 | `isEdited`-safe merge, 10-min cooldown (429), atomic lock (409) with stale-lock recovery |
| ✅ | AN-1 · ADM-1 · PRE-1 | Deduped analytics, admin KPIs + quota chart + takedown, IP-limited visitor preview |
| ✅ | EXP-1 *(bonus)* | Download the portfolio as a standalone HTML ZIP |
| ✅ | AI-2 *(bonus)* | "Improve my README": AI rewrite with before/after score and git-style diff |

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|SSR /u/:slug · OG · sitemap| W[Next.js 15 on Vercel<br/>3D UI · editor · templates]
  W -->|REST + SSE /api/v1| A[Express API on Vercel]
  A --> G[github.service<br/>single gateway · ETags · quota]
  G --> GH[(GitHub REST + GraphQL)]
  A --> AI[Groq LLM<br/>JSON + Zod]
  A --> PDF[react-pdf resume]
  A --> M[(MongoDB Atlas)]
  M --- C1[snapshots · TTL, pinned when live]
  M --- C2[portfolios · isEdited fields]
  M --- C3[events · TTL 180d · apiquota]
```

**Cache path:** every generation checks `snapshots` first. A fresh snapshot means zero GitHub calls; otherwise one paginated repo fetch, READMEs for only the top 12 candidates, and the new snapshot is stored with a 24 h TTL. Snapshots behind a live portfolio are *pinned* so the TTL index never deletes them.

## Scoring Formula — `server/src/services/score.service.js`

Excluded: forks, archived and empty repos.

```text
score = 30 · log10(stars+1)/log10(101)   stars, saturates at 100
      + 25 · recency(pushedAt)           1.0 under 30 days → 0 at 2 years
      + 20 · readmeQuality               length, headings, images, setup section
      + 15 · hasHomepage                 live demo
      + 10 · hasTopics                   discoverability
featured = top 6 by score (ties → most recent push)
```

## Tech Stack

**Frontend** Next.js 15 (App Router, TS) · Tailwind · Three.js / react-three-fiber · Recharts · dnd-kit · react-hook-form + Zod · DOMPurify
**Backend** Express 4 · Mongoose · Octokit REST + GraphQL · Groq SDK · @react-pdf/renderer · Zod · bcrypt · JWT · helmet · express-rate-limit · express-mongo-sanitize
**Infra** Vercel (web + API) · MongoDB Atlas · Node test runner + mongodb-memory-server

## Local Setup

```bash
git clone https://github.com/KKPRO2007/BTECH_ICP_IB_PS01.git && cd BTECH_ICP_IB_PS01

# API  → http://localhost:5000/api/v1
cd server && npm install && cp .env.example .env   # fill MONGO_URI, JWT_SECRET, TOKEN_ENC_KEY, GROQ_API_KEY, GITHUB_APP_TOKEN
npm run seed && npm run dev

# Web  → http://localhost:3000
cd ../client && npm install && cp .env.example .env.local && npm run dev

# Tests (in-memory MongoDB, no Atlas needed)
cd ../server && npm test
```

## API Docs

Interactive Swagger UI: **https://gitfolio-api.vercel.app/api/v1/docs** (raw spec: `/api/v1/openapi.json`). Postman: [`docs/postman_collection.json`](docs/postman_collection.json). Endpoint list and envelopes: [`SPEC.md`](SPEC.md). Prompts used: [`PROMPTS.md`](PROMPTS.md).

## Known Limitations

- Without `GITHUB_APP_TOKEN` the API falls back to GitHub's 60 requests/hour and the contribution heatmap shows a placeholder.
- On Vercel serverless, generation runs inside the request; progress is persisted to MongoDB so the SSE stream replays it.
- GitHub sign-in needs GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET from a GitHub OAuth app; without them the button returns 501 and email login is used.
