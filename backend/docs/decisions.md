# Engineering Decisions

Architecture-level decisions for JobPilot backend and AI pipeline. Each entry records context, the choice made, and tradeoffs accepted.

---

## 001 — Supabase Auth over Clerk/Auth0
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Needed authentication for a personal AI tool. Evaluated Clerk, Auth0, Firebase Auth, and Supabase Auth.

**Decision:**  
Chose Supabase Auth because the database already lives on Supabase. This keeps auth and data in one vendor, enables Row Level Security at the DB layer (not only in the API), and uses native Postgres `user_id` on every table. The backend never issues tokens — it only verifies JWTs from Supabase (`get_current_user` in `core/security.py`).

**Tradeoffs:**  
Ties the project to the Supabase ecosystem. Acceptable at this stage. If the product becomes multi-tenant SaaS with complex org/role models, Clerk becomes the stronger option. JWT verification must track Supabase signing key changes (ES256 via JWKS, with HS256 fallback for legacy projects).

---

## 002 — Google Cloud Run over Railway/Render
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Needed a place to host the FastAPI backend cheaply for low, bursty traffic.

**Decision:**  
Cloud Run scales to zero — no cost when idle. Railway charges a fixed monthly fee regardless of traffic. For a personal project, Cloud Run is effectively free at current usage. Container image is built in CI, pushed to Artifact Registry, and deployed to `europe-west2` on merge to `main`.

**Tradeoffs:**  
More GCP-specific setup (Artifact Registry, IAM, Secret Manager) than a PaaS one-liner. Worth it for cost, production patterns, and colocation with Vertex AI embeddings planned for production.

---

## 003 — LLM routing — Groq for parsing, Claude for generation
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Different tasks need different model quality and cost. Using Claude for everything is expensive and unnecessary for structured extraction.

**Decision:**  
Built a single `LLMRouter` that dispatches by `TaskType`:

| Task | Provider | Model |
|------|----------|--------|
| `JD_PARSE` | Groq | `llama-3.3-70b-versatile` |
| `PROFILE_CHUNK` | Groq | `llama-3.1-8b-instant` |
| `CONTENT_GENERATE` | Anthropic | `claude-3-5-haiku-latest` |
| `CONTENT_HIGH_QUAL` | Anthropic | `claude-sonnet-4-20250514` |
| `EMBED` | Local / Vertex | See 005 |

Groq runs with `temperature=0.1` and `json_mode` for parse tasks. Claude handles fit scoring, CV, cover letter, and on-demand content where prose quality matters.

**Tradeoffs:**  
Two external API keys and a small abstraction layer. Provider outages require handling per client. Total LLM spend stays near zero for parsing; generation cost is bounded by Haiku unless the user explicitly requests high-quality output.

---

## 004 — pgvector in Supabase over a dedicated vector database
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Fit scoring and content generation need semantic retrieval over profile chunks and job embeddings. Options included Pinecone, Qdrant, Weaviate, and pgvector inside existing Postgres.

**Decision:**  
Store embeddings in the same Supabase Postgres database as relational data (`profile_chunks.embedding`, `jobs.embedding`). Use cosine similarity via pgvector HNSW indexes. No separate vector service to deploy, secure, or keep in sync.

**Tradeoffs:**  
Postgres is not optimised for billion-scale vector search; fine for a single-user / low-volume app. Embedding dimension changes require re-embedding (see 005). At very large chunk counts, a dedicated vector DB could outperform — unlikely to matter here.

---

## 005 — Environment-aware embeddings (local dev, Vertex in production)
**Date:** June 2026  
**Status:** Adopted (dev implemented; production Vertex planned)

**Context:**  
Embeddings are needed on every profile save and after JD parsing. Running a transformer inside the Cloud Run container adds image size, cold-start time, and memory pressure. Calling an API on every local save during development adds cost and latency.

**Decision:**  
`embed_text()` selects provider from `APP_ENV`:

- **Development:** `sentence-transformers` with `BAAI/bge-small-en-v1.5`, 384 dimensions, normalised vectors, no API call.
- **Production (planned):** Google Vertex AI `text-embedding-004`, 768 dimensions, same GCP region as Cloud Run.

Both return `list[float]`; callers do not branch on provider. Production path is stubbed with `NotImplementedError` until Vertex is wired before first prod deploy.

