import { ContentStatus } from '@prisma/client';
import { prisma } from '@/config/database';
import {
  NormalizedDayCreate,
  tripRepository,
} from '@/repositories/trip.repository';
import { budgetService } from '@/services/budget.service';
import { geoService } from '@/services/geo.service';
import { AppError } from '@/utils/app.error';
import {
  CreateTripDto,
  ReplaceTripDaysDto,
  TripDayInputDto,
  UpdateTripDto,
} from '@/validators/trip.validator';

interface HeritageLookup {
  id: string;
  title: string;
  latitude: number | null;
  longitude: number | null;
  avgVisitMins: number;
}

async function enrichAndRouteDays(
  daysInput: TripDayInputDto[]
): Promise<{
  days: NormalizedDayCreate[];
  heritageItemIds: string[];
  totalRouteKm: number;
}> {
  const requestedIds = Array.from(
    new Set(
      daysInput.flatMap((d) =>
        d.stops
          .map((s) => s.heritageItemId)
          .filter((id): id is string => Boolean(id))
      )
    )
  );

  const heritageMap = new Map<string, HeritageLookup>();
  if (requestedIds.length > 0) {
    const records = await prisma.heritageItem.findMany({
      where: {
        id: { in: requestedIds },
        status: ContentStatus.PUBLISHED,
      },
      select: {
        id: true,
        title: true,
        latitude: true,
        longitude: true,
        avgVisitMins: true,
      },
    });

    if (records.length !== requestedIds.length) {
      throw AppError.badRequest(
        'One or more referenced heritage destinations do not exist or are not published.'
      );
    }

    for (const r of records) {
      heritageMap.set(r.id, r);
    }
  }

  let totalRouteKm = 0;
  const normalizedDays: NormalizedDayCreate[] = [];

  const sortedDays = [...daysInput].sort((a, b) => a.dayNumber - b.dayNumber);

  for (const day of sortedDays) {
    const enrichedStops = day.stops.map((stop, idx) => {
      const site = stop.heritageItemId
        ? heritageMap.get(stop.heritageItemId)
        : undefined;

      const latitude = stop.latitude ?? site?.latitude ?? null;
      const longitude = stop.longitude ?? site?.longitude ?? null;

      return {
        heritageItemId: stop.heritageItemId ?? null,
        customTitle: stop.customTitle ?? null,
        latitude,
        longitude,
        orderIndex: idx,
        plannedDurationMins:
          stop.plannedDurationMins ?? site?.avgVisitMins ?? 90,
        travelFromPrevMins: null as number | null,
        distanceFromPrevKm: null as number | null,
        notes: stop.notes ?? null,
      };
    });

    // Compute inter-stop leg distance & duration for mappable stops in this day
    const mappableIndices: number[] = [];
    enrichedStops.forEach((s, idx) => {
      if (s.latitude !== null && s.longitude !== null) {
        mappableIndices.push(idx);
      }
    });

    if (mappableIndices.length >= 2) {
      const route = await geoService.calculateRoute({
        waypoints: mappableIndices.map((idx) => ({
          lat: enrichedStops[idx].latitude!,
          lng: enrichedStops[idx].longitude!,
        })),
        profile: 'driving-car',
      });

      totalRouteKm += route.totalDistanceKm;

      route.legs.forEach((leg) => {
        const stopIndex = mappableIndices[leg.toIndex];
        enrichedStops[stopIndex].distanceFromPrevKm = leg.distanceKm;
        enrichedStops[stopIndex].travelFromPrevMins = leg.durationMins;
      });
    }

    normalizedDays.push({
      dayNumber: day.dayNumber,
      title: day.title ?? `Day ${day.dayNumber}`,
      summary: day.summary ?? null,
      stops: enrichedStops,
    });
  }

  return {
    days: normalizedDays,
    heritageItemIds: requestedIds,
    totalRouteKm: Math.round(totalRouteKm * 10) / 10,
  };
}

function buildDefaultEmptyDays(daysCount: number): TripDayInputDto[] {
  return Array.from({ length: daysCount }, (_, i) => ({
    dayNumber: i + 1,
    title: `Day ${i + 1}`,
    summary: null,
    stops: [],
  }));
}

