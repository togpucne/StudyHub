import express from 'express';
import multer from 'multer';
import {
  getAdminDashboard,
  getStudentDashboard,
  getTeacherDashboard,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  updateProfile,
  changePassword,
  uploadAvatar,
  getInstructorsApi,
  getInstructorReviewsApi,
  createInstructorReviewApi,
  deleteInstructorReviewApi,
  saveOnboardingSurvey,
  getUserLevelInfo,
  activePing,
  addXp,
  resetLevel,
  getDailyCheckInStatus,
  performDailyCheckIn,
  heartbeatUser,
  offlineUser
} from '../../controllers/user/index.controller.js';
import { protect, verifyToken, requireAdmin, checkRole } from '../../middleware/auth.middleware.js';

import { deleteImageFromCloudinary } from '../../services/cloudinary/index.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

const router = express.Router();

// ── User Online/Offline Heartbeat & Beacon ────────────────────────────────────
router.post('/users/heartbeat', verifyToken, heartbeatUser);
router.post('/user/heartbeat',  verifyToken, heartbeatUser);
router.post('/users/offline',   verifyToken, offlineUser);
router.post('/user/offline',    verifyToken, offlineUser);

// ── User Profile, Level & Account Settings ───────────────────────────────────
router.put ('/user/profile',               verifyToken, updateProfile);
router.post('/user/change-password',       verifyToken, changePassword);
router.post('/user/upload-avatar',         verifyToken, upload.single('avatar'), uploadAvatar);
router.get ('/student/instructors',        getInstructorsApi);
router.get ('/student/instructors/:id/reviews', getInstructorReviewsApi);
router.post('/student/instructors/:id/reviews', verifyToken, createInstructorReviewApi);
router.delete('/student/instructors/reviews/:reviewId', verifyToken, deleteInstructorReviewApi);
router.post('/student/onboarding-survey',  verifyToken, checkRole(['student', 'teacher', 'admin']), saveOnboardingSurvey);
router.get ('/user/level-info',            verifyToken, getUserLevelInfo);
router.post('/user/active-ping',           verifyToken, activePing);
router.post('/user/add-xp',                verifyToken, addXp);
router.post('/user/reset-level',           verifyToken, resetLevel);

// ── Cloudinary Image Deletion ───────────────────────────────────────────────
router.post('/cloudinary/delete-image', async (req, res) => {
  try {
    const { imageUrls } = req.body;
    if (Array.isArray(imageUrls)) {
      for (const url of imageUrls) {
        if (url) await deleteImageFromCloudinary(url);
      }
    } else if (typeof imageUrls === 'string' && imageUrls) {
      await deleteImageFromCloudinary(imageUrls);
    }
    return res.status(200).json({ success: true, message: 'Đã xóa ảnh trên Cloudinary' });
  } catch (err) {
    console.error('Delete Cloudinary image error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ── Daily Attendance Streak endpoints ───────────────────────────────────────
router.get ('/user/daily-checkin-status', verifyToken, getDailyCheckInStatus);
router.post('/user/daily-checkin',        verifyToken, performDailyCheckIn);

// ── Dashboard endpoints (role-specific RBAC) ──────────────────────────────────
router.get('/admin/dashboard',   verifyToken, requireAdmin, getAdminDashboard);
router.get('/student/dashboard', verifyToken, checkRole(['student', 'teacher', 'admin']), getStudentDashboard);
router.get('/teacher/dashboard', verifyToken, checkRole(['teacher', 'admin']), getTeacherDashboard);

// ── Admin User Management (verifyToken + requireAdmin guard) ─────────────────
router.get   ('/admin/users',            verifyToken, requireAdmin, getUsers);
router.get   ('/admin/users/:id',        verifyToken, requireAdmin, getUserById);
router.post  ('/admin/users',            verifyToken, requireAdmin, createUser);
router.put   ('/admin/users/:id',        verifyToken, requireAdmin, updateUser);
router.delete('/admin/users/:id',        verifyToken, requireAdmin, deleteUser);
router.patch ('/admin/users/:id/status', verifyToken, requireAdmin, toggleUserStatus);

export default router;
