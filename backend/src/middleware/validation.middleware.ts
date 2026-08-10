import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { StatusCodes } from 'http-status-codes';
import { ValidationError, ApiResponse } from '@/types';

// ─── Validation Targets ────────────────────────────────────────────────────────
type ValidationTarget = 'body' | 'query' | 'params';

/**
 * Zod validation middleware factory.
 * Validates req[target] against the provided Zod schema.
 *
 * Usage:
 *   router.post('/path', validate(MySchema, 'body'), myController);
 */
export function validate(schema: AnyZodObject, target: ValidationTarget = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Parse and replace — this coerces and strips unknown fields
      req[target] = schema.parse(req[target]);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors: ValidationError[] = err.errors.map((e) => ({
          field: e.path.join('.') || target,
          message: e.message,
          value: e.code,
        }));

        const response: ApiResponse = {
          success: false,
          message: 'Validation failed',
          errors,
          timestamp: new Date().toISOString(),
        };

        res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(response);
      } else {
        next(err);
      }
    }
  };
}
