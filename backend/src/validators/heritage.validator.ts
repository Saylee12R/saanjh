import { z } from 'zod';
import {
  ContentStatus,
  CostAvailability,
  HeritageCategory,
} from '@prisma/client';

const heritageCategoryValues = Object.values(HeritageCategory) as [
  HeritageCategory,
  ...HeritageCategory[],
];

const contentStatusValues = Object.values(ContentStatus) as [
  ContentStatus,
  ...ContentStatus[],
];

const costAvailabilityValues = Object.values(CostAvailability) as [
  CostAvailability,
  ...CostAvailability[],
];

export const heritageQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .pipe(z.number().int().min(1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .pipe(z.number().int().min(1).max(100)),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'title', 'viewCount'])
    .optional()
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  category: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? val.toUpperCase() : undefined))
    .pipe(z.enum(heritageCategoryValues).optional()),
  state: z.string().trim().min(1).max(100).optional(),
  isUnesco: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  search: z.string().trim().min(1).max(100).optional(),
});

export const adminHeritageQuerySchema = heritageQuerySchema.extend({
  status: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? val.toUpperCase() : undefined))
    .pipe(z.enum(contentStatusValues).optional()),
});

export const heritageSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Heritage slug is required')
    .max(150)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
});

export const heritageIdParamSchema = z.object({
  id: z.string().cuid('Invalid heritage item ID'),
});

export const nearbyQuerySchema = z.object({
  radiusKm: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : 250))
    .pipe(z.number().min(1).max(2000)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 6))
    .pipe(z.number().int().min(1).max(20)),
});

const baseHeritageBodySchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  summary: z.string().trim().max(400).nullable().optional(),
  description: z.string().trim().min(20, 'Description must be at least 20 characters'),
  category: z.enum(heritageCategoryValues),
  city: z.string().trim().max(100).nullable().optional(),
  region: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  historicalEra: z.string().trim().max(120).nullable().optional(),
  timings: z.string().trim().max(200).nullable().optional(),
  avgVisitMins: z.number().int().min(5).max(1440).optional().default(90),
  bestSeason: z.string().trim().max(120).nullable().optional(),
  entryFeeStatus: z.enum(costAvailabilityValues).optional().default(CostAvailability.UNAVAILABLE),
  entryFeeIndian: z.number().int().min(0).nullable().optional(),
  entryFeeForeign: z.number().int().min(0).nullable().optional(),
  entryFeeNotes: z.string().trim().max(300).nullable().optional(),
  highlights: z.array(z.string().trim().min(1)).max(15).optional().default([]),
  tags: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  imageUrls: z.array(z.string().trim().min(1)).max(10).optional().default([]),
  isUnesco: z.boolean().optional().default(false),
  status: z.enum(contentStatusValues).optional().default(ContentStatus.DRAFT),
});

export const createHeritageSchema = baseHeritageBodySchema.superRefine((data, ctx) => {
  if (
    (data.entryFeeStatus === CostAvailability.KNOWN ||
      data.entryFeeStatus === CostAvailability.ESTIMATED) &&
    data.entryFeeIndian == null &&
    data.entryFeeForeign == null
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['entryFeeIndian'],
      message:
        'Provide at least one entry fee amount when entryFeeStatus is KNOWN or ESTIMATED.',
    });
  }
});

export const updateHeritageSchema = baseHeritageBodySchema
  .partial()
  .superRefine((data, ctx) => {
    if (
      (data.entryFeeStatus === CostAvailability.KNOWN ||
        data.entryFeeStatus === CostAvailability.ESTIMATED) &&
      data.entryFeeIndian === null &&
      data.entryFeeForeign === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['entryFeeIndian'],
        message:
          'Entry fee amounts cannot both be null when entryFeeStatus is KNOWN or ESTIMATED.',
      });
    }
  });

export type HeritageQueryDto = z.infer<typeof heritageQuerySchema>;
export type AdminHeritageQueryDto = z.infer<typeof adminHeritageQuerySchema>;
export type HeritageSlugParamDto = z.infer<typeof heritageSlugParamSchema>;
export type HeritageIdParamDto = z.infer<typeof heritageIdParamSchema>;
export type NearbyQueryDto = z.infer<typeof nearbyQuerySchema>;
export type CreateHeritageDto = z.infer<typeof createHeritageSchema>;
export type UpdateHeritageDto = z.infer<typeof updateHeritageSchema>;
