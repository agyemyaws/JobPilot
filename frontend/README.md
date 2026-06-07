# JobPilot Frontend (Profile Slice)

Minimal Next.js frontend for login + profile management.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment:
```bash
cp .env.example .env.local
```

3. Run development server:
```bash
npm run dev
```

The app uses:
- `POST /api/v1/auth/login`
- `GET /api/v1/profile/me`
- `PUT /api/v1/profile/upsert`
