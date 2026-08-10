import { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ApiResponse, PaginationMeta, ValidationError } from '@/types';

// ─── Response Helper ──────────────────────────────────────────────────────────

export const ResponseHelper = {
  /**
   * Send a successful response
   */
  success<T>(
    res: Response,
    data: T,
    message = 'Success',
    statusCode = StatusCodes.OK,
    meta?: PaginationMeta
  ): void {
    const response: ApiResponse<T> = {
      success: true,
      message,
      data,
      ...(meta && { meta }),
      timestamp: new Date().toISOString(),
    };
    res.status(statusCode).json(response);
  },

  /**
   * Send a created (201) response
   */
  created<T>(res: Response, data: T, message = 'Resource created successfully'): void {
    ResponseHelper.success(res, data, message, StatusCodes.CREATED);
  },

  /**
   * Send a no content (204) response
   */
  noContent(res: Response): void {
    res.status(StatusCodes.NO_CONTENT).send();
  },

  /**
   * Send an error response
   */
  error(
    res: Response,
    message: string,
    statusCode = StatusCodes.INTERNAL_SERVER_ERROR,
    errors?: ValidationError[]
  ): void {
    const response: ApiResponse = {
      success: false,
      message,
      ...(errors && { errors }),
      timestamp: new Date().toISOString(),
    };
    res.status(statusCode).json(response);
  },

  /**
   * Send a validation error response (422)
   */
  validationError(res: Response, errors: ValidationError[], message = 'Validation failed'): void {
    ResponseHelper.error(res, message, StatusCodes.UNPROCESSABLE_ENTITY, errors);
  },

  /**
   * Send a not found response (404)
   */
  notFound(res: Response, message = 'Resource not found'): void {
    ResponseHelper.error(res, message, StatusCodes.NOT_FOUND);
  },

  /**
   * Send an unauthorized response (401)
   */
  unauthorized(res: Response, message = 'Unauthorized'): void {
    ResponseHelper.error(res, message, StatusCodes.UNAUTHORIZED);
  },

  /**
   * Send a forbidden response (403)
   */
  forbidden(res: Response, message = 'Forbidden'): void {
    ResponseHelper.error(res, message, StatusCodes.FORBIDDEN);
  },
};
