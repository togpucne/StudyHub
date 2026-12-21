import express from 'express';
import {
  getMonthlyExams,
  getMonthlyExamById,
  createMonthlyExam,
  updateMonthlyExam,
  submitMonthlyExam,
  reviewMonthlyExam,
  deleteMonthlyExam,
} from '../../controllers/quiz/monthlyExam.controller.js';
import { verifyToken } from '../../middleware/auth.middleware.js';

const router = express.Router();

router.get('/monthly-exams', verifyToken, getMonthlyExams);
router.get('/monthly-exams/:id', verifyToken, getMonthlyExamById);
router.post('/monthly-exams', verifyToken, createMonthlyExam);
router.put('/monthly-exams/:id', verifyToken, updateMonthlyExam);
router.post('/monthly-exams/:id/submit', verifyToken, submitMonthlyExam);
router.post('/monthly-exams/:id/review', verifyToken, reviewMonthlyExam);
router.delete('/monthly-exams/:id', verifyToken, deleteMonthlyExam);

export default router;
