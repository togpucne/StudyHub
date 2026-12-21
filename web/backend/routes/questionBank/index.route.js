import express from 'express';
import {
  getQuestionBanks,
  getQuestionBank,
  createQuestionBank,
  updateQuestionBank,
  deleteQuestionBank,
  getQuestions,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  importBankQuestionsFile,
  bankUploadMiddleware,
} from '../../controllers/questionBank/index.controller.js';
import { verifyToken, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Teacher Question Bank CRUD (RBAC: Teacher or Admin) ───────────────────────
router.get   ('/teacher/question-banks',      verifyToken, checkRole(['teacher', 'admin']), getQuestionBanks);
router.get   ('/teacher/question-banks/:id',  verifyToken, checkRole(['teacher', 'admin']), getQuestionBank);
router.post  ('/teacher/question-banks',      verifyToken, checkRole(['teacher', 'admin']), createQuestionBank);
router.put   ('/teacher/question-banks/:id',  verifyToken, checkRole(['teacher', 'admin']), updateQuestionBank);
router.delete('/teacher/question-banks/:id',  verifyToken, checkRole(['teacher', 'admin']), deleteQuestionBank);
router.post  ('/teacher/question-banks/:bankId/import-file', verifyToken, checkRole(['teacher', 'admin']), bankUploadMiddleware, importBankQuestionsFile);

// ── Teacher Question CRUD (RBAC: Teacher or Admin) ────────────────────────────
router.get   ('/teacher/questions',      verifyToken, checkRole(['teacher', 'admin']), getQuestions);
router.get   ('/teacher/questions/:id',  verifyToken, checkRole(['teacher', 'admin']), getQuestion);
router.post  ('/teacher/questions',      verifyToken, checkRole(['teacher', 'admin']), createQuestion);
router.put   ('/teacher/questions/:id',  verifyToken, checkRole(['teacher', 'admin']), updateQuestion);
router.delete('/teacher/questions/:id',  verifyToken, checkRole(['teacher', 'admin']), deleteQuestion);

export default router;
