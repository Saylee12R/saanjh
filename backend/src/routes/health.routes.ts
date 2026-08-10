import { Router } from 'express';
import { healthCheck, ping } from '@/controllers/health.controller';

const router = Router();

/**
 * @route   GET /api/v1/health
 * @desc    Full health check — DB connectivity, uptime, version
 * @access  Public
 */
router.get('/', healthCheck);

/**
 * @route   GET /api/v1/ping
 * @desc    Lightweight liveness probe
 * @access  Public
 */
router.get('/ping', ping);

export default router;
