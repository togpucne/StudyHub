import express from 'express';
import {
  createFlashcardSet,
  getFlashcardSets,
  getFlashcardSetById,
  updateFlashcardSet,
  deleteFlashcardSet,
  incrementLearnCount,
  attachCourseToFlashcard
} from '../../controllers/flashcard/index.controller.js';
import { verifyToken } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';

const router = express.Router();

const FLASHCARD_RESOURCES = ['s_flashcards', 't_flashcards'];

// ── Student Flashcard Set CRUD ────────────────────────────────────────────────
router.route('/student/flashcards')
  .post(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'edit'), createFlashcardSet)
  .get(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'view'), getFlashcardSets);

router.route('/student/flashcards/:id')
  .get(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'view'), getFlashcardSetById)
  .put(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'edit'), updateFlashcardSet)
  .delete(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'full'), deleteFlashcardSet);

router.route('/student/flashcards/:id/attach-course')
  .put(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'edit'), attachCourseToFlashcard);

router.route('/student/flashcards/:id/learn')
  .post(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'view'), incrementLearnCount);

// ── Teacher Flashcard Route Aliases ───────────────────────────────────────────
router.route('/teacher/flashcards')
  .post(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'edit'), createFlashcardSet)
  .get(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'view'), getFlashcardSets);

router.route('/teacher/flashcards/:id')
  .get(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'view'), getFlashcardSetById)
  .put(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'edit'), updateFlashcardSet)
  .delete(verifyToken, requirePermission(FLASHCARD_RESOURCES, 'full'), deleteFlashcardSet);

export default router;
