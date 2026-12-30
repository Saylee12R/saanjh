import {
  BudgetTier,
  CostAvailability,
  RegionCostProfile,
} from '@prisma/client';
import {
  budgetRepository,
  HeritageFeeRecord,
} from '@/repositories/budget.repository';
import { EstimateBudgetDto } from '@/validators/budget.validator';

export interface BudgetAlternative {
  label: string;
  projectedTotalInr: number;
  savingsInr: number;
}

export interface BudgetBreakdownResult {
  transportInr: number;
  accommodationInr: number;
  foodInr: number;
  ticketsInr: number;
  localTransitInr: number;
  miscInr: number;
  totalInr: number;
  perPersonInr: number;
  utilizationPct: number | null;
  isOverBudget: boolean;
  ticketsCostStatus: CostAvailability;
  unknownTicketSitesCount: number;
  isEstimateOnly: true;
  assumptions: string[];
  alternatives: BudgetAlternative[];
}

const DEFAULT_INDIA_PROFILE: Omit<
  RegionCostProfile,
  'id' | 'createdAt' | 'updatedAt'
> = {
  state: 'India (Baseline)',
  city: null,
  budgetStayNightInr: 900,
  midStayNightInr: 2600,
  comfortStayNightInr: 6000,
  foodDayBudgetInr: 400,
  foodDayMidInr: 900,
  foodDayComfortInr: 1800,
  localTransitDayInr: 450,
};

const INTERCITY_ROUND_TRIP_PER_PERSON: Record<BudgetTier, number> = {
  BUDGET: 1400,
  MID: 3200,
  COMFORT: 8500,
};

function selectStayRate(
  profile: Omit<RegionCostProfile, 'id' | 'createdAt' | 'updatedAt'>,
  tier: BudgetTier
): number {
  switch (tier) {
    case BudgetTier.BUDGET:
      return profile.budgetStayNightInr;
    case BudgetTier.COMFORT:
      return profile.comfortStayNightInr;
    case BudgetTier.MID:
    default:
      return profile.midStayNightInr;
  }
}

function selectFoodRate(
  profile: Omit<RegionCostProfile, 'id' | 'createdAt' | 'updatedAt'>,
  tier: BudgetTier
): number {
  switch (tier) {
    case BudgetTier.BUDGET:
      return profile.foodDayBudgetInr;
    case BudgetTier.COMFORT:
      return profile.foodDayComfortInr;
    case BudgetTier.MID:
    default:
      return profile.foodDayMidInr;
  }
}

function computeTotalsForTier(params: {
  profile: Omit<RegionCostProfile, 'id' | 'createdAt' | 'updatedAt'>;
  tier: BudgetTier;
  daysCount: number;
  travelersCount: number;
  includeIntercity: boolean;
  totalRouteKm: number;
  ticketsInr: number;
}) {
  const {
    profile,
    tier,
    daysCount,
    travelersCount,
    includeIntercity,
    totalRouteKm,
    ticketsInr,
  } = params;

  const nights = Math.max(0, daysCount - 1);
  const rooms = Math.ceil(travelersCount / 2);
  const vehicles = Math.ceil(travelersCount / 4);

  const accommodationInr = nights * selectStayRate(profile, tier) * rooms;
  const foodInr = daysCount * travelersCount * selectFoodRate(profile, tier);
  const localTransitRate =
    tier === BudgetTier.COMFORT
      ? Math.round(profile.localTransitDayInr * 1.8)
      : profile.localTransitDayInr;
  const routeDistanceCostInr =
    totalRouteKm > 0 ? Math.round(totalRouteKm * 12 * vehicles) : 0;
  const localTransitInr =
    daysCount * localTransitRate * vehicles + routeDistanceCostInr;

  const transportInr = includeIntercity
    ? INTERCITY_ROUND_TRIP_PER_PERSON[tier] * travelersCount
    : 0;

  const subtotal =
    accommodationInr + foodInr + ticketsInr + localTransitInr + transportInr;
  const miscInr = Math.round(subtotal * 0.1);
  const totalInr = subtotal + miscInr;

  return {
    accommodationInr,
    foodInr,
    localTransitInr,
    transportInr,
    miscInr,
    totalInr,
  };
}

