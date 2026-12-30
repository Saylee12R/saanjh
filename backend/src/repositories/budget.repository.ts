import { ContentStatus, CostAvailability, Prisma } from '@prisma/client';
import { prisma } from '@/config/database';

export interface HeritageFeeRecord {
  id: string;
  title: string;
  entryFeeStatus: CostAvailability;
  entryFeeIndian: number | null;
  entryFeeForeign: number | null;
}

export const budgetRepository = {
  async findRegionCostProfile(destinationRegion: string) {
    const trimmed = destinationRegion.trim();
    if (!trimmed) return null;

    return prisma.regionCostProfile.findFirst({
      where: {
        OR: [
          { city: { equals: trimmed, mode: 'insensitive' } },
          { state: { equals: trimmed, mode: 'insensitive' } },
          { city: { contains: trimmed, mode: 'insensitive' } },
          { state: { contains: trimmed, mode: 'insensitive' } },
        ],
      },
    });
  },

  async findHeritageFeesByIds(ids: string[]): Promise<HeritageFeeRecord[]> {
    if (ids.length === 0) return [];

    return prisma.heritageItem.findMany({
      where: {
        id: { in: ids },
        status: ContentStatus.PUBLISHED,
      },
      select: {
        id: true,
        title: true,
        entryFeeStatus: true,
        entryFeeIndian: true,
        entryFeeForeign: true,
      },
    });
  },

  async upsertTripBudgetEstimate(
    tripId: string,
    data: Omit<Prisma.BudgetEstimateUncheckedCreateInput, 'tripId'>
  ) {
    return prisma.budgetEstimate.upsert({
      where: { tripId },
      create: {
        tripId,
        ...data,
      },
      update: data,
    });
  },
};
