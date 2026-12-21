import express from 'express';
import {
  chatAdvisorStream,
  chatAdvisorNonStream,
  getStudentConversations,
  getConversationDetail,
  deleteConversation,
  getAdminRoadmapProposals,
  approveRoadmapProposal,
  rejectRoadmapProposal,
  updateRoadmapProposal,
  deleteRoadmapProposals,
  deleteSingleRoadmapProposal,
  getTeacherCourseProposals,
  acceptCourseProposal,
  rejectCourseProposal,
  deleteCourseProposals,
  deleteSingleCourseProposal,
  getAdminCareerGoals,
  updateAdminCareerGoal,
} from '../../controllers/aiAdvisor/aiAdvisor.controller.js';
import { verifyToken, requireAdmin, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Student AI Career Advisor Endpoints ──────────────────────
router.post('/chat/stream', verifyToken, chatAdvisorStream);
router.post('/chat', verifyToken, chatAdvisorNonStream); // Non-stream fallback
router.get('/conversations', verifyToken, getStudentConversations);
router.get('/conversations/:id', verifyToken, getConversationDetail);
router.delete('/conversations/:id', verifyToken, deleteConversation);

// ── Admin Roadmap Proposals Endpoints ────────────────────────
router.get('/admin/proposals', verifyToken, requireAdmin, getAdminRoadmapProposals);
router.get('/admin/roadmap-proposals', verifyToken, requireAdmin, getAdminRoadmapProposals);
router.post('/admin/proposals/batch-delete', verifyToken, requireAdmin, deleteRoadmapProposals);
router.delete('/admin/proposals/batch-delete', verifyToken, requireAdmin, deleteRoadmapProposals);
router.delete('/admin/proposals/:id', verifyToken, requireAdmin, deleteSingleRoadmapProposal);
router.post('/admin/proposals/:id/approve', verifyToken, requireAdmin, approveRoadmapProposal);
router.patch('/admin/proposals/:id/approve', verifyToken, requireAdmin, approveRoadmapProposal);
router.patch('/admin/roadmap-proposals/:id/approve', verifyToken, requireAdmin, approveRoadmapProposal);
router.post('/admin/proposals/:id/reject', verifyToken, requireAdmin, rejectRoadmapProposal);
router.patch('/admin/proposals/:id/reject', verifyToken, requireAdmin, rejectRoadmapProposal);
router.patch('/admin/roadmap-proposals/:id/reject', verifyToken, requireAdmin, rejectRoadmapProposal);
router.put('/admin/proposals/:id', verifyToken, requireAdmin, updateRoadmapProposal);
router.patch('/admin/proposals/:id', verifyToken, requireAdmin, updateRoadmapProposal);

// Aliases for /admin/roadmap-suggestions
router.get('/admin/roadmap-suggestions', verifyToken, requireAdmin, getAdminRoadmapProposals);
router.post('/admin/roadmap-suggestions/batch-delete', verifyToken, requireAdmin, deleteRoadmapProposals);
router.delete('/admin/roadmap-suggestions/batch-delete', verifyToken, requireAdmin, deleteRoadmapProposals);
router.delete('/admin/roadmap-suggestions/:id', verifyToken, requireAdmin, deleteSingleRoadmapProposal);
router.patch('/admin/roadmap-suggestions/:id/approve', verifyToken, requireAdmin, approveRoadmapProposal);
router.post('/admin/roadmap-suggestions/:id/approve', verifyToken, requireAdmin, approveRoadmapProposal);
router.patch('/admin/roadmap-suggestions/:id/reject', verifyToken, requireAdmin, rejectRoadmapProposal);
router.post('/admin/roadmap-suggestions/:id/reject', verifyToken, requireAdmin, rejectRoadmapProposal);
router.patch('/admin/roadmap-suggestions/:id', verifyToken, requireAdmin, updateRoadmapProposal);
router.put('/admin/roadmap-suggestions/:id', verifyToken, requireAdmin, updateRoadmapProposal);

// ── Admin Career Goals Endpoints ─────────────────────────────
router.get('/admin/career-goals', verifyToken, requireAdmin, getAdminCareerGoals);
router.put('/admin/career-goals/:key', verifyToken, requireAdmin, updateAdminCareerGoal);
router.patch('/admin/career-goals/:key', verifyToken, requireAdmin, updateAdminCareerGoal);

// ── Teacher Course Proposals Endpoints ───────────────────────
router.get('/teacher/course-proposals', verifyToken, checkRole(['teacher', 'admin']), getTeacherCourseProposals);
router.post('/teacher/course-proposals/batch-delete', verifyToken, checkRole(['teacher', 'admin']), deleteCourseProposals);
router.delete('/teacher/course-proposals/batch-delete', verifyToken, checkRole(['teacher', 'admin']), deleteCourseProposals);
router.delete('/teacher/course-proposals/:id', verifyToken, checkRole(['teacher', 'admin']), deleteSingleCourseProposal);
router.post('/teacher/course-proposals/:id/accept', verifyToken, checkRole(['teacher', 'admin']), acceptCourseProposal);
router.post('/teacher/course-proposals/:id/reject', verifyToken, checkRole(['teacher', 'admin']), rejectCourseProposal);

export default router;