**Tradeoffs:**  
Dev and prod embedding spaces differ (384 vs 768) — production cutover requires a one-time re-embed migration. Local dev is fast and free; prod avoids shipping PyTorch into the container. Alternative of one model everywhere (always local or always API) was rejected to optimise each environment separately.

---

## 006 — HNSW indexes over IVFFlat for pgvector
**Date:** June 2026  
**Status:** Adopted

**Context:**  
pgvector supports IVFFlat and HNSW index types for approximate nearest-neighbour search.

**Decision:**  
Use HNSW with `vector_cosine_ops`, `m = 16`, `ef_construction = 64` on `profile_chunks` and `jobs`. Queries use cosine distance; embeddings are L2-normalised so cosine matches semantic similarity intent.

**Tradeoffs:**  
HNSW uses more memory than IVFFlat and is slower to build on bulk load — negligible at expected data sizes. IVFFlat needs a training/vacuum phase before reliable queries; HNSW works immediately after insert, which suits iterative development and small datasets.

---

## 007 — Auto-generated profile chunks (structured tables → RAG)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Users edit structured profile data (experiences, projects, skills). The AI pipeline needs unstructured, embeddable text for retrieval. Asking users to maintain chunks manually would duplicate work and drift from source of truth.

**Decision:**  
On every profile section save, the service layer builds a canonical text representation (`_build_experience_text`, etc.), embeds it, and upserts a `profile_chunks` row keyed by `source_type` + `source_id`. Metadata JSONB carries structured fields for the LLM without re-querying all tables at generation time.

**Tradeoffs:**  
Extra writes and embedding calls on each profile update. Chunk text format changes require re-chunking existing profiles. Simpler than dual-write by the user; keeps RAG context aligned with the form data they actually maintain.

---

## 008 — RAG for fit scoring and content generation
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Full profile context exceeds model context windows and dilutes signal. Passing entire CV JSON into every prompt is expensive and noisy.

**Decision:**  
Retrieve top-K `profile_chunks` by cosine similarity between `job.embedding` and chunk embeddings, then pass only those chunks to Claude for fit scoring and document generation. Job requirements come from `parsed_jd` JSONB; candidate evidence comes from retrieved chunks.

**Tradeoffs:**  
Retrieval quality depends on chunking and embedding quality — bad chunk boundaries mean missed relevant experience. Simpler than agentic multi-step search; Phase 2 LangGraph may add re-ranking or multi-hop retrieval if needed.

---

## 009 — JD ingestion: Jina Reader first, HTTP fallback, trafilatura extract
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Job URLs span many boards with different HTML, JS rendering, and anti-bot behaviour. Options ranged from raw `httpx`, headless Playwright, paid scrape APIs, to reader services.

**Decision:**  
Pipeline order:

1. **Jina Reader** (`r.jina.ai/{url}`) — single HTTP call, markdown-oriented output, handles most boards without a browser.
2. **Direct HTTP fetch** — fallback if Jina returns insufficient content.
3. **trafilatura** — strips nav, ads, and boilerplate from HTML before LLM parse.

Raw text is always stored on the `jobs` row for retries without re-fetching. Optional `playwright` extra exists in `pyproject.toml` for future edge cases; not on the default hot path to keep the container lean.

**Tradeoffs:**  
Jina adds an external dependency (optional API key). Plain HTTP fallback fails on heavy JS sites until Playwright is enabled. trafilatura can over-strip table-heavy JDs — mitigated by preserving `raw_text` and allowing paste ingest.

---

## 010 — Groq + JSON mode for structured JD parsing
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Parsed job descriptions must map to a stable schema (`title`, `company`, `required_skills`, etc.) for fit scoring and UI. Free-form LLM prose is hard to query and validate.

**Decision:**  
`parse_jd_text()` calls Groq with `response_format: json_object`, system prompt in `llm/prompts/jd_parser.py`, and validates via Pydantic after `parse_json_response()` strips markdown fences. Input truncated to 12k characters to stay within context limits.

**Tradeoffs:**  
Groq JSON adherence is good but not perfect — fence-stripping and validation catch most failures; pipeline marks job `failed` on error. Schema evolution is stored in JSONB (`parsed_jd`) so new fields do not always need migrations.

---

## 011 — JSONB for `parsed_jd`, `fit_score`, and chunk `metadata`
**Date:** June 2026  
**Status:** Adopted

