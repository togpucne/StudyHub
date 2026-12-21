import crypto from 'crypto';
import Course from '../../models/course/course.model.js';
import User from '../../models/user/user.model.js';
import Quiz from '../../models/quiz/quiz.model.js';
import QuizAttempt from '../../models/quiz/quizAttempt.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import Coupon from '../../models/coupon/coupon.model.js';
import { addXpToUser } from '../../services/user/xp.service.js';
import { sendCoursePaymentSuccessEmail } from '../../config/mailer.js';
import { autoIssueCourseCertificate, autoCheckAndIssueRoadmapsForStudent } from '../certificate/issuedCertificate.controller.js';

// Helper to calculate weighted progress & grade
// Progress = % bài Quiz đã hoàn thành trong khóa (không phụ thuộc vào đánh dấu bài học)
// allQuizzesDone = đã hoàn thành TẤT CẢ quiz trong khóa (điều kiện cấp chứng nhận)
export const calculateWeightedProgressAndGrade = (course, enrollment, dbQuizIds = []) => {
  const completedQuizzes = enrollment?.completedQuizzes || [];

  // ── 1. Thu thập tất cả quiz IDs trong khóa ────────────────────────────────
  const regularQuizIds = [];
  course.sections?.forEach(sec => {
    sec.lectures?.forEach(lec => {
      if (lec.quizId && lec.quizId !== course.finalQuizId && !regularQuizIds.includes(lec.quizId.toString())) {
        regularQuizIds.push(lec.quizId.toString());
      }
    });
  });

  (dbQuizIds || []).forEach(id => {
    const sId = id ? id.toString() : '';
    if (sId && sId !== course.finalQuizId && !regularQuizIds.includes(sId)) {
      regularQuizIds.push(sId);
    }
  });

  completedQuizzes.forEach(q => {
    const qId = q.quizId ? q.quizId.toString() : '';
    if (qId && qId !== course.finalQuizId && !regularQuizIds.includes(qId)) {
      regularQuizIds.push(qId);
    }
  });

  const allCourseQuizIds = [...regularQuizIds];
  if (course.finalQuizId && !allCourseQuizIds.includes(course.finalQuizId.toString())) {
    allCourseQuizIds.push(course.finalQuizId.toString());
  }

  const completedQuizzesCount = allCourseQuizIds.filter(qId => 
    completedQuizzes.some(q => q.quizId?.toString() === qId || q.quizId === qId)
  ).length;

  // ── 2. Tính tiến độ dựa trên số lượng Quiz đã hoàn thành (chia đều cho tổng số Quiz) ──
  let progress = 0;
  if (allCourseQuizIds.length > 0) {
    progress = Math.round((completedQuizzesCount / allCourseQuizIds.length) * 100);
  } else {
    progress = 100;
  }

  // allQuizzesDone: đã làm hết mọi quiz trong khóa (điều kiện cấp chứng nhận)
  const allQuizzesDone = allCourseQuizIds.length === 0 || completedQuizzesCount >= allCourseQuizIds.length;

  const normalizeScore10 = (val) => {
    const num = Number(val || 0);
    return num > 10 ? Number((num / 10).toFixed(2)) : num;
  };

  // Calculate regular quiz average (on 10-point scale)
  let totalRegularScore = 0;
  let completedRegularCount = 0;

  regularQuizIds.forEach(qId => {
    const record = completedQuizzes.find(q => q.quizId?.toString() === qId || q.quizId === qId);
    if (record && record.score !== undefined && record.score !== null) {
      totalRegularScore += normalizeScore10(record.score);
      completedRegularCount++;
    }
  });

  const regularScoreAvg = completedRegularCount > 0 ? totalRegularScore / completedRegularCount : 0;

  // Check Final Exam (CK)
  const hasCk = course.finalQuizId && completedQuizzes.some(q => q.quizId?.toString() === course.finalQuizId.toString());
  const ckRecord = course.finalQuizId ? completedQuizzes.find(q => q.quizId?.toString() === course.finalQuizId.toString()) : null;
  const ckScore = ckRecord ? normalizeScore10(ckRecord.score) : 0;

  // Weighted Grade: CK = 50%, Regular = 50% if CK exists and taken. Otherwise regular average.
  let rawGrade = 0;
  if (course.finalQuizId && hasCk) {
    rawGrade = (ckScore * 0.5) + (regularScoreAvg * 0.5);
  } else {
    rawGrade = regularScoreAvg;
  }
  const finalGrade = Number(rawGrade.toFixed(2));
  
  // Map grade to Scale 4 GPA and letter grade
  let letterGrade = 'F';
  let gpa = 0.0;
  
  if (finalGrade >= 9.0) {
    letterGrade = 'A+';
    gpa = 4.0;
  } else if (finalGrade >= 8.5) {
    letterGrade = 'A';
    gpa = 3.7;
  } else if (finalGrade >= 8.0) {
    letterGrade = 'B+';
    gpa = 3.5;
  } else if (finalGrade >= 7.0) {
    letterGrade = 'B';
    gpa = 3.0;
  } else if (finalGrade >= 6.5) {
    letterGrade = 'C+';
    gpa = 2.5;
  } else if (finalGrade >= 5.5) {
    letterGrade = 'C';
    gpa = 2.0;
  } else if (finalGrade >= 5.0) {
    letterGrade = 'D+';
    gpa = 1.5;
  } else if (finalGrade >= 4.0) {
    letterGrade = 'D';
    gpa = 1.0;
  } else {
    letterGrade = 'F';
    gpa = 0.0;
  }

  // ── Điều kiện đạt khóa học: progress 100% + làm hết quiz (không ràng buộc điểm) ──
  const canReceiveCertificate = progress >= 100 && allQuizzesDone;

  return {
    progress: Math.min(100, progress),
    grade: finalGrade,
    gpa,
    letterGrade,
    allQuizzesDone,
    canReceiveCertificate,
    totalQuizzes: allCourseQuizIds.length,
    completedQuizzesCount
  };
};

