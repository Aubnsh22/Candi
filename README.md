# Candi — AI-Powered Internship Application Platform

Candi helps students **automatically find internships and apply only to highly relevant
positions**. Every morning it collects new internships, ranks them with an AI matching
engine, picks the best matching CV, generates a tailored cover letter, and either applies
by email or queues the application for one-click manual completion.

> **Quality over quantity.** Candi applies to a **maximum of 15 internships per day** — and
> only the ones that score **≥ 85%**. If there are 3 great matches, it applies to 3. If there
> are 40, it applies to the best 15.

Target markets: **Morocco** (primary), France, Belgium, Canada.
Target users: AI, Data Science, Machine Learning, Software Engineering and Full-Stack students.

---

## Table of contents

- [Architecture overview](#architecture-overview)
- [Folder structure](#folder-structure)
- [Database schema](#database-schema)
- [How the daily pipeline works](#how-the-daily-pipeline-works)
- [API documentation](#api-documentation)
- [Local development](#local-development)
- [Deployment guide](#deployment-guide)
- [Environment variables](#environment-variables)
- [Future improvements](#future-improvements)

---

## Architecture overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Next.js 15 (App Router)                        │
│                                                                        │
│  Frontend (RSC + Client)          API Routes (Node runtime)           │
│  ─────────────────────────        ─────────────────────────           │
│  /login /register /dashboard      /api/auth/*    /api/cvs/*            │
│  /cvs /profiles /jobs             /api/profiles  /api/preferences      │
│  /applications                    /api/jobs      /api/applications     │
│  /manual-applications             /api/manual-applications/*           │
│  /reports /settings               /api/reports   /api/dashboard        │
│                                   /api/pipeline/run /api/cron/daily    │
│                                                                        │
│  Auth: NextAuth v5 (JWT) ── middleware route protection               │
└───────────────┬───────────────────────────────────┬──────────────────┘
                │                                     │
        ┌───────▼────────┐                  ┌─────────▼──────────┐
        │  Prisma ORM     │                  │   Service layer    │
        │  PostgreSQL     │                  │  (src/lib)         │
        └───────┬────────┘                   │                    │
                │                            │  AI engine (Groq)  │
                │                            │  ├ CV analysis     │
                │                            │  ├ Matching        │
                │                            │  ├ CV selection    │
                │                            │  └ Cover letters   │
                │                            │  Job collectors    │
                │                            │  ├ LinkedIn/Indeed │
                │                            │  ├ Rekrute/Emploi  │
                │                            │  └ Sample provider │
                │                            │  Daily pipeline    │
                │                            │  Email (Nodemailer)│
                │                            └────────────────────┘
                │
        Scheduler: Vercel Cron / GitHub Actions / docker-compose cron
                   → POST /api/cron/daily (Bearer CRON_SECRET)
```

**Design principles**

- **Graceful degradation** — every external dependency (Groq, SMTP, live scraping) is
  optional. Without a Groq key the deterministic engine still analyzes CVs and scores jobs;
  without SMTP the pipeline records applications and skips sending; live scraping is opt-in
  and falls back to the sample provider so the product is always demonstrable.
- **Deterministic matching core** — scores are reproducible (skills 40 / tech 25 / location 15
  / education 10 / language 10). Groq only enriches explanations and writes cover letters.
- **Modular collectors** — adding a new job source is one class implementing `Collector`.
- **Security-first** — JWT sessions, route middleware, rate limiting, Zod validation, file
  type/size validation, audit logs, secret-protected cron.

**Tech stack:** Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL, Prisma,
NextAuth v5, Zod, Nodemailer, Groq SDK, pdf-parse, mammoth, Recharts.

---

## Folder structure

```
candi/
├── prisma/
│   ├── schema.prisma          # Full data model
│   └── seed.ts                # Demo user + sample jobs
├── scripts/
│   └── run-daily.ts           # CLI entry for the daily pipeline
├── src/
│   ├── auth.ts                # NextAuth v5 (Credentials, JWT)
│   ├── auth.config.ts         # Edge-safe auth config (middleware)
│   ├── middleware.ts          # Route protection
│   ├── app/
│   │   ├── layout.tsx         # Root layout + providers
│   │   ├── page.tsx           # Marketing landing page
│   │   ├── login/ register/   # Auth pages
│   │   ├── (dashboard)/       # Protected app shell + pages
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/ cvs/ profiles/ jobs/
│   │   │   ├── applications/ manual-applications/
│   │   │   └── reports/ settings/
│   │   └── api/               # REST API route handlers
│   ├── components/
│   │   ├── ui/                # shadcn primitives + toast
│   │   └── dashboard/         # Sidebar, topbar, shared widgets
│   ├── lib/
│   │   ├── db.ts logger.ts api.ts rate-limit.ts
│   │   ├── validations.ts constants.ts storage.ts email.ts
│   │   ├── ai/                # groq, cv-analysis, matching, cv-selection, cover-letter, taxonomy
│   │   ├── cv/                # extract (pdf/docx), process
│   │   ├── jobs/              # collectors + collect orchestrator
│   │   └── pipeline/          # daily pipeline
│   └── types/                 # shared types + next-auth augmentation
├── Dockerfile  docker-compose.yml  vercel.json
├── .env.example
└── README.md
```

---

## Database schema

PostgreSQL via Prisma. Core models:

| Model               | Purpose |
|---------------------|---------|
| `User`              | Account + auth (bcrypt password hash, role). |
| `Account`/`Session`/`VerificationToken` | NextAuth adapter tables (optional OAuth). |
| `CV`                | Uploaded CV metadata, file path, extracted text, status. |
| `Profile`           | AI-generated profile per CV (skills, tech, projects, focus areas…). |
| `Preference`        | Cities, countries, internship types, languages, min score, daily cap, auto-apply. |
| `Job`               | Collected internship (source, company, title, description, recruiter email, URL, dates). De-duplicated by `(source, externalId)` and `contentHash`. |
| `JobMatch`          | Per-user weighted score breakdown + reasons. |
| `Application`       | Automatic (email) applications with cover letter + send status. |
| `ManualApplication` | Queued manual applications (no recruiter email). |
| `Report`            | Daily report with totals + structured details. |
| `ActivityLog`       | Audit trail (actions, entity, ip, user-agent). |

Key enums: `CvStatus`, `JobStatus`, `ApplicationStatus`, `ApplicationMode`, `ManualStatus`,
`UserRole`. See [`prisma/schema.prisma`](prisma/schema.prisma) for the full definition.

---

## How the daily pipeline works

`src/lib/pipeline/daily.ts` → `runDailyForUser(userId)`:

1. **Collect** fresh jobs from all enabled collectors into the global pool (dedup + 24h priority).
2. **Score** every unprocessed job against each validated CV profile and **select the best CV**.
3. **Threshold** — keep only jobs `≥ minMatchScore` (floor 85).
4. **Sort & cap** — order by score, take at most `maxDailyApplications` (hard max 15).
5. **Apply**:
   - *Case A* — recruiter email present & auto-apply on → generate cover letter, send email
     (with CV attached), save `Application`.
   - *Case B* — no recruiter email → generate cover letter, add to **Manual Applications**.
6. **Report & notify** — write the daily `Report` and email a summary.

Trigger it via the protected endpoint, the CLI (`npm run cron:daily`), or the in-app
**“Run now”** button.

---

## API documentation

All responses use the envelope `{ "success": boolean, "data"?: T, "error"?: string }`.
Authenticated routes require a valid NextAuth session cookie.

| Method | Endpoint | Auth | Description |
|-------|----------|------|-------------|
| POST | `/api/auth/register` | – | Create account (`name,email,password,confirmPassword`). |
| * | `/api/auth/[...nextauth]` | – | NextAuth sign-in/out/session. |
| GET | `/api/cvs` | ✓ | List CVs (with profile summary). |
| POST | `/api/cvs` | ✓ | Upload CV (`multipart/form-data`: `file`, `label`) → analyzed. |
| GET/PATCH/DELETE | `/api/cvs/{id}` | ✓ | Get / rename or validate / delete a CV. |
| POST | `/api/cvs/{id}/reanalyze` | ✓ | Re-run analysis. |
| GET | `/api/cvs/{id}/file` | ✓ | Stream the original file. |
| GET | `/api/profiles` | ✓ | List profiles. |
| GET/PATCH | `/api/profiles/{id}` | ✓ | Get / update / validate profile. |
| GET/PUT | `/api/preferences` | ✓ | Get / update preferences. |
| GET | `/api/jobs` | ✓ | List jobs (`?q=&source=&status=&take=`). |
| GET | `/api/applications` | ✓ | List automatic applications. |
| GET | `/api/manual-applications` | ✓ | List manual applications. |
| PATCH | `/api/manual-applications/{id}` | ✓ | Update status (`COMPLETED`/`DISMISSED`). |
| GET | `/api/reports` | ✓ | List daily reports. |
| GET | `/api/dashboard` | ✓ | Aggregated metrics + recent activity. |
| POST | `/api/pipeline/run` | ✓ | Run the pipeline for the current user. |
| GET/POST | `/api/cron/daily` | secret | Run pipeline for all users (`Authorization: Bearer CRON_SECRET`). |

---

## Local development

**Prerequisites:** Node 20+, a PostgreSQL database (or Docker).

```bash
# 1. Install
npm install

# 2. Configure env
cp .env.example .env        # then edit values

# 3. Start PostgreSQL (option A: docker)
docker compose up -d db

# 4. Apply schema + seed demo data
npm run prisma:migrate      # or: npx prisma migrate dev --name init
npm run db:seed

# 5. Run
npm run dev                 # http://localhost:3000
```

Demo login: **demo@candi.app / Candi1234!**

Useful scripts: `npm run build`, `npm run typecheck`, `npm run prisma:studio`,
`npm run cron:daily`.

---

## Deployment guide

### Option 1 — Docker Compose (self-hosted, all-in-one)

```bash
cp .env.example .env        # set AUTH_SECRET, GROQ_API_KEY, SMTP_*, CRON_SECRET
docker compose up -d --build
```

This starts PostgreSQL, the app (migrations auto-applied on boot), and a cron container that
hits `/api/cron/daily` at 08:00 daily. App on `http://localhost:3000`.

### Option 2 — Vercel + managed Postgres

1. Create a Postgres database (Neon, Supabase, Vercel Postgres) and copy its `DATABASE_URL`.
2. Import the repo into Vercel and set the [environment variables](#environment-variables).
3. Run `npx prisma migrate deploy` against the database (locally or in a build step).
4. `vercel.json` already registers the **daily cron at 08:00** → `/api/cron/daily`
   (Vercel sends the `Authorization: Bearer $CRON_SECRET` header automatically).

### Option 3 — Any Node host

`npm run build && npm run start`, point a scheduler (cron, GitHub Actions — see
`.github/workflows/daily-cron.yml`) at `POST /api/cron/daily` with the bearer secret.

---

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string. |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | ✅ | NextAuth signing secret (`openssl rand -base64 32`). |
| `NEXTAUTH_URL` | ✅ (prod) | Public base URL. |
| `AUTH_TRUST_HOST` | ✅ (prod) | Set `true` behind a proxy. |
| `GROQ_API_KEY` | ⛅ optional | Enables AI analysis & cover letters (falls back to heuristics). |
| `GROQ_MODEL` | optional | Default `llama-3.3-70b-versatile`. |
| `SMTP_HOST/PORT/SECURE/USER/PASSWORD` | ⛅ optional | Email sending; without it, sends are skipped & recorded. |
| `EMAIL_FROM` | optional | From header for outgoing mail. |
| `CRON_SECRET` | ✅ | Protects the daily cron endpoint. |
| `UPLOAD_DIR` | optional | CV storage dir (default `uploads`). |
| `MAX_UPLOAD_SIZE_MB` | optional | Default `10`. |
| `ENABLE_SAMPLE_JOBS` | optional | `true` (default) generates demo jobs from keywords. |
| `ENABLE_LIVE_SCRAPING` | optional | `true` enables LinkedIn/Indeed/Rekrute/Emploi collectors. |

See [`.env.example`](.env.example).

---

## Future improvements

- Replace the in-memory rate limiter with Redis/Upstash for multi-instance deployments.
- Background job queue (BullMQ) so CV analysis and the pipeline run asynchronously at scale.
- Hardened, ToS-compliant source connectors and official APIs where available.
- Per-source recruiter-email enrichment and company career-page crawlers.
- Email reply tracking to compute real success/response rates.
- OAuth providers (Google/GitHub) via the included NextAuth adapter tables.
- Object storage (S3/R2) for CVs instead of local disk.
- Multi-language UI (FR/EN) and notification channels (WhatsApp/Telegram).
- Unit/integration test suite (Vitest + Playwright) and CI.

---

© Candi — AI internship application platform.
