# API Path Convention

All endpoints are mounted at the **root** (no `/api/v1` prefix):

| Area | Prefix |
|------|--------|
| Health | `GET /health` |
| Auth | `/auth/me` |
| Profile | `GET /profile`, `/profile/personal`, `/profile/experience`, `/profile/project`, `/profile/skills`, `/profile/achievement`, `/profile/education` (POST create, PATCH/DELETE by id) |
| Jobs | `/jobs/*` |
| Applications | `/applications/*` |

Frontend `NEXT_PUBLIC_API_URL` should point to the backend origin only (e.g. `http://localhost:8000`).