**Context:**  
JD structure and scoring rubrics vary by employer. Normalising every possible field into columns would be slow to migrate and mostly null.

**Decision:**  
Store LLM structured outputs in JSONB with documented schemas in `data-model.md`. Use Postgres `->>` operators where filtering is needed. Relational tables remain for user-edited profile data only.

**Tradeoffs:**  
Weaker DB-level constraints than typed columns. Easier iteration on prompts and scoring dimensions without Alembic churn. Acceptable while analytics (Phase 3 dbt) can still extract keys from JSONB.

---

## 012 — FastAPI `BackgroundTasks` for JD pipeline (Phase 1)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
JD ingest (fetch → extract → parse → embed) can take tens of seconds. Blocking the HTTP request would timeout clients and Cloud Run.

**Decision:**  
`POST /jobs/ingest` creates a `pending` job, returns immediately, and queues `run_ingest_pipeline` via FastAPI `BackgroundTasks`. Frontend polls `GET /jobs/{id}` until `parsed` or `failed`. Pipeline code lives in `features/jobs/pipeline/` isolated from HTTP wiring.

**Tradeoffs:**  
Background tasks die if the Cloud Run instance scales down mid-job — acceptable for Phase 1 personal use. Phase 2 replaces this with Celery + Redis without rewriting pipeline stages. No distributed retry or visibility yet.

---

## 013 — Feature-based vertical slices + thin routers
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Needed a structure that scales from a few endpoints to jobs pipeline, applications, and shared LLM without a monolithic `routes.py`.

**Decision:**  
Each feature owns `router.py`, `schemas.py`, `service.py`. Routers parse HTTP, call services, return responses — no business logic. Services own DB, embeddings, and LLM calls. Shared `models/` and `llm/` cross feature boundaries.

**Tradeoffs:**  
Some cross-feature imports (e.g. applications calling jobs scoring). Clearer than a layered MVC where pipeline logic would sprawl. Enforced by convention and tests targeting services, not routers.

---

## 014 — Async SQLAlchemy 2.0 + asyncpg
**Date:** June 2026  
**Status:** Adopted

**Context:**  
FastAPI is async; blocking sync DB calls would stall the event loop under concurrent ingest and API traffic.

**Decision:**  
`create_async_engine` with `postgresql+asyncpg://`, `AsyncSession` per request via `get_db()`, Alembic for migrations.

**Test database split (see 026):**

| Context | `DATABASE_URL` | Why |
|---------|----------------|-----|
| Local dev | Supabase / local Postgres | Real pgvector, matches production |
| `pytest` locally | Conftest default → local Postgres | Integration-style router tests |
| GitHub Actions CI | `sqlite+aiosqlite:///:memory:` | No live DB service in the workflow |

**Tradeoffs:**  
Async SQLAlchemy has a steeper learning curve than sync + thread pool. SQLite in CI does not exercise pgvector or Postgres-specific migrations — caught when running Alembic against Supabase locally or in staging.

---

## 015 — Split content generation: automatic vs on-demand
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Generating every document type after every fit score would waste tokens and latency. Users always need a CV and cover letter; other materials depend on the application form.

**Decision:**  
After fit scoring: auto-generate `cv` and `cover_letter`. On user request: `why_role`, `star_answer`, `summary`, `custom`. Each generation stored in `generated_content` with `prompt_version` for A/B comparison across prompt iterations.

**Tradeoffs:**  
Users must trigger secondary content manually. Lower cost and faster “happy path” after scoring. `prompt_version` is a string tag, not a full experiment platform — sufficient until LangSmith in Phase 2.

---

## 016 — `europe-west2` colocation (Supabase, Cloud Run, Vertex)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
API, database, and embedding API latency add up on every profile save and JD ingest.

**Decision:**  
Deploy Cloud Run to London (`europe-west2`). Create Supabase project in the same region when available. Plan Vertex embedding calls in the matching GCP region.

**Tradeoffs:**  
Locks primary infrastructure to EU-West. Fine for a UK-based personal tool; US job boards are unaffected (fetch latency is dominated by target site, not region).

---

## 017 — Alembic: one migration per feature
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Schema changes need safe rollbacks during rapid iteration.

**Decision:**  
Separate migrations: profile tables → chunks → jobs → applications → generated_content. Never combine unrelated tables in one revision.

**Tradeoffs:**  
More migration files than a single initial schema. Isolated rollbacks and clearer history when a feature is backed out.

