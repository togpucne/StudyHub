import express from 'express';
import {
  postAnalyticsQuery,
  getAnalyticsHistory,
  getAnalyticsReportById,
} from '../../controllers/analyticsAi/analyticsAi.controller.js';
import { verifyToken, requireAdmin } from '../../middleware/auth.middleware.js';
import { analyticsRateLimiter } from '../../middleware/analyticsRateLimiter.js';

const router = express.Router();

/**
 * Route protection: all endpoints strictly require a valid JWT token AND role: 'admin'
 * Rate limiting applied on POST /query to control LLM cost and prevent spam
 */
router.post('/query', verifyToken, requireAdmin, analyticsRateLimiter, postAnalyticsQuery);
router.get('/history', verifyToken, requireAdmin, getAnalyticsHistory);
router.get('/history/:id', verifyToken, requireAdmin, getAnalyticsReportById);

export default router;

