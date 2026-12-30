import { Router } from 'express';
import healthRoutes from './health.routes';
import heritageRoutes from './heritage.routes';
import docsRoutes from './docs.routes';
import authRoutes from './auth.routes';
import bookmarkRoutes from './bookmark.routes';
import adminHeritageRoutes from './admin-heritage.routes';
import geoRoutes from './geo.routes';
import tripRoutes from './trip.routes';
import budgetRoutes from './budget.routes';
import aiRoutes from './ai.routes';

const router = Router();

// ─── Mount Routes ─────────────────────────────────────────────────────────────
router.use('/health', healthRoutes);
router.use('/docs', docsRoutes);
router.use('/auth', authRoutes);
router.use('/heritage', heritageRoutes);
router.use('/bookmarks', bookmarkRoutes);
router.use('/admin/heritage', adminHeritageRoutes);
router.use('/geo', geoRoutes);
router.use('/trips', tripRoutes);
router.use('/budget', budgetRoutes);
router.use('/ai', aiRoutes);

export default router;
