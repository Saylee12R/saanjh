import { z } from 'zod';
import { HeritageCategory } from '@prisma/client';

const heritageCategoryValues = Object.values(HeritageCategory) as [
  HeritageCategory,
  ...HeritageCategory[],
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

export const heritageSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Heritage slug is required')
    .max(150)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
});

export type HeritageQueryDto = z.infer<typeof heritageQuerySchema>;
export type HeritageSlugParamDto = z.infer<typeof heritageSlugParamSchema>;
