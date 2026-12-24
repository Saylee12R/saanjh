import { ContentStatus } from '@prisma/client';
import { heritageRepository } from '@/repositories/heritage.repository';
import { buildPaginationMeta } from '@/utils/pagination';
import { AppError } from '@/utils/app.error';
import { HeritageQueryDto } from '@/validators/heritage.validator';

export const heritageService = {
  async getAll(query: HeritageQueryDto) {
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      category,
      state,
      isUnesco,
      search,
    } = query;

    const result = await heritageRepository.findMany({
      page,
      limit,
      sortBy,
      sortOrder,
      category,
      state,
      isUnesco,
      status: ContentStatus.PUBLISHED,
      search,
    });

    return {
      data: result.data,
      meta: buildPaginationMeta(result.total, page, limit),
    };
  },

  async getBySlug(slug: string) {
    const item = await heritageRepository.findBySlug(slug);

    if (!item || item.status !== ContentStatus.PUBLISHED) {
      throw AppError.notFound(`Heritage item '${slug}' not found`);
    }

    return item;
  },
};