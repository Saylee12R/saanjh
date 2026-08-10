# 🪔 Saanjh — Backend API

> Preserving and exploring India's cultural heritage.

A production-ready **Node.js + Express + TypeScript + PostgreSQL + Prisma** backend, following clean architecture principles.

---

## 🗂️ Folder Structure

```
backend/
├── prisma/
│   └── schema.prisma          # Database schema & migrations
├── src/
│   ├── config/
│   │   ├── index.ts           # Typed env config loader
│   │   ├── logger.ts          # Pino logger (pretty in dev, JSON in prod)
│   │   └── database.ts        # Prisma singleton client
│   ├── controllers/           # HTTP request handlers (thin layer)
│   │   └── health.controller.ts
│   ├── middleware/            # Express middleware
│   │   ├── error.middleware.ts      # Global error handler + 404
│   │   ├── validation.middleware.ts # Zod validation factory
│   │   └── request-id.middleware.ts # Request tracing
│   ├── routes/                # Route definitions + versioning
│   │   ├── index.ts           # Route loader (mounts all routes)
│   │   └── health.routes.ts
│   ├── services/              # Business logic layer
│   ├── repositories/          # Data access layer (Prisma queries)
│   ├── validators/            # Zod schemas for request validation
│   │   └── common.validator.ts
│   ├── utils/
│   │   ├── app.error.ts       # Custom AppError class
│   │   ├── async.wrapper.ts   # Async error wrapper (no try/catch)
│   │   ├── response.helper.ts # Standardized JSON response helpers
│   │   └── pagination.ts      # Pagination utilities
│   ├── types/
│   │   └── index.ts           # Shared TypeScript types
│   ├── app.ts                 # Express app factory (all middleware)
│   └── server.ts              # HTTP server + graceful shutdown
├── .env.example               # Environment variable template
├── package.json
└── tsconfig.json
```

---

## 🚀 Getting Started

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials and other settings
```

### 3. Set Up Database

```bash
# Run Prisma migrations
npm run prisma:migrate

# Generate Prisma client
npm run prisma:generate

# (Optional) Open Prisma Studio — visual DB browser
npm run prisma:studio
```

### 4. Run in Development

```bash
npm run dev
```

The server starts on **http://localhost:5000** with hot-reload.

---

## 📡 API Endpoints

| Method | Endpoint              | Description                          |
|--------|-----------------------|--------------------------------------|
| GET    | `/`                   | API root info                        |
| GET    | `/api/v1/health`      | Full health check (DB + uptime)      |
| GET    | `/api/v1/health/ping` | Lightweight liveness probe           |

### Health Response Example

```json
{
  "success": true,
  "message": "All systems operational",
  "data": {
    "status": "healthy",
    "version": "1.0.0",
    "environment": "development",
    "uptime": 42,
    "timestamp": "2025-01-01T00:00:00.000Z",
    "services": {
      "database": {
        "status": "connected",
        "latencyMs": 3
      }
    }
  },
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

---

## 🏗️ Architecture

```
HTTP Request
     │
     ▼
 Middleware
 (Helmet, CORS, Rate Limit, RequestId, Logger, Body Parser)
     │
     ▼
   Routes
 /api/v1/...
     │
     ▼
 Controller
 (HTTP layer — parse req, call service, send response)
     │
     ▼
  Service
 (Business logic — validation, rules, orchestration)
     │
     ▼
 Repository
 (Data access — Prisma queries only)
     │
     ▼
 PostgreSQL
```

**Key Principles:**
- **Separation of Concerns** — controllers don't touch the DB, repositories don't have business logic
- **Single Responsibility** — each module has one job
- **Dependency Direction** — controllers → services → repositories → DB
- **Error Propagation** — `AppError` flows up through `asyncWrapper` to the global error handler

---

## 🛡️ Security

| Feature | Implementation |
|---------|---------------|
| Security headers | `helmet` |
| CORS | Whitelist-based, configurable via `ALLOWED_ORIGINS` |
| Rate limiting | `express-rate-limit` (100 req/15 min) |
| Input validation | `zod` schemas via `validate()` middleware |
| Request tracing | `X-Request-Id` header on every response |

---

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js ≥ 18 |
| Framework | Express.js 4 |
| Language | TypeScript 5 |
| ORM | Prisma 5 |
| Database | PostgreSQL |
| Validation | Zod |
| Logger | Pino + Pino-HTTP |
| Security | Helmet + CORS + Rate Limit |

---

## 📝 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server with hot-reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build |
| `npm run type-check` | TypeScript type checking without emit |
| `npm run prisma:generate` | Regenerate Prisma client |
| `npm run prisma:migrate` | Run migrations |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run prisma:push` | Push schema to DB (dev only) |

---

## 🔧 Adding a New Feature

1. **Define the Zod schema** in `src/validators/`
2. **Write the repository** in `src/repositories/` (Prisma queries)
3. **Write the service** in `src/services/` (business logic)
4. **Write the controller** in `src/controllers/` (call service, return response)
5. **Define the route** in `src/routes/` and mount in `src/routes/index.ts`

---

*Built for Saanjh — India's Cultural Heritage Platform 🇮🇳*
