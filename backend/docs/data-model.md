# Data Model

## Overview

JobPilot uses a single PostgreSQL database (Supabase, europe-west2) with the pgvector extension. Application data is split across two concerns:

- **Relational tables** — structured profile data, job records, applications, generated content. Used for display, editing, and CV generation.
- **Vector chunks** — text embeddings derived from the relational tables. Used exclusively by the AI pipeline for semantic retrieval. Never written directly by the user.

All tables carry `user_id` for multi-tenancy readiness. Currently nullable (single-user development). Will be enforced `NOT NULL` once auth is fully wired.

---

## Entity Overview

```
profiles ──────────────────────────────────────────┐
  ├── profile_experiences                           │
  ├── profile_projects                              │  source for
  ├── profile_skills                                │  ──────────►  profile_chunks
  ├── profile_achievements                          │               (vector embeddings)
  └── profile_education                             │
                                                    ┘
jobs ──────────────────────────────────────────────────────────────
  (embedding stored on the job record itself)

applications
  └── generated_content
```

`profile_chunks` has no foreign keys to `jobs` or `applications`. It is a semantic knowledge base, queried by embedding proximity. The relational link is `source_type` + `source_id` back to whichever profile table the chunk was derived from.

`generated_content` has no `user_id` — ownership is inherited through `application_id → applications.user_id`.

---

## Profile Tables

### `profiles`

One row per user. Stores personal information and acts as the root for all other profile sections.

```
profiles
────────────────────────────────────────────────────────
id                  UUID            PK
user_id             UUID            nullable · unique · indexed
full_name           VARCHAR(255)
current_title       VARCHAR(255)
location            VARCHAR(255)
summary             TEXT
linkedin_url        VARCHAR(500)    nullable
github_url          VARCHAR(500)    nullable
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_experiences`

One row per work role. `achievements` and `tech_stack` stored as JSONB arrays — their length and content vary per role, a separate normalised table adds complexity without query benefit at this scale.

```
profile_experiences
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
title               VARCHAR(255)
company             VARCHAR(255)
start_date          VARCHAR(20)     "2023-01" format — avoids date parsing edge cases
end_date            VARCHAR(20)     nullable — null means current role
achievements        JSONB           string[] — each achievement one item
tech_stack          JSONB           string[]
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_projects`

One row per project.

```
profile_projects
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
name                VARCHAR(255)
role                VARCHAR(255)
description         TEXT
tech_stack          JSONB           string[]
metric              TEXT            nullable — key outcome with number, e.g. "87.3% error reduction"
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_skills`

One row per skill category.

```
profile_skills
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
category            VARCHAR(100)    e.g. "ML & AI Frameworks", "Cloud & Infra"
skills              JSONB           string[]
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_achievements`

Standalone achievements with metrics. Separate from work experience because key achievements often span roles or exist outside a single job context.

```
profile_achievements
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
title               VARCHAR(255)    short label
context             VARCHAR(255)    company or project
description         TEXT            STAR format encouraged
metric              TEXT            quantified result
skills_demonstrated JSONB           string[]
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_education`

```
profile_education
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
degree              VARCHAR(255)
institution         VARCHAR(255)
grade               VARCHAR(100)    nullable — e.g. "Distinction", "First Class Honours"
start_date          VARCHAR(20)
end_date            VARCHAR(20)     nullable
description         TEXT            nullable — relevant modules, dissertation
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

---

### `profile_chunks`

Auto-generated from the profile tables. Never written directly by the user. Created or updated whenever a profile record is saved. Used exclusively by the AI pipeline for semantic retrieval.

```
profile_chunks
────────────────────────────────────────────────────────
id                  UUID            PK
profile_id          UUID            FK → profiles.id · ON DELETE CASCADE
user_id             UUID            nullable · indexed
source_type         VARCHAR(50)     which table this chunk came from — enum below
source_id           UUID            FK to the specific record in source_type table
content             TEXT            the embeddable text representation
embedding           VECTOR(384)     sentence-transformers / Vertex AI output
metadata            JSONB           structured context for the LLM — see below
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

**source_type values:**
```
experience      → derived from profile_experiences
project         → derived from profile_projects
skill           → derived from profile_skills
achievement     → derived from profile_achievements
education       → derived from profile_education
personal        → derived from profiles (summary + title)
```

**Why auto-generate chunks from structured tables?**
The user edits structured data — a form with typed fields. The AI pipeline needs unstructured embeddable text. The service layer bridges this: when an experience record is saved, it builds a text representation (title, company, achievements, tech stack joined into a sentence) and stores the embedding. The user never manually manages chunks.

