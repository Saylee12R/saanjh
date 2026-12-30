import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';

import { heritageService } from '@/services/heritage.service';
import { ResponseHelper } from '@/utils/response.helper';
import { asyncWrapper } from '@/utils/async.wrapper';
import { AppError } from '@/utils/app.error';
import {
  AdminHeritageQueryDto,
  CreateHeritageDto,
  HeritageIdParamDto,
  HeritageQueryDto,
  NearbyQueryDto,
  UpdateHeritageDto,
} from '@/validators/heritage.validator';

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

export const getHeritageFilters = asyncWrapper(
  async (_req: Request, res: Response) => {
    const filters = await heritageService.getFilters();
    ResponseHelper.success(res, filters, 'Heritage filters fetched successfully');
  }
);

export const getNearbyHeritage = asyncWrapper(
  async (req: Request, res: Response) => {
    const { slug } = req.params;
    if (!slug || Array.isArray(slug)) {
      throw AppError.badRequest('A valid heritage slug is required');
    }

    const query = req.query as unknown as NearbyQueryDto;
    const nearby = await heritageService.getNearbyBySlug(slug, query);
    ResponseHelper.success(res, nearby, 'Nearby heritage items fetched successfully');
  }
);

export const getAdminHeritageList = asyncWrapper(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as AdminHeritageQueryDto;
    const result = await heritageService.getAllAdmin(query);

    ResponseHelper.success(
      res,
      result.data,
      'Admin heritage items fetched successfully',
      StatusCodes.OK,
      result.meta
    );
  }
);

export const getAdminHeritageById = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params as unknown as HeritageIdParamDto;
    const item = await heritageService.getByIdAdmin(id);

    ResponseHelper.success(res, item, 'Heritage item fetched successfully');
  }
);

export const createAdminHeritage = asyncWrapper(
  async (req: Request, res: Response) => {
    const dto = req.body as CreateHeritageDto;
    const item = await heritageService.createAdmin(dto);

    ResponseHelper.created(res, item, 'Heritage item created successfully');
  }
);

export const updateAdminHeritage = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params as unknown as HeritageIdParamDto;
    const dto = req.body as UpdateHeritageDto;
    const item = await heritageService.updateAdmin(id, dto);

    ResponseHelper.success(res, item, 'Heritage item updated successfully');
  }
);

export const deleteAdminHeritage = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params as unknown as HeritageIdParamDto;
    await heritageService.deleteAdmin(id);

    ResponseHelper.success(res, null, 'Heritage item deleted successfully');
  }
);
