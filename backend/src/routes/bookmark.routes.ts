import { Router } from 'express';
import {
  addBookmark,
  getBookmarks,
  removeBookmark,
} from '@/controllers/bookmark.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validation.middleware';
import { bookmarkHeritageIdParamSchema } from '@/validators/bookmark.validator';

const router = Router();

router.use(requireAuth);

router.get('/', getBookmarks);
router.post(
  '/:heritageId',
  validate(bookmarkHeritageIdParamSchema, 'params'),
  addBookmark
);
router.delete(
  '/:heritageId',
  validate(bookmarkHeritageIdParamSchema, 'params'),
  removeBookmark
);

export default router;
