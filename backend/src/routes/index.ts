import { Router } from 'express';
import healthRoutes from './health.routes';
// Future routes are imported here:
// import heritageRoutes from './heritage.routes';
// import userRoutes from './user.routes';

const router = Router();

// ─── Mount Routes ─────────────────────────────────────────────────────────────
router.use('/health', healthRoutes);

// ── Future API routes (uncomment as you build them) ───────────────────────────
// router.use('/heritage', heritageRoutes);
// router.use('/categories', categoryRoutes);
// router.use('/users', userRoutes);
// router.use('/auth', authRoutes);
// router.use('/ai', aiRoutes);

export default router;
