import { AiMessageRole, ContentStatus, Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { logger } from '@/config/logger';
import { aiRepository } from '@/repositories/ai.repository';
import {
  budgetService,
  BudgetBreakdownResult,
} from '@/services/budget.service';
import { geoService } from '@/services/geo.service';
import { tripService } from '@/services/trip.service';
import {
  AI_TOOL_DECLARATIONS,
  executeAiTool,
} from '@/services/ai/ai-tools';
import { geminiLlmClient } from '@/services/ai/gemini.client';
import { LlmChatTurn, LlmClient } from '@/services/ai/llm-client';
import { AppError } from '@/utils/app.error';
import {
  aiAgentOutputSchema,
  AiChatRequestDto,
  AiStructuredPlan,
  aiStructuredPlanSchema,
  ApplyAiPlanDto,
} from '@/validators/ai.validator';

const MAX_TOOL_ROUNDS = 5;

const SYSTEM_INSTRUCTION = `You are Saanjh AI, an expert Indian cultural heritage & travel planning agent.

STRICT RULES:
1. Always ground heritage destinations in the Saanjh database using search_heritage_sites, get_heritage_details, and find_nearby_heritage. Never invent heritageItemId values.
2. Always compute distances/travel times with calculate_route and budgets with estimate_budget. Never invent live hotel, train, bus, or flight prices.
3. If estimate_budget shows isOverBudget=true, clearly explain the budget shortfall and re-run estimate_budget with cheaper alternatives (e.g., BUDGET tier, fewer days, or closer destinations) to offer an achievable option.
4. Unknown entry fees must never be claimed as free; mention when ticket pricing is unavailable.
5. Respond ONLY with a valid JSON object matching:
{
  "replyText": "concise, helpful explanation in markdown/plain text",
  "plan": {
    "title": "Trip title",
    "originCity": "string or null",
    "destinationRegion": "City or State",
    "daysCount": 3,
    "travelersCount": 1,
    "budgetCapInr": 8000,
    "budgetTier": "BUDGET | MID | COMFORT",
    "days": [
      {
        "dayNumber": 1,
        "title": "Day title",
        "summary": "Brief summary",
        "stops": [
          {
            "heritageItemId": "exact CUID from tool output or null for meal/transit",
            "customTitle": "Place name",
            "plannedDurationMins": 90,
            "notes": "practical tip"
          }
        ]
      }
    ],
    "disclaimers": ["Estimated costs based on regional averages — not live booking prices."]
  }
}
If the user only asks a general heritage question and no itinerary is requested, set "plan": null.`;

export interface GroundedPlanSite {
  id: string;
  slug: string;
  title: string;
  region: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  entryFeeStatus: string;
  entryFeeIndian: number | null;
  isUnesco: boolean;
  category: string;
}

export interface GroundedStructuredPlan extends AiStructuredPlan {
  heritageSites: Record<string, GroundedPlanSite>;
  budgetEstimate: BudgetBreakdownResult;
}

function parseAssistantJson(rawText: string): {
  replyText: string;
  plan: AiStructuredPlan | null;
} {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    const validated = aiAgentOutputSchema.safeParse(parsed);
    if (validated.success) {
      return {
        replyText: validated.data.replyText,
        plan: validated.data.plan ?? null,
      };
    }
  } catch {
    // Fall back to returning the text as conversational prose
  }

  return {
    replyText: rawText.trim() || 'I could not generate a response. Please try again.',
    plan: null,
  };
}

