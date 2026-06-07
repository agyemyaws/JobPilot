# JobPilot

> AI-powered job application intelligence platform.
> Built to solve a real problem — actively used during my own job search as an ML engineer.

Most job boards help you find roles. Once you decide to apply, you're on your own — rewriting your CV, drafting a cover letter at midnight, and hoping you remember which version you sent where. After applying to dozens of jobs and watching my spreadsheet tracking system fall apart, I thought: I literally build software for a living. Why am I doing this manually?

I built JobPilot to fix that. Paste a job URL or description, score how well it fits your profile, generate tailored application materials grounded in your actual experience, and keep every application organised in one place.

---

## Table of Contents

- [The Problem](#the-problem)
- [What JobPilot Does](#what-jobpilot-does)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [API Endpoints](#api-endpoints)
- [Deployment](#deployment)
- [Development Commands](#development-commands)
- [Documentation](#documentation)

---

## The Problem

Job searching is exhausting. Not just the rejections — it's the repetitive work that comes with every application.

You know you should tailor every CV and cover letter to the role. But after the tenth rewrite, they all start sounding the same. Meanwhile, you're juggling a spreadsheet (or three) to track where you applied, which version you sent, and what stage each application is at. When a recruiter asks a follow-up question, you're digging through folders trying to remember what you wrote.

A few things make this harder than it looks:

- **Tailoring doesn't scale.** Each job description uses different language, priorities, and keywords. Manually realigning your experience for every role takes 30–90 minutes — per application.
- **Generic AI output isn't enough.** Pasting your resume and a JD into ChatGPT produces cover letters that sound like everyone else's. Recruiters spot it immediately. The fix isn't "use AI" — it's grounding generation in a structured profile of who you actually are.
- **Your experience lives in fragments.** Skills, projects, and achievements are scattered across old CV versions, LinkedIn, and notes. There's no single source of truth that AI (or you) can reliably draw from.
- **Tracking breaks down fast.** Spreadsheets work for five applications. They don't work for fifty — especially when each role has its own tailored documents, fit score, and funnel status.

JobPilot treats this as an engineering problem: ingest the job, retrieve the right parts of your profile, generate materials you can edit and own, and track everything in one system.

---

## What JobPilot Does

- **Profile knowledge base** — structured profile across normalised tables (personal, experience, projects, skills, achievements, education); each save triggers chunking and local embedding for semantic retrieval
- **Profile CRUD** — full create, read, update, and delete for every profile section, plus inspection of vector chunks
- **JD ingestion pipeline** — accepts a URL or pasted text, fetches via Jina Reader (Playwright fallback optional), extracts structured data via Groq, stores parsed JD with embeddings; runs asynchronously in the background after ingest
- **Semantic fit scoring** — pgvector retrieves the most relevant profile chunks for a given JD; Claude analysis returns strengths, gaps, and an apply recommendation
- **Content generation** — RAG-powered CV and cover letter; why-role answers, STAR answers, and custom question responses on demand
- **Application tracker** — funnel from saved through to offer or rejection, with generated content linked to each application
- **Auth and guardrails** — Supabase JWT verification (ES256 via JWKS, HS256 legacy fallback), per-user rate limiting, CORS allowlist

---

## Tech Stack

### Backend
| Tool | Purpose |
|---|---|
| **FastAPI** | Async API framework, Python 3.12 |
| **SQLAlchemy 2.0 async** | ORM with async session management |
| **Alembic** | Database migrations, one per feature |
| **Pydantic v2** | Request/response validation, typed settings |
| **pgvector** | Vector similarity search inside PostgreSQL |
| **sentence-transformers** | Local embeddings for development (`BAAI/bge-small-en-v1.5`, 384-dim) |
| **Groq** | JD parsing and profile chunking — Llama 3.3 70B / 3.1 8B |
| **Anthropic Claude** | Fit scoring and content generation — Haiku default, Sonnet for high quality |
| **Jina Reader API** | Primary JD fetching — clean markdown from any URL |
| **Playwright** | Optional fallback fetcher (`uv sync --extra pipeline`) |
| **trafilatura** | Content extraction — strips boilerplate from fetched HTML |
| **python-jose + httpx** | JWT verification — ES256 via Supabase JWKS, HS256 legacy fallback |
| **uv** | Python package management |

### Frontend
| Tool | Purpose |
|---|---|
| **Next.js 15** (App Router) | React framework |
| **React 19** | UI runtime |
| **TypeScript** | End-to-end type safety |
| **Tailwind CSS** | Styling |
| **React Hook Form + Zod** | Form validation |
| **TanStack Query** | Server state, caching, background refetching |
| **Zustand** | Lightweight client state |
| **@supabase/supabase-js** | Auth client, session management, JWT handling |

### Infrastructure
| Service | Purpose |
|---|---|
| **Supabase** | PostgreSQL + pgvector + Auth (Google OAuth) |
| **Google Cloud Run** | Containerised FastAPI, scales to zero |
| **Google Artifact Registry** | Container image storage |
| **Google Vertex AI** | Production embedding model (planned) |
| **Vercel** | Next.js frontend hosting |
| **GitHub Actions** | CI/CD — test, lint, build, deploy on merge to main |

---

## Project Structure

```
JobPilot/
├── backend/
│   ├── app/
│   │   ├── main.py                      # app factory, lifespan, CORS, router registration
│   │   ├── config.py                    # typed settings via pydantic-settings
│   │   ├── database.py                  # async SQLAlchemy engine + session factory
│   │   ├── dependencies.py              # shared FastAPI dependencies
│   │   │
│   │   ├── core/
│   │   │   ├── security.py              # JWKS JWT verification, get_current_user, rate limit hook
│   │   │   ├── rate_limit.py            # in-process sliding-window limiter
│   │   │   └── exceptions.py            # global exception handlers
│   │   │
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── router.py            # GET /auth/me
│   │   │   │   └── schemas.py
│   │   │   ├── profile/
│   │   │   │   ├── router.py            # profile CRUD + chunks
│   │   │   │   ├── schemas.py
│   │   │   │   ├── service.py           # ingest, chunk, embed, retrieve
│   │   │   │   └── models.py            # Profile, Experience, Project, Skill, Achievement, ProfileChunk
│   │   │   ├── jobs/
│   │   │   │   ├── router.py            # ingest (async), list, get, score
│   │   │   │   ├── schemas.py
│   │   │   │   ├── service.py           # pipeline orchestration + fit scoring
│   │   │   │   ├── models.py            # Job
│   │   │   │   └── pipeline/
│   │   │   │       ├── fetcher.py       # Jina Reader → Playwright fallback
│   │   │   │       ├── extractor.py     # trafilatura content extraction
│   │   │   │       └── parser.py        # Groq LLM → ParsedJD schema
│   │   │   └── applications/
│   │   │       ├── router.py            # CRUD + generate content
│   │   │       ├── schemas.py
│   │   │       ├── service.py           # tracker + RAG content generation
│   │   │       └── models.py            # Application, GeneratedContent
│   │   │
│   │   ├── shared/
│   │   │   ├── enums.py                 # ChunkType, JobStatus, ApplicationStatus, ContentType, TaskType
│   │   │   ├── utils.py
│   │   │   ├── constants.py             # EMBEDDING_DIM, TOP_K_CHUNKS, etc.
│   │   │   └── db_mixins.py             # UUID pk, timestamps
│   │   │
│   │   └── llm/
│   │       ├── router.py                # LLMRouter — Groq / Anthropic / embed dispatch
│   │       ├── embeddings.py            # sentence-transformers preload + embed_text
│   │       └── prompts/
│   │           ├── jd_parser.py
│   │           └── content_generator.py
│   │
│   ├── alembic/
│   │   └── versions/                    # 001–005, one migration per feature
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_health.py
│   │   ├── test_auth/
│   │   │   └── test_router.py
│   │   └── test_profile/
│   │       ├── test_router.py
│   │       ├── test_service.py
│   │       └── test_schemas.py
│   ├── docs/                            # architecture, data-model, decisions, local-dev, api-paths
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── alembic.ini
│   └── .env.example
│
├── frontend/
│   ├── app/
│   │   ├── login/page.tsx
│   │   ├── auth/callback/page.tsx
│   │   └── (dashboard)/
│   │       ├── dashboard/page.tsx
│   │       ├── profile/page.tsx
│   │       ├── jobs/page.tsx
│   │       └── applications/            # list, new, detail, documents
│   ├── components/
│   │   ├── ui/                          # Button, Badge, Breadcrumbs
│   │   ├── layout/                      # Sidebar, TopBar
│   │   ├── profile/                     # ProfilePageClient, ProfileView, ProfileEditor, ProfileForm
│   │   ├── dashboard/                   # ApplicationsTable
│   │   └── applications/                # JobDetailsSidebar
│   └── lib/
│       ├── api.ts                       # typed fetch wrapper for all backend routes
│       ├── types.ts
│       ├── profile-sections.ts
│       ├── auth-session.ts
│       ├── auth-store.ts
│       └── supabase.ts
│
└── .github/workflows/deploy.yml
```

---

## Local Development

### Prerequisites
- Python 3.12+
- Node.js 20+
- [uv](https://docs.astral.sh/uv/) — `curl -LsSf https://astral.sh/uv/install.sh | sh`
- Supabase project with pgvector enabled — see [`docs/supabase-setup.md`](docs/supabase-setup.md)

### Backend

```bash
cd backend

uv sync --extra dev
cp .env.example .env
# fill in DATABASE_URL, SUPABASE_URL (or use Supabase DATABASE_URL auto-detection), API keys

uv run alembic upgrade head
uv run uvicorn app.main:app --reload --reload-exclude ".venv/*"
```

On Windows PowerShell, use `copy .env.example .env` instead of `cp`.

The embedding model preloads at startup (~30s first run). Set `SKIP_EMBED_PRELOAD=1` to skip during quick iteration.

API docs: `http://localhost:8000/docs`

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL
npm run dev
```

Frontend: `http://localhost:3000`

See [`docs/local-dev.md`](docs/local-dev.md) for Supabase OAuth redirect URLs and required API keys.

---

## Environment Variables

### Backend — `.env`

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Supabase Postgres — `postgresql+asyncpg://...` |
| `SUPABASE_URL` | JWT verification via JWKS — auto-derived from `DATABASE_URL` if omitted |
| `SUPABASE_JWT_SECRET` | Optional legacy HS256 secret — not needed for ES256 signing keys |
| `ANTHROPIC_API_KEY` | Fit scoring and content generation |
| `GROQ_API_KEY` | JD parsing and profile chunking |
| `JINA_API_KEY` | Jina Reader API (optional — works without key at lower rate limits) |
| `EMBEDDING_MODEL` | Default `BAAI/bge-small-en-v1.5` |
| `EMBEDDING_DIM` | Default `384` |
| `APP_ENV` | `development` \| `production` |
| `DEBUG` | `true` \| `false` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins — default `http://localhost:3000` |
| `RATE_LIMIT_PER_MINUTE` | Per-user request cap after JWT verification — default `120` |
| `SKIP_EMBED_PRELOAD` | Set to `1` to skip embedding model preload at startup |

### Frontend — `.env.local`

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | From Supabase dashboard → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase dashboard → Settings → API |
| `NEXT_PUBLIC_API_URL` | Backend origin only — `http://localhost:8000` (no path prefix) |

---

## API Endpoints

All routes are mounted at the root — no `/api/v1` prefix. See [`docs/api-paths.md`](docs/api-paths.md).

### Root and health
```
GET  /                                      → API name and doc links
GET  /health                                → health check
```

### Auth
```
GET  /auth/me                               → current user from JWT
```

### Profile
```
GET    /profile                             → full profile (all sections)
POST   /profile/personal                    → save personal info
POST   /profile/experience                    → add work experience
PATCH  /profile/experience/{id}             → update experience
DELETE /profile/experience/{id}             → delete experience
POST   /profile/project                       → add project
PATCH  /profile/project/{id}                → update project
DELETE /profile/project/{id}                → delete project
POST   /profile/skills                        → add skill category
PATCH  /profile/skills/{id}                 → update skills
DELETE /profile/skills/{id}                 → delete skills
POST   /profile/achievement                   → add achievement
PATCH  /profile/achievement/{id}            → update achievement
DELETE /profile/achievement/{id}              → delete achievement
POST   /profile/education                     → add education
PATCH  /profile/education/{id}              → update education
DELETE /profile/education/{id}              → delete education
GET    /profile/chunks                        → list vector chunks
DELETE /profile/chunks/{id}                 → remove a chunk
```

### Jobs
```
POST   /jobs/ingest                         → submit URL or raw JD text (pipeline runs in background)
GET    /jobs                                → list ingested jobs
GET    /jobs/{id}                           → get job + parsed JD
POST   /jobs/{id}/score                     → run fit scoring against profile
```

### Applications
```
POST   /applications                        → create application for a job
GET    /applications                        → list all with status + scores
GET    /applications/{id}                   → get application detail
PATCH  /applications/{id}                   → update status, notes
POST   /applications/{id}/generate          → generate content on demand
GET    /applications/{id}/content           → list all generated content
```

---

## Deployment

### Backend → Google Cloud Run

```bash
gcloud builds submit --tag gcr.io/PROJECT_ID/jobpilot-api ./backend

gcloud run deploy jobpilot-api \
  --image gcr.io/PROJECT_ID/jobpilot-api \
  --platform managed \
  --region europe-west2 \
  --allow-unauthenticated \
  --set-secrets DATABASE_URL=jobpilot-db-url:latest \
  --set-secrets SUPABASE_URL=jobpilot-supabase-url:latest \
  --set-secrets ANTHROPIC_API_KEY=jobpilot-anthropic-key:latest \
  --set-secrets GROQ_API_KEY=jobpilot-groq-key:latest
```

Set `ALLOWED_ORIGINS` to your Vercel frontend URL in production.

### Frontend → Vercel

Push to main. Vercel deploys automatically via GitHub integration.

---

## Development Commands

```bash
cd backend

# lint + format
uv run ruff check app/ --fix && uv run ruff format app/

# tests
uv run pytest

# optional Playwright for JD fetch fallback
uv sync --extra pipeline
playwright install chromium

# new migration after model change
uv run alembic revision --autogenerate -m "describe_the_change"
uv run alembic upgrade head

# rollback last migration
uv run alembic downgrade -1
```

---

## Documentation

| Doc | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | System design, infrastructure topology, data flows |
| [`docs/data-model.md`](docs/data-model.md) | Table schemas, relationships, indexing |
| [`docs/decisions.md`](docs/decisions.md) | Engineering decision records — tool choices and tradeoffs |
| [`docs/local-dev.md`](docs/local-dev.md) | Dev server commands, required keys, Supabase redirect URLs |
| [`docs/api-paths.md`](docs/api-paths.md) | Route prefixes and frontend API URL convention |
| [`docs/supabase-setup.md`](docs/supabase-setup.md) | pgvector, OAuth, JWT, connection string checklist |
