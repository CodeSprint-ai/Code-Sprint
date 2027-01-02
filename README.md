# ⚡ CodeSprint — AI-Powered DSA Practice & Competitive Programming

<p align="center">
  <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/NestJS_11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/PostgreSQL_+_pgvector-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL and pgvector" />
  <img src="https://img.shields.io/badge/Redis_+_Bull-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis and Bull" />
  <img src="https://img.shields.io/badge/Google_Gemini-4E75F8?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/Monaco_Editor-1E1E1E?style=for-the-badge&logo=visualstudiocode&logoColor=007ACC" alt="Monaco Editor" />
</p>

<p align="center"><strong>Practice algorithms, get step-by-step guidance, and understand why your code works.</strong></p>

<p align="center">
  <a href="https://code-sprint.com/">Live platform</a> • <a href="https://code-sprint.com/platform/problem-bank">Problem bank</a> • <a href="https://code-sprint.com/platform/coding-workspace">Try the workspace</a> • <a href="https://code-sprint.com/guides/dsa-practice-for-beginners">Beginner DSA guide</a> • <a href="https://code-sprint.com/pricing">Free Beta</a>
</p>

![CodeSprint platform overview](frontend/public/og-image.png)

## 🏆 About the project

CodeSprint began as a computer science final-year project (Batch 2022F) at **Sir Syed University of Engineering & Technology (SSUET), Karachi, Pakistan**, built by a four-person team under faculty mentorship. It combines a coding practice workspace, algorithm problems, progressive AI hints, submission feedback and personalized learning roadmaps.

