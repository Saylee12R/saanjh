import { StatusCodes } from 'http-status-codes';
import { ValidationError } from '@/types';

/**
 * Custom operational error class.
 * Use this for all expected, catchable errors (e.g., 404, 400, 401).
 * Non-operational errors (programming bugs) will bubble up to the global handler.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly errors?: ValidationError[];

  constructor(
    message: string,
    statusCode = StatusCodes.INTERNAL_SERVER_ERROR,
    errors?: ValidationError[],
    isOperational = true
  ) {
    super(message);

    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.errors = errors;

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, AppError.prototype);

    // Capture stack trace (V8 only)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  // ─── Factory methods for common errors ──────────────────────────────────────

  static notFound(message = 'Resource not found'): AppError {
    return new AppError(message, StatusCodes.NOT_FOUND);
  }

  static unauthorized(message = 'Unauthorized'): AppError {
    return new AppError(message, StatusCodes.UNAUTHORIZED);
  }

  static forbidden(message = 'Forbidden'): AppError {
    return new AppError(message, StatusCodes.FORBIDDEN);
  }

  static badRequest(message: string, errors?: ValidationError[]): AppError {
    return new AppError(message, StatusCodes.BAD_REQUEST, errors);
  }

  static conflict(message: string): AppError {
    return new AppError(message, StatusCodes.CONFLICT);
  }

  static unprocessable(message: string, errors?: ValidationError[]): AppError {
    return new AppError(message, StatusCodes.UNPROCESSABLE_ENTITY, errors);
  }

  static internal(message = 'Internal server error'): AppError {
    return new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR, undefined, false);
  }
}
