import express from 'express';
import {
  getExamEvents,
  getExamEventById,
  createExamEvent,
  updateExamEvent,
  deleteExamEvent,
  cancelExamEvent,
  addFieldsToEvent,
  getLeaderboardRankings,
  getStudentChallengeExam,
  submitStudentChallengeAttempt,
} from '../../controllers/quiz/examEvent.controller.js';
import { verifyToken, optionalProtect, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

router.get('/exam-events', verifyToken, getExamEvents);
router.get('/exam-events/leaderboard', optionalProtect, getLeaderboardRankings);
router.get('/exam-events/challenge/:examId', verifyToken, checkRole(['student']), getStudentChallengeExam);
router.post('/exam-events/challenge/:examId/submit', verifyToken, checkRole(['student']), submitStudentChallengeAttempt);
router.get('/exam-events/:id', verifyToken, getExamEventById);
router.post('/exam-events', verifyToken, createExamEvent);
router.patch('/exam-events/:id', verifyToken, updateExamEvent);
router.post('/exam-events/:id/cancel', verifyToken, cancelExamEvent);
router.post('/exam-events/:id/fields', verifyToken, addFieldsToEvent);
router.delete('/exam-events/:id', verifyToken, deleteExamEvent);

export default router;