In December 2026, CodeSprint was awarded **First Place in ASPIRE Pakistan's National Idea Bank IV Pre-Incubation program**, announced at Rising Together 2026. See the [organizer's announcement](https://lnkd.in/p/dXCJhhTp) and [National Idea Bank Hall of Fame](https://aspirepk.org/idea-bank-winners/).

The team's research paper, [*Code Sprint: An Interactive Learning Platform for Competitive Programming*](https://www.thesesjournal.com/index.php/1/article/view/3184), was published in *Spectrum of Engineering Sciences*, volume 4(6), pp. 1183–1189 (2026). It describes the original system design; the current beta has continued to evolve.

## Features

| Feature | What learners can do |
| --- | --- |
| [Problem bank](https://code-sprint.com/platform/problem-bank) | Browse public problem statements by title and difficulty, then sign in to work through problems. |
| [Coding workspace](https://code-sprint.com/platform/coding-workspace) | Write and submit Python, Java or C++ solutions in Monaco, with asynchronous Judge0 evaluation, test verdicts and submission history. The public JavaScript demo runs locally in the browser; JavaScript/TypeScript are not submission languages. |
| [AI tutor](https://code-sprint.com/platform/ai-tutor) | Reveal progressive hints and request post-submission analysis of approach, time/space complexity, edge cases and improvements. Feedback is guidance, not a substitute for evaluating code. |
| [Learning roadmap](https://code-sprint.com/platform/learning-roadmap) | Review practice history and topic mastery to decide what to practice next. |
| [Coding sprints](https://code-sprint.com/sprints) and [badges](https://code-sprint.com/badges) | Timed practice sessions, achievements and progress tracking. The public leaderboard is not launched. |
| [Contest calendar](https://code-sprint.com/calendar) | Discover programming competitions via CLIST.by with a Kontests.net fallback and calendar export. Availability depends on upstream providers; see [contest integration notes](README-CONTESTS.md). |
| Dashboard and profiles | View activity, streaks, difficulty breakdowns, saved problems, preferences and active sessions. |
| Account and feedback tools | Email verification and password recovery, Google/GitHub OAuth, contact and waitlist forms, and an admin-only inbox. |

### Free Beta

- Free practice; 20 newly revealed hints and 3 completed AI analyses per UTC calendar month.
- The backend usage ledger enforces allowances and accounts for pending analysis jobs, retries and cached results. Already revealed hints and cached analyses do not consume another allowance.
- Pro and institutional offerings are waitlist/pilot information only. Payment collection, checkout and subscriptions are not enabled.
- See [Free Beta operational notes](docs/free-beta-launch.md) for the original rollout details and [pricing](https://code-sprint.com/pricing) for current public information.

## Architecture

CodeSprint uses a modular NestJS backend and a feature-oriented Next.js App Router frontend. Code grading and AI work use asynchronous queues; they are not independent microservices in this repository.

```mermaid
flowchart TB
    UI["Next.js / React\nMonaco, TanStack Query, Zustand"]
    API["NestJS HTTP API\nvalidation, JWT, RBAC, rate limits"]
    Socket["Socket.IO\nauthenticated submission updates"]
    Queue["Redis + Bull queues"]
    Worker["Submission and AI workers"]
    DB[("PostgreSQL + pgvector")]
    Judge["Judge0 code execution"]
    AI["Gemini / LangChain\nstructured hints and analysis"]
    Ext["CLIST.by / Kontests.net\nResend / Cloudinary"]
    UI --> API
    UI <--> Socket
    API --> DB
    API --> Queue
    Queue --> Worker
    Worker --> DB
    Worker --> Judge
    Worker --> AI
    AI --> DB
    Worker --> Socket
    API --> Ext
```

### Submission flow

1. An authenticated client sends `POST /submission` with `problemUuid` (or `slug`), `code` and `language`.
2. The backend validates the request, stores the submission and enqueues a Bull job. The API returns `submissionId` and status.
3. A worker builds a language-specific runner that bundles test cases and submits work to Judge0. It stores verdicts and emits `submission.update` to the appropriate authenticated Socket.IO room.
4. Hidden test input, expected and actual results, and Judge0 tokens are redacted from client responses. A learner may request analysis using `POST /ai/analyze-submission` with their own submission ID. The AI queue, usage ledger, Redis cache and pgvector retrieval support this process.

### Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui / Radix UI |
| UI state / editor | TanStack Query v5, Zustand, self-hosted Monaco Editor, Recharts, Framer Motion |
| Backend | NestJS 11, Passport, TypeORM, Socket.IO |
| Database | PostgreSQL, pgvector (3072-dimensional embeddings), UUID extension |
| Queue & caching | Redis, **Bull 4** (`@nestjs/bull`), ioredis |
| Code execution | Judge0, Python 3, Java, C++17 |
| AI | LangChain, Gemini 2.5 Flash, `gemini-embedding-001`, Zod |
| Integrations | CLIST.by, Kontests.net, Resend, Cloudinary |

## Repository structure

```text
Code-Sprint/
├── backend/
│   ├── src/
│   │   ├── auth/                 # Authentication, sessions, RBAC and rate limits
│   │   ├── problem/              # Catalogue and authoring
│   │   ├── submission/           # Submission service, result privacy and queue processor
│   │   ├── judge/                # Judge0 client and language-specific runners
│   │   ├── ai/                   # Hints and post-submission analysis
│   │   ├── rag/                  # Vector retrieval and embeddings
│   │   ├── usage/                # Free Beta allowance and quota accounting
│   │   ├── engagement/           # Contact/waitlist and admin inbox
│   │   ├── profile/              # Profile, sessions and gamification
│   │   ├── roadmap/              # Topic mastery and learning paths
│   │   ├── sprint/               # Timed practice
│   │   ├── contest/              # Contest aggregation
│   │   ├── common/               # Shared guards, Redis, socket and utilities
│   │   ├── migrations/           # Versioned database changes
│   │   └── data-sourse.ts        # TypeORM CLI data source
│   ├── scripts/                  # Production runtime preparation
│   └── test/                     # HTTP/e2e test configuration
├── frontend/
│   ├── src/app/                  # Public, protected and auth routes; sitemap/robots
│   ├── src/features/             # Feature modules and shared UI components
│   ├── public/                   # Public images and generated editor assets
│   └── scripts/                  # Editor bundling and regression checks
├── docs/
├── codeSprint.postman_collection.json
├── README-CONTESTS.md
├── SEARCH-VISIBILITY-AUDIT.md
└── LICENSE
```

## Getting started

### Prerequisites

- Node.js 20.9+ (prefer Node.js 24 and npm 11, used for the December 29 regression checks).
- PostgreSQL with `pgvector` and `uuid-ossp` available and an appropriate test schema; the NestJS database connection currently expects TLS. Redis reachable by host/port.
- A separate development database and test credentials for enabled external integrations (Judge0, Gemini, OAuth, Resend, Cloudinary). Do not use production credentials or real user data in local tests.
- Both npm lockfiles are committed. Use `npm ci`, not an install that silently changes the dependency tree.

> [!IMPORTANT]
> **Database setup limitation:** The historical migration chain is not yet a turnkey bootstrap for a completely empty database. The oldest migration alters existing `users` and `user_sessions` tables. An isolated fresh-database migration check failed for that reason; the current production schema already has the required migrations. Use a properly prepared, empty-of-user-data development baseline with matching migration history, or run the mocked unit/security tests below without a database. Do not enable `synchronize`, fake migration history, or run migrations against production just to make a local environment start.

### 1. Clone

```bash
git clone https://github.com/CodeSprint-ai/Code-Sprint.git
cd Code-Sprint
```

### 2. Backend

```bash
cd backend
npm ci
cp .env.example .env
```

The example file is a starting point, not a production configuration. Use these currently consumed environment variables, adding the missing keys to your local `.env` as needed. Keep all credentials private; only use dedicated sandbox/development credentials. The values below are descriptions, not actual secrets.

| Variables | Configuration |
| --- | --- |
| `PORT`, `NODE_ENV`, `BASE_URL`, `FRONTEND_URL` | `5000`, `development`, `http://localhost:5000`, `http://localhost:3000` for local URLs. OAuth callback paths are `/auth/google/callback` and `/auth/github/callback` under `BASE_URL`. |
| `DATABASE_URL` | PostgreSQL connection string. Remote and production connections require certificate/hostname verification; only loopback non-production can disable TLS. Use `sslmode=verify-full` for Neon. Ensure compatible extensions and schema. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Development Redis host, port (default 6379), optional password. Current code uses these, not `REDIS_URL` from the older example. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `EMAIL_TOKEN_SECRET`, `RESET_TOKEN_SECRET` | Four separate high-entropy local secrets. Do not reuse production values. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Development OAuth credentials and matching callback registrations. Both providers' client IDs/secrets are currently checked during strategy initialization. |
| `RESEND_API_KEY`, `MAIL_FROM`, `SUPPORT_EMAIL` | Development email configuration. Current mail delivery uses Resend. Avoid sending test emails to real users. |
| `JUDGE0_BASE_URL`, `JUDGE0_RAPID_API_KEY` or `JUDGE0_API_KEY`, `JUDGE0_BASE64` | Authorized Judge0 endpoint and applicable key. Use RapidAPI key for RapidAPI, or `JUDGE0_API_KEY` for a compatible direct endpoint. |
| `GEMINI_API_KEY` | Development key for AI analysis, hints and embeddings; real calls can incur cost. |
| `CLIST_API_USERNAME`, `CLIST_API_KEY`, `CLIST_CACHE_TTL_SECONDS`, `CLIST_RATE_LIMIT_PER_MINUTE` | Contest provider access; cache defaults to 300 seconds and configured request limit defaults to 10/minute. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Development media upload configuration. |

For an already compatible development database, inspect migration status before applying any pending migrations:

```bash
npm run migration:show
npm run migration:run
npm run build
npm run start:prod
```

The API starts on the configured `PORT`. For normal development, `npm run start:dev` is available. The production build generates `dist/main.js`, compiled migrations, and compatibility launcher `dist/src/main.js`. Startup automatically attempts compiled migrations, so do not connect an unprepared database. See [operational notes](docs/free-beta-launch.md) for the earlier migration rollout; those notes describe that historical release.

The runtime and migration CLI share the same PostgreSQL TLS policy. Do not set `NODE_TLS_REJECT_UNAUTHORIZED=0` or disable certificate checks to work around a database error. If using a private CA, configure its certificate via the PostgreSQL connection-string certificate options.

Refresh and reset token consumption uses atomic database updates to prevent concurrent token reuse. Newly issued password reset tokens are stored as hashes; old links remain usable only until their existing expiry. The existing authenticated/public route rate limiter is bounded per process; distributed deployments still need a shared rate limiter.

### 3. Frontend

Open a separate terminal from the repository root, install dependencies and create `frontend/.env.local` (or update the existing key):

```bash
cd frontend
npm ci
```

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

```bash
npm run dev
```

Open `http://localhost:3000`. Public UI and the built-in JavaScript demo can be explored independently, but the real problem catalogue, authentication, submissions and AI features require the configured backend. Only the public API URL is required on the frontend; never place secrets in `NEXT_PUBLIC_*` variables.

`npm run dev` and `npm run build` regenerate the local Monaco editor bundle via `scripts/build-editor.mjs`. There is no CDN fallback. Generated assets are ignored by Git; keep the build scripts and lockfile together. The frontend uses `next/font` and may need internet access during a production build.

## Testing and verification

From `backend/`:

```bash
npm test -- --runInBand
npm run build
npm audit --omit=dev
```

From `frontend/`:

```bash
npm run typecheck
npm run build
node scripts/check-validation.mjs
npm audit
```

With the built frontend running (`npm run start`):

```bash
node scripts/check-seo.mjs http://localhost:3000
node scripts/check-discoverability.mjs http://localhost:3000
```

December 29, 2026 release verification: **108/108 backend tests**, frontend build and 10/10 validation tests, 36/36 SEO checks, 9/9 discoverability checks, and live public editor/API smoke tests passed. Frontend production and full npm audits reported zero findings at the time of the check. These are dated test results, not guarantees that new advisories cannot appear. Unit/security tests use mocks and synthetic data; live smoke tests do not establish end-to-end authenticated OAuth, Judge0 or Gemini behavior on production.

Additional commands are in the respective `package.json` scripts. `npm run lint` in the backend enables auto-fix; `npm run test:e2e` in the backend needs a configured test environment.

## Security and privacy

- JWTs are bound to active, verified, non-revoked user sessions. OAuth requires protected state and verified provider email; Socket.IO also verifies the session and disconnects at expiry.
- Admin-only problem mutations, scoped submission/roadmap access, service-level valid caller UUID/role validation and rejection of malformed lookup IDs before database access. Valid admin access remains explicit.
- Hidden test results and Judge0 tokens are sanitized for REST and real-time events. Submission creation and other sensitive operations have per-instance request limits; the monthly AI quota is separately enforced in PostgreSQL.
- The Monaco editor is built locally with a patched DOMPurify dependency; the build refuses mismatched sanitizer versions. The frontend uses Zod v4 and explicit validation tests.
- Credentials stay in server environment variables; the Postman collection contains placeholders, not live tokens. Do not add secrets to commits, issue comments, screenshots or example configs.
- Report suspected vulnerabilities privately to [codesprint.ai@gmail.com](mailto:codesprint.ai@gmail.com), with reproduction details using fictional data. Do not test against other users' records or production without authorization.

## Search visibility

Public marketing pages include canonical URLs, metadata and structured data, consistent product descriptions, visible questions and answers, and an original [beginner DSA practice guide](https://code-sprint.com/guides/dsa-practice-for-beginners). Private application routes are excluded from indexing. The [sitemap](https://code-sprint.com/sitemap.xml) and [robots.txt](https://code-sprint.com/robots.txt) are generated by Next.js.

The [search visibility audit](SEARCH-VISIBILITY-AUDIT.md) maps natural long-tail queries to their target routes and explains the AEO/GEO approach. Search Console ownership was verified and the sitemap was submitted on December 29, 2026. Preserve the Google verification file when changing public assets. Search indexing and AI citations are external outcomes; no top-ranking or citation guarantee is made.

## Production deployment

| Component | Current deployment | Build/start |
| --- | --- | --- |
| Web client | [code-sprint.com](https://code-sprint.com/) on Vercel | Root `frontend`, `npm ci`, `npm run build` |
| Backend / worker | Render | Root `backend`, `npm ci --include=dev && npm run build`, `node dist/src/main.js` |
| PostgreSQL / vector store | Neon | Existing managed database, migrations coordinated with backend releases |
| Redis | Separate Redis service | Queue and AI cache configuration through backend environment |

Use a separate staging environment with synthetic data. Before deploying, check the target branch and dependency lockfiles, run tests and build, validate migration compatibility and back up data when applicable, then verify deployment and live public/unauthenticated endpoints. Do not change TLS or CORS settings, provider credentials, or production data as part of an unrelated change.

## 👨‍💻 Authors & attribution

### Development team

| Contributor | Role / focus | GitHub |
| --- | --- | --- |
| Syed Moinuddin | System architecture, backend domain modules, database schemas and infrastructure | [@moinuddin2004](https://github.com/moinuddin2004) |
| Muhammad Usman Khan | Full stack, AI/RAG, LangChain/Gemini, vector embeddings | [@MuhammedUsmanKhan](https://github.com/MuhammedUsmanKhan) |
| Jamal Nadeem | Full stack/frontend architecture, problem bank curation, test cases and technical documentation | [@beginnercodee](https://github.com/beginnercodee) |
| Muhammad Saad Usmani | UI/UX, component styling, user experience and documentation | [@Muhammad-Saad-Usmani7](https://github.com/Muhammad-Saad-Usmani7) |

Special thanks to SSUET faculty and ORIC, ASPIRE Pakistan, and the National Idea Bank mentors for their guidance through the academic project and pre-incubation journey.

Follow CodeSprint on [YouTube](https://www.youtube.com/@CodeSprint_ai), [Instagram](https://www.instagram.com/code_sprintai/) and [GitHub](https://github.com/CodeSprint-ai). For feedback or collaboration, use the [contact page](https://code-sprint.com/contact) or [codesprint.ai@gmail.com](mailto:codesprint.ai@gmail.com).

## License

This project is licensed under the [MIT License](LICENSE).

### First-party beta analytics

Signed-in administrators can open `/admin/analytics` (the protected API is `GET /analytics/summary`). It reports aggregate current retained learner counts and the last 30 UTC days of account, submission, sprint, completed AI allowance, support and waitlist records. Country groups use fixed categories and omit groups below five. No account-level data is exported.

Optional website event counts are disabled by default. The client asks for consent and sends only allowlisted page/button, source and screen-size categories to `POST /analytics/event`. It omits credentials and referrers. Browser events have no session/visitor identifiers, are approximate and cannot establish unique users or attributed conversions. The existing Redis instance stores bounded daily counts for up to 90 days (and may evict earlier); analytics stops recording if Redis is unavailable. No new migration, vendor, external account/API token, or dependency is required. Social/referral source dashboards are linked separately.

Synthetic tests: run `npm test -- --runInBand analytics.spec.ts` and, with **brand-new disposable localhost** PostgreSQL/Redis on dedicated fixture ports, run `ANALYTICS_TEST_DATABASE_URL=postgresql://.../analytics_fixture ANALYTICS_TEST_REDIS_PORT=... node -r ts-node/register/transpile-only test/analytics-local-integration.cjs` from backend. From frontend run `node --test tests/analytics.test.mjs` on Node 24+. Never run the fixture against production.

#### Unified social channel snapshots

The existing administrator portal also shows six private provider cards with an observation date, reporting-period provenance, fixed aggregate metric fields and optional provider-reported demographic categories. `GET /analytics/social`, `POST /analytics/social/:provider` and `POST /analytics/social/github/refresh` require an admin JWT. Manual import replaces the entire latest snapshot for that provider. The additive migration creates only a six-provider bounded table and does not populate it; a code rollback retains imported data. Missing metrics remain missing, not zero.

GitHub can refresh its own documented traffic endpoints only if a dedicated server-only `GITHUB_ANALYTICS_TOKEN` is explicitly configured with Administration: read-only on this repository. Never put it in source, the client, or a public environment variable. Refresh is admin-triggered, bounded and time-limited; failures preserve the last snapshot. No other social platform credential is inferred or used; their native dashboards allow manual import until authorized official integrations are separately configured.
