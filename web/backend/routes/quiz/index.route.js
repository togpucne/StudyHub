import express from 'express';
import {
  getQuizzes,
  getQuiz,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  parseUploadedFile,
  importQuizQuestionsFile,
  uploadMiddleware,
  saveStudentQuizDraft,
  submitStudentQuizAttempt,
  getStudentQuizAttempts,
  getTeacherStudentQuizAttempts,
  getStudentQuizDraft,
  deleteStudentQuizDraft
} from '../../controllers/quiz/index.controller.js';
import { verifyToken, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Quiz Retrieval & Teacher CRUD ─────────────────────────────────────────────
router.get   ('/teacher/quizzes',      verifyToken, checkRole(['student', 'teacher', 'admin']), getQuizzes);
router.get   ('/teacher/quiz-attempts', verifyToken, checkRole(['teacher', 'admin']), getTeacherStudentQuizAttempts);
router.get   ('/teacher/quizzes/:id',  verifyToken, checkRole(['student', 'teacher', 'admin']), getQuiz);
router.post  ('/teacher/quizzes',      verifyToken, checkRole(['teacher', 'admin']), createQuiz);
router.put   ('/teacher/quizzes/:id',  verifyToken, checkRole(['teacher', 'admin']), updateQuiz);
router.delete('/teacher/quizzes/:id',  verifyToken, checkRole(['teacher', 'admin']), deleteQuiz);
router.post  ('/teacher/quizzes/parse-file', verifyToken, checkRole(['teacher', 'admin']), uploadMiddleware, parseUploadedFile);
router.post  ('/teacher/quizzes/:id/import-file', verifyToken, checkRole(['teacher', 'admin']), uploadMiddleware, importQuizQuestionsFile);

// ── Student Quiz Attempts & Drafts ────────────────────────────────────────────
router.get   ('/student/quizzes/my-attempts',   verifyToken, getStudentQuizAttempts);
router.get   ('/student/quizzes/:quizId/draft',  verifyToken, getStudentQuizDraft);
router.post  ('/student/quizzes/:quizId/draft',  verifyToken, saveStudentQuizDraft);
router.delete('/student/quizzes/:quizId/draft', verifyToken, deleteStudentQuizDraft);
router.post  ('/student/quizzes/:quizId/submit', verifyToken, submitStudentQuizAttempt);

export default router;
