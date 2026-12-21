import mongoose from 'mongoose';
import IssuedCertificate from '../../models/certificate/issuedCertificate.model.js';
import Course from '../../models/course/course.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import User from '../../models/user/user.model.js';
import Certificate from '../../models/certificate/certificate.model.js';
import Quiz from '../../models/quiz/quiz.model.js';
import { calculateWeightedProgressAndGrade } from '../course/studentCourse.controller.js';

// ── ======================================================================
//  ISSUE COURSE CERTIFICATE
// ── ======================================================================

/**
 * @route  POST /api/certificates/issued/course/:courseId/student/:studentId
 * @access Private (Teacher | Admin)
 */
export const issueCourseCertificate = async (req, res) => {
  try {
    const { courseId, studentId } = req.params;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ success: false, message: 'Không tìm thấy khóa học' });

    if (req.user.role === 'teacher' && course.created_by.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Không có quyền cấp chứng nhận cho khóa học này' });
    }

    const enrollment = course.enrolledStudents.find(
      (e) => e.userId.toString() === studentId
    );
    if (!enrollment) {
      return res.status(400).json({ success: false, message: 'Học viên chưa đăng ký khóa học này' });
    }

    const dbQuizzes = await Quiz.find({ course_id: course._id }).select('_id');
    const dbQuizIds = dbQuizzes.map((q) => q._id.toString());
    const calc = calculateWeightedProgressAndGrade(course, enrollment, dbQuizIds);

    if (!calc.canReceiveCertificate) {
      const missingInfo = [];
      if (calc.progress < 100) missingInfo.push(`chưa hoàn thành bài học (${calc.progress}%)`);
      if (!calc.allQuizzesDone) missingInfo.push(`chưa làm hết quiz (${calc.completedQuizzesCount}/${calc.totalQuizzes})`);
      return res.status(400).json({
        success: false,
        message: `Học viên chưa đủ điều kiện nhận chứng nhận: ${missingInfo.join(', ')}`,
        details: { progress: calc.progress, allQuizzesDone: calc.allQuizzesDone },
      });
    }

    const existing = await IssuedCertificate.findOne({
      student_id: studentId,
      reference_id: courseId,
      cert_type: 'course',
      is_revoked: false,
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Học viên đã nhận chứng nhận khóa học này rồi', data: existing });
    }

    const student = await User.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Không tìm thấy học viên' });

    const issued = await IssuedCertificate.create({
      student_id: student._id,
      student_name: student.full_name,
      cert_type: 'course',
      reference_id: courseId,
      reference_title: course.title,
      certificate_template_id: course.certificate_id || course.certificateId || null,
      issuer_id: course.created_by?._id || req.user._id,
      issuer_name: course.certificate_instructor || (course.created_by?.full_name) || req.user.full_name || 'StudyHub Teacher',
      grade: enrollment.grade,
      gpa: enrollment.gpa,
      letter_grade: enrollment.letterGrade,
      issue_date: new Date(),
    });

    res.status(201).json({
      success: true,
      message: 'Chứng nhận đã được cấp thành công.',
      data: { issuedCertId: issued._id, studentName: student.full_name, courseName: course.title },
    });
  } catch (error) {
    console.error('[IssuedCertController] issueCourseCertificate error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── ======================================================================
//  CLAIM ROADMAP CERTIFICATE (by student)
// ── ======================================================================

/**
 * @route  POST /api/certificates/issued/claim-roadmap/:roadmapId
 * @access Private (Student)
 */
export const claimRoadmapCertificate = async (req, res) => {
  try {
    const { roadmapId } = req.params;
    const studentId = req.user._id;

    const roadmap = await Roadmap.findById(roadmapId);
    if (!roadmap) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lộ trình học tập' });
    }

    const existing = await IssuedCertificate.findOne({
      student_id: studentId,
      reference_id: roadmapId,
      cert_type: 'roadmap',
      is_revoked: false,
    });
    if (existing) {
      return res.status(200).json({
        success: true,
        message: 'Bạn đã nhận chứng chỉ cho lộ trình này rồi',
        data: { issuedCertId: existing._id, studentName: existing.student_name, roadmapTitle: existing.reference_title, issueDate: existing.issue_date },
      });
    }

    const stepTitles = (roadmap.steps || []).map((s) => s.courseTitle?.trim().toLowerCase()).filter(Boolean);
    const stepCourseIds = (roadmap.steps || []).map((s) => s.courseId).filter(Boolean);

    const enrolledCourses = await Course.find({
      'enrolledStudents.userId': studentId,
      $or: [
        { _id: { $in: stepCourseIds } },
        ...stepTitles.map((t) => ({ title: { $regex: new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } })),
      ],
    }).lean();

    let completedSteps = 0;
    let latestCompletionDate = null;
    let totalGrade = 0;
    let totalGpa = 0;
    let gradedCount = 0;

    for (const step of roadmap.steps || []) {
      const matched = enrolledCourses.find(
        (c) =>
          (step.courseId && c._id.toString() === step.courseId.toString()) ||
          (step.courseTitle && c.title.toLowerCase().includes(step.courseTitle.toLowerCase())) ||
          (step.courseTitle && step.courseTitle.toLowerCase().includes(c.title.toLowerCase()))
      );

      if (matched) {
        const studentEnrollment = matched.enrolledStudents.find(
          (e) => e.userId.toString() === studentId.toString()
        );
        if (studentEnrollment && studentEnrollment.progress >= 100) {
          completedSteps++;
          if (typeof studentEnrollment.grade === 'number' && studentEnrollment.grade > 0) {
            totalGrade += studentEnrollment.grade;
            totalGpa += (studentEnrollment.gpa || 3.5);
            gradedCount++;
          }
          const dateVal = studentEnrollment.completedAt || studentEnrollment.lastAccessedAt || studentEnrollment.enrolledAt;
          if (dateVal) {
            const d = new Date(dateVal);
            if (!latestCompletionDate || d > latestCompletionDate) latestCompletionDate = d;
          }
        }
      }
    }

    const minRequired = roadmap.minRequiredCourses || Math.min(3, roadmap.steps?.length || 1);
    if (completedSteps < minRequired) {
      return res.status(400).json({
        success: false,
        message: `Bạn chưa hoàn thành đủ số khóa học yêu cầu (${completedSteps}/${minRequired} khóa). Hãy tiếp tục học để nhận chứng chỉ nhé!`,
        details: { completedSteps, minRequired },
      });
    }

    const finalIssueDate = latestCompletionDate || new Date();
    const avgGrade = gradedCount > 0 ? Number((totalGrade / gradedCount).toFixed(1)) : 8.8;
    const avgGpa = gradedCount > 0 ? Number((totalGpa / gradedCount).toFixed(2)) : 3.7;
    let computedLetter = 'A';
    if (avgGrade >= 9.0) computedLetter = 'A+';
    else if (avgGrade >= 8.5) computedLetter = 'A';
    else if (avgGrade >= 8.0) computedLetter = 'B+';
    else if (avgGrade >= 7.0) computedLetter = 'B';

    const student = await User.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin tài khoản học viên' });

    const issued = await IssuedCertificate.create({
      student_id: student._id,
      student_name: student.full_name,
      cert_type: 'roadmap',
      reference_id: roadmapId,
      reference_title: roadmap.title,
      certificate_template_id: roadmap.certificateId || null,
      issuer_id: req.user._id,
      issuer_name: 'Giám đốc đào tạo, StudyHub',
      grade: avgGrade,
      gpa: avgGpa,
      letter_grade: computedLetter,
      issue_date: finalIssueDate,
    });

    res.status(201).json({
      success: true,
      message: 'Chúc mừng bạn! Chứng chỉ Lộ trình đã được cấp thành công.',
      data: { issuedCertId: issued._id, studentName: student.full_name, roadmapTitle: roadmap.title, issueDate: finalIssueDate },
    });
  } catch (error) {
    console.error('[IssuedCertController] claimRoadmapCertificate error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── ======================================================================
//  ISSUE ROADMAP CERTIFICATE (Admin)
// ── ======================================================================

/**
 * @route  POST /api/certificates/issued/roadmap/:roadmapId/student/:studentId
 * @access Private (Admin)
 */
export const issueRoadmapCertificate = async (req, res) => {
  try {
    const { roadmapId, studentId } = req.params;
    const roadmap = await Roadmap.findById(roadmapId);
    if (!roadmap) return res.status(404).json({ success: false, message: 'Không tìm thấy lộ trình' });

    const existing = await IssuedCertificate.findOne({ student_id: studentId, reference_id: roadmapId, cert_type: 'roadmap' });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Học viên đã nhận chứng chỉ lộ trình này rồi', data: existing });
    }

    const student = await User.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Không tìm thấy học viên' });

    const issued = await IssuedCertificate.create({
      student_id: student._id,
      student_name: student.full_name,
      cert_type: 'roadmap',
      reference_id: roadmapId,
      reference_title: roadmap.title,
      certificate_template_id: roadmap.certificateId || null,
      issuer_id: req.user._id,
      issuer_name: 'Giám đốc đào tạo, StudyHub',
      issue_date: new Date(),
    });

    res.status(201).json({
      success: true,
      message: 'Chứng chỉ lộ trình đã được cấp.',
      data: { issuedCertId: issued._id, studentName: student.full_name, roadmapTitle: roadmap.title },
    });
  } catch (error) {
    console.error('[IssuedCertController] issueRoadmapCertificate error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── ======================================================================
//  GET ISSUED CERTIFICATES
// ── ======================================================================

/**
 * @route  GET /api/certificates/issued/my
 * @access Private (Student)
 */
export const getMyIssuedCertificates = async (req, res) => {
  try {
    const certs = await IssuedCertificate.find({
      student_id: req.user._id,
      is_revoked: false,
    })
      .populate('certificate_template_id', 'title template_id color_id instructor_name')
      .sort({ issue_date: -1 })
      .lean();

    res.json({ success: true, data: certs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route  GET /api/certificates/issued/all
 * @access Private (Admin)
 */
export const getAllIssuedCertificates = async (req, res) => {
  try {
    const { cert_type, is_revoked, search, issuer_id } = req.query;
    const query = {};
    if (cert_type) query.cert_type = cert_type;
    if (is_revoked !== undefined) query.is_revoked = is_revoked === 'true';
    if (issuer_id) query.issuer_id = issuer_id;
    if (search) {
      query.$or = [
        { student_name: { $regex: search, $options: 'i' } },
        { reference_title: { $regex: search, $options: 'i' } },
      ];
    }

    const certs = await IssuedCertificate.find(query)
      .populate('student_id', 'full_name email avatar')
      .populate('issuer_id', 'full_name email')
      .populate('certificate_template_id', 'title template_id color_id')
      .sort({ issue_date: -1 })
      .lean();

    res.json({ success: true, data: certs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route  GET /api/certificates/issued/teacher
 * @access Private (Teacher)
 */
export const getTeacherIssuedCertificates = async (req, res) => {
  try {
    const certs = await IssuedCertificate.find({ issuer_id: req.user._id })
      .populate('student_id', 'full_name email avatar')
      .populate('certificate_template_id', 'title template_id color_id')
      .sort({ issue_date: -1 })
      .lean();

    res.json({ success: true, data: certs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route  GET /api/certificates/issued/verify/:issuedCertId
 * @access Public
 */
export const verifyIssuedCertificate = async (req, res) => {
  try {
    const cert = await IssuedCertificate.findById(req.params.issuedCertId)
      .populate('student_id', 'full_name email avatar')
      .populate('issuer_id', 'full_name email')
      .populate('certificate_template_id')
      .lean();

    if (!cert) return res.status(404).json({ success: false, message: 'Không tìm thấy chứng nhận' });

    res.json({
      success: true,
      data: {
        issuedCertId: cert._id,
        status: cert.is_revoked ? 'revoked' : 'valid',
        statusText: cert.is_revoked ? 'Chứng chỉ đã bị thu hồi' : 'Hợp lệ',
        isValid: !cert.is_revoked,
        dbRecord: cert,
        onChain: { valid: null, record: null },
        explorerUrl: '',
        ipfsUrl: '',
        network: 'N/A',
        contractAddress: null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── ======================================================================
//  REVOKE & REISSUE
// ── ======================================================================

/**
 * @route  POST /api/certificates/issued/revoke/:issuedCertId
 * @access Private (Teacher | Admin)
 */
export const revokeIssuedCertificate = async (req, res) => {
  try {
    const cert = await IssuedCertificate.findById(req.params.issuedCertId);
    if (!cert) return res.status(404).json({ success: false, message: 'Không tìm thấy chứng nhận' });

    if (req.user.role === 'teacher' && cert.issuer_id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền thu hồi chứng nhận này' });
    }

    cert.is_revoked = true;
    cert.revoked_reason = req.body.reason || '';
    cert.revoked_at = new Date();
    cert.revoked_by = req.user._id;
    await cert.save();

    res.json({ success: true, message: 'Chứng nhận đã được thu hồi thành công' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route  POST /api/certificates/issued/reissue/:issuedCertId
 * @access Private (Teacher | Admin)
 */
export const reissueIssuedCertificate = async (req, res) => {
  try {
    const oldCert = await IssuedCertificate.findById(req.params.issuedCertId);
    if (!oldCert) return res.status(404).json({ success: false, message: 'Không tìm thấy chứng nhận gốc' });

    const { student_name, certificate_template_id, reissue_note } = req.body;

    const newCert = await IssuedCertificate.create({
      student_id: oldCert.student_id,
      student_name: student_name || oldCert.student_name,
      cert_type: oldCert.cert_type,
      reference_id: oldCert.reference_id,
      reference_title: oldCert.reference_title,
      certificate_template_id: certificate_template_id || oldCert.certificate_template_id,
      issuer_id: req.user._id,
      issuer_name: req.user.full_name || oldCert.issuer_name,
      grade: oldCert.grade,
      gpa: oldCert.gpa,
      letter_grade: oldCert.letter_grade,
      issue_date: new Date(),
      is_reissued: true,
      reissued_from_cert_id: oldCert._id,
      reissue_note: reissue_note || '',
    });

    // Mark old cert as superseded
    oldCert.superseded_by_cert_id = newCert._id;
    await oldCert.save();

    res.status(201).json({ success: true, message: 'Chứng nhận đã được cấp lại thành công', data: newCert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── ======================================================================
//  AUTO ISSUE (Called internally on course completion)
// ── ======================================================================

export async function autoIssueCourseCertificate(userId, course, enrollment) {
  try {
    const existing = await IssuedCertificate.findOne({
      student_id: userId,
      reference_id: course._id.toString(),
      cert_type: 'course',
      is_revoked: false,
    });
    if (existing) return;

    const student = await User.findById(userId).select('full_name');
    if (!student) return;

    await IssuedCertificate.create({
      student_id: userId,
      student_name: student.full_name,
      cert_type: 'course',
      reference_id: course._id.toString(),
      reference_title: course.title,
      certificate_template_id: course.certificate_id || course.certificateId || null,
      issuer_id: course.created_by,
      issuer_name: course.certificate_instructor || 'StudyHub Teacher',
      grade: enrollment.grade,
      gpa: enrollment.gpa,
      letter_grade: enrollment.letterGrade,
      issue_date: new Date(),
    });

    console.log(`[AutoIssue] ✅ Course cert issued for student ${userId}, course ${course._id}`);
  } catch (e) {
    console.warn('[AutoIssue] autoIssueCourseCertificate error:', e.message);
  }
}

export async function autoCheckAndIssueRoadmapsForStudent(userId) {
  // Stub: roadmap auto-issue can be implemented later if needed
}

