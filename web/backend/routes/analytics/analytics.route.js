import express from 'express';
import {
  getAdminAnalyticsOverview,
  getTeacherAnalyticsOverview,
} from '../../controllers/analytics/analytics.controller.js';
import { optionalProtect, verifyToken, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

// GET /api/admin/analytics/overview?month=YYYY-MM
router.get('/overview', optionalProtect, getAdminAnalyticsOverview);

export const teacherAnalyticsRouter = express.Router();
// GET /api/teacher/analytics/overview?month=YYYY-MM
teacherAnalyticsRouter.get(
  '/overview',
  verifyToken,
  checkRole(['teacher', 'admin']),
  getTeacherAnalyticsOverview
);

export default router;
