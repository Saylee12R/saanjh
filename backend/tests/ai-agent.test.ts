import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  AiMessageRole,
  BudgetTier,
  ContentStatus,
  CostAvailability,
  HeritageCategory,
  UserRole,
} from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
    },
    heritageItem: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
    },
    regionCostProfile: {
      findFirst: vi.fn(),
    },
    budgetEstimate: {
      upsert: vi.fn(),
    },
    trip: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    aiConversation: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    aiMessage: {
      create: vi.fn(),
    },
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
import { createAiAgentService } from '@/services/ai/ai-agent.service';
import type { LlmClient } from '@/services/ai/llm-client';

const testUser = {
  id: 'clx0000000000000000000010',
  email: 'traveler@saanjh.in',
  name: 'Aarav Mehta',
  role: UserRole.USER,
  isActive: true,
};

const amberFort = {
  id: 'clx0000000000000000000501',
  slug: 'amber-fort',
  title: 'Amber Fort',
  category: HeritageCategory.FORT,
  city: 'Jaipur',
  region: 'Jaipur',
  state: 'Rajasthan',
  latitude: 26.9855,
  longitude: 75.8513,
  avgVisitMins: 150,
  entryFeeStatus: CostAvailability.KNOWN,
  entryFeeIndian: 100,
  entryFeeForeign: 550,
  bestSeason: 'October to March',
  isUnesco: true,
  status: ContentStatus.PUBLISHED,
};

describe('AI Travel Agent Service & API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(testUser);
  });

  it('returns 503 when GEMINI_API_KEY is not configured', async () => {
    const res = await request(app).post('/api/v1/ai/chat').send({
      message: 'Plan a 3 day Jaipur trip with ₹8,000',
    });
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
  });

  it('validates POST /api/v1/ai/chat payload and requires auth on /conversations', async () => {
    const bad = await request(app).post('/api/v1/ai/chat').send({
      message: 'a',
    });
    expect(bad.status).toBe(422);

    const unauth = await request(app).get('/api/v1/ai/conversations');
    expect(unauth.status).toBe(401);
  });

  it('executes tool calls, strips unverified heritageItemIds, and computes deterministic budget', async () => {
    mockPrisma.heritageItem.findMany.mockResolvedValue([amberFort]);
    mockPrisma.heritageItem.count.mockResolvedValue(1);
    mockPrisma.regionCostProfile.findFirst.mockResolvedValue({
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
    });

    let turnCount = 0;
    const mockLlm: LlmClient = {
      isConfigured: () => true,
      generateTurn: vi.fn(async () => {
        turnCount += 1;
        if (turnCount === 1) {
          return {
            toolCalls: [
              {
                name: 'search_heritage_sites',
                args: { state: 'Rajasthan', query: 'Jaipur' },
              },
              {
                name: 'estimate_budget',
                args: {
                  destinationRegion: 'Jaipur',
                  daysCount: 3,
                  travelersCount: 1,
                  budgetTier: 'BUDGET',
                  heritageItemIds: [amberFort.id],
                  budgetCapInr: 8000,
                },
              },
            ],
          };
        }

        return {
          text: JSON.stringify({
            replyText:
              'Here is a 3-day budget Jaipur heritage plan centered around Amber Fort.',
            plan: {
              title: 'Budget Jaipur Heritage Trail',
              destinationRegion: 'Jaipur',
              daysCount: 3,
              travelersCount: 1,
              budgetCapInr: 8000,
              budgetTier: 'BUDGET',
              days: [
                {
                  dayNumber: 1,
                  title: 'Amber & Old City',
                  stops: [
                    {
                      heritageItemId: amberFort.id,
                      customTitle: 'Amber Fort',
                      plannedDurationMins: 150,
                      notes: 'Arrive early morning',
                    },
                    {
                      heritageItemId: 'hallucinated-nonexistent-id',
                      customTitle: 'Local Bazaar Walk',
                      plannedDurationMins: 60,
                    },
                  ],
                },
              ],
              disclaimers: ['Estimated costs only.'],
            },
          }),
        };
      }),
    };

    const agent = createAiAgentService(mockLlm);
    const result = await agent.chat({
      message: 'I have ₹8,000 and 3 days. Plan a heritage trip around Jaipur.',
    });

    expect(result.persisted).toBe(false);
    expect(result.plan).not.toBeNull();
    expect(result.plan!.days[0].stops[0].heritageItemId).toBe(amberFort.id);
    // Unverified ID stripped to null
    expect(result.plan!.days[0].stops[1].heritageItemId).toBeNull();
    expect(result.plan!.heritageSites[amberFort.id]?.slug).toBe('amber-fort');
    expect(result.plan!.budgetEstimate.isEstimateOnly).toBe(true);
    expect(result.plan!.budgetEstimate.ticketsInr).toBe(100);
  });

  it('applies a saved conversation plan into a Trip via POST /api/v1/ai/conversations/:id/apply', async () => {
    const token = signAccessToken(testUser);
    const convId = 'clx0000000000000000000701';
    const tripId = 'clx0000000000000000000801';

    mockPrisma.aiConversation.findUnique.mockResolvedValue({
      id: convId,
      userId: testUser.id,
      title: 'Jaipur Heritage',
      messages: [
        {
          id: 'clx0000000000000000000702',
          role: AiMessageRole.ASSISTANT,
          content: 'Planned Jaipur trip',
          structuredPlan: {
            title: 'Jaipur Heritage Trail',
            destinationRegion: 'Jaipur',
            daysCount: 1,
            travelersCount: 1,
            budgetCapInr: 8000,
            budgetTier: BudgetTier.BUDGET,
            days: [
              {
                dayNumber: 1,
                title: 'Amber Fort Day',
                stops: [
                  {
                    heritageItemId: amberFort.id,
                    customTitle: 'Amber Fort',
                    plannedDurationMins: 150,
                  },
                ],
              },
            ],
            disclaimers: ['Estimated only'],
          },
        },
      ],
    });

    mockPrisma.heritageItem.findMany.mockResolvedValue([amberFort]);
    mockPrisma.trip.create.mockResolvedValue({
      id: tripId,
      userId: testUser.id,
      title: 'Jaipur Heritage Trail',
      originCity: null,
      destinationRegion: 'Jaipur',
      daysCount: 1,
      travelersCount: 1,
      budgetCapInr: 8000,
      budgetTier: BudgetTier.BUDGET,
      days: [],
    });
    mockPrisma.regionCostProfile.findFirst.mockResolvedValue(null);
    mockPrisma.budgetEstimate.upsert.mockResolvedValue({
      id: 'est-1',
      tripId,
      totalInr: 1500,
      perPersonInr: 1500,
      isEstimateOnly: true,
    });
    mockPrisma.aiConversation.update.mockResolvedValue({ id: convId, tripId });

    const res = await request(app)
      .post(`/api/v1/ai/conversations/${convId}/apply`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBe(tripId);
    expect(mockPrisma.aiConversation.update).toHaveBeenCalledWith({
      where: { id: convId },
      data: { tripId },
    });
  });

  it('maps upstream Gemini SDK failures to a friendly 503 error', async () => {
    const failingLlm: LlmClient = {
      isConfigured: () => true,
      generateTurn: vi.fn().mockRejectedValue(new Error('429 Resource Exhausted')),
    };

    const agent = createAiAgentService(failingLlm);
    await expect(
      agent.chat({ message: 'Plan a 2-day Jaipur trip' })
    ).rejects.toMatchObject({
      statusCode: 503,
    });
  });
});
