import { ContentStatus } from '@prisma/client';
import { prisma } from '@/config/database';

export const bookmarkRepository = {
  async findManyByUser(userId: string) {
    return prisma.bookmark.findMany({
      where: {
        userId,
        heritageItem: {
          status: ContentStatus.PUBLISHED,
        },
      },
      include: {
        heritageItem: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  },

  async findByUserAndHeritage(userId: string, heritageItemId: string) {
    return prisma.bookmark.findUnique({
      where: {
        userId_heritageItemId: {
          userId,
          heritageItemId,
        },
      },
      include: {
        heritageItem: true,
      },
    });
  },

  async create(userId: string, heritageItemId: string) {
    return prisma.bookmark.create({
      data: {
        userId,
        heritageItemId,
      },
      include: {
        heritageItem: true,
      },
    });
  },

  async delete(userId: string, heritageItemId: string) {
    return prisma.bookmark.delete({
      where: {
        userId_heritageItemId: {
          userId,
          heritageItemId,
        },
      },
    });
  },
};
