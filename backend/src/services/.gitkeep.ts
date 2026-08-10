/**
 * Services contain business logic.
 * They are called by controllers and call repositories for data access.
 *
 * Example:
 *
 * import { heritageRepository } from '@/repositories/heritage.repository';
 * import { AppError } from '@/utils/app.error';
 *
 * export const heritageService = {
 *   async findAll(filters) {
 *     return heritageRepository.findAll(filters);
 *   },
 *   async findBySlug(slug: string) {
 *     const item = await heritageRepository.findBySlug(slug);
 *     if (!item) throw AppError.notFound(`Heritage item '${slug}' not found`);
 *     return item;
 *   },
 * };
 */

export {};
