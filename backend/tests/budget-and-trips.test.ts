import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  BudgetTier,
  ContentStatus,
  CostAvailability,
  UserRole,
} from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
    },
    heritageItem: {
      findMany: vi.fn(),
    },
    regionCostProfile: {
      findFirst: vi.fn(),
    },
    budgetEstimate: {
      upsert: vi.fn(),
    },
    trip: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    tripDay: {
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
}));

vi.mock('@/config/database', () => ({
  prisma: mockPrisma,
  disconnectPrisma: vi.fn(),
}));

import app from '@/app';
import { signAccessToken } from '@/services/auth.service';
import { computeBudgetBreakdown } from '@/services/budget.service';

const testUser = {
  id: 'clx0000000000000000000010',
  email: 'traveler@saanjh.in',
  name: 'Aarav Mehta',
  role: UserRole.USER,
  isActive: true,
};

const jaipurProfile = {
  id: 'prof-jaipur',
  state: 'Rajasthan',
  city: 'Jaipur',
  budgetStayNightInr: 900,
  midStayNightInr: 2800,
  comfortStayNightInr: 6500,
  foodDayBudgetInr: 450,
  foodDayMidInr: 950,
  foodDayComfortInr: 2000,
  localTransitDayInr: 400,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('Smart Budget Engine (unit)', () => {
  it('calculates known monument tickets, group rooms, and estimate-only flags', () => {
    const result = computeBudgetBreakdown({
      dto: {
        originCity: 'Delhi',
        destinationRegion: 'Jaipur',
        daysCount: 3,
        travelersCount: 3,
        budgetTier: BudgetTier.MID,
        travelerNationality: 'INDIAN',
        heritageItemIds: ['site-1'],
        totalRouteKm: 20,
        budgetCapInr: 50000,
      },
      regionProfile: jaipurProfile,
      heritageFees: [
        {
          id: 'site-1',
          title: 'Amber Fort',
          entryFeeStatus: CostAvailability.KNOWN,
          entryFeeIndian: 100,
          entryFeeForeign: 550,
        },
      ],
    });

    // 2 nights * 2800 * ceil(3/2)=2 rooms = 11200
    expect(result.accommodationInr).toBe(11200);
    // 3 days * 3 travelers * 950 = 8550
    expect(result.foodInr).toBe(8550);
    // 100 * 3 travelers = 300
    expect(result.ticketsInr).toBe(300);
    expect(result.ticketsCostStatus).toBe(CostAvailability.KNOWN);
    expect(result.unknownTicketSitesCount).toBe(0);
    expect(result.isEstimateOnly).toBe(true);
    expect(result.perPersonInr).toBe(Math.round(result.totalInr / 3));
    expect(result.isOverBudget).toBe(false);
  });

  it('never treats UNAVAILABLE entry fees as silently free and flags mixed tickets as ESTIMATED', () => {
    const mixed = computeBudgetBreakdown({
      dto: {
        destinationRegion: 'Jaipur',
        daysCount: 2,
        travelersCount: 1,
        budgetTier: BudgetTier.BUDGET,
        travelerNationality: 'INDIAN',
        heritageItemIds: ['site-1', 'site-2'],
        totalRouteKm: 0,
      },
      regionProfile: jaipurProfile,
      heritageFees: [
        {
          id: 'site-1',
          title: 'Amber Fort',
          entryFeeStatus: CostAvailability.KNOWN,
          entryFeeIndian: 100,
          entryFeeForeign: 550,
        },
        {
          id: 'site-2',
          title: 'Cultural Evening',
          entryFeeStatus: CostAvailability.UNAVAILABLE,
          entryFeeIndian: null,
          entryFeeForeign: null,
        },
      ],
    });

    expect(mixed.ticketsInr).toBe(100);
    expect(mixed.ticketsCostStatus).toBe(CostAvailability.ESTIMATED);
    expect(mixed.unknownTicketSitesCount).toBe(1);
    expect(
      mixed.assumptions.some((a) => a.includes('unavailable for 1 site(s)'))
    ).toBe(true);

    const allUnknown = computeBudgetBreakdown({
      dto: {
        destinationRegion: 'Jaipur',
        daysCount: 2,
        travelersCount: 1,
        budgetTier: BudgetTier.BUDGET,
        travelerNationality: 'INDIAN',
        heritageItemIds: ['site-2'],
        totalRouteKm: 0,
      },
      regionProfile: jaipurProfile,
      heritageFees: [
        {
          id: 'site-2',
          title: 'Cultural Evening',
          entryFeeStatus: CostAvailability.UNAVAILABLE,
          entryFeeIndian: null,
          entryFeeForeign: null,
        },
      ],
    });

    expect(allUnknown.ticketsCostStatus).toBe(CostAvailability.UNAVAILABLE);
    expect(allUnknown.unknownTicketSitesCount).toBe(1);
  });

  it('detects budget shortfalls and proposes cheaper alternatives', () => {
    const result = computeBudgetBreakdown({
      dto: {
        originCity: 'Mumbai',
        destinationRegion: 'Jaipur',
        daysCount: 3,
        travelersCount: 1,
        budgetTier: BudgetTier.COMFORT,
        travelerNationality: 'INDIAN',
        heritageItemIds: [],
        totalRouteKm: 0,
        budgetCapInr: 8000,
      },
      regionProfile: jaipurProfile,
      heritageFees: [],
    });

    expect(result.isOverBudget).toBe(true);
    expect(result.utilizationPct).toBeGreaterThan(100);
    expect(result.alternatives.length).toBeGreaterThan(0);
    expect(result.alternatives[0].savingsInr).toBeGreaterThan(0);
  });
});

describe('Budget & Trips APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(testUser);
  });

  it('validates POST /api/v1/budget/estimate and returns calculated breakdown', async () => {
    const bad = await request(app).post('/api/v1/budget/estimate').send({
      destinationRegion: 'J',
      daysCount: 0,
    });
    expect(bad.status).toBe(422);

    mockPrisma.regionCostProfile.findFirst.mockResolvedValue(jaipurProfile);
    mockPrisma.heritageItem.findMany.mockResolvedValue([]);

    const ok = await request(app).post('/api/v1/budget/estimate').send({
      originCity: 'Delhi',
      destinationRegion: 'Jaipur',
      daysCount: 3,
      travelersCount: 2,
      budgetTier: 'BUDGET',
      budgetCapInr: 12000,
    });

    expect(ok.status).toBe(200);
    expect(ok.body.data.isEstimateOnly).toBe(true);
    expect(ok.body.data.totalInr).toBeGreaterThan(0);
  });

  it('requires authentication for /api/v1/trips and enforces ownership', async () => {
    const unauth = await request(app).get('/api/v1/trips');
    expect(unauth.status).toBe(401);

    const token = signAccessToken(testUser);
    const otherTripId = 'clx0000000000000000000333';
    mockPrisma.trip.findUnique.mockResolvedValue({
      id: otherTripId,
      userId: 'clx0000000000000000000999',
      days: [],
    });

    const forbidden = await request(app)
      .get(`/api/v1/trips/${otherTripId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(forbidden.status).toBe(403);
  });

  it('creates a trip with default days & budget, replaces stops with geo legs, and deletes it', async () => {
    const token = signAccessToken(testUser);
    const tripId = 'clx0000000000000000000401';
    const site1Id = 'clx0000000000000000000501';
    const site2Id = 'clx0000000000000000000502';

    mockPrisma.trip.create.mockResolvedValue({
      id: tripId,
      userId: testUser.id,
      title: 'Jaipur Heritage Weekend',
      originCity: 'Delhi',
      destinationRegion: 'Jaipur',
      startDate: null,
      daysCount: 2,
      travelersCount: 2,
      budgetCapInr: 15000,
      budgetTier: BudgetTier.MID,
      notes: null,
      days: [
        { id: 'd1', dayNumber: 1, title: 'Day 1', summary: null, stops: [] },
        { id: 'd2', dayNumber: 2, title: 'Day 2', summary: null, stops: [] },
      ],
      budgetEstimate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.regionCostProfile.findFirst.mockResolvedValue(jaipurProfile);
    mockPrisma.heritageItem.findMany.mockResolvedValue([]);
    mockPrisma.budgetEstimate.upsert.mockResolvedValue({
      id: 'est-1',
      tripId,
      transportInr: 6400,
      accommodationInr: 2800,
      foodInr: 3800,
      ticketsInr: 0,
      localTransitInr: 800,
      miscInr: 1380,
      totalInr: 15180,
      perPersonInr: 7590,
      utilizationPct: 101.2,
      ticketsCostStatus: CostAvailability.UNAVAILABLE,
      unknownTicketSitesCount: 0,
      isEstimateOnly: true,
      assumptions: ['Estimated'],
      updatedAt: new Date(),
    });

    const createRes = await request(app)
      .post('/api/v1/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Jaipur Heritage Weekend',
        originCity: 'Delhi',
        destinationRegion: 'Jaipur',
        daysCount: 2,
        travelersCount: 2,
        budgetCapInr: 15000,
        budgetTier: 'MID',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.days).toHaveLength(2);
    expect(createRes.body.data.budgetEstimate.isOverBudget).toBe(true);

    // Duplicate dayNumber should return 422
    const badDays = await request(app)
      .put(`/api/v1/trips/${tripId}/days`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        days: [
          { dayNumber: 1, stops: [] },
          { dayNumber: 1, stops: [] },
        ],
      });
    expect(badDays.status).toBe(422);

    // Valid replaceDays with 2 mapped heritage sites
    mockPrisma.trip.findUnique.mockResolvedValue({
      id: tripId,
      userId: testUser.id,
      originCity: 'Delhi',
      destinationRegion: 'Jaipur',
      daysCount: 2,
      travelersCount: 2,
      budgetTier: BudgetTier.MID,
      budgetCapInr: 15000,
      days: [],
    });

    mockPrisma.heritageItem.findMany
      .mockResolvedValueOnce([
        {
          id: site1Id,
          title: 'Amber Fort',
          latitude: 26.9855,
          longitude: 75.8513,
          avgVisitMins: 150,
          status: ContentStatus.PUBLISHED,
        },
        {
          id: site2Id,
          title: 'Hawa Mahal',
          latitude: 26.9239,
          longitude: 75.8267,
          avgVisitMins: 60,
          status: ContentStatus.PUBLISHED,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: site1Id,
          title: 'Amber Fort',
          entryFeeStatus: CostAvailability.KNOWN,
          entryFeeIndian: 100,
          entryFeeForeign: 550,
        },
        {
          id: site2Id,
          title: 'Hawa Mahal',
          entryFeeStatus: CostAvailability.KNOWN,
          entryFeeIndian: 50,
          entryFeeForeign: 200,
        },
      ]);

    mockPrisma.$transaction.mockImplementation(async (fn) => {
      const tx = {
        tripDay: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
        trip: {
          update: vi.fn().mockResolvedValue({ id: tripId }),
          findUnique: vi.fn().mockResolvedValue({
            id: tripId,
            userId: testUser.id,
            title: 'Jaipur Heritage Weekend',
            daysCount: 1,
            days: [
              {
                id: 'd-new-1',
                dayNumber: 1,
                title: 'Royal Jaipur',
                stops: [
                  { id: 's1', heritageItemId: site1Id, orderIndex: 0 },
                  {
                    id: 's2',
                    heritageItemId: site2Id,
                    orderIndex: 1,
                    distanceFromPrevKm: 9.8,
                    travelFromPrevMins: 15,
                  },
                ],
              },
            ],
          }),
        },
      };
      return fn(tx);
    });

    const replaceRes = await request(app)
      .put(`/api/v1/trips/${tripId}/days`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        days: [
          {
            dayNumber: 1,
            title: 'Royal Jaipur',
            stops: [
              { heritageItemId: site1Id, plannedDurationMins: 150 },
              { heritageItemId: site2Id, plannedDurationMins: 60 },
            ],
          },
        ],
      });

    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.days[0].stops[1].distanceFromPrevKm).toBeGreaterThan(0);

    mockPrisma.trip.delete.mockResolvedValue({ id: tripId });
    const delRes = await request(app)
      .delete(`/api/v1/trips/${tripId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
  });
});
