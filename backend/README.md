# 🪔 Saanjh — Backend API

> Preserving and exploring India's cultural heritage.

A modular monolith **Node.js + Express + TypeScript + PostgreSQL + Prisma** backend powering heritage discovery, authentication, bookmarks, interactive geo-routing, multi-day trip planning, deterministic budget estimation, and a Gemini tool-calling travel agent.

---

## 🗂️ Folder Structure

```text
backend/
├── prisma/
│   ├── schema.prisma              # Users, Categories, HeritageItems, Bookmarks, Trips, Budget, AI Conversations
│   ├── migrations/                # SQL migrations
│   └── seed.ts                    # Seed users, 14 heritage sites, and 6 regional cost profiles
├── src/
│   ├── config/                    # Zod-validated env config, Prisma singleton, Pino logger
│   ├── middleware/                # Auth (JWT cookie/bearer + optionalAuth), RBAC, Zod validation, rate-limiters, error handler
│   ├── validators/                # Zod schemas (auth, heritage, bookmark, geo, budget, trip, ai)
│   ├── routes/                    # Versioned /api/v1 route modules
│   ├── controllers/               # Thin HTTP handlers
│   ├── services/                  # Business logic (auth, heritage, bookmark, geo, budget, trip, ai/agent)
│   ├── repositories/              # Prisma data-access layer
│   ├── utils/                     # AppError, asyncWrapper, pagination, ResponseHelper
│   ├── types/                     # Shared Express/API response types
│   ├── app.ts                     # Express app factory
│   └── server.ts                  # HTTP bootstrap & graceful shutdown
├── tests/                         # Vitest + Supertest API & unit test suites
├── vitest.config.ts
├── .env.example
└── package.json
```

---

## 📡 Implemented `/api/v1` Endpoints

| Module | Endpoints | Auth |
|---|---|---|
| **Health & Docs** | `GET /health`, `GET /health/ping`, `GET /docs` | Public |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me` | Public / JWT |
| **Heritage** | `GET /heritage`, `GET /heritage/filters`, `GET /heritage/:slug`, `GET /heritage/:slug/nearby` | Public (`PUBLISHED` only) |
| **Admin Heritage** | `GET /admin/heritage`, `GET /admin/heritage/:id`, `POST /admin/heritage`, `PATCH /admin/heritage/:id`, `DELETE /admin/heritage/:id` | `ADMIN` |
| **Bookmarks** | `GET /bookmarks`, `POST /bookmarks/:heritageId`, `DELETE /bookmarks/:heritageId` | `USER+` |
| **Geo** | `POST /geo/route`, `GET /geo/geocode` | Public (rate-limited) |
| **Budget** | `POST /budget/estimate` | Public |
| **Trips** | `GET /trips`, `POST /trips`, `GET /trips/:id`, `PATCH /trips/:id`, `PUT /trips/:id/days`, `GET /trips/:id/budget`, `DELETE /trips/:id` | Owner (`USER+`) |
| **AI Agent** | `POST /ai/chat`, `GET /ai/conversations`, `GET /ai/conversations/:id`, `POST /ai/conversations/:id/apply` | Optional / Owner |

---

## 📝 Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start dev server with hot-reload |
| `npm run build` | Compile TypeScript (`tsc && tsc-alias`) to `dist/` |
| `npm start` | Run compiled production build |
| `npm run type-check` | TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/**/*.ts` |
| `npm test` | Run Vitest + Supertest suite |
| `npm run prisma:generate` | Regenerate Prisma client |
| `npm run prisma:migrate` | Run Prisma migrations |
| `npm run prisma:seed` | Seed sample users, heritage sites, and cost profiles |