export function computeBudgetBreakdown(input: {
  dto: EstimateBudgetDto;
  regionProfile: RegionCostProfile | null;
  heritageFees: HeritageFeeRecord[];
}): BudgetBreakdownResult {
  const { dto, regionProfile, heritageFees } = input;
  const profile = regionProfile ?? DEFAULT_INDIA_PROFILE;
  const assumptions: string[] = [
    'Estimated costs based on regional averages and standard monument entry fees — not live booking prices.',
  ];

  if (regionProfile) {
    assumptions.push(
      `Using regional cost baseline for ${regionProfile.city ? `${regionProfile.city}, ` : ''}${regionProfile.state}.`
    );
  } else {
    assumptions.push(
      `No exact cost profile found for '${dto.destinationRegion}'; using national India average baselines.`
    );
  }

  const normalizedOrigin = dto.originCity?.trim().toLowerCase();
  const normalizedDest = dto.destinationRegion.trim().toLowerCase();
  const includeIntercity =
    Boolean(normalizedOrigin) && normalizedOrigin !== normalizedDest;

  if (!includeIntercity) {
    assumptions.push(
      'Intercity transport excluded (origin city omitted or matches destination).'
    );
  } else {
    assumptions.push(
      `Includes estimated round-trip intercity transport from ${dto.originCity} for ${dto.travelersCount} traveler(s).`
    );
  }

  // Entry ticket aggregation — never silently treat UNAVAILABLE as ₹0
  let ticketsPerPerson = 0;
  let knownCount = 0;
  let estimatedCount = 0;
  let unknownCount = 0;

  for (const site of heritageFees) {
    const fee =
      dto.travelerNationality === 'FOREIGN'
        ? (site.entryFeeForeign ?? site.entryFeeIndian)
        : site.entryFeeIndian;

    if (site.entryFeeStatus === CostAvailability.UNAVAILABLE || fee === null) {
      unknownCount += 1;
    } else if (site.entryFeeStatus === CostAvailability.ESTIMATED) {
      estimatedCount += 1;
      ticketsPerPerson += fee;
    } else {
      knownCount += 1;
      ticketsPerPerson += fee;
    }
  }

  const ticketsInr = ticketsPerPerson * dto.travelersCount;

  let ticketsCostStatus: CostAvailability;
  if (heritageFees.length === 0) {
    ticketsCostStatus = CostAvailability.UNAVAILABLE;
    assumptions.push(
      'No catalog monuments selected yet; ticket expenses cannot be calculated.'
    );
  } else if (unknownCount === heritageFees.length) {
    ticketsCostStatus = CostAvailability.UNAVAILABLE;
    assumptions.push(
      `Entry ticket pricing is unavailable for all ${unknownCount} selected site(s); actual ticket costs will be higher.`
    );
  } else if (unknownCount > 0 || estimatedCount > 0) {
    ticketsCostStatus = CostAvailability.ESTIMATED;
    if (unknownCount > 0) {
      assumptions.push(
        `Entry fees are unavailable for ${unknownCount} site(s) and excluded from the ticket total rather than assumed free.`
      );
    }
  } else {
    ticketsCostStatus = CostAvailability.KNOWN;
  }

  if (knownCount > 0) {
    assumptions.push(
      `Includes published ${dto.travelerNationality.toLowerCase()} entry fees for ${knownCount} site(s).`
    );
  }

  const nights = Math.max(0, dto.daysCount - 1);
  const rooms = Math.ceil(dto.travelersCount / 2);
  assumptions.push(
    `Accommodation assumes ${nights} night(s) across ${rooms} shared room(s) at ${dto.budgetTier} tier, plus a 10% miscellaneous buffer.`
  );

  const totals = computeTotalsForTier({
    profile,
    tier: dto.budgetTier,
    daysCount: dto.daysCount,
    travelersCount: dto.travelersCount,
    includeIntercity,
    totalRouteKm: dto.totalRouteKm,
    ticketsInr,
  });

  const perPersonInr = Math.round(totals.totalInr / dto.travelersCount);
  const utilizationPct = dto.budgetCapInr
    ? Math.round((totals.totalInr / dto.budgetCapInr) * 1000) / 10
    : null;
  const isOverBudget = Boolean(
    dto.budgetCapInr && totals.totalInr > dto.budgetCapInr
  );

  const alternatives: BudgetAlternative[] = [];
  if (isOverBudget) {
    if (dto.budgetTier !== BudgetTier.BUDGET) {
      const budgetTotals = computeTotalsForTier({
        profile,
        tier: BudgetTier.BUDGET,
        daysCount: dto.daysCount,
        travelersCount: dto.travelersCount,
        includeIntercity,
        totalRouteKm: dto.totalRouteKm,
        ticketsInr,
      });
      if (budgetTotals.totalInr < totals.totalInr) {
        alternatives.push({
          label: 'Switch accommodation & dining to BUDGET tier',
          projectedTotalInr: budgetTotals.totalInr,
          savingsInr: totals.totalInr - budgetTotals.totalInr,
        });
      }
    }

    if (dto.daysCount > 1) {
      const shorterTotals = computeTotalsForTier({
        profile,
        tier: dto.budgetTier,
        daysCount: dto.daysCount - 1,
        travelersCount: dto.travelersCount,
        includeIntercity,
        totalRouteKm: dto.totalRouteKm,
        ticketsInr,
      });
      alternatives.push({
        label: `Shorten itinerary from ${dto.daysCount} to ${dto.daysCount - 1} day(s)`,
        projectedTotalInr: shorterTotals.totalInr,
        savingsInr: totals.totalInr - shorterTotals.totalInr,
      });
    }
  }

  return {
    transportInr: totals.transportInr,
    accommodationInr: totals.accommodationInr,
    foodInr: totals.foodInr,
    ticketsInr,
    localTransitInr: totals.localTransitInr,
    miscInr: totals.miscInr,
    totalInr: totals.totalInr,
    perPersonInr,
    utilizationPct,
    isOverBudget,
    ticketsCostStatus,
    unknownTicketSitesCount: unknownCount,
    isEstimateOnly: true,
    assumptions,
    alternatives,
  };
}

