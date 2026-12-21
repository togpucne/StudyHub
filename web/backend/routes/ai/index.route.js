import express from 'express';
import { chatWithAI, uploadRAGDocument, gradeEssayWithAI, gradeProjectWithAI } from '../../controllers/ai/index.controller.js';
import { verifyToken } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Student AI Assistant (Requires Authentication) ───────────────────────────
router.post('/student/ai/chat',           verifyToken, chatWithAI);
router.post('/student/ai/upload-document', verifyToken, uploadRAGDocument);
router.post('/student/ai/grade-essay',      verifyToken, gradeEssayWithAI);
router.post('/student/ai/grade-project',    verifyToken, gradeProjectWithAI);

export default router;
