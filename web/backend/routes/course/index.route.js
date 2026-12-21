import express from 'express';
import {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getExploreCourses,
  getCourseLandingDetail,
  checkoutCourse,
  createMoMoPaymentUrl,
  getMyEnrolledCourses,
  getCourseLMSData,
  updateLectureProgress,
  addLectureNote,
  deleteLectureNote,
  submitCourseReview,
  getSubjects,
  getSubject,
  createSubject,
  updateSubject,
  deleteSubject,
  getAllFields,
  getStudentFields,
  createField,
  updateField,
  deleteField,
  getTeacherFields,
  proposeFieldByTeacher,
  deleteTeacherField,
  approveField,
  rejectField
} from '../../controllers/course/index.controller.js';
import {
  listCourseDocuments,
  uploadCourseDocuments,
  deleteCourseDocument,
  courseDocUpload,
  getDriveStatus,
} from '../../controllers/googleDrive/index.controller.js';
import { verifyToken, requireAdmin, checkRole, optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Student Course Marketplace & Discovery ───────────────────────────────────
router.get('/courses/:id',                            optionalProtect, getCourseById);
router.get('/student/fields',                         getStudentFields);
router.get('/student/courses/explore',                 optionalProtect, getExploreCourses);
router.get('/student/courses/:id/landing',             optionalProtect, getCourseLandingDetail);
router.post('/student/courses/:courseId/checkout', verifyToken, checkoutCourse);
router.post('/student/courses/momo-payment',        verifyToken, createMoMoPaymentUrl);
router.get('/student/my-courses',                  verifyToken, getMyEnrolledCourses);

// ── Student LMS Classroom Learning ───────────────────────────────────────────
router.get   ('/student/courses/:courseId/learn',        verifyToken, getCourseLMSData);
router.post  ('/student/courses/:courseId/progress',     verifyToken, updateLectureProgress);
router.post  ('/student/courses/:courseId/notes',        verifyToken, addLectureNote);
router.delete('/student/courses/:courseId/notes/:noteId', verifyToken, deleteLectureNote);
router.post  ('/student/courses/:courseId/review',        verifyToken, submitCourseReview);

// ── Teacher Course CRUD (RBAC: Teacher or Admin) ──────────────────────────────
router.get   ('/teacher/courses',      verifyToken, checkRole(['teacher', 'admin']), getCourses);
router.get   ('/teacher/courses/:id',  verifyToken, checkRole(['teacher', 'admin']), getCourseById);
router.post  ('/teacher/courses',      verifyToken, createCourse);
router.put   ('/teacher/courses/:id',  verifyToken, checkRole(['teacher', 'admin']), updateCourse);
router.delete('/teacher/courses/:id',  verifyToken, checkRole(['teacher', 'admin']), deleteCourse);

// ── Teacher Field Proposals & Subject CRUD ────────────────────────────────────
router.get   ('/teacher/fields',        verifyToken, checkRole(['teacher', 'admin']), getTeacherFields);
router.post  ('/teacher/fields',        verifyToken, checkRole(['teacher', 'admin']), proposeFieldByTeacher);
router.delete('/teacher/fields/:id',    verifyToken, checkRole(['teacher', 'admin']), deleteTeacherField);

router.get   ('/teacher/subjects',      verifyToken, checkRole(['teacher', 'admin']), getSubjects);
router.get   ('/teacher/subjects/:id',  verifyToken, checkRole(['teacher', 'admin']), getSubject);
router.post  ('/teacher/subjects',      verifyToken, checkRole(['teacher', 'admin']), createSubject);
router.put   ('/teacher/subjects/:id',  verifyToken, checkRole(['teacher', 'admin']), updateSubject);
router.delete('/teacher/subjects/:id',  verifyToken, checkRole(['teacher', 'admin']), deleteSubject);

// ── Admin Field Management & Approvals (RBAC: Admin Only) ─────────────────────
router.get   ('/admin/fields',             verifyToken, requireAdmin, getAllFields);
router.post  ('/admin/fields',             verifyToken, requireAdmin, createField);
router.put   ('/admin/fields/:id',         verifyToken, requireAdmin, updateField);
router.put   ('/admin/fields/:id/approve', verifyToken, requireAdmin, approveField);
router.put   ('/admin/fields/:id/reject',  verifyToken, requireAdmin, rejectField);
router.delete('/admin/fields/:id',         verifyToken, requireAdmin, deleteField);

// ── Teacher Course Documents (Google Drive) ───────────────────────────────────
router.get   ('/teacher/drive-status',                                         verifyToken, checkRole(['teacher', 'admin']), getDriveStatus);
router.get   ('/teacher/courses/:courseId/documents',          verifyToken, checkRole(['teacher', 'admin']), listCourseDocuments);
router.post  ('/teacher/courses/:courseId/documents',          verifyToken, checkRole(['teacher', 'admin']), courseDocUpload, uploadCourseDocuments);
router.delete('/teacher/courses/:courseId/documents/:fileId',  verifyToken, checkRole(['teacher', 'admin']), deleteCourseDocument);

export default router;
