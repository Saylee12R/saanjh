import { ContentStatus, CostAvailability } from '@prisma/client';
import { heritageRepository } from '@/repositories/heritage.repository';
import { haversineKm } from '@/services/geo.service';
import { buildPaginationMeta } from '@/utils/pagination';
import { AppError } from '@/utils/app.error';
import {
  AdminHeritageQueryDto,
  CreateHeritageDto,
  HeritageQueryDto,
  NearbyQueryDto,
  UpdateHeritageDto,
} from '@/validators/heritage.validator';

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

  async getFilters() {
    return heritageRepository.findFilterMetadata();
  },

  async getNearbyBySlug(slug: string, query: NearbyQueryDto) {
    const target = await heritageRepository.findBySlug(slug);
    if (!target || target.status !== ContentStatus.PUBLISHED) {
      throw AppError.notFound(`Heritage item '${slug}' not found`);
    }

    if (target.latitude === null || target.longitude === null) {
      return [];
    }

    const candidates = await heritageRepository.findPublishedWithCoordinates(
      target.id
    );

    return candidates
      .map((item) => ({
        ...item,
        distanceKm: haversineKm(
          target.latitude!,
          target.longitude!,
          item.latitude!,
          item.longitude!
        ),
      }))
      .filter((item) => item.distanceKm <= query.radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, query.limit);
  },

  async getAllAdmin(query: AdminHeritageQueryDto) {
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      category,
      state,
      isUnesco,
      status,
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
      status,
      search,
    });

    return {
      data: result.data,
      meta: buildPaginationMeta(result.total, page, limit),
    };
  },

  async getByIdAdmin(id: string) {
    const item = await heritageRepository.findById(id);
    if (!item) {
      throw AppError.notFound('Heritage item not found');
    }
    return item;
  },

  async createAdmin(dto: CreateHeritageDto) {
    const existingSlug = await heritageRepository.findBySlug(dto.slug);
    if (existingSlug) {
      throw AppError.conflict(`A heritage item with slug '${dto.slug}' already exists.`);
    }

    return heritageRepository.create({
      title: dto.title,
      slug: dto.slug,
      summary: dto.summary ?? null,
      description: dto.description,
      category: dto.category,
      city: dto.city ?? null,
      region: dto.region,
      state: dto.state,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      historicalEra: dto.historicalEra ?? null,
      timings: dto.timings ?? null,
      avgVisitMins: dto.avgVisitMins,
      bestSeason: dto.bestSeason ?? null,
      entryFeeStatus: dto.entryFeeStatus,
      entryFeeIndian:
        dto.entryFeeStatus === CostAvailability.UNAVAILABLE ? null : (dto.entryFeeIndian ?? null),
      entryFeeForeign:
        dto.entryFeeStatus === CostAvailability.UNAVAILABLE ? null : (dto.entryFeeForeign ?? null),
      entryFeeNotes: dto.entryFeeNotes ?? null,
      highlights: dto.highlights,
      tags: dto.tags,
      imageUrls: dto.imageUrls,
      isUnesco: dto.isUnesco,
      status: dto.status,
    });
  },

  async updateAdmin(id: string, dto: UpdateHeritageDto) {
    const existing = await heritageRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Heritage item not found');
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const slugOwner = await heritageRepository.findBySlug(dto.slug);
      if (slugOwner) {
        throw AppError.conflict(`A heritage item with slug '${dto.slug}' already exists.`);
      }
    }

    const nextFeeStatus = dto.entryFeeStatus ?? existing.entryFeeStatus;
    const nextIndianFee =
      nextFeeStatus === CostAvailability.UNAVAILABLE
        ? null
        : dto.entryFeeIndian !== undefined
          ? dto.entryFeeIndian
          : existing.entryFeeIndian;
    const nextForeignFee =
      nextFeeStatus === CostAvailability.UNAVAILABLE
        ? null
        : dto.entryFeeForeign !== undefined
          ? dto.entryFeeForeign
          : existing.entryFeeForeign;

    if (
      (nextFeeStatus === CostAvailability.KNOWN ||
        nextFeeStatus === CostAvailability.ESTIMATED) &&
      nextIndianFee == null &&
      nextForeignFee == null
    ) {
      throw AppError.unprocessable(
        'Provide at least one entry fee amount when entryFeeStatus is KNOWN or ESTIMATED.'
      );
    }

    return heritageRepository.update(id, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.slug !== undefined && { slug: dto.slug }),
      ...(dto.summary !== undefined && { summary: dto.summary }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.city !== undefined && { city: dto.city }),
      ...(dto.region !== undefined && { region: dto.region }),
      ...(dto.state !== undefined && { state: dto.state }),
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.historicalEra !== undefined && { historicalEra: dto.historicalEra }),
      ...(dto.timings !== undefined && { timings: dto.timings }),
      ...(dto.avgVisitMins !== undefined && { avgVisitMins: dto.avgVisitMins }),
      ...(dto.bestSeason !== undefined && { bestSeason: dto.bestSeason }),
      ...(dto.entryFeeStatus !== undefined && { entryFeeStatus: dto.entryFeeStatus }),
      entryFeeIndian: nextIndianFee,
      entryFeeForeign: nextForeignFee,
      ...(dto.entryFeeNotes !== undefined && { entryFeeNotes: dto.entryFeeNotes }),
      ...(dto.highlights !== undefined && { highlights: dto.highlights }),
      ...(dto.tags !== undefined && { tags: dto.tags }),
      ...(dto.imageUrls !== undefined && { imageUrls: dto.imageUrls }),
      ...(dto.isUnesco !== undefined && { isUnesco: dto.isUnesco }),
      ...(dto.status !== undefined && { status: dto.status }),
    });
  },

  async deleteAdmin(id: string) {
    const existing = await heritageRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Heritage item not found');
    }

    await heritageRepository.delete(id);
  },
};