export const tripService = {
  async listUserTrips(userId: string) {
    return tripRepository.findManyByUser(userId);
  },

  async getById(tripId: string, userId: string) {
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw AppError.notFound('Trip not found.');
    }
    if (trip.userId !== userId) {
      throw AppError.forbidden('You do not have permission to access this trip.');
    }
    return trip;
  },

  async createTrip(userId: string, dto: CreateTripDto) {
    const inputDays =
      dto.days && dto.days.length > 0
        ? dto.days
        : buildDefaultEmptyDays(dto.daysCount);

    const { days, heritageItemIds, totalRouteKm } =
      await enrichAndRouteDays(inputDays);

    const created = await tripRepository.createWithDays(
      {
        userId,
        title: dto.title,
        originCity: dto.originCity ?? null,
        destinationRegion: dto.destinationRegion,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        daysCount: days.length,
        travelersCount: dto.travelersCount,
        budgetCapInr: dto.budgetCapInr ?? null,
        budgetTier: dto.budgetTier,
        notes: dto.notes ?? null,
      },
      days
    );

    const budgetEstimate = await budgetService.persistForTrip(created.id, {
      originCity: created.originCity,
      destinationRegion: created.destinationRegion,
      daysCount: created.daysCount,
      travelersCount: created.travelersCount,
      budgetTier: created.budgetTier,
      travelerNationality: 'INDIAN',
      heritageItemIds,
      totalRouteKm,
      budgetCapInr: created.budgetCapInr,
    });

    return {
      ...created,
      budgetEstimate,
    };
  },

  async updateTrip(tripId: string, userId: string, dto: UpdateTripDto) {
    const existing = await tripService.getById(tripId, userId);

    const updated = await tripRepository.update(tripId, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.originCity !== undefined && { originCity: dto.originCity }),
      ...(dto.destinationRegion !== undefined && {
        destinationRegion: dto.destinationRegion,
      }),
      ...(dto.startDate !== undefined && {
        startDate: dto.startDate ? new Date(dto.startDate) : null,
      }),
      ...(dto.daysCount !== undefined && { daysCount: dto.daysCount }),
      ...(dto.travelersCount !== undefined && {
        travelersCount: dto.travelersCount,
      }),
      ...(dto.budgetCapInr !== undefined && { budgetCapInr: dto.budgetCapInr }),
      ...(dto.budgetTier !== undefined && { budgetTier: dto.budgetTier }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
    });

    const heritageItemIds = existing.days.flatMap((d) =>
      d.stops
        .map((s) => s.heritageItemId)
        .filter((id): id is string => Boolean(id))
    );
    const totalRouteKm = existing.days.reduce(
      (sum, d) =>
        sum +
        d.stops.reduce((sSum, s) => sSum + (s.distanceFromPrevKm ?? 0), 0),
      0
    );

    const budgetEstimate = await budgetService.persistForTrip(tripId, {
      originCity: updated.originCity,
      destinationRegion: updated.destinationRegion,
      daysCount: updated.daysCount,
      travelersCount: updated.travelersCount,
      budgetTier: updated.budgetTier,
      travelerNationality: 'INDIAN',
      heritageItemIds,
      totalRouteKm: Math.round(totalRouteKm * 10) / 10,
      budgetCapInr: updated.budgetCapInr,
    });

    return {
      ...updated,
      budgetEstimate,
    };
  },

  async replaceDays(tripId: string, userId: string, dto: ReplaceTripDaysDto) {
    const existing = await tripService.getById(tripId, userId);

    const { days, heritageItemIds, totalRouteKm } =
      await enrichAndRouteDays(dto.days);

    const updated = await tripRepository.replaceDays(
      tripId,
      days.length,
      days
    );

    if (!updated) {
      throw AppError.notFound('Trip not found after update.');
    }

    const budgetEstimate = await budgetService.persistForTrip(tripId, {
      originCity: existing.originCity,
      destinationRegion: existing.destinationRegion,
      daysCount: days.length,
      travelersCount: existing.travelersCount,
      budgetTier: existing.budgetTier,
      travelerNationality: 'INDIAN',
      heritageItemIds,
      totalRouteKm,
      budgetCapInr: existing.budgetCapInr,
    });

    return {
      ...updated,
      budgetEstimate,
    };
  },

  async getTripBudget(tripId: string, userId: string) {
    const trip = await tripService.getById(tripId, userId);

    const heritageItemIds = trip.days.flatMap((d) =>
      d.stops
        .map((s) => s.heritageItemId)
        .filter((id): id is string => Boolean(id))
    );
    const totalRouteKm = trip.days.reduce(
      (sum, d) =>
        sum +
        d.stops.reduce((sSum, s) => sSum + (s.distanceFromPrevKm ?? 0), 0),
      0
    );

    return budgetService.estimate({
      originCity: trip.originCity,
      destinationRegion: trip.destinationRegion,
      daysCount: trip.daysCount,
      travelersCount: trip.travelersCount,
      budgetTier: trip.budgetTier,
      travelerNationality: 'INDIAN',
      heritageItemIds,
      totalRouteKm: Math.round(totalRouteKm * 10) / 10,
      budgetCapInr: trip.budgetCapInr,
    });
  },

  async deleteTrip(tripId: string, userId: string) {
    await tripService.getById(tripId, userId);
    await tripRepository.delete(tripId);
  },
};
