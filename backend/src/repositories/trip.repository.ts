import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';

const fullTripInclude = {
  days: {
    orderBy: { dayNumber: 'asc' as const },
    include: {
      stops: {
        orderBy: { orderIndex: 'asc' as const },
        include: {
          heritageItem: true,
        },
      },
    },
  },
  budgetEstimate: true,
};

export interface NormalizedDayCreate {
  dayNumber: number;
  title: string | null;
  summary: string | null;
  stops: Array<{
    heritageItemId: string | null;
    customTitle: string | null;
    latitude: number | null;
    longitude: number | null;
    orderIndex: number;
    plannedDurationMins: number;
    travelFromPrevMins: number | null;
    distanceFromPrevKm: number | null;
    notes: string | null;
  }>;
}

export const tripRepository = {
  async findManyByUser(userId: string) {
    return prisma.trip.findMany({
      where: { userId },
      include: fullTripInclude,
      orderBy: { updatedAt: 'desc' },
    });
  },

  async findById(id: string) {
    return prisma.trip.findUnique({
      where: { id },
      include: fullTripInclude,
    });
  },

  async createWithDays(
    data: Omit<Prisma.TripUncheckedCreateInput, 'days'>,
    days: NormalizedDayCreate[]
  ) {
    return prisma.trip.create({
      data: {
        ...data,
        days: {
          create: days.map((day) => ({
            dayNumber: day.dayNumber,
            title: day.title,
            summary: day.summary,
            stops: {
              create: day.stops,
            },
          })),
        },
      },
      include: fullTripInclude,
    });
  },

  async update(id: string, data: Prisma.TripUncheckedUpdateInput) {
    return prisma.trip.update({
      where: { id },
      data,
      include: fullTripInclude,
    });
  },

  async replaceDays(
    tripId: string,
    daysCount: number,
    days: NormalizedDayCreate[]
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.tripDay.deleteMany({ where: { tripId } });

      await tx.trip.update({
        where: { id: tripId },
        data: {
          daysCount,
          days: {
            create: days.map((day) => ({
              dayNumber: day.dayNumber,
              title: day.title,
              summary: day.summary,
              stops: {
                create: day.stops,
              },
            })),
          },
        },
      });

      return tx.trip.findUnique({
        where: { id: tripId },
        include: fullTripInclude,
      });
    });
  },

  async delete(id: string) {
    return prisma.trip.delete({
      where: { id },
    });
  },
};
