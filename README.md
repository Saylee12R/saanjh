# 🌅 Saanjh

> **Every Place Has a Story.**

Saanjh is an AI-powered Indian heritage tourism and smart travel planning platform. It helps travelers discover India's monuments and cultural traditions, explore locations on interactive maps, build multi-day itineraries, calculate estimated travel budgets, and plan trips conversationally with a tool-calling AI assistant.

---

## ✨ Implemented Features

- **Heritage Explorer (`/explore`, `/heritage/[slug]`):** Search and filter published Indian heritage sites by state, category, and UNESCO recognition; view historical context, visitor timings, entry fee availability (`KNOWN` / `ESTIMATED` / `UNAVAILABLE`), and nearby attractions.
- **Interactive Maps & Routing:** MapLibre GL JS + OpenFreeMap/OSM visualization with numbered itinerary markers, multi-stop route polylines via OpenRouteService (with Haversine road-approximation fallback), and *"Open in Google Maps"* navigation handoffs.
- **Smart Budget Planner:** Deterministic INR cost breakdown across intercity transport, accommodation, food, entry tickets, local transit, and a 10% buffer—explicitly labeled as estimates rather than live booking prices, with budget shortfall alternatives.
- **Multi-Day Trip Builder (`/dashboard`, `/trips/[id]`):** Create, reorder, and customize day-wise stops with automatic route distance/duration recalculation and persisted budget estimates.
- **AI Travel Agent (`/planner`):** Google Gemini (`gemini-2.5-flash`) behind an `LlmClient` adapter using 6 grounded server tools (`search_heritage_sites`, `get_heritage_details`, `find_nearby_heritage`, `calculate_route`, `estimate_budget`, `get_weather_advisory`) and one-click conversion into saved trips.
- **Authentication & Admin Heritage CMS (`/login`, `/register`, `/admin/heritage`):** Self-hosted `HttpOnly` JWT cookie auth with `bcryptjs`, user bookmarks, and admin CRUD for heritage catalog management.

---

## 🛠 Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, MapLibre GL JS, Lucide React
- **Backend:** Node.js (`>=18`), Express 4, TypeScript, Zod, Pino, Helmet, `express-rate-limit`
- **Database:** PostgreSQL + Prisma ORM 5
- **AI & Geo Services:** Google Gemini (`@google/genai`), OpenRouteService, OSM Nominatim, OpenFreeMap, Open-Meteo
- **Testing:** Vitest + Supertest

---

## 🚀 Local Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Update DATABASE_URL, SHADOW_DATABASE_URL, JWT_SECRET, and optional GEMINI_API_KEY / ORS_API_KEY

npx prisma migrate dev
npx prisma generate
npm run prisma:seed
npm run dev
```

Runs on `http://localhost:5000` (`GET /api/v1/health`, `GET /api/v1/docs`).

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# Ensure NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1

npm run dev
```

Runs on `http://localhost:3000`.

### 3. Verification Commands

```bash
# Backend
cd backend
npm run type-check
npm run lint
npm test
npm run build

# Frontend
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## 🌍 Production Deployment Notes

- **Backend (Render / Railway / Fly.io + Managed PostgreSQL):**
  - Set `NODE_ENV=production`, a unique 32+ character `JWT_SECRET`, `ALLOWED_ORIGINS` (comma-separated frontend URLs), `GEMINI_API_KEY`, and `ORS_API_KEY`.
  - Cookies default to `Secure` in production (`COOKIE_SECURE` omitted or `true`). If frontend and backend are hosted on different domains (not sharing a root domain or proxy), set `COOKIE_SAME_SITE=none` alongside `COOKIE_SECURE=true`.
  - Run `npx prisma migrate deploy` during release and start with `npm run build && npm start`.
- **Frontend (Vercel):**
  - Set `NEXT_PUBLIC_API_URL` to your deployed `https://<api-host>/api/v1` and `NEXT_PUBLIC_MAP_STYLE_URL`.
  - Ensure frontend and backend share an HTTPS origin or configure reverse-proxy rewrites so `HttpOnly; SameSite=Lax` auth cookies work cleanly across browser requests.