**metadata JSONB examples by source_type:**
```json
// experience chunk
{
  "company": "Ishango.ai",
  "title": "ML Engineer",
  "tech_stack": ["Python", "FastAPI", "Azure", "Cosmos DB"],
  "date_range": "2023-01 – 2024-06"
}

// project chunk
{
  "name": "SecuraNext",
  "metric": "F1 recovery from 0.13 to 0.94",
  "tech_stack": ["BiLSTM", "LightGBM", "FastAPI", "pgvector"]
}

// skill chunk
{
  "category": "ML & AI Frameworks",
  "skills": ["PyTorch", "LangGraph", "sentence-transformers", "LightGBM"]
}
```

**Indexes:**
```sql
CREATE INDEX ON profile_chunks (user_id);
CREATE INDEX ON profile_chunks (source_type);
CREATE INDEX ON profile_chunks (source_id);
CREATE INDEX ON profile_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
```

---

## Job Tables

### `jobs`

One record per ingested job description. Stores raw input, structured LLM output, and a vector embedding of the full JD for use in fit scoring and content generation retrieval.

```
jobs
────────────────────────────────────────────────────────
id                  UUID            PK
user_id             UUID            nullable · indexed
url                 TEXT            nullable — null if raw text was pasted
raw_text            TEXT            original scraped or pasted content
parsed_jd           JSONB           structured LLM output — schema below
embedding           VECTOR(384)     embedded from parsed_jd content
status              VARCHAR(50)     pipeline status — enum below
source              VARCHAR(50)     url | paste
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

**status values:**
```
pending       → record created, pipeline not started
processing    → pipeline running
parsed        → complete — parsed_jd and embedding populated
failed        → pipeline error — raw_text preserved for retry
```

**parsed_jd JSONB schema:**
```json
{
  "title": "ML Engineer",
  "company": "Anthropic",
  "location": "London / Remote",
  "seniority": "mid-senior",
  "salary_range": "£80k–£110k",
  "role_type": "ML Engineering",
  "required_skills": ["Python", "PyTorch", "LLMs", "RAG", "FastAPI"],
  "preferred_skills": ["LangGraph", "RLHF", "Kubernetes"],
  "responsibilities": [
    "Design and implement LLM-powered features at production scale",
    "Build evaluation pipelines for model quality assessment"
  ]
}
```

**Why preserve raw_text?**
Pipeline retries, prompt improvements, and re-embedding are all possible without re-fetching the URL. The raw source is always available.

**Why JSONB for parsed_jd?**
JD structure varies — some have salary, some don't; some list seniority explicitly, some don't. JSONB keeps the schema flexible while remaining queryable: `parsed_jd->>'company'` works for filtering and display.

**Indexes:**
```sql
CREATE INDEX ON jobs (user_id);
CREATE INDEX ON jobs (status);
CREATE INDEX ON jobs USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
```

---

## Application Tables

### `applications`

Tracks the application lifecycle. Links a user to a job, stores the LLM-generated fit score, and tracks status through the hiring funnel.

```
applications
────────────────────────────────────────────────────────
id                  UUID            PK
user_id             UUID            nullable · indexed
job_id              UUID            FK → jobs.id · ON DELETE CASCADE
status              VARCHAR(50)     funnel status — enum below
fit_score           JSONB           structured scoring output — schema below
notes               TEXT            nullable · free-text
applied_at          TIMESTAMPTZ     nullable · set when status → applied
created_at          TIMESTAMPTZ     server default
updated_at          TIMESTAMPTZ     server default · auto-updated
```

**status values:**
```
saved         → job saved, not yet applied
applied       → application submitted
responded     → company has responded
interview     → interview scheduled or completed
assessment    → technical assessment stage
offer         → offer received
rejected      → rejected at any stage
withdrawn     → candidate withdrew
```

**fit_score JSONB schema:**
```json
{
  "overall": 88,
  "skill_match": 84,
  "experience_match": 91,
  "seniority_fit": 88,
  "recommendation": "strong",
  "strengths": [
    "RAG pipeline experience directly maps to role requirements",
    "Production FastAPI deployment with async — demonstrated at scale"
  ],
  "gaps": [
    {
      "skill": "Kubernetes",
      "severity": "required",
      "action": "Mention K8s-adjacent container orchestration work"
    },
    {
      "skill": "RLHF",
      "severity": "preferred",
      "action": "Reference reward modelling elements in SecuraNext"
    }
  ]
}
```

**Why JSONB for fit_score?**
The scoring dimensions may grow (adding culture fit, growth potential, remote suitability). JSONB decouples the scoring schema from the migration cycle. Fields remain individually queryable for analytics: `fit_score->>'overall'` for ranking applications.

**Indexes:**
```sql
CREATE INDEX ON applications (user_id);
CREATE INDEX ON applications (job_id);
CREATE INDEX ON applications (status);
```

---

### `generated_content`

Stores all AI-generated application materials. One record per generation event. Multiple records per application are expected — users regenerate content when prompts improve or they want alternatives.

```
generated_content
────────────────────────────────────────────────────────
id                  UUID            PK
application_id      UUID            FK → applications.id · ON DELETE CASCADE
content_type        VARCHAR(50)     type enum below
content             TEXT            the generated text
prompt_version      VARCHAR(20)     which prompt template produced this output
created_at          TIMESTAMPTZ     server default
```

**content_type values:**
```
cv              → full tailored CV for this application
cover_letter    → tailored cover letter
why_role        → "why this role / company" answer
star_answer     → STAR-format competency answer
summary         → tailored professional summary
custom          → response to a specific application question
```

**Generation trigger:**
```
cv + cover_letter   → auto-generated immediately after fit scoring
why_role            → on demand
star_answer         → on demand
summary             → on demand
custom              → on demand, user provides the question text
```

**Why no user_id?**
Ownership is inherited through `application_id → applications.user_id`. A redundant `user_id` column would need to stay in sync and adds no query value — joining through applications is sufficient for any user-scoped query.

**Why prompt_version?**
Prompt engineering improves throughout development. Tagging each generated output with the prompt version that produced it enables comparison — did the v2 prompt produce better CVs than v1? — without a separate experiment tracking system.

**Indexes:**
```sql
CREATE INDEX ON generated_content (application_id);
CREATE INDEX ON generated_content (content_type);
```

---

## Full Relationship Map

```
profiles
  │
  ├── profile_experiences ──────────────────────────┐
  ├── profile_projects   ───────────────────────────┤  profile_service
  ├── profile_skills     ───────────────────────────┤  builds text →
  ├── profile_achievements ─────────────────────────┤  embeds →
  └── profile_education  ───────────────────────────┤  stores in
                                                     ▼
                                             profile_chunks
                                          (vector embeddings)
                                                     │
                                          pgvector cosine search
                                          ┌──────────┴──────────────┐
                                          │                         │
                                   fit scoring              content generation
                                          │                         │
                                          ▼                         ▼
