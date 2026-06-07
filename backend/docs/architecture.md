# Architecture

## Overview

JobPilot is an AI-powered job application intelligence platform. It ingests job descriptions, scores them semantically against a structured user profile, and generates tailored application materials — CVs, cover letters, application statements, and STAR answers — using a retrieval-augmented generation pipeline.

Built for a single authenticated user. The data model and auth layer are designed to support multi-tenancy without structural changes.

---

## Infrastructure Topology

```
┌──────────────────────────────────────────────────────────────────────┐
│                            CLIENT                                     │
│                    Next.js 14 · App Router                           │
│           React Hook Form · TanStack Query · Zustand                 │
│               @supabase/supabase-js · shadcn/ui                      │
│                        Deployed on Vercel                            │
└────────────────────────────┬─────────────────────────────────────────┘
                             │ HTTPS
                             │ Authorization: Bearer <supabase_jwt>
┌────────────────────────────▼─────────────────────────────────────────┐
│                         BACKEND API                                   │
│               FastAPI · Python 3.12 · Pydantic v2                    │
│                   Google Cloud Run · europe-west2                    │
│                     Scales to zero · Containerised                   │
│                                                                       │
│  ┌────────────┐  ┌──────────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  /health   │  │  /auth/me    │  │ /profile │  │ /jobs         │  │
│  │            │  │              │  │          │  │ /applications  │  │
│  └────────────┘  └──────────────┘  └──────────┘  └───────────────┘  │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                      JD PIPELINE                                │ │
│  │  Jina Reader → Playwright fallback → trafilatura → Groq parse   │ │
│  │  → Pydantic validation → Vertex AI embed → pgvector store       │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                      LLM ROUTER                                 │ │
│  │  TaskType → Groq (parse) │ Claude (generate) │ Vertex (embed)  │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────┬─────────────────────────┬────────────────────────┬────────────┘
       │                         │                         │
┌──────▼──────────┐   ┌──────────▼──────────┐   ┌────────▼───────────┐
│    Supabase     │   │   Supabase Auth      │   │   External LLMs    │
│  PostgreSQL     │   │   Google OAuth       │   │                    │
│  + pgvector     │   │   JWT issuance       │   │ Groq               │
│  europe-west2   │   │                      │   │ Anthropic Claude   │
│  (London)       │   └─────────────────────-┘   │ Jina Reader API   │
└─────────────────┘                               └────────────────────┘
         │
┌────────▼────────────┐
│  Google Vertex AI   │
│  text-embedding-004 │
│  (production embeds)│
└─────────────────────┘
```

---

## Component Breakdown

### Frontend — Next.js 14 on Vercel
Handles all user interaction. Communicates with the backend exclusively via REST. The Supabase Auth client runs here — manages the Google OAuth redirect flow, stores the JWT session, and attaches the token to every API request via the Authorization header.

Zod schemas on the frontend mirror Pydantic models on the backend — validation logic is consistent across the stack without code sharing.

### Backend API — FastAPI on Google Cloud Run
Stateless API server. Every request passes through `get_current_user` before reaching any router. Business logic lives exclusively in the service layer — routers are thin HTTP wrappers only.

Cloud Run was chosen over Railway or Render because it scales to zero. No idle cost. The container is built by GitHub Actions, pushed to Google Artifact Registry, and deployed on merge to main.

**Architecture pattern — feature-based vertical slices:**
Each feature (profile, jobs, applications) owns its router, schemas, and service. SQLAlchemy models are shared across features because relationships span feature boundaries. The LLM layer is shared because multiple features call it.

```
features/profile/   → router, schemas, service
features/jobs/      → router, schemas, service, pipeline/
features/applications/ → router, schemas, service
models/             → shared SQLAlchemy ORM
llm/                → shared LLM router + clients + prompts
```

**Key architectural rule:**
Routers handle HTTP only — parse request, call service, return response. No business logic in routers. Services own all logic — they call the DB, embeddings, and LLMs. Services never import from FastAPI.

### Database — Supabase PostgreSQL + pgvector
All application data in one place. pgvector stores 384-dimensional embeddings alongside relational data — no separate vector store required.

The West EU (London) region (`europe-west2`) was chosen to match the Cloud Run deployment region, minimising latency between the API and the database.

### Auth — Supabase Auth + Google OAuth
Supabase Auth handles the full OAuth flow and issues JWTs. The backend only verifies — it never issues tokens. `get_current_user` in `core/security.py` decodes the JWT using the Supabase JWT secret and returns the `user_id` from the `sub` claim. Every authenticated router passes this `user_id` to the service layer.

All tables store `user_id` — currently nullable for single-user development, non-nullable once auth is fully enforced.

### Embeddings — Environment-Aware

```
Development:  sentence-transformers, BAAI/bge-small-en-v1.5, 384-dim
              runs locally, no API call, free

Production:   Google Vertex AI, text-embedding-004, 768-dim
              native GCP, no container bloat, no cold start penalty
              consistent with Cloud Run deployment region
```

The embedding service reads `APP_ENV` and selects the appropriate implementation. Both return `list[float]` — the rest of the system is unaware of which provider is active.

### LLM Router
Dispatches LLM calls by task type. Keeps provider logic in one place, controls cost by matching model capability to task requirements.