---

## 018 — `uv` for Python dependency and CI
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Needed fast, reproducible installs for local dev, Docker, and GitHub Actions.

**Decision:**  
`pyproject.toml` + `uv.lock`; CI runs `uv sync --extra dev`. Dockerfile installs via `uv pip install --system`.

**Tradeoffs:**  
Team must have `uv` installed locally. Faster than pip-only workflows; lockfile keeps CI and container aligned.

---

## 019 — Phase 2 deferrals (explicit non-decisions for now)
**Date:** June 2026  
**Status:** Planned

**Context:**  
Architecture doc describes a longer roadmap. These were evaluated and intentionally deferred to avoid over-building Phase 1.

**Deferred:**

| Capability | Phase 2+ choice | Why not now |
|------------|-----------------|-------------|
| Task queue | Celery + Upstash Redis | BackgroundTasks sufficient for single user |
| Orchestration | LangGraph multi-agent | Linear pipeline + RAG covers MVP |
| Observability | LangSmith | `prompt_version` + logs enough initially |
| Analytics | dbt over application JSONB | Needs volume of applications first |

**Tradeoffs:**  
Known rework when promoting BackgroundTasks to Celery. Pipeline package layout already anticipates extraction to a worker process.

---

## 020 — Lifespan startup warmup (JWKS + embedding model)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
First authenticated request after a cold start was slow for two independent reasons: fetching Supabase JWKS over the network, and loading `sentence-transformers` into memory (~30s on first run). Both happen before any business logic runs.

**Decision:**  
FastAPI `lifespan` hook runs at startup:

1. **`warm_jwks_cache()`** — fetches and `@lru_cache`-stores Supabase public signing keys before the first JWT arrives.
2. **`preload_model()`** — loads the embedding model once so profile saves and JD ingest do not pay the download/load cost per request.

`SKIP_EMBED_PRELOAD=1` skips step 2. Read via `os.getenv` in `main.py` (not Pydantic Settings) — see 026. JWKS warmup logs a warning and retries on first auth if Supabase is unreachable at boot.

**Tradeoffs:**  
Startup takes longer and uses more memory even if no embed runs that session. Acceptable trade — predictable latency on first user action matters more than a slower boot for a personal tool. Production Cloud Run cold starts will still pay this once per instance; min-instances=0 keeps cost at zero.

---

## 021 — Per-user in-process rate limiting
**Date:** June 2026  
**Status:** Adopted

**Context:**  
LLM-backed endpoints (ingest, score, generate) are expensive. Even with auth, a leaked JWT or runaway frontend polling could rack up API costs or overload Groq/Anthropic quotas.

**Decision:**  
After JWT verification, `get_current_user` calls a sliding-window limiter keyed by `user:{user_id}`. Default cap: `RATE_LIMIT_PER_MINUTE=120` over a 60-second window. Excess requests return `429` with `Retry-After`.

Implementation is in-process (`core/rate_limit.py`) — no Redis dependency for Phase 1.

**Tradeoffs:**  
Limit is per Cloud Run instance, not global — multiple scaled instances each maintain separate counters. Fine for single-user / low-traffic; replace with Redis or Cloud Armor before opening to multiple concurrent users. Rate limit applies to all authenticated routes equally — no per-endpoint tiers yet.

---

## 022 — Embeddings off the event loop via `asyncio.to_thread`
**Date:** June 2026  
**Status:** Adopted

**Context:**  
`SentenceTransformer.encode()` is CPU-bound and synchronous. Calling it directly inside async service functions blocks the FastAPI event loop, stalling concurrent requests during profile saves and JD pipeline runs.

**Decision:**  
Expose `embed_text_async()` wrapping `embed_text()` in `asyncio.to_thread()`. Profile chunk upserts and the JD ingest pipeline use the async variant; sync `embed_text()` remains for non-async callers and tests.

**Tradeoffs:**  
Thread pool adds overhead for tiny texts — negligible compared to encode time. Does not parallelise batch embedding; one chunk at a time is sufficient at current volume. Vertex AI production path will likely be fully async HTTP and won't need the thread wrapper.

---

## 023 — ORM models co-located with feature slices
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Original layout had a central `app/models/` package. As features grew, every model change touched a shared directory unrelated to the feature being edited.

**Decision:**  
Each feature owns its SQLAlchemy models alongside router, schemas, and service:

