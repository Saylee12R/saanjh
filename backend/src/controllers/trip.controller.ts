import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { tripService } from '@/services/trip.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import { AuthenticatedRequest } from '@/types';
import {
  CreateTripDto,
  ReplaceTripDaysDto,
  TripIdParamDto,
  UpdateTripDto,
} from '@/validators/trip.validator';

export const getUserTrips = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const trips = await tripService.listUserTrips(userId);
  ResponseHelper.success(res, trips, 'Trips fetched successfully');
});

export const getTripById = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { id } = req.params as unknown as TripIdParamDto;
  const trip = await tripService.getById(id, userId);
  ResponseHelper.success(res, trip, 'Trip fetched successfully');
});

export const createTrip = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const dto = req.body as CreateTripDto;
  const trip = await tripService.createTrip(userId, dto);
  ResponseHelper.created(res, trip, 'Trip created successfully');
});

export const updateTrip = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { id } = req.params as unknown as TripIdParamDto;
  const dto = req.body as UpdateTripDto;
  const trip = await tripService.updateTrip(id, userId, dto);
  ResponseHelper.success(res, trip, 'Trip updated successfully', StatusCodes.OK);
});

export const replaceTripDays = asyncWrapper(
  async (req: Request, res: Response) => {
    const userId = (req as AuthenticatedRequest).user!.id;
    const { id } = req.params as unknown as TripIdParamDto;
    const dto = req.body as ReplaceTripDaysDto;
    const trip = await tripService.replaceDays(id, userId, dto);
    ResponseHelper.success(res, trip, 'Trip itinerary updated successfully');
  }
);

export const getTripBudget = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { id } = req.params as unknown as TripIdParamDto;
  const budget = await tripService.getTripBudget(id, userId);
  ResponseHelper.success(res, budget, 'Trip budget calculated successfully');
});

export const deleteTrip = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { id } = req.params as unknown as TripIdParamDto;
  await tripService.deleteTrip(id, userId);
  ResponseHelper.success(res, null, 'Trip deleted successfully');
});
