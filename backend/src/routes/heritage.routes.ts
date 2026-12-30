import { Router } from 'express';
import {
  getAllHeritage,
  getHeritageBySlug,
  getHeritageFilters,
  getNearbyHeritage,
} from '@/controllers/heritage.controller';
import { validate } from '@/middleware/validation.middleware';
import {
  heritageQuerySchema,
  heritageSlugParamSchema,
  nearbyQuerySchema,
} from '@/validators/heritage.validator';

const router = Router();

// GET /api/v1/heritage/filters (must precede /:slug)
router.get('/filters', getHeritageFilters);

// GET /api/v1/heritage
router.get('/', validate(heritageQuerySchema, 'query'), getAllHeritage);

// GET /api/v1/heritage/:slug/nearby
router.get(
  '/:slug/nearby',
  validate(heritageSlugParamSchema, 'params'),
  validate(nearbyQuerySchema, 'query'),
  getNearbyHeritage
);

// GET /api/v1/heritage/:slug
router.get('/:slug', validate(heritageSlugParamSchema, 'params'), getHeritageBySlug);

export default router;