jobs ──────────────────────────► applications ──────────► generated_content
     (job.embedding used                 │
      for chunk retrieval)               │
                                  status funnel
```

---

## Migration Order

One Alembic migration per feature. Never combine tables in one migration — isolated rollbacks are essential.

```
001_create_profile_tables         profiles + experiences + projects +
                                  skills + achievements + education

002_create_profile_chunks         profile_chunks + HNSW index

003_create_jobs                   jobs + HNSW index

004_create_applications           applications

005_create_generated_content      generated_content
```

---

## pgvector Configuration

### Extension

```sql
-- run once in Supabase SQL editor before first migration
CREATE EXTENSION IF NOT EXISTS vector;
```

### Index Type — HNSW over IVFFlat

HNSW (Hierarchical Navigable Small World) is used over IVFFlat for two reasons:
1. IVFFlat requires a `VACUUM` and training phase before it can be queried — HNSW works immediately after insert
2. HNSW performs better at small-to-medium dataset sizes, which covers this project's full expected lifetime

```sql
-- profile_chunks
CREATE INDEX ON profile_chunks
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- jobs
CREATE INDEX ON jobs
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
```

### Distance Metric — Cosine over L2

Cosine similarity is used because embeddings are normalised (`normalize_embeddings=True`). For unit-length vectors, cosine similarity and dot product are equivalent. Cosine is chosen explicitly for readability — the intent (semantic similarity) is clear from the operator name.

---

## Embedding Configuration

| Environment | Model | Dimensions | Provider |
|---|---|---|---|
| Development | `BAAI/bge-small-en-v1.5` | 384 | sentence-transformers (local) |
| Production | `text-embedding-004` | 768 | Google Vertex AI |

The embedding service selects the implementation based on `APP_ENV`. Both return `list[float]`. The rest of the system — chunk storage, pgvector queries, similarity search — is unaware of which provider is active.

Note: if switching from 384-dim (development) to 768-dim (production) embeddings, existing chunks must be re-embedded. A migration script for this will be provided at the time of first production deployment.