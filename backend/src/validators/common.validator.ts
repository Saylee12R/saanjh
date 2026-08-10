import { z } from 'zod';

/**
 * Validators contain Zod schemas used by the validation middleware.
 * Keep schemas close to the resource they validate.
 *
 * Example (heritage.validator.ts):
 *
 * export const createHeritageSchema = z.object({
 *   title: z.string().min(3).max(200),
 *   description: z.string().min(20),
 *   category: z.enum(['ARCHITECTURE', 'ART', 'MUSIC', ...]),
 *   region: z.string().min(2),
 *   state: z.string().min(2),
 *   tags: z.array(z.string()).max(10).default([]),
 * });
 *
 * export type CreateHeritageDto = z.infer<typeof createHeritageSchema>;
 */

// ─── Common Schemas ───────────────────────────────────────────────────────────

export const paginationSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .pipe(z.number().min(1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .pipe(z.number().min(1).max(100)),
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const idParamSchema = z.object({
  id: z.string().cuid({ message: 'Invalid ID format' }),
});

export type PaginationDto = z.infer<typeof paginationSchema>;
export type IdParamDto = z.infer<typeof idParamSchema>;
