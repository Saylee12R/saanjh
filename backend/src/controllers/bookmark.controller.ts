import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { bookmarkService } from '@/services/bookmark.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import { AuthenticatedRequest } from '@/types';
import { BookmarkHeritageIdParamDto } from '@/validators/bookmark.validator';

export const getBookmarks = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const bookmarks = await bookmarkService.listUserBookmarks(userId);
  ResponseHelper.success(res, bookmarks, 'Bookmarks fetched successfully');
});

export const addBookmark = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { heritageId } = req.params as unknown as BookmarkHeritageIdParamDto;

  const { bookmark, created } = await bookmarkService.addBookmark(userId, heritageId);
  ResponseHelper.success(
    res,
    bookmark,
    created ? 'Heritage destination bookmarked' : 'Heritage destination already bookmarked',
    created ? StatusCodes.CREATED : StatusCodes.OK
  );
});

export const removeBookmark = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { heritageId } = req.params as unknown as BookmarkHeritageIdParamDto;

  await bookmarkService.removeBookmark(userId, heritageId);
  ResponseHelper.success(res, null, 'Bookmark removed successfully');
});
