import { Router } from 'express';
import { UserRole } from '@prisma/client';
import {
  createAdminHeritage,
  deleteAdminHeritage,
  getAdminHeritageById,
  getAdminHeritageList,
  updateAdminHeritage,
} from '@/controllers/heritage.controller';
import { requireAuth, requireRole } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validation.middleware';
import {
  adminHeritageQuerySchema,
  createHeritageSchema,
  heritageIdParamSchema,
  updateHeritageSchema,
} from '@/validators/heritage.validator';

const router = Router();

router.use(requireAuth, requireRole(UserRole.ADMIN));

router.get('/', validate(adminHeritageQuerySchema, 'query'), getAdminHeritageList);
router.get('/:id', validate(heritageIdParamSchema, 'params'), getAdminHeritageById);
router.post('/', validate(createHeritageSchema, 'body'), createAdminHeritage);
router.patch(
  '/:id',
  validate(heritageIdParamSchema, 'params'),
  validate(updateHeritageSchema, 'body'),
  updateAdminHeritage
);
router.delete('/:id', validate(heritageIdParamSchema, 'params'), deleteAdminHeritage);

export default router;
