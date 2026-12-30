import { Router, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  res.status(StatusCodes.OK).json({
    success: true,
    message: 'Saanjh Cultural Heritage API Documentation',
    endpoints: {
      health: {
        method: 'GET',
        path: '/api/v1/health',
        description: 'Complete health check including database connection status',
      },
      ping: {
        method: 'GET',
        path: '/api/v1/health/ping',
        description: 'Liveness check (returns pong)',
      },
      authRegister: {
        method: 'POST',
        path: '/api/v1/auth/register',
        description: 'Register a new traveler account and set HttpOnly JWT cookie',
      },
      authLogin: {
        method: 'POST',
        path: '/api/v1/auth/login',
        description: 'Authenticate with email & password and set HttpOnly JWT cookie',
      },
      authLogout: {
        method: 'POST',
        path: '/api/v1/auth/logout',
        description: 'Clear authentication cookie',
      },
      authMe: {
        method: 'GET/PATCH',
        path: '/api/v1/auth/me',
        description: 'Get or update authenticated user profile',
      },
      heritageList: {
        method: 'GET',
        path: '/api/v1/heritage',
        description:
          'Paginated list of published heritage items (page, limit, sortBy, sortOrder, category, state, isUnesco, search)',
      },
      heritageDetail: {
        method: 'GET',
        path: '/api/v1/heritage/:slug',
        description: 'Fetch a single published heritage item by slug',
      },
      heritageFilters: {
        method: 'GET',
        path: '/api/v1/heritage/filters',
        description: 'Fetch distinct states, category counts, and UNESCO counts',
      },
      heritageNearby: {
        method: 'GET',
        path: '/api/v1/heritage/:slug/nearby',
        description: 'Fetch nearby published heritage destinations within radiusKm',
      },
      geoRoute: {
        method: 'POST',
        path: '/api/v1/geo/route',
        description: 'Calculate multi-stop route distance, duration, and GeoJSON geometry',
      },
      geoGeocode: {
        method: 'GET',
        path: '/api/v1/geo/geocode',
        description: 'Search Indian locations via Nominatim (throttled & cached)',
      },
      trips: {
        method: 'GET/POST/PATCH/DELETE',
        path: '/api/v1/trips',
        description: 'Authenticated multi-day trip CRUD, day/stop builder (/:id/days), and trip budget (/:id/budget)',
      },
      budgetEstimate: {
        method: 'POST',
        path: '/api/v1/budget/estimate',
        description: 'Deterministic travel budget breakdown calculator',
      },
      aiChat: {
        method: 'POST',
        path: '/api/v1/ai/chat',
        description: 'Conversational AI travel planner with Gemini tool calling',
      },
      aiConversations: {
        method: 'GET/POST',
        path: '/api/v1/ai/conversations',
        description: 'Load AI conversation history and apply structured plans to Trips (/:id/apply)',
      },
      bookmarks: {
        method: 'GET/POST/DELETE',
        path: '/api/v1/bookmarks',
        description: 'List, add (/:heritageId), and remove (/:heritageId) user bookmarks',
      },
      adminHeritage: {
        method: 'GET/POST/PATCH/DELETE',
        path: '/api/v1/admin/heritage',
        description: 'Admin-only heritage content management CRUD',
      },
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
