import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { prisma } from '@/config/database';
import { config } from '@/config';
import { asyncWrapper } from '@/utils/async.wrapper';

interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  environment: string;
  uptime: number;
  timestamp: string;
  services: {
    database: {
      status: 'connected' | 'disconnected';
      latencyMs?: number;
    };
  };
}

/**
 * GET /api/v1/health
 * Returns application health status including database connectivity.
 */
export const healthCheck = asyncWrapper(async (_req: Request, res: Response) => {
  const start = Date.now();

  // ── Check database connectivity ──────────────────────────────────────────
  let dbStatus: HealthStatus['services']['database'] = { status: 'disconnected' };

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = {
      status: 'connected',
      latencyMs: Date.now() - start,
    };
  } catch {
    dbStatus = { status: 'disconnected' };
  }

  const isHealthy = dbStatus.status === 'connected';

  const health: HealthStatus = {
    status: isHealthy ? 'healthy' : 'degraded',
    version: process.env.npm_package_version || '1.0.0',
    environment: config.app.env,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
    },
  };

  res.status(isHealthy ? StatusCodes.OK : StatusCodes.SERVICE_UNAVAILABLE).json({
    success: isHealthy,
    message: isHealthy ? 'All systems operational' : 'Service degraded',
    data: health,
    timestamp: health.timestamp,
  });
});

/**
 * GET /api/v1/ping
 * Simple liveness probe — no external dependencies checked.
 */
export const ping = (_req: Request, res: Response): void => {
  res.status(StatusCodes.OK).json({
    success: true,
    message: 'pong',
    timestamp: new Date().toISOString(),
  });
};
