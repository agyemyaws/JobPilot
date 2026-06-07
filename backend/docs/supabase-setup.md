# Supabase Setup Checklist

Run these steps before `alembic upgrade head`:

1. **Region** — Create or confirm project in `europe-west2` (London) if possible.
2. **pgvector** — In SQL Editor, run:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
3. **Google OAuth** — Authentication → Providers → enable Google.
4. **JWT** — New projects use **ES256 signing keys** (verified via JWKS automatically). Set `SUPABASE_URL=https://<ref>.supabase.co` in `.env`, or rely on auto-detection from `DATABASE_URL`. Legacy HS256 projects can still set `SUPABASE_JWT_SECRET`.
5. **Connection string** — Settings → Database → URI, replace prefix with `postgresql+asyncpg://`.
6. **`.env`** — Copy from `.env.example` and fill `DATABASE_URL`, `SUPABASE_JWT_SECRET`, `APP_ENV=development`.
