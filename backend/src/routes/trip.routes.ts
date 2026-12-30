import { Router } from 'express';
import {
  createTrip,
  deleteTrip,
  getTripBudget,
  getTripById,
  getUserTrips,
  replaceTripDays,
  updateTrip,
} from '@/controllers/trip.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validation.middleware';
import {
  createTripSchema,
  replaceTripDaysSchema,
  tripIdParamSchema,
  updateTripSchema,
} from '@/validators/trip.validator';

const router = Router();

router.use(requireAuth);

router.get('/', getUserTrips);
router.post('/', validate(createTripSchema, 'body'), createTrip);
router.get('/:id', validate(tripIdParamSchema, 'params'), getTripById);
router.patch(
  '/:id',
  validate(tripIdParamSchema, 'params'),
  validate(updateTripSchema, 'body'),
  updateTrip
);
router.put(
  '/:id/days',
  validate(tripIdParamSchema, 'params'),
  validate(replaceTripDaysSchema, 'body'),
  replaceTripDays
);
router.get('/:id/budget', validate(tripIdParamSchema, 'params'), getTripBudget);
router.delete('/:id', validate(tripIdParamSchema, 'params'), deleteTrip);

export default router;
