import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';

import { heritageService } from '@/services/heritage.service';
import { ResponseHelper } from '@/utils/response.helper';
import { asyncWrapper } from '@/utils/async.wrapper';
import { AppError } from '@/utils/app.error';
import { HeritageQueryDto } from '@/validators/heritage.validator';

/**
 * GET /api/v1/heritage
 *
 * Returns a paginated list of published heritage items.
 *
 * Supported query parameters:
 * ?page=1
 * ?limit=10
 * ?sortBy=createdAt
 * ?sortOrder=desc
 * ?category=TEMPLE
 * ?state=Maharashtra
 * ?isUnesco=true
 * ?search=temple
 */
export const getAllHeritage = asyncWrapper(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as HeritageQueryDto;
    const result = await heritageService.getAll(query);

    ResponseHelper.success(
      res,
      result.data,
      'Heritage items fetched successfully',
      StatusCodes.OK,
      result.meta
    );
  }
);

/**
 * GET /api/v1/heritage/:slug
 *
 * Returns a single heritage item using its unique slug.
 *
 * Example:
 * /api/v1/heritage/taj-mahal
 */
export const getHeritageBySlug = asyncWrapper(
  async (req: Request, res: Response) => {
    const { slug } = req.params;

    if (!slug || Array.isArray(slug)) {
      throw AppError.badRequest('A valid heritage slug is required');
    }

    const item = await heritageService.getBySlug(slug);

    ResponseHelper.success(
      res,
      item,
      'Heritage item fetched successfully'
    );
  }
);
