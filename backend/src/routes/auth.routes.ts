import { Router } from 'express';
import {
  getMe,
  login,
  logout,
  register,
  updateProfile,
} from '@/controllers/auth.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { authRateLimiter } from '@/middleware/rate-limit.middleware';
import { validate } from '@/middleware/validation.middleware';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@/validators/auth.validator';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema, 'body'), register);
router.post('/login', authRateLimiter, validate(loginSchema, 'body'), login);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validate(updateProfileSchema, 'body'), updateProfile);

export default router;
