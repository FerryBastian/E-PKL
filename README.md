# E-PKL

Stack: Vue 3 + Vite + Tailwind CSS (frontend), Express 5 + Prisma + PostgreSQL (backend), in one npm workspace.

## Setup

1. Create the database, e.g. `createdb pkl_db`.
2. Copy `backend/.env.example` to `backend/.env` and fill in `DATABASE_URL`.
3. Copy `frontend/.env.example` to `frontend/.env`.
4. Install and generate the Prisma client:
   ```bash
   npm install
   npm run prisma:generate --workspace=backend
   ```
5. Start both apps: `npm run dev`.

| Part | Address |
| --- | --- |
| Frontend | http://localhost:5190 |
| API | http://localhost:3010/api |
| Health check (API + database) | http://localhost:3010/api/health |

The Vite dev server proxies `/api` to the backend, so the frontend calls `/api/...` directly.

## Layout

```
backend/
  prisma/schema.prisma   database models (none yet)
  src/
    app.js, server.js    Express app and entry point
    config/              environment and Prisma client
    routes/              route definitions, mounted under /api
    controllers/ services/ repositories/ validators/
    middleware/          request id, error handler
    utils/               AppError, response and async helpers
frontend/
  src/
    router/ views/ components/ stores/ services/api.js
```

Add the first table in `backend/prisma/schema.prisma`, then run `npm run prisma:migrate --workspace=backend`.
