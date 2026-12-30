import { Router } from 'express';
import {
  applyAiPlanToTrip,
  chatWithAiAgent,
  getAiConversation,
  listAiConversations,
} from '@/controllers/ai.controller';
import { optionalAuth, requireAuth } from '@/middleware/auth.middleware';
import { aiRateLimiter } from '@/middleware/rate-limit.middleware';
import { validate } from '@/middleware/validation.middleware';
import {
  aiChatRequestSchema,
  aiConversationIdParamSchema,
  applyAiPlanSchema,
} from '@/validators/ai.validator';

const router = Router();

router.post(
  '/chat',
  aiRateLimiter,
  optionalAuth,
  validate(aiChatRequestSchema, 'body'),
  chatWithAiAgent
);
router.get('/conversations', requireAuth, listAiConversations);
router.get(
  '/conversations/:id',
  requireAuth,
  validate(aiConversationIdParamSchema, 'params'),
  getAiConversation
);
router.post(
  '/conversations/:id/apply',
  requireAuth,
  validate(aiConversationIdParamSchema, 'params'),
  validate(applyAiPlanSchema, 'body'),
  applyAiPlanToTrip
);

export default router;
