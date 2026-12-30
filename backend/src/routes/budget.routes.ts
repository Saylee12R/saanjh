import { Router } from 'express';
import { estimateBudget } from '@/controllers/budget.controller';
import { validate } from '@/middleware/validation.middleware';
import { estimateBudgetSchema } from '@/validators/budget.validator';

const router = Router();

router.post('/estimate', validate(estimateBudgetSchema, 'body'), estimateBudget);

export default router;