```
features/profile/models.py
features/jobs/models.py
features/applications/models.py
```

Shared column behaviour lives in `shared/db_mixins.py` (`UUIDPrimaryKeyMixin`, `TimestampMixin`). Alembic `env.py` imports all models explicitly to populate `Base.metadata`.

**Tradeoffs:**  
Cross-feature relationships (e.g. `Application → Job`) require imports across feature packages. Clearer ownership than a monolithic models folder; matches the vertical-slice structure from 013.

---

## 024 — Root-mounted API routes (no `/api/v1` prefix)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Versioned URL prefixes (`/api/v1/...`) help when multiple API generations coexist. JobPilot has one backend, one frontend, and no external API consumers.

**Decision:**  
Mount all routers at the root: `/profile`, `/jobs`, `/applications`, `/auth/me`. Frontend `NEXT_PUBLIC_API_URL` is the backend origin only — no path suffix. Documented in `docs/api-paths.md`.

**Tradeoffs:**  
Breaking URL changes require coordinated frontend deploys. Acceptable for a single-client app. If a public API is added later, versioned prefixes can be introduced behind a new router mount without moving existing routes.

---

## 025 — `SUPABASE_URL` auto-derived from `DATABASE_URL`
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Supabase projects expose both a Postgres connection string (`db.<ref>.supabase.co`) and an HTTPS project URL (`https://<ref>.supabase.co`). Developers were duplicating the project ref in two env vars.

**Decision:**  
Pydantic settings validator derives `supabase_url` from `database_url` when omitted:

```
db.abcdef.supabase.co  →  https://abcdef.supabase.co
```

`SUPABASE_URL` is still required at runtime — either set explicitly or derived. Used for JWKS fetch; `SUPABASE_JWT_SECRET` remains optional for legacy HS256 only.

**Tradeoffs:**  
Assumes standard Supabase hostname format — breaks if using a connection pooler URL without the `db.<ref>` pattern. Explicit `SUPABASE_URL` override always works.

---

## 026 — Environment variable layering (`Settings`, `os.environ`, CI)
**Date:** June 2026  
**Status:** Adopted

**Context:**  
Configuration comes from several places: developer `.env` files, pytest bootstrapping, GitHub Actions workflow env, and optional runtime flags that should not require a `.env` entry. Import order matters — `Settings()` is instantiated when `app.config` loads, before pytest fixtures run.

**Decision:**  
Three layers, strict precedence (later wins over earlier only where noted):

```
1. conftest.py     os.environ.setdefault(...)   — test defaults, lowest priority
2. .env file       pydantic-settings            — local dev secrets
3. process env     CI workflow env: block         — explicit overrides (CI sqlite, etc.)
```

**Runtime app config — Pydantic Settings (`config.py`):**  
All production-facing values (`DATABASE_URL`, API keys, `RATE_LIMIT_PER_MINUTE`, `APP_ENV`, …) live in typed `Settings`. Validators run at startup (e.g. derive `SUPABASE_URL` from 025). `database_url` is required — no silent default in Settings itself.

**Boot / dev bypass flags — raw `os.getenv`:**  
`SKIP_EMBED_PRELOAD` is checked in `main.py` with `os.getenv`, not Settings. Reason: conftest and CI can set it via `os.environ` before the app imports, without maintaining a `.env` file or adding a Settings field for a test-only switch.

**Test bootstrapping — `conftest.py` before app import:**  
```python
os.environ.setdefault("SKIP_EMBED_PRELOAD", "1")
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://...")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from app.main import app  # Settings() now validates successfully
```

Uses `setdefault`, not assignment — never clobbers values already set by the shell or CI. `get_current_user` is overridden via `app.dependency_overrides` so tests skip real JWT verification.

**CI (`.github/workflows/deploy.yml`):**  
Workflow `env:` sets `DATABASE_URL=sqlite+aiosqlite:///:memory:`, `SKIP_EMBED_PRELOAD=1`, and a dummy `SUPABASE_JWT_SECRET`. These override conftest Postgres defaults for fast, DB-free CI runs.

**Tradeoffs:**  
Two config mechanisms (Settings + raw env) is slightly inconsistent but keeps test/CI setup out of the typed settings surface. Developers running pytest locally hit Postgres unless they export sqlite themselves — intentional for router tests that may need a real DB later. Forgetting `setdefault` ordering causes opaque `Settings` validation errors at import time.
