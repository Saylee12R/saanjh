import { z } from 'zod';
import { BudgetTier } from '@prisma/client';

const budgetTierValues = Object.values(BudgetTier) as [BudgetTier, ...BudgetTier[]];

export const tripIdParamSchema = z.object({
  id: z.string().cuid('Invalid trip ID'),
});

export const tripStopInputSchema = z
  .object({
    heritageItemId: z.string().cuid('Invalid heritage item ID').nullable().optional(),
    customTitle: z.string().trim().min(1).max(150).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    plannedDurationMins: z.number().int().min(5).max(720).optional().default(90),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((stop) => Boolean(stop.heritageItemId || stop.customTitle), {
    message: 'Each stop must reference a heritage item or provide a customTitle.',
  });

export const tripDayInputSchema = z.object({
  dayNumber: z.number().int().min(1).max(30),
  title: z.string().trim().max(120).nullable().optional(),
  summary: z.string().trim().max(500).nullable().optional(),
  stops: z.array(tripStopInputSchema).max(20).optional().default([]),
});

export const createTripSchema = z.object({
  title: z.string().trim().min(2, 'Trip title is required').max(150),
  originCity: z.string().trim().max(100).nullable().optional(),
  destinationRegion: z
    .string()
    .trim()
    .min(2, 'Destination region or state is required')
    .max(100),
  startDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .nullable()
    .optional(),
  daysCount: z.number().int().min(1).max(30),
  travelersCount: z.number().int().min(1).max(20).optional().default(1),
  budgetCapInr: z.number().int().min(100).max(10000000).nullable().optional(),
  budgetTier: z.enum(budgetTierValues).optional().default(BudgetTier.MID),
  notes: z.string().trim().max(2000).nullable().optional(),
  days: z.array(tripDayInputSchema).max(30).optional(),
});

export const updateTripSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  originCity: z.string().trim().max(100).nullable().optional(),
  destinationRegion: z.string().trim().min(2).max(100).optional(),
  startDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .nullable()
    .optional(),
  daysCount: z.number().int().min(1).max(30).optional(),
  travelersCount: z.number().int().min(1).max(20).optional(),
  budgetCapInr: z.number().int().min(100).max(10000000).nullable().optional(),
  budgetTier: z.enum(budgetTierValues).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const replaceTripDaysSchema = z
  .object({
    days: z.array(tripDayInputSchema).min(1).max(30),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<number>();
    data.days.forEach((d, idx) => {
      if (seen.has(d.dayNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['days', idx, 'dayNumber'],
          message: `Duplicate dayNumber ${d.dayNumber}`,
        });
      }
      seen.add(d.dayNumber);
    });
  });

export type TripIdParamDto = z.infer<typeof tripIdParamSchema>;
export type CreateTripDto = z.infer<typeof createTripSchema>;
export type UpdateTripDto = z.infer<typeof updateTripSchema>;
export type ReplaceTripDaysDto = z.infer<typeof replaceTripDaysSchema>;
export type TripDayInputDto = z.infer<typeof tripDayInputSchema>;