async function groundAndEnrichPlan(
  plan: AiStructuredPlan
): Promise<GroundedStructuredPlan> {
  const candidateIds = Array.from(
    new Set(
      plan.days.flatMap((d) =>
        d.stops
          .map((s) => s.heritageItemId)
          .filter((id): id is string => Boolean(id))
      )
    )
  );

  const dbSites =
    candidateIds.length > 0
      ? await prisma.heritageItem.findMany({
          where: {
            id: { in: candidateIds },
            status: ContentStatus.PUBLISHED,
          },
          select: {
            id: true,
            slug: true,
            title: true,
            region: true,
            state: true,
            latitude: true,
            longitude: true,
            entryFeeStatus: true,
            entryFeeIndian: true,
            isUnesco: true,
            category: true,
          },
        })
      : [];

  const siteMap = new Map(dbSites.map((s) => [s.id, s]));

  // Strip any unverified/hallucinated heritageItemId
  const groundedDays = plan.days.map((day) => ({
    ...day,
    stops: day.stops.map((stop) => {
      const verified = stop.heritageItemId
        ? siteMap.get(stop.heritageItemId)
        : undefined;
      return {
        ...stop,
        heritageItemId: verified ? verified.id : null,
      };
    }),
  }));

  // Compute deterministic route km across mappable stops per day
  let totalRouteKm = 0;
  for (const day of groundedDays) {
    const waypoints = day.stops
      .map((s) => (s.heritageItemId ? siteMap.get(s.heritageItemId) : undefined))
      .filter(
        (site): site is NonNullable<typeof site> =>
          Boolean(site && site.latitude !== null && site.longitude !== null)
      )
      .map((site) => ({
        lat: site.latitude!,
        lng: site.longitude!,
        label: site.title,
      }));

    if (waypoints.length >= 2) {
      const route = await geoService.calculateRoute({
        waypoints,
        profile: 'driving-car',
      });
      totalRouteKm += route.totalDistanceKm;
    }
  }

  const verifiedIds = Array.from(siteMap.keys());
  const budgetEstimate = await budgetService.estimate({
    originCity: plan.originCity,
    destinationRegion: plan.destinationRegion,
    daysCount: groundedDays.length,
    travelersCount: plan.travelersCount,
    budgetTier: plan.budgetTier,
    travelerNationality: 'INDIAN',
    heritageItemIds: verifiedIds,
    totalRouteKm: Math.round(totalRouteKm * 10) / 10,
    budgetCapInr: plan.budgetCapInr,
  });

  const heritageSitesRecord: Record<string, GroundedPlanSite> = {};
  for (const [k, v] of siteMap.entries()) {
    heritageSitesRecord[k] = v;
  }

  return {
    ...plan,
    daysCount: groundedDays.length,
    days: groundedDays,
    disclaimers:
      plan.disclaimers.length > 0
        ? plan.disclaimers
        : [
            'Estimated costs based on regional averages & standard monument entry fees — not live booking prices.',
          ],
    heritageSites: heritageSitesRecord,
    budgetEstimate,
  };
}