export const budgetService = {
  async estimate(dto: EstimateBudgetDto): Promise<BudgetBreakdownResult> {
    const uniqueIds = Array.from(new Set(dto.heritageItemIds));
    const [regionProfile, heritageFees] = await Promise.all([
      budgetRepository.findRegionCostProfile(dto.destinationRegion),
      budgetRepository.findHeritageFeesByIds(uniqueIds),
    ]);

    return computeBudgetBreakdown({ dto, regionProfile, heritageFees });
  },

  async persistForTrip(tripId: string, dto: EstimateBudgetDto) {
    const breakdown = await budgetService.estimate(dto);

    const saved = await budgetRepository.upsertTripBudgetEstimate(tripId, {
      transportInr: breakdown.transportInr,
      accommodationInr: breakdown.accommodationInr,
      foodInr: breakdown.foodInr,
      ticketsInr: breakdown.ticketsInr,
      localTransitInr: breakdown.localTransitInr,
      miscInr: breakdown.miscInr,
      totalInr: breakdown.totalInr,
      perPersonInr: breakdown.perPersonInr,
      utilizationPct: breakdown.utilizationPct,
      ticketsCostStatus: breakdown.ticketsCostStatus,
      unknownTicketSitesCount: breakdown.unknownTicketSitesCount,
      isEstimateOnly: true,
      assumptions: breakdown.assumptions,
    });

    return {
      ...saved,
      isOverBudget: breakdown.isOverBudget,
      alternatives: breakdown.alternatives,
    };
  },
};
