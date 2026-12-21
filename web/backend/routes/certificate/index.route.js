import express from 'express';
import {
  getCertificates,
  getCertificateById,
  createCertificate,
  updateCertificate,
  deleteCertificate
} from '../../controllers/certificate/index.controller.js';
import {
  issueCourseCertificate,
  claimRoadmapCertificate,
  issueRoadmapCertificate,
  getMyIssuedCertificates,
  getAllIssuedCertificates,
  getTeacherIssuedCertificates,
  verifyIssuedCertificate,
  revokeIssuedCertificate,
  reissueIssuedCertificate
} from '../../controllers/certificate/issuedCertificate.controller.js';
import { verifyToken, checkRole, optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// ── Public / Student Certificate Detail Lookup ──────────────────────────────
router.get('/certificates', optionalProtect, getCertificates);
router.get('/certificates/:id', optionalProtect, getCertificateById);
router.get('/student/certificates/:id', optionalProtect, getCertificateById);

// ── Public Verification ────────────────────────────────────────────────────
router.get('/certificates/issued/verify/:issuedCertId', verifyIssuedCertificate);

// ── Teacher Certificate Template Management ─────────────────────────────────
router.route('/teacher/certificates')
  .get(verifyToken, checkRole(['student', 'teacher', 'admin']), getCertificates)
  .post(verifyToken, checkRole(['teacher', 'admin']), createCertificate);

router.route('/teacher/certificates/:id')
  .get(verifyToken, getCertificateById)
  .put(verifyToken, checkRole(['teacher', 'admin']), updateCertificate)
  .delete(verifyToken, checkRole(['teacher', 'admin']), deleteCertificate);

// ── Issued Certificates ─────────────────────────────────────────────────────
router.get('/certificates/issued/my', verifyToken, getMyIssuedCertificates);
router.get('/certificates/issued/all', verifyToken, checkRole(['admin']), getAllIssuedCertificates);
router.get('/certificates/issued/teacher', verifyToken, checkRole(['teacher', 'admin']), getTeacherIssuedCertificates);

router.post('/certificates/issued/course/:courseId/student/:studentId', verifyToken, checkRole(['teacher', 'admin']), issueCourseCertificate);
router.post('/certificates/issued/claim-roadmap/:roadmapId', verifyToken, checkRole(['student']), claimRoadmapCertificate);
router.post('/certificates/issued/roadmap/:roadmapId/student/:studentId', verifyToken, checkRole(['admin']), issueRoadmapCertificate);

router.post('/certificates/issued/revoke/:issuedCertId', verifyToken, checkRole(['teacher', 'admin']), revokeIssuedCertificate);
router.post('/certificates/issued/reissue/:issuedCertId', verifyToken, checkRole(['teacher', 'admin']), reissueIssuedCertificate);

export default router;
