import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { geoService } from '@/services/geo.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import { GeocodeQueryDto, RouteRequestDto } from '@/validators/geo.validator';

export const calculateRoute = asyncWrapper(async (req: Request, res: Response) => {
  const dto = req.body as RouteRequestDto;
  const result = await geoService.calculateRoute(dto);

  ResponseHelper.success(
    res,
    result,
    'Route calculated successfully',
    StatusCodes.OK
  );
});

export const geocodeLocation = asyncWrapper(async (req: Request, res: Response) => {
  const { q, limit } = req.query as unknown as GeocodeQueryDto;
  const results = await geoService.geocodeLocation(q, limit);

  ResponseHelper.success(
    res,
    results,
    'Locations fetched successfully',
    StatusCodes.OK
  );
});
