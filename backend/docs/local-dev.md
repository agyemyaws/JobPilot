# Local development

## Backend

From `backend/`:

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --reload-exclude ".venv/*"
```

The embedding model loads once at startup (~30s first run). Excluding `.venv` prevents reload loops when dependencies change.

## Frontend

From `frontend/`:

```powershell
npm run dev
```

Requires `frontend/.env.local` (copy from `.env.example`).

## Required API keys (`backend/.env`)

| Key | Used for |
|-----|----------|
| `DATABASE_URL` | Supabase Postgres (`postgresql+asyncpg://...`) |
| `SUPABASE_URL` | JWT verification (optional if DATABASE_URL is Supabase) |
| `GROQ_API_KEY` | Parsing job descriptions |
| `ANTHROPIC_API_KEY` | CV/cover letter generation |

## Supabase dashboard

1. SQL: `CREATE EXTENSION IF NOT EXISTS vector;`
2. Auth → Google provider enabled
3. Auth → URL configuration → redirect URLs:
   - `http://localhost:3000/auth/callback`
4. Copy anon key into `frontend/.env.local`
