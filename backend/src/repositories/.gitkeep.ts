/**
 * Repositories handle all Prisma / database interactions.
 * They should NOT contain business logic — only data access.
 *
 * Example:
 *
 * import { prisma } from '@/config/database';
 *
 * export const heritageRepository = {
 *   async findAll({ page, limit, category }) {
 *     const [data, total] = await Promise.all([
 *       prisma.heritageItem.findMany({
 *         where: { status: 'PUBLISHED', ...(category && { category }) },
 *         skip: (page - 1) * limit,
 *         take: limit,
 *         orderBy: { createdAt: 'desc' },
 *       }),
 *       prisma.heritageItem.count({ where: { status: 'PUBLISHED' } }),
 *     ]);
 *     return { data, total };
 *   },
 * };
 */

export {};
