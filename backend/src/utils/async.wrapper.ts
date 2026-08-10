import { Request, Response, NextFunction } from 'express';
import { AsyncHandler } from '@/types';

/**
 * Wraps an async route handler and automatically passes errors to next()
 * Eliminates the need for try/catch in every controller.
 *
 * Usage:
 *   router.get('/path', asyncWrapper(async (req, res) => {
 *     const data = await someAsyncOperation();
 *     res.json(data);
 *   }));
 */
export const asyncWrapper = (fn: AsyncHandler) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
