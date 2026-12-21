// Teacher Controller
import Course from '../../models/course/course.model.js';
import Subject from '../../models/course/subject.model.js';
import Quiz from '../../models/quiz/quiz.model.js';
import QuizAttempt from '../../models/quiz/quizAttempt.model.js';
import QuestionBank from '../../models/questionBank/questionBank.model.js';
import FlashcardSet from '../../models/flashcard/flashcardSet.model.js';

export const getTeacherDashboard = async (req, res) => {
  try {
    const teacherId = req.user?._id;
    if (!teacherId) {
      return res.status(401).json({
        success: false,
        message: 'Chưa xác thực giảng viên'
      });
    }

    // 1. Lấy danh sách khóa học thực tế của riêng giảng viên đang đăng nhập
    let teacherCourses = await Course.find({ created_by: teacherId }).sort({ createdAt: -1 });

    // Chỉ cho phép admin xem fallback tổng quan khi chưa có khóa học riêng
    if (req.user?.role === 'admin' && teacherCourses.length === 0) {
      teacherCourses = await Course.find({}).sort({ createdAt: -1 }).limit(10);
    }

    const teacherCourseIds = teacherCourses.map((c) => c._id);
    const totalCourses = teacherCourses.length;

    // 2. Lấy danh sách Quizzes thực tế thuộc khóa học của giảng viên hoặc do giảng viên tạo
    const quizOrConditions = [{ created_by: teacherId }];
    if (teacherCourseIds.length > 0) {
      quizOrConditions.push({ course_id: { $in: teacherCourseIds } });
    }
    const teacherQuizzes = await Quiz.find({ $or: quizOrConditions }).lean();

    const teacherQuizIds = teacherQuizzes.map((q) => q._id);
    const totalQuizzes = teacherQuizzes.length;

    // 3. Tính toán số học viên và tỷ lệ hoàn thành thực tế từ enrolledStudents
    let totalEnrollments = 0;
    const uniqueStudentSet = new Set();
    let totalCompletedEnrollments = 0;
    let totalProgressSum = 0;

    teacherCourses.forEach((c) => {
      const enrolled = c.enrolledStudents || [];
      enrolled.forEach((s) => {
        if (s.userId) uniqueStudentSet.add(s.userId.toString());
        totalEnrollments++;
        totalProgressSum += (s.progress || 0);
        if (s.progress >= 100) {
          totalCompletedEnrollments++;
        }
      });
    });

    const totalStudents = uniqueStudentSet.size > 0 ? uniqueStudentSet.size : totalEnrollments;
    const completionRate = totalEnrollments > 0
      ? Math.round((totalCompletedEnrollments / totalEnrollments) * 100)
      : 0;

    // 4. Số lượt nộp bài kiểm tra thực tế (QuizAttempt)
    const totalSubmissions = teacherQuizIds.length > 0
      ? await QuizAttempt.countDocuments({
          quiz_id: { $in: teacherQuizIds },
          status: 'submitted'
        })
      : 0;

    // 5. Chuẩn bị danh sách khóa học cho bảng hiển thị (100% dữ liệu thật)
    const coursesList = teacherCourses.map((c) => {
      const enrolled = c.enrolledStudents || [];
      const studentCount = enrolled.length;
      const completedCount = enrolled.filter((s) => s.progress >= 100).length;
      const avgProgress = studentCount > 0
        ? Math.round(enrolled.reduce((sum, s) => sum + (s.progress || 0), 0) / studentCount)
        : 0;

      // Làm sạch tên danh mục, tránh bị dài quá
      let cleanCategory = c.category || c.subCategory || 'Công nghệ thông tin';
      if (cleanCategory.includes(',')) {
        cleanCategory = cleanCategory.split(',')[0].trim();
      }

      return {
        id: c._id.toString(),
        title: c.title,
        code: c.code || `KH-${c._id.toString().slice(-4).toUpperCase()}`,
        category: cleanCategory,
        students: studentCount,
        completedStudents: completedCount,
        progress: avgProgress, // Tiến độ trung bình thật tính từ enrolledStudents
        status: c.status === 'draft' ? 'Bản nháp' : 'Đang giảng dạy',
        icon: c.icon || 'fa-solid fa-graduation-cap',
        iconColor: '#0056D2'
      };
    });

    // 6. Hoạt động gần đây thực tế (Bài nộp của sinh viên, Khóa học mới, Đề thi mới, Ngân hàng)
    const [recentSubmissions, recentCourses, recentQuizzes, recentBanks] = await Promise.all([
      teacherQuizIds.length > 0
        ? QuizAttempt.find({ quiz_id: { $in: teacherQuizIds }, status: 'submitted' })
            .populate('student_id', 'full_name email')
            .populate('quiz_id', 'title')
            .sort({ submitted_at: -1, updated_at: -1 })
            .limit(5)
            .lean()
        : Promise.resolve([]),
      Course.find({ created_by: teacherId })
        .sort({ createdAt: -1 })
        .limit(3)
        .lean(),
      Quiz.find({ created_by: teacherId })
        .sort({ createdAt: -1 })
        .limit(3)
        .lean(),
      QuestionBank.find({ created_by: teacherId })
        .sort({ created_at: -1 })
        .limit(3)
        .lean()
    ]);

    const createdActivities = [];

    // Thêm các lượt nộp bài gần đây của sinh viên (rất trực quan cho giảng viên)
    recentSubmissions.forEach((sub) => {
      const studentName = sub.student_id?.full_name || 'Học viên';
      const quizTitle = sub.quiz_id?.title || 'Bài kiểm tra';
      const scoreStr = typeof sub.score === 'number' ? ` (${sub.score}/10)` : '';
      createdActivities.push({
        id: `sub_${sub._id}`,
        user: studentName,
        action: 'đã nộp bài thi',
        target: `${quizTitle}${scoreStr}`,
        time: sub.submitted_at || sub.updated_at || sub.created_at || new Date(),
        type: 'quiz'
      });
    });

    recentCourses.forEach((c) => {
      createdActivities.push({
        id: `course_${c._id}`,
        user: 'Bạn',
        action: 'đã tạo khóa học mới',
        target: c.title,
        time: c.createdAt || new Date(),
        type: 'course'
      });
    });

    recentQuizzes.forEach((q) => {
      createdActivities.push({
        id: `quiz_${q._id}`,
        user: 'Bạn',
        action: 'đã tạo đề thi mới',
        target: q.title,
        time: q.createdAt || new Date(),
        type: 'quiz'
      });
    });

    recentBanks.forEach((b) => {
      createdActivities.push({
        id: `bank_${b._id}`,
        user: 'Bạn',
        action: 'đã tạo ngân hàng câu hỏi',
        target: b.title,
        time: b.created_at || new Date(),
        type: 'question_bank'
      });
    });

    // Sắp xếp theo thời gian mới nhất
    createdActivities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    const recentActivities = createdActivities.slice(0, 6).map((act) => {
      const diffMs = Date.now() - new Date(act.time).getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffHours / 24);

      let timeText = 'Vừa xong';
      if (diffMins < 1) {
        timeText = 'Vừa xong';
      } else if (diffMins < 60) {
        timeText = `${diffMins} phút trước`;
      } else if (diffHours < 24) {
        timeText = `${diffHours} giờ trước`;
      } else {
        timeText = `${diffDays} ngày trước`;
      }

      return {
        ...act,
        time: timeText
      };
    });

    // 7. Biểu đồ 1: Năng suất tạo bài theo 6 tháng gần nhất (Dữ liệu thật từ createdAt)
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        month: `Tháng ${d.getMonth() + 1}`,
        year: d.getFullYear(),
        monthIdx: d.getMonth(),
        courses: 0,
        quizzes: 0,
        total: 0
      });
    }

    teacherCourses.forEach((c) => {
      if (!c.createdAt) return;
      const cd = new Date(c.createdAt);
      const target = months.find((m) => m.year === cd.getFullYear() && m.monthIdx === cd.getMonth());
      if (target) target.courses++;
    });

    teacherQuizzes.forEach((q) => {
      const qd = q.createdAt || q.created_at;
      if (!qd) return;
      const cd = new Date(qd);
      const target = months.find((m) => m.year === cd.getFullYear() && m.monthIdx === cd.getMonth());
      if (target) target.quizzes++;
    });

    const creationProductivity = months.map((m) => ({
      month: m.month,
      quizzes: m.quizzes,
      courses: m.courses,
      total: m.quizzes + m.courses
    }));

    // 8. Biểu đồ 2: Phân bổ lĩnh vực khóa học của giảng viên (Dữ liệu thật, tên ngắn gọn không bị tràn chữ)
    const categoryMap = {};
    teacherCourses.forEach((c) => {
      let rawCat = c.category || c.subCategory || 'Khác';
      const parts = rawCat.split(',').map((p) => p.trim()).filter(Boolean);
      const primary = parts[0] || 'Lập trình';
      categoryMap[primary] = (categoryMap[primary] || 0) + 1;
    });

    const fieldDistribution = Object.keys(categoryMap).map((field) => ({
      field,
      count: categoryMap[field]
    }));

    return res.status(200).json({
      success: true,
      message: 'Lấy dữ liệu tổng quan giảng viên thành công',
      stats: {
        totalCourses,
        totalSubjects: totalCourses, // fallback giữ tương thích
        totalStudents,
        totalQuizzes,
        totalSubmissions,
        completionRate
      },
      courses: coursesList,
      recentActivities,
      charts: {
        creationProductivity,
        fieldDistribution
      }
    });
  } catch (error) {
    console.error('Error fetching teacher dashboard:', error);
    return res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};


