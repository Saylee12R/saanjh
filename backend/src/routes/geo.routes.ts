import { Router } from 'express';
import { calculateRoute, geocodeLocation } from '@/controllers/geo.controller';
import { geoRateLimiter } from '@/middleware/rate-limit.middleware';
import { validate } from '@/middleware/validation.middleware';
import { geocodeQuerySchema, routeRequestSchema } from '@/validators/geo.validator';

const router = Router();

router.use(geoRateLimiter);

router.post('/route', validate(routeRequestSchema, 'body'), calculateRoute);
router.get('/geocode', validate(geocodeQuerySchema, 'query'), geocodeLocation);

export default router;
