import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * Attaches a unique requestId to each incoming request.
 * Useful for correlating logs across services.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const requestId = (req.headers['x-request-id'] as string) || uuidv4();

  // Attach to request object for downstream use
  (req as any).requestId = requestId;

  // Echo back in response headers
  res.setHeader('X-Request-Id', requestId);

  next();
}