export function createAiAgentService(llmClient: LlmClient = geminiLlmClient) {
  async function generateTurnSafely(
    params: Parameters<LlmClient['generateTurn']>[0]
  ) {
    try {
      return await llmClient.generateTurn(params);
    } catch (error) {
      logger.warn(
        { err: error instanceof Error ? error.message : String(error) },
        'Upstream Gemini LLM request failed'
      );
      throw new AppError(
        'AI Travel Assistant is temporarily unavailable. Please try again shortly.',
        503
      );
    }
  }

  return {
    async chat(dto: AiChatRequestDto, userId?: string) {
      if (!llmClient.isConfigured()) {
        throw new AppError(
          'AI Travel Assistant is not configured yet (GEMINI_API_KEY missing).',
          503
        );
      }

      let conversationId = dto.conversationId;
      const historyTurns: LlmChatTurn[] = [];

      if (userId && conversationId) {
        const existing = await aiRepository.findConversationById(conversationId);
        if (!existing) {
          throw AppError.notFound('Conversation not found.');
        }
        if (existing.userId !== userId) {
          throw AppError.forbidden(
            'You do not have permission to access this conversation.'
          );
        }

        const recentMessages = existing.messages.slice(-10);
        for (const msg of recentMessages) {
          historyTurns.push({
            role: msg.role === AiMessageRole.USER ? 'user' : 'model',
            text: msg.structuredPlan
              ? `${msg.content}\n\n[Previous structuredPlan]: ${JSON.stringify(msg.structuredPlan)}`
              : msg.content,
          });
        }
      }

      const constraintContext = dto.constraints
        ? `\n\n[User trip constraints]: ${JSON.stringify(dto.constraints)}`
        : '';
      const userPrompt = `${dto.message}${constraintContext}`;
      historyTurns.push({ role: 'user', text: userPrompt });

      let finalRawText = '';

      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const turnResult = await generateTurnSafely({
          systemInstruction: SYSTEM_INSTRUCTION,
          turns: historyTurns,
          tools: AI_TOOL_DECLARATIONS,
        });

        if (turnResult.toolCalls && turnResult.toolCalls.length > 0) {
          historyTurns.push({
            role: 'model',
            toolCalls: turnResult.toolCalls,
          });

          const toolResponses = await Promise.all(
            turnResult.toolCalls.map(async (call) => ({
              name: call.name,
              result: await executeAiTool(call.name, call.args),
            }))
          );

          historyTurns.push({
            role: 'tool',
            responses: toolResponses,
          });
          continue;
        }

        finalRawText = turnResult.text ?? '';
        break;
      }

      if (!finalRawText) {
        // Ask for a final synthesis if max tool rounds were reached
        const finalTurn = await generateTurnSafely({
          systemInstruction: SYSTEM_INSTRUCTION,
          turns: historyTurns,
          tools: [],
        });
        finalRawText = finalTurn.text ?? '';
      }

      const parsed = parseAssistantJson(finalRawText);
      const groundedPlan = parsed.plan
        ? await groundAndEnrichPlan(parsed.plan)
        : null;

      let assistantMessageId: string | null = null;

      if (userId) {
        if (!conversationId) {
          const title =
            groundedPlan?.title ||
            dto.message.slice(0, 60) ||
            'Heritage Trip Chat';
          const created = await aiRepository.createConversation(
            userId,
            title,
            dto.activeTripId
          );
          conversationId = created.id;
        }

        await aiRepository.appendMessage({
          conversationId,
          role: AiMessageRole.USER,
          content: dto.message,
        });

        const savedAssistant = await aiRepository.appendMessage({
          conversationId,
          role: AiMessageRole.ASSISTANT,
          content: parsed.replyText,
          ...(groundedPlan && {
            structuredPlan: groundedPlan as unknown as Prisma.InputJsonValue,
          }),
        });
        assistantMessageId = savedAssistant.id;
      }

      return {
        conversationId: conversationId ?? null,
        messageId: assistantMessageId,
        replyText: parsed.replyText,
        plan: groundedPlan,
        persisted: Boolean(userId),
      };
    },

    async listConversations(userId: string) {
      return aiRepository.findConversationsByUser(userId);
    },

    async getConversation(conversationId: string, userId: string) {
      const conversation = await aiRepository.findConversationById(conversationId);
      if (!conversation) {
        throw AppError.notFound('Conversation not found.');
      }
      if (conversation.userId !== userId) {
        throw AppError.forbidden(
          'You do not have permission to access this conversation.'
        );
      }
      return conversation;
    },

    async applyPlanToTrip(
      conversationId: string,
      userId: string,
      dto: ApplyAiPlanDto
    ) {
      const conversation = await aiRepository.findConversationById(conversationId);
      if (!conversation) {
        throw AppError.notFound('Conversation not found.');
      }
      if (conversation.userId !== userId) {
        throw AppError.forbidden(
          'You do not have permission to access this conversation.'
        );
      }

      const targetMsg = dto.messageId
        ? conversation.messages.find((m) => m.id === dto.messageId)
        : [...conversation.messages]
            .reverse()
            .find((m) => m.role === AiMessageRole.ASSISTANT && m.structuredPlan);

      if (!targetMsg || !targetMsg.structuredPlan) {
        throw AppError.badRequest(
          'No structured itinerary plan found in this conversation.'
        );
      }

      const validatedPlan = aiStructuredPlanSchema.parse(targetMsg.structuredPlan);

      if (dto.tripId) {
        const updatedTrip = await tripService.replaceDays(dto.tripId, userId, {
          days: validatedPlan.days.map((d) => ({
            dayNumber: d.dayNumber,
            title: d.title,
            summary: d.summary ?? null,
            stops: d.stops.map((s) => ({
              heritageItemId: s.heritageItemId ?? null,
              customTitle: s.customTitle,
              plannedDurationMins: s.plannedDurationMins,
              notes: s.notes ?? null,
            })),
          })),
        });
        await aiRepository.linkTrip(conversationId, updatedTrip.id);
        return updatedTrip;
      }

      const createdTrip = await tripService.createTrip(userId, {
        title: validatedPlan.title,
        originCity: validatedPlan.originCity ?? null,
        destinationRegion: validatedPlan.destinationRegion,
        daysCount: validatedPlan.days.length,
        travelersCount: validatedPlan.travelersCount,
        budgetCapInr: validatedPlan.budgetCapInr ?? null,
        budgetTier: validatedPlan.budgetTier,
        days: validatedPlan.days.map((d) => ({
          dayNumber: d.dayNumber,
          title: d.title,
          summary: d.summary ?? null,
          stops: d.stops.map((s) => ({
            heritageItemId: s.heritageItemId ?? null,
            customTitle: s.customTitle,
            plannedDurationMins: s.plannedDurationMins,
            notes: s.notes ?? null,
          })),
        })),
      });

      await aiRepository.linkTrip(conversationId, createdTrip.id);
      return createdTrip;
    },
  };
}

export const aiAgentService = createAiAgentService();