```
TaskType.JD_PARSE          → Groq  · llama-3.3-70b-versatile  · free
TaskType.PROFILE_CHUNK     → Groq  · llama-3.1-8b-instant     · free
TaskType.CONTENT_GENERATE  → Claude · claude-haiku-4-5         · cheap
TaskType.CONTENT_HIGH_QUAL → Claude · claude-sonnet-4-6        · on demand
TaskType.EMBED             → Vertex AI / sentence-transformers  · free
```

### JD Ingestion Pipeline
Four-stage async pipeline. Runs as a FastAPI `BackgroundTask` in Phase 1 — the pipeline logic is isolated in `features/jobs/pipeline/` so it can be extracted into a Celery worker in Phase 2 without touching the orchestration code.

**Fetching strategy — two layers:**
Jina Reader API (`r.jina.ai/[url]`) is tried first. It handles most job boards and returns clean markdown with a single HTTP call — no browser required. Playwright is the fallback for boards Jina cannot render. This keeps the common path simple and fast, with complexity only for edge cases.

```
Input (URL or raw text)
        │
        ├── URL → Jina Reader API
        │           │
        │        failed / insufficient? → Playwright headless
        │           │
        │         trafilatura extract
        │           (strips nav, ads, boilerplate → clean text)
        │
        └── Raw text ──────────────────┐
                                       │
                              Groq LLM structured parse
                              → ParsedJD schema
                                       │
                              Pydantic validation
                                       │
                              Vertex AI / sentence-transformers embed
                                       │
                              Supabase — jobs table + pgvector index
                                       │
                              job.status → "parsed"
```

### Content Generation Strategy
Content is generated in two modes — automatic and on-demand:

```
After fit scoring completes:
  → CV generated automatically              (always needed)
  → Cover letter generated automatically    (always needed)

On user request:
  → Why this role / company
  → STAR competency answers
  → Custom application question responses
```

All content generation uses RAG — the job embedding is used to retrieve the top-K most relevant profile chunks, which are passed as context to Claude alongside the parsed JD requirements. Generated content is stored in `generated_content` with a `prompt_version` tag for tracking prompt improvements over time.

---

## Data Flows

### Authentication
```
1. User clicks "Sign in with Google" on Next.js frontend
2. @supabase/supabase-js handles OAuth redirect to Google
3. Google returns auth code → Supabase exchanges for session
4. Supabase issues JWT (sub = user_id, audience = "authenticated")
5. Frontend stores session, attaches JWT to all API requests
6. FastAPI get_current_user verifies JWT using SUPABASE_JWT_SECRET
7. user_id extracted from payload.sub, passed to service layer
8. All DB queries filtered by user_id
```

### Profile Ingestion
```
1. User fills multi-step profile form on Next.js
2. Each section POSTed to corresponding profile endpoint
3. get_current_user extracts user_id from JWT
4. Profile data saved to normalised tables (experiences, projects, etc.)
5. service._build_chunk_text() converts record to embeddable string
6. embed() — Vertex AI or sentence-transformers → 384/768-dim vector
7. ProfileChunk written to Supabase with source_id + embedding
8. Chunks available immediately for fit scoring and content generation
```

### JD Ingestion
```
1. User submits URL or pastes raw JD text on Next.js
2. POST /jobs/ingest → job record created, status: pending
3. FastAPI BackgroundTask queued
4. Pipeline runs async (fetcher → extractor → parser → embedder)
5. job.status updated through: pending → processing → parsed (or failed)
6. Frontend polls GET /jobs/{id} until status is terminal
7. On parsed: redirect to job analysis view with fit score trigger
```

### Fit Scoring
```
1. POST /jobs/{id}/score
2. job.parsed_jd fetched from DB
3. pgvector cosine similarity search:
   job.embedding vs profile_chunks.embedding
   → top-K most relevant chunks retrieved
4. Claude Haiku call:
   system prompt: expert technical recruiter
   context: retrieved profile chunks
   task: score candidate against JD, return structured assessment
5. FitScore validated via Pydantic
6. Stored in applications.fit_score JSONB
7. CV + cover letter generation triggered automatically
```

### Content Generation (RAG)
```
1. POST /applications/{id}/generate with content_type
2. Application + linked Job fetched from DB
3. pgvector search: job.embedding vs profile_chunks
   → retrieves most relevant experience, projects, achievements
4. Claude call:
   retrieved profile chunks  →  RAG context
   parsed JD requirements    →  targeting signal
   content_type              →  prompt template selection
5. Generated text stored in generated_content
   with application_id + prompt_version
```

---

## Deployment Pipeline

```
git push → main branch
        │
        ▼
GitHub Actions
        │
        ├── pytest (unit tests — service layer only)
        ├── ruff check (lint)
        ├── ruff format --check
        │
        ▼
Docker build (./backend)
        │
        ▼
Push to Google Artifact Registry
gcr.io/PROJECT_ID/jobpilot-api:sha
        │
        ▼
gcloud run deploy
  --region europe-west2
  --set-secrets from GCP Secret Manager
        │
        ▼
Cloud Run serves new revision
Zero-downtime rolling deploy
```

Secrets are stored in GCP Secret Manager and injected at deploy time — no secrets in the container image or environment files.

---

## Phase Roadmap

| Phase | Scope |
|---|---|
| **1 — current** | Profile · JD ingestion pipeline · Fit scoring · Content generation (CV, cover letter, on-demand) · Application tracker · Supabase Auth |
| **2** | LangGraph multi-agent orchestration · Celery + Upstash Redis task queue · LangSmith observability and prompt evals |
| **3** | Funnel analytics · dbt models over application data · Pattern detection (which role types, companies, seniority levels convert) |