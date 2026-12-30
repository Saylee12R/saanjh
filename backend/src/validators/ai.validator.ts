import { z } from 'zod';
import { BudgetTier } from '@prisma/client';

const budgetTierValues = Object.values(BudgetTier) as [BudgetTier, ...BudgetTier[]];

export const aiChatConstraintsSchema = z.object({
  originCity: z.string().trim().max(100).nullable().optional(),
  destinationRegion: z.string().trim().max(100).nullable().optional(),
  daysCount: z.number().int().min(1).max(30).optional(),
  travelersCount: z.number().int().min(1).max(20).optional(),
  budgetCapInr: z.number().int().min(100).max(10000000).nullable().optional(),
  budgetTier: z.enum(budgetTierValues).optional(),
});

export const aiChatRequestSchema = z.object({
  conversationId: z.string().cuid('Invalid conversation ID').optional(),
  message: z
    .string()
    .trim()
    .min(2, 'Please enter a travel question or request')
    .max(2000),
  activeTripId: z.string().cuid('Invalid trip ID').optional(),
  constraints: aiChatConstraintsSchema.optional(),
});

export const aiConversationIdParamSchema = z.object({
  id: z.string().cuid('Invalid conversation ID'),
});

export const applyAiPlanSchema = z.object({
  messageId: z.string().cuid('Invalid message ID').optional(),
  tripId: z.string().cuid('Invalid trip ID').optional(),
});

export const aiPlanStopSchema = z.object({
  heritageItemId: z.string().nullable().optional(),
  customTitle: z.string().trim().min(1).max(150),
  plannedDurationMins: z.number().int().min(15).max(720).default(90),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const aiPlanDaySchema = z.object({
  dayNumber: z.number().int().min(1).max(30),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().max(500).nullable().optional(),
  stops: z.array(aiPlanStopSchema).min(1).max(15),
});

export const aiStructuredPlanSchema = z.object({
  title: z.string().trim().min(2).max(150),
  originCity: z.string().trim().max(100).nullable().optional(),
  destinationRegion: z.string().trim().min(2).max(100),
  daysCount: z.number().int().min(1).max(30),
  travelersCount: z.number().int().min(1).max(20).default(1),
  budgetCapInr: z.number().int().min(100).max(10000000).nullable().optional(),
  budgetTier: z.enum(budgetTierValues).default(BudgetTier.MID),
  days: z.array(aiPlanDaySchema).min(1).max(30),
  disclaimers: z.array(z.string()).default([]),
});

export const aiAgentOutputSchema = z.object({
  replyText: z.string().trim().min(1),
  plan: aiStructuredPlanSchema.nullable().optional(),
});

export type AiChatRequestDto = z.infer<typeof aiChatRequestSchema>;
export type AiConversationIdParamDto = z.infer<typeof aiConversationIdParamSchema>;
export type ApplyAiPlanDto = z.infer<typeof applyAiPlanSchema>;
export type AiStructuredPlan = z.infer<typeof aiStructuredPlanSchema>;
