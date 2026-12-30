import { z } from 'zod';
import { BudgetTier } from '@prisma/client';

const budgetTierValues = Object.values(BudgetTier) as [BudgetTier, ...BudgetTier[]];

export const estimateBudgetSchema = z.object({
  originCity: z.string().trim().max(100).nullable().optional(),
  destinationRegion: z
    .string()
    .trim()
    .min(2, 'Destination region or state is required')
    .max(100),
  daysCount: z.number().int().min(1).max(30),
  travelersCount: z.number().int().min(1).max(20).optional().default(1),
  budgetTier: z.enum(budgetTierValues).optional().default(BudgetTier.MID),
  travelerNationality: z
    .enum(['INDIAN', 'FOREIGN'])
    .optional()
    .default('INDIAN'),
  heritageItemIds: z
    .array(z.string().cuid('Invalid heritage item ID'))
    .max(50)
    .optional()
    .default([]),
  totalRouteKm: z.number().min(0).max(20000).optional().default(0),
  budgetCapInr: z.number().int().min(100).max(10000000).nullable().optional(),
});

export type EstimateBudgetDto = z.infer<typeof estimateBudgetSchema>;
