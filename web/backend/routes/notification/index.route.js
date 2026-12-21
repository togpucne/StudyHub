import express from 'express';
import { getTeacherNotifications } from '../../controllers/notification/index.controller.js';

const router = express.Router();

// GET /api/teacher/notifications
router.get('/teacher/notifications', getTeacherNotifications);

export default router;