// 1. Explore / Search courses
export const getExploreCourses = async (req, res) => {
  try {
    const { category, search, level, price, sort } = req.query;
    let query = { status: { $ne: 'draft' } };

    if (req.user) {
      query['enrolledStudents.userId'] = { $ne: req.user._id };
    }

    if (category && category !== 'Tất cả') {
      query.category = { $regex: category, $options: 'i' };
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { subtitle: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { instructorName: { $regex: search, $options: 'i' } }
      ];
    }

    if (level && level !== 'Tất cả') {
      query.level = level;
    }

    if (price === 'free') {
      query.price = 0;
    } else if (price === 'paid') {
      query.price = { $gt: 0 };
    }

    let sortOptions = { created_at: -1 };
    if (sort === 'popular') sortOptions = { studentsCount: -1 };
    else if (sort === 'highest-rated') sortOptions = { rating: -1 };
    else if (sort === 'price-low') sortOptions = { price: 1 };
    else if (sort === 'price-high') sortOptions = { price: -1 };

    const courses = await Course.find(query).sort(sortOptions).populate('created_by', 'full_name email avatar');

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 2. Get Course Landing Detail for Students
export const getCourseLandingDetail = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate('created_by', 'full_name email avatar');
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    // Check if current student is already enrolled
    let isEnrolled = false;
    let studentProgress = 0;
    if (req.user) {
      const enrollment = course.enrolledStudents.find(
        (e) => e.userId.toString() === req.user._id.toString()
      );
      if (enrollment) {
        isEnrolled = true;
        studentProgress = enrollment.progress || 0;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        ...course.toObject(),
        isEnrolled,
        studentProgress
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 3. Checkout / Buy & Enroll in Course
export const checkoutCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { paymentMethod, couponCode, billingOption } = req.body;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    const userId = req.user._id;

    // Check if already enrolled
    const existingIndex = course.enrolledStudents.findIndex(
      (e) => e.userId.toString() === userId.toString()
    );

    if (existingIndex >= 0) {
      return res.status(200).json({
        success: true,
        message: 'Bạn đã đăng ký khóa học này rồi',
        data: {
          courseId: course._id,
          enrolledAt: course.enrolledStudents[existingIndex].enrolledAt,
          progress: course.enrolledStudents[existingIndex].progress
        }
      });
    }

    // Calculate applied discount
    const originalPrice = course.price || 399000;
    let finalPrice = originalPrice;
    let discountApplied = 0;

    const reqDiscount = Number(req.body.discountAmount ?? req.body.discountApplied ?? 0);
    if (reqDiscount > 0) {
      discountApplied = reqDiscount;
    } else if (couponCode) {
      const codeUpper = couponCode.trim().toUpperCase();
      try {
        const couponDoc = await Coupon.findOne({ code: codeUpper });
        if (couponDoc) {
          if (couponDoc.discount_type === 'percentage' || couponDoc.discount_type === 'percent') {
            discountApplied = Math.round(originalPrice * (couponDoc.discount_value / 100));
            if (couponDoc.max_discount_amount > 0) {
              discountApplied = Math.min(discountApplied, couponDoc.max_discount_amount);
            }
          } else {
            discountApplied = couponDoc.discount_value;
          }
        } else if (codeUpper === 'MT260806G1' || codeUpper === 'STUDYHUB30') {
          discountApplied = Math.round(originalPrice * 0.3);
        } else if (codeUpper === 'STUDYHUB50' || codeUpper === 'UDEMY50') {
          discountApplied = Math.round(originalPrice * 0.5);
        } else if (codeUpper === 'FREEPASS') {
          discountApplied = originalPrice;
        } else {
          // Default voucher discount fallback (e.g. 15% discount for user-redeemed vouchers)
          discountApplied = Math.round(originalPrice * 0.15);
        }
      } catch (err) {
        console.warn('Coupon lookup warning:', err.message);
      }
    }

    discountApplied = Math.min(discountApplied, originalPrice);
    finalPrice = Math.max(0, originalPrice - discountApplied);

    // Add student to enrolledStudents list
    course.enrolledStudents.push({
      userId,
      enrolledAt: new Date(),
      progress: 0,
      completedLectures: [],
      lastLectureId: course.sections?.[0]?.lectures?.[0]?.id || ''
    });

    // Save Transaction record to Database for Cashflow & Admin Wallet tracking
    const orderCode = `STUDYHUB${Math.random().toString(36).substring(2, 8)}${Date.now().toString(36).slice(-4)}`;
    const studentName = req.user?.full_name || req.user?.userName || req.user?.email || 'Học viên';
    let teacherName = 'Nguyễn Giáo Viên';
    try {
      if (course.created_by) {
        const teacherDoc = await User.findById(course.created_by);
        if (teacherDoc) {
          teacherName = teacherDoc.full_name || teacherDoc.userName || teacherDoc.email || 'Nguyễn Giáo Viên';
        }
      }
    } catch {}

    try {
      await StudentTransaction.create({
        code: orderCode,
        studentId: userId,
        studentName: studentName,
        courseId: course._id,
        courseTitle: course.title,
        teacherId: course.created_by || undefined,
        teacherName: teacherName,
        originalPrice: course.price || 399000,
        discountAmount: discountApplied,
        receivedAmount: finalPrice,
        status: 'paid',
        promoCode: couponCode || null,
        paymentMethod: paymentMethod === 'momo' ? 'Ví MoMo' : 'VietQR MBBank',
      });

      // Gửi email thông báo thanh toán thành công cho Student
      const studentDoc = await User.findById(userId).select('email full_name userName');
      if (studentDoc && studentDoc.email) {
        await sendCoursePaymentSuccessEmail({
          toEmail: studentDoc.email,
          studentName: studentDoc.full_name || studentDoc.userName || studentName || 'Học viên',
          courseTitle: course.title,
          courseThumbnail: course.thumbnail || '',
          teacherName,
          orderCode,
          paidAt: new Date(),
          paymentMethod: paymentMethod === 'momo' ? 'Ví MoMo' : 'VietQR MBBank',
          originalPrice: course.price || 399000,
          discountAmount: discountApplied,
          finalPrice: finalPrice,
          courseId: course._id.toString(),
        });
        console.log(`[Enroll Course] ✅ Sent payment success email to ${studentDoc.email}`);
      }
    } catch (err) {
      console.warn('StudentTransaction / Email create warning:', err.message);
    }

    res.status(200).json({
      success: true,
      message: `Ghi danh khóa học thành công! Bạn nhận được +${earnedCoin} Coin thưởng.`,
      data: {
        orderId: orderCode,
        courseId: course._id,
        courseTitle: course.title,
        amountPaid: finalPrice,
        discountApplied,
        earnedCoin,
        userCoinBalance: updatedUserCoin,
        paymentMethod: paymentMethod || 'qr_bank',
        billingOption: billingOption || 'onetime',
        enrolledAt: new Date()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 4. Get Student's Enrolled Courses
export const getMyEnrolledCourses = async (req, res) => {
  try {
    const userId = req.user._id;
    const courses = await Course.find({
      'enrolledStudents.userId': userId
    }).select('-notes');

    const mapped = courses.map((course) => {
      const enrollment = course.enrolledStudents.find(
        (e) => e.userId.toString() === userId.toString()
      );
      
      // Calculate progress and rank dynamic info
      let calc = { progress: 0, grade: null, gpa: null, letterGrade: null };
      if (enrollment) {
        if (enrollment.isGradeLocked && enrollment.grade !== undefined && enrollment.grade !== null) {
          calc = {
            progress: enrollment.progress || 100,
            grade: enrollment.grade,
            gpa: enrollment.gpa,
            letterGrade: enrollment.letterGrade
          };
        } else {
          calc = calculateWeightedProgressAndGrade(course, enrollment);
        }
      }

      const totalLectures = course.sections?.reduce(
        (acc, sec) => acc + (sec.lectures?.length || 0),
        0
      ) || 1;

      return {
        id: course._id,
        title: course.title,
        subtitle: course.subtitle,
        instructor: course.instructorName || 'StudyHub Academy',
        thumbnail: course.thumbnail,
        price: course.price,
        coin: course.coin !== undefined ? Number(course.coin) : 50,
        progress: calc.progress,
        completedLectures: enrollment?.completedLectures || [],
        completedQuizzes: enrollment?.completedQuizzes || [],
        downloadedDocuments: enrollment?.downloadedDocuments || [],
        totalLectures,
        category: course.category,
        rating: course.rating,
        lastLectureId: enrollment?.lastLectureId || course.sections?.[0]?.lectures?.[0]?.id || '',
        grade: calc.grade,
        gpa: calc.gpa,
        letterGrade: calc.letterGrade
      };
    });

    res.status(200).json({ success: true, count: mapped.length, data: mapped });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 5. Get LMS Classroom Data for a Course
export const getCourseLMSData = async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    const enrollment = course.enrolledStudents.find(
      (e) => e.userId.toString() === userId.toString()
    );

    const userNotes = (course.notes || []).filter(
      (n) => n.userId.toString() === userId.toString()
    );

    // Calculate dynamic grade & progress info if enrolled
    let gpaInfo = { grade: null, gpa: null, letterGrade: null };
    let finalProgress = 0;
    let canGetCert = false;
    let allQuizDone = false;
    if (enrollment) {
      const dbQuizzes = await Quiz.find({ course_id: course._id }).select('_id');
      const dbQuizIds = dbQuizzes.map((q) => q._id.toString());

      // Đồng bộ điểm cao nhất (thang 10) từ lịch sử QuizAttempt của học viên
      const courseQuizIdSet = new Set(dbQuizIds);
      course.sections?.forEach((sec) => {
        sec.lectures?.forEach((lec) => {
          if (lec.quizId) courseQuizIdSet.add(lec.quizId.toString());
        });
      });
      if (course.finalQuizId) courseQuizIdSet.add(course.finalQuizId.toString());

      if (courseQuizIdSet.size > 0) {
        // Chỉ lấy các bài nộp thuộc chính khóa học này (course_id: course._id)
        const attempts = await QuizAttempt.find({
          student_id: userId,
          quiz_id: { $in: Array.from(courseQuizIdSet) },
          course_id: course._id,
          status: 'submitted'
        }).select('quiz_id score completed_at');

        const courseAttemptMap = new Map();
        attempts.forEach((att) => {
          const qId = att.quiz_id?.toString();
          if (!qId) return;
          const rawScore = Number(att.score || 0);
          const score10 = rawScore > 10 ? Number((rawScore / 10).toFixed(2)) : rawScore;
          if (!courseAttemptMap.has(qId) || score10 > courseAttemptMap.get(qId).score) {
            courseAttemptMap.set(qId, {
              score: score10,
              completedAt: att.completed_at || new Date()
            });
          }
        });

        // Loại bỏ triệt để các bài quiz bị đồng bộ chéo từ các khóa học khác trước đây
        const prevCount = enrollment.completedQuizzes.length;
        enrollment.completedQuizzes = enrollment.completedQuizzes.filter((cq) => {
          const qId = cq.quizId?.toString();
          return qId && courseQuizIdSet.has(qId) && courseAttemptMap.has(qId);
        });

        let quizSyncModified = enrollment.completedQuizzes.length !== prevCount;
        courseAttemptMap.forEach((attData, qId) => {
          const existingIdx = enrollment.completedQuizzes.findIndex(
            (cq) => cq.quizId?.toString() === qId
          );
          if (existingIdx >= 0) {
            const curRaw = Number(enrollment.completedQuizzes[existingIdx].score || 0);
            const cur10 = curRaw > 10 ? Number((curRaw / 10).toFixed(2)) : curRaw;
            if (attData.score > cur10 || curRaw > 10) {
              enrollment.completedQuizzes[existingIdx].score = Math.max(cur10, attData.score);
              quizSyncModified = true;
            }
          } else {
            enrollment.completedQuizzes.push({
              quizId: qId,
              score: attData.score,
              completedAt: attData.completedAt
            });
            quizSyncModified = true;
          }
        });

        if (quizSyncModified) {
          enrollment.isGradeLocked = false;
        }
      }

      const calc = calculateWeightedProgressAndGrade(course, enrollment, dbQuizIds);
      finalProgress = calc.progress;
      canGetCert = calc.canReceiveCertificate;
      allQuizDone = calc.allQuizzesDone;

      // Chỉ khóa điểm khi học viên xập hết bài học VÀ làm hết quiz
      if (!canGetCert) {
        enrollment.isGradeLocked = false;
      }

      if (enrollment.isGradeLocked && enrollment.grade !== undefined && enrollment.grade !== null) {
        gpaInfo = { grade: enrollment.grade, gpa: enrollment.gpa, letterGrade: enrollment.letterGrade };
      } else {
        enrollment.grade = calc.grade;
        enrollment.gpa = calc.gpa;
        enrollment.letterGrade = calc.letterGrade;
        if (canGetCert) {
          enrollment.isGradeLocked = true;
        }
        await course.save();
        gpaInfo = { grade: enrollment.grade, gpa: enrollment.gpa, letterGrade: enrollment.letterGrade };
      }
      
      
      // Auto issue certificate if eligible and not yet issued
      if (canGetCert) {
        autoIssueCourseCertificate(userId, course, enrollment).then(() => {
          autoCheckAndIssueRoadmapsForStudent(userId).catch(() => {});
        }).catch((err) => {
          console.warn('[AutoIssue getCourseStudyDetail] Error:', err.message);
        });
      }
      // Sync DB progress if needed
      if (enrollment.progress !== finalProgress) {
        enrollment.progress = finalProgress;
        await course.save();
      }
    }

    res.status(200).json({
      success: true,
      data: {
        courseId: course._id,
        title: course.title,
        subtitle: course.subtitle,
        description: course.description,
        category: course.category,
        subCategory: course.subCategory,
        duration: course.duration,
        totalHours: course.totalHours,
        studentsCount: course.enrolledStudents?.length || course.studentsCount || 0,
        whatYouWillLearn: course.whatYouWillLearn || [],
        requirements: course.requirements || [],
        targetAudience: course.targetAudience || [],
        instructorName: course.instructorName,
        instructorAvatar: course.instructorAvatar,
        instructorTitle: course.instructorTitle,
        instructorBio: course.instructorBio,
        welcomeMessage: course.welcomeMessage,
        congratulationsMessage: course.congratulationsMessage,
        instructorAvatar: course.instructorAvatar,
        sections: course.sections,
        progress: finalProgress,
        completedLectures: enrollment?.completedLectures || [],
        completedQuizzes: enrollment?.completedQuizzes || [],
        downloadedDocuments: enrollment?.downloadedDocuments || [],
        lastLectureId: enrollment?.lastLectureId || '',
        notes: userNotes,
        reviews: course.reviews || [],
        finalQuizId: course.finalQuizId || '',
        finalQuizTitle: course.finalQuizTitle || '',
        certificate_id: course.certificate_id || course.certificateId || null,
        allQuizzesDone: allQuizDone,
        canReceiveCertificate: canGetCert,
        ...gpaInfo
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 6. Update Lecture Completion Progress
export const updateLectureProgress = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { lectureId, completed, completedQuizId, quizScore, downloadedDocId } = req.body;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    let enrollment = course.enrolledStudents.find(
      (e) => e.userId.toString() === userId.toString()
    );

    if (!enrollment) {
      // Auto enroll if not found
      course.enrolledStudents.push({
        userId,
        enrolledAt: new Date(),
        progress: 0,
        completedLectures: [],
        lastLectureId: lectureId || '',
        completedQuizzes: [],
        downloadedDocuments: []
      });
      enrollment = course.enrolledStudents[course.enrolledStudents.length - 1];
    }

    if (lectureId) {
      enrollment.lastLectureId = lectureId;
      if (completed) {
        if (!enrollment.completedLectures.includes(lectureId)) {
          enrollment.completedLectures.push(lectureId);
        }
      } else {
        enrollment.completedLectures = enrollment.completedLectures.filter((id) => id !== lectureId);
      }
    }

    // Record quiz completion
    if (completedQuizId) {
      const rawScoreVal = quizScore !== undefined ? Number(quizScore) : 10;
      const scoreVal = rawScoreVal > 10 ? Number((rawScoreVal / 10).toFixed(2)) : rawScoreVal;
      const idx = enrollment.completedQuizzes.findIndex(q => q.quizId === completedQuizId);
      if (idx >= 0) {
        const prevRaw = Number(enrollment.completedQuizzes[idx].score || 0);
        const prev10 = prevRaw > 10 ? Number((prevRaw / 10).toFixed(2)) : prevRaw;
        enrollment.completedQuizzes[idx].score = Math.max(prev10, scoreVal);
        enrollment.completedQuizzes[idx].completedAt = new Date();
      } else {
        enrollment.completedQuizzes.push({
          quizId: completedQuizId,
          score: scoreVal,
          completedAt: new Date()
        });
      }

      // Auto-mark the lecture that contains this quiz as completed
      course.sections.forEach(sec => {
        sec.lectures.forEach(lec => {
          if (lec.quizId === completedQuizId) {
            const lecId = lec.id || lec._id?.toString();
            if (lecId && !enrollment.completedLectures.includes(lecId)) {
              enrollment.completedLectures.push(lecId);
            }
          }
        });
      });

      // Award XP for completing quiz
      try {
        await addXpToUser(userId, 30, 'quiz');
      } catch (e) {
        console.warn('Error awarding XP for quiz:', e);
      }
    }

    // Record document download
    if (downloadedDocId) {
      const idx = enrollment.downloadedDocuments.findIndex(d => d.docId === downloadedDocId);
      if (idx < 0) {
        enrollment.downloadedDocuments.push({
          docId: downloadedDocId,
          downloadedAt: new Date()
        });
      }
    }

    // Recalculate progress % based on lecture completion
    const dbQuizzes = await Quiz.find({ course_id: course._id }).select('_id');
    const dbQuizIds = dbQuizzes.map((q) => q._id.toString());
    const calc = calculateWeightedProgressAndGrade(course, enrollment, dbQuizIds);
    enrollment.progress = calc.progress;

    const wasAlreadyLocked = Boolean(enrollment.isGradeLocked);
    if (enrollment.isGradeLocked && enrollment.grade !== undefined && enrollment.grade !== null) {
      // Grade was locked on first canReceiveCertificate - keep it unchanged!
    } else {
      enrollment.grade = calc.grade;
      enrollment.gpa = calc.gpa;
      enrollment.letterGrade = calc.letterGrade;
      // Khóa điểm và trao XP chỉ khi đủ điều kiện: xập hết bài học VÀ làm hết quiz
      if (calc.canReceiveCertificate) {
        enrollment.isGradeLocked = true;
        // Award XP for course completion
        if (!wasAlreadyLocked) {
          try {
            await addXpToUser(userId, 150, 'course');
          } catch (e) {
            console.warn('Error awarding XP for course completion:', e);
          }
        }
        // Auto issue certificate on course completion
        autoIssueCourseCertificate(userId, course, enrollment).then(() => {
          autoCheckAndIssueRoadmapsForStudent(userId).catch(() => {});
        }).catch((err) => {
          console.warn('[AutoIssue updateLectureProgress] Error:', err.message);
        });
      }
    }

    await course.save();

    res.status(200).json({
      success: true,
      data: {
        progress: enrollment.progress,
        completedLectures: enrollment.completedLectures,
        completedQuizzes: enrollment.completedQuizzes,
        downloadedDocuments: enrollment.downloadedDocuments,
        lastLectureId: enrollment.lastLectureId,
        grade: enrollment.grade,
        gpa: enrollment.gpa,
        letterGrade: enrollment.letterGrade,
        allQuizzesDone: calc.allQuizzesDone,
        canReceiveCertificate: calc.canReceiveCertificate,
        isFinished: calc.canReceiveCertificate
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 7. Add Lecture Timestamp Note
export const addLectureNote = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { lectureId, timestampSeconds, timestampFormatted, content } = req.body;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    const newNote = {
      id: `note_${Date.now()}`,
      userId,
      lectureId,
      timestampSeconds: timestampSeconds || 0,
      timestampFormatted: timestampFormatted || '00:00',
      content: content || '',
      createdAt: new Date()
    };

    course.notes.push(newNote);
    await course.save();

    res.status(201).json({ success: true, data: newNote });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 8. Delete Lecture Note
export const deleteLectureNote = async (req, res) => {
  try {
    const { courseId, noteId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    course.notes = course.notes.filter(
      (n) => n.id !== noteId || n.userId.toString() !== userId.toString()
    );
    await course.save();

    res.status(200).json({ success: true, message: 'Đã xóa ghi chú thành công' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 9. Submit Course Review (after completion)
export const submitCourseReview = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user._id;
    const userName = req.user.full_name || req.user.email || 'Học viên';

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Điểm đánh giá phải từ 1 đến 5' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    // Check if student already reviewed - update if so
    const existingIdx = course.reviews.findIndex(
      (r) => r.userId?.toString() === userId.toString()
    );

    if (existingIdx >= 0) {
      course.reviews[existingIdx].rating = Number(rating);
      course.reviews[existingIdx].comment = comment || '';
      course.reviews[existingIdx].createdAt = new Date().toISOString();
    } else {
      course.reviews.push({
        id: `review_${Date.now()}`,
        userId,
        userName,
        userAvatar: req.user.avatar || '',
        rating: Number(rating),
        comment: comment || '',
        createdAt: new Date().toISOString()
      });
    }

    // Recalculate average rating
    const totalRating = course.reviews.reduce((sum, r) => sum + (r.rating || 0), 0);
    course.rating = parseFloat((totalRating / course.reviews.length).toFixed(1));
    course.ratingCount = course.reviews.length;

    await course.save();

    res.status(200).json({
      success: true,
      message: 'Cảm ơn bạn đã đánh giá khóa học!',
      data: {
        rating: course.rating,
        ratingCount: course.ratingCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// 10. Create Official MoMo Payment Request (MoMo Sandbox v2 API)
export const createMoMoPaymentUrl = async (req, res) => {
  try {
    const { courseId, amount, couponCode, discountAmount } = req.body;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    const partnerCode = process.env.MOMO_PARTNER_CODE || 'MOMO';
    const accessKey = process.env.MOMO_ACCESS_KEY || 'F8BBA84267B39CD1';
    const secretKey = process.env.MOMO_SECRET_KEY || 'K951B6FA259D0382062260F45D5C5FD1';

    const orderId = `MOMO${Date.now()}`;
    const requestId = orderId;
    const orderInfo = `pay with MoMo - ${course.title.slice(0, 50)}`;
    const clientBaseUrl = (process.env.CLIENT_URL || 'http://localhost:5173').trim().replace(/\/$/, '');
    const redirectUrl = req.body.redirectUrl || `${clientBaseUrl}/student/courses/${courseId}/checkout?status=success&paymentMethod=momo&orderId=${orderId}`;
    const ipnUrl = req.body.ipnUrl || 'https://momo.vn';
    const requestType = 'captureWallet';
    const extraData = Buffer.from(JSON.stringify({ courseId, userId, couponCode, discountAmount })).toString('base64');

    const payAmount = Number(amount) > 0 ? Number(amount) : (course.price || 199000);

    const rawSignature = `accessKey=${accessKey}&amount=${payAmount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;

    const signature = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');

    const requestBody = JSON.stringify({
      partnerCode,
      partnerName: 'StudyHub',
      storeId: 'StudyHubStore',
      requestId,
      amount: payAmount,
      orderId,
      orderInfo,
      redirectUrl,
      ipnUrl,
      lang: 'vi',
      extraData,
      requestType,
      autoCapture: true,
      orderGroupId: '',
      signature
    });

    try {
      const response = await fetch('https://test-payment.momo.vn/v2/gateway/api/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(requestBody))
        },
        body: requestBody
      });

      const data = await response.json();
      if (data && data.payUrl) {
        return res.status(200).json({
          success: true,
          payUrl: data.payUrl,
          orderId,
          data
        });
      }
    } catch (e) {
      console.warn('MoMo sandbox API fetch warning:', e.message);
    }

    // Fallback to MoMo Sandbox Gateway interface page
    const payUrl = `${clientBaseUrl}/payment/momo?courseId=${courseId}&coupon=${couponCode || ''}&discount=${discountAmount || 0}`;
    return res.status(200).json({
      success: true,
      payUrl,
      orderId
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Lỗi server khi tạo link MoMo' });
  }
};


