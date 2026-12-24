import { Router } from 'express';
import {
  getAllHeritage,
  getHeritageBySlug,
} from '@/controllers/heritage.controller';
import { validate } from '@/middleware/validation.middleware';
import {
  heritageQuerySchema,
  heritageSlugParamSchema,
} from '@/validators/heritage.validator';

const router = Router();

// GET /api/v1/heritage
router.get('/', validate(heritageQuerySchema, 'query'), getAllHeritage);

// GET /api/v1/heritage/:slug
router.get('/:slug', validate(heritageSlugParamSchema, 'params'), getHeritageBySlug);

export default router;
