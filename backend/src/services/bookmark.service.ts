import { ContentStatus } from '@prisma/client';
import { bookmarkRepository } from '@/repositories/bookmark.repository';
import { heritageRepository } from '@/repositories/heritage.repository';
import { AppError } from '@/utils/app.error';

export const bookmarkService = {
  async listUserBookmarks(userId: string) {
    return bookmarkRepository.findManyByUser(userId);
  },

  async addBookmark(userId: string, heritageItemId: string) {
    const heritageItem = await heritageRepository.findById(heritageItemId);
    if (!heritageItem || heritageItem.status !== ContentStatus.PUBLISHED) {
      throw AppError.notFound('Published heritage item not found.');
    }

    const existing = await bookmarkRepository.findByUserAndHeritage(
      userId,
      heritageItemId
    );
    if (existing) {
      return { bookmark: existing, created: false };
    }

    const bookmark = await bookmarkRepository.create(userId, heritageItemId);
    return { bookmark, created: true };
  },

  async removeBookmark(userId: string, heritageItemId: string) {
    const existing = await bookmarkRepository.findByUserAndHeritage(
      userId,
      heritageItemId
    );
    if (!existing) {
      throw AppError.notFound('Bookmark not found.');
    }

    await bookmarkRepository.delete(userId, heritageItemId);
  },
};
