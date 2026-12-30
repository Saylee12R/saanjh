import {
  Prisma,
  HeritageCategory,
  ContentStatus,
} from '@prisma/client';
import { prisma } from '@/config/database';

export interface HeritageListOptions {
  page: number;
  limit: number;
  sortBy: 'createdAt' | 'updatedAt' | 'title' | 'viewCount';
  sortOrder: 'asc' | 'desc';
  category?: HeritageCategory;
  state?: string;
  isUnesco?: boolean;
  status?: ContentStatus;
  search?: string;
}

export const heritageRepository = {
  async findMany(options: HeritageListOptions) {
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
    } = options;

    const where: Prisma.HeritageItemWhereInput = {
      ...(category && { category }),
      ...(state && {
        state: {
          equals: state,
          mode: 'insensitive',
        },
      }),
      ...(isUnesco !== undefined && { isUnesco }),
      ...(status && { status }),
      ...(search && {
        OR: [
          {
            title: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            region: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            state: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            tags: {
              has: search,
            },
          },
        ],
      }),
    };

    const orderBy = {
      [sortBy]: sortOrder,
    } as Prisma.HeritageItemOrderByWithRelationInput;

    const [data, total] = await Promise.all([
      prisma.heritageItem.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.heritageItem.count({ where }),
    ]);

    return { data, total };
  },

  async findBySlug(slug: string) {
    return prisma.heritageItem.findUnique({
      where: { slug },
    });
  },

  async findById(id: string) {
    return prisma.heritageItem.findUnique({
      where: { id },
    });
  },

  async create(data: Prisma.HeritageItemCreateInput) {
    return prisma.heritageItem.create({
      data,
    });
  },

  async update(id: string, data: Prisma.HeritageItemUpdateInput) {
    return prisma.heritageItem.update({
      where: { id },
      data,
    });
  },

  async delete(id: string) {
    return prisma.heritageItem.delete({
      where: { id },
    });
  },

  async findPublishedWithCoordinates(excludeId?: string) {
    return prisma.heritageItem.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        latitude: { not: null },
        longitude: { not: null },
        ...(excludeId && { id: { not: excludeId } }),
      },
    });
  },

  async findFilterMetadata() {
    const [stateRows, categoryRows, unescoCount, totalPublished] =
      await Promise.all([
        prisma.heritageItem.findMany({
          where: { status: ContentStatus.PUBLISHED },
          select: { state: true },
          distinct: ['state'],
          orderBy: { state: 'asc' },
        }),
        prisma.heritageItem.groupBy({
          by: ['category'],
          where: { status: ContentStatus.PUBLISHED },
          _count: { category: true },
        }),
        prisma.heritageItem.count({
          where: { status: ContentStatus.PUBLISHED, isUnesco: true },
        }),
        prisma.heritageItem.count({
          where: { status: ContentStatus.PUBLISHED },
        }),
      ]);

    return {
      states: stateRows.map((r) => r.state),
      categories: categoryRows.map((r) => ({
        category: r.category,
        count: r._count.category,
      })),
      unescoCount,
      totalPublished,
    };
  },
};
