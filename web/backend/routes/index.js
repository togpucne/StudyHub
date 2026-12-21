import express from 'express';
import authRoutes from './auth/index.route.js';
import userRoutes from './user/index.route.js';
import courseRoutes from './course/index.route.js';
import quizRoutes from './quiz/index.route.js';
import questionBankRoutes from './questionBank/index.route.js';
import flashcardRoutes from './flashcard/index.route.js';
import aiRoutes from './ai/index.route.js';
import googleDriveRoutes from './googleDrive/index.route.js';
import notificationRoutes from './notification/index.route.js';
import certificateRoutes from './certificate/index.route.js';
import chatRoutes from './chat/index.route.js';
import roadmapRoutes from './roadmap/roadmap.routes.js';
import promotionRoutes from './promotion.routes.js';
import walletRoutes from './wallet/wallet.routes.js';
import momoRoutes from './payment/momo.routes.js';
import sepayRoutes from './payment/sepay.routes.js';
import permissionRoutes from './permission/permission.routes.js';
import { sepayWebhook } from '../controllers/payment/sepay.controller.js';
import examEventRoutes from './quiz/examEvent.route.js';
import monthlyExamRoutes from './quiz/monthlyExam.route.js';
import analyticsRoutes, { teacherAnalyticsRouter } from './analytics/analytics.route.js';
import analyticsAiRoutes from './analyticsAi/analyticsAi.routes.js';
import aiAdvisorRoutes from './aiAdvisor/aiAdvisor.routes.js';
import teacherAiRoutes from './teacherAi/teacherAi.route.js';

const router = express.Router();


// ── Central Module Routes Setup ───────────────────────────────────────────────
router.use('/', permissionRoutes);
router.use('/', examEventRoutes);
router.use('/', monthlyExamRoutes);
router.use('/admin/analytics', analyticsRoutes);
router.use('/teacher/analytics', teacherAnalyticsRouter);
router.use('/admin/analytics-ai', analyticsAiRoutes);
router.use('/auth', authRoutes);
router.use('/chat', chatRoutes);
router.use('/roadmaps', roadmapRoutes);
router.use('/promotions', promotionRoutes);
router.use('/wallet', walletRoutes);
router.use('/payments/momo', momoRoutes);
router.use('/payments/sepay', sepayRoutes);
router.use('/ai-advisor', aiAdvisorRoutes);
router.use('/', aiAdvisorRoutes);
router.use('/',     userRoutes);
router.use('/',     courseRoutes);
router.use('/',     quizRoutes);

router.use('/',     questionBankRoutes);
router.use('/',     flashcardRoutes);
router.use('/',     aiRoutes);
router.use('/',     teacherAiRoutes);
router.use('/',     googleDriveRoutes);
router.use('/',     notificationRoutes);
router.use('/',     certificateRoutes);

export default router;

