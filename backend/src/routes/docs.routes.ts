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
      heritageList: {
        method: 'GET',
        path: '/api/v1/heritage',
        description:
          'Paginated list of published heritage items (supports page, limit, sortBy, sortOrder, category, state, isUnesco, search)',
      },
      heritageDetail: {
        method: 'GET',
        path: '/api/v1/heritage/:slug',
        description: 'Fetch a single published heritage item by slug',
      },
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
