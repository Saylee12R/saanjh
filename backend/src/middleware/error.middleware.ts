import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { Prisma } from '@prisma/client';
import { AppError } from '@/utils/app.error';
import { logger } from '@/config/logger';
import { config } from '@/config';
import { ApiResponse, ValidationError } from '@/types';

// ─── Prisma Error Mapping ─────────────────────────────────────────────────────
function handlePrismaError(err: Prisma.PrismaClientKnownRequestError): AppError {
  switch (err.code) {
    case 'P2002': {
      // Unique constraint violation
      const field = (err.meta?.target as string[])?.join(', ') || 'field';
      return AppError.conflict(`A record with this ${field} already exists.`);
    }
    case 'P2025':
      // Record not found
      return AppError.notFound('Record not found.');
    case 'P2003':
      // Foreign key constraint
      return AppError.badRequest('Related record does not exist.');
    case 'P2014':
      // Relation violation
      return AppError.badRequest('Invalid relation in request.');
    default:
      return AppError.internal('Database error occurred.');
  }
}

// ─── Global Error Handler ─────────────────────────────────────────────────────
export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  let error: AppError;

  // ── Normalize the error to AppError ──────────────────────────────────────
  if (err instanceof AppError) {
    error = err;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    error = handlePrismaError(err);
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    error = AppError.badRequest('Invalid data provided to the database.');
  } else if (err.name === 'JsonWebTokenError') {
    error = AppError.unauthorized('Invalid token.');
  } else if (err.name === 'TokenExpiredError') {
    error = AppError.unauthorized('Token has expired.');
  } else if (err.name === 'SyntaxError' && 'body' in err) {
    error = AppError.badRequest('Invalid JSON payload.');
  } else {
    error = AppError.internal(err.message || 'An unexpected error occurred.');
  }

  // ── Log the error ─────────────────────────────────────────────────────────
  if (!error.isOperational || error.statusCode >= 500) {
    logger.error(
      {
        err: {
          name: err.name,
          message: err.message,
          stack: err.stack,
          code: (err as any).code,
        },
        req: {
          method: req.method,
          url: req.url,
          ip: req.ip,
        },
      },
      'Unhandled error'
    );
  } else {
    logger.warn({ message: error.message, statusCode: error.statusCode }, 'Operational error');
  }

  // ── Send response ─────────────────────────────────────────────────────────
  const response: ApiResponse = {
    success: false,
    message: error.message,
    ...(error.errors && { errors: error.errors }),
    ...(config.app.isDev && { stack: err.stack }),
    timestamp: new Date().toISOString(),
  };

  res.status(error.statusCode).json(response);
}

// ─── 404 Not Found Handler ────────────────────────────────────────────────────
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`Route ${req.method} ${req.url} not found.`));
}
