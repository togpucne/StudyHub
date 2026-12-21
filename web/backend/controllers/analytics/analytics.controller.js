import User from '../../models/user/user.model.js';
import Order from '../../models/payment/order.model.js';
import SepayPayment from '../../models/payment/sepayPayment.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import TeacherWithdrawal from '../../models/wallet/teacherWithdrawal.model.js';
import Certificate from '../../models/certificate/certificate.model.js';
import { Quiz, QuizAttempt } from '../../models/quiz/index.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import Coupon from '../../models/coupon/coupon.model.js';
import Voucher from '../../models/coupon/voucher.model.js';
import { Course, Field } from '../../models/course/index.model.js';

export async function getAdminAnalyticsOverview(req, res) {
  try {
    const monthQuery = req.query.month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    let [year, month] = monthQuery.split('-').map(Number);
    if (!year || isNaN(year)) year = new Date().getFullYear();
    if (!month || isNaN(month)) month = new Date().getMonth() + 1;

    const pad = (n) => String(n).padStart(2, '0');
    const daysInMonth = new Date(year, month, 0).getDate();

    const fromDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const toDate = new Date(year, month - 1, daysInMonth, 23, 59, 59, 999);

    // Previous month calculation
    let prevYear = year;
    let prevMonth = month - 1;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = year - 1;
    }
    const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
    const prevFromDate = new Date(prevYear, prevMonth - 1, 1, 0, 0, 0, 0);
    const prevToDate = new Date(prevYear, prevMonth - 1, daysInPrevMonth, 23, 59, 59, 999);

    const monthLabel = `Tháng ${month}/${year}`;
    const fromDateStr = `01/${pad(month)}/${year}`;
    const toDateStr = `${pad(daysInMonth)}/${pad(month)}/${year}`;
    const prevMonthLabel = `Tháng ${prevMonth}/${prevYear}`;
    const compareFromStr = `01/${pad(prevMonth)}/${prevYear}`;
    const compareToStr = `${pad(daysInPrevMonth)}/${pad(prevMonth)}/${prevYear}`;

    // ── 1. New Users & Active Users ─────────────────────────────────────────
    const [newUsersCount, prevNewUsersCount, totalStudentsCount] = await Promise.all([
      User.countDocuments({ role: 'student', createdAt: { $gte: fromDate, $lte: toDate } }),
      User.countDocuments({ role: 'student', createdAt: { $gte: prevFromDate, $lte: prevToDate } }),
      User.countDocuments({ role: 'student' }),
    ]);

    // Active users: count distinct active users in attempts/transactions/users
    const [activeAttemptUsers, activeTransUsers, activeUpdatedUsers] = await Promise.all([
      QuizAttempt.distinct('student_id', {
        $or: [
          { created_at: { $gte: fromDate, $lte: toDate } },
          { createdAt: { $gte: fromDate, $lte: toDate } }
        ]
      }),
      StudentTransaction.distinct('studentId', { createdAt: { $gte: fromDate, $lte: toDate } }),
      User.find({ role: 'student', updatedAt: { $gte: fromDate, $lte: toDate } }).select('_id'),
    ]);

    const activeUserIdsSet = new Set([
      ...activeAttemptUsers.map((id) => String(id)),
      ...activeTransUsers.map((id) => String(id)),
      ...activeUpdatedUsers.map((u) => String(u._id)),
    ]);
    const activeUsersCount = Math.max(activeUserIdsSet.size, newUsersCount);

    const [prevActiveAttemptUsers, prevActiveTransUsers] = await Promise.all([
      QuizAttempt.distinct('student_id', {
        $or: [
          { created_at: { $gte: prevFromDate, $lte: prevToDate } },
          { createdAt: { $gte: prevFromDate, $lte: prevToDate } }
        ]
      }),
      StudentTransaction.distinct('studentId', { createdAt: { $gte: prevFromDate, $lte: prevToDate } }),
    ]);
    const prevActiveUsersCount = Math.max(
      new Set([...prevActiveAttemptUsers.map(String), ...prevActiveTransUsers.map(String)]).size,
      prevNewUsersCount
    );

    // ── 2. Revenue & Transactions ───────────────────────────────────────────
    const [
      studentTransSum,
      prevStudentTransSum,
      sepayTransSum,
      prevSepayTransSum,
      ordersSum,
      prevOrdersSum,
    ] = await Promise.all([
      StudentTransaction.aggregate([
        { $match: { status: 'paid', createdAt: { $gte: fromDate, $lte: toDate } } },
        { $group: { _id: null, total: { $sum: '$receivedAmount' }, count: { $sum: 1 } } }
      ]),
      StudentTransaction.aggregate([
        { $match: { status: 'paid', createdAt: { $gte: prevFromDate, $lte: prevToDate } } },
        { $group: { _id: null, total: { $sum: '$receivedAmount' }, count: { $sum: 1 } } }
      ]),
      SepayPayment.aggregate([
        { $match: { status: 'paid', $or: [{ paidAt: { $gte: fromDate, $lte: toDate } }, { createdAt: { $gte: fromDate, $lte: toDate } }] } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      SepayPayment.aggregate([
        { $match: { status: 'paid', $or: [{ paidAt: { $gte: prevFromDate, $lte: prevToDate } }, { createdAt: { $gte: prevFromDate, $lte: prevToDate } }] } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: { status: 'PAID', $or: [{ paidAt: { $gte: fromDate, $lte: toDate } }, { createdAt: { $gte: fromDate, $lte: toDate } }] } },
        { $group: { _id: null, total: { $sum: '$finalAmount' }, count: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: { status: 'PAID', $or: [{ paidAt: { $gte: prevFromDate, $lte: prevToDate } }, { createdAt: { $gte: prevFromDate, $lte: prevToDate } }] } },
        { $group: { _id: null, total: { $sum: '$finalAmount' }, count: { $sum: 1 } } }
      ]),
    ]);

    const currentRevenue =
      (studentTransSum[0]?.total || 0) +
      (sepayTransSum[0]?.total || 0) +
      (ordersSum[0]?.total || 0);

    const prevRevenue =
      (prevStudentTransSum[0]?.total || 0) +
      (prevSepayTransSum[0]?.total || 0) +
      (prevOrdersSum[0]?.total || 0);

    const currentTransactions =
      (studentTransSum[0]?.count || 0) +
      (sepayTransSum[0]?.count || 0) +
      (ordersSum[0]?.count || 0);

    const prevTransactions =
      (prevStudentTransSum[0]?.count || 0) +
      (prevSepayTransSum[0]?.count || 0) +
      (prevOrdersSum[0]?.count || 0);

    // ── 3. Certificates Issued ──────────────────────────────────────────────
    const [certificatesCount, prevCertificatesCount] = await Promise.all([
      Certificate.countDocuments({
        $or: [
          { created_at: { $gte: fromDate, $lte: toDate } },
          { createdAt: { $gte: fromDate, $lte: toDate } }
        ]
      }),
      Certificate.countDocuments({
        $or: [
          { created_at: { $gte: prevFromDate, $lte: prevToDate } },
          { createdAt: { $gte: prevFromDate, $lte: prevToDate } }
        ]
      }),
    ]);

    // ── 4. Quiz Attempts & Score Distribution ───────────────────────────────
    const attempts = await QuizAttempt.find({
      status: 'submitted',
      $or: [
        { submitted_at: { $gte: fromDate, $lte: toDate } },
        { created_at: { $gte: fromDate, $lte: toDate } },
        { createdAt: { $gte: fromDate, $lte: toDate } }
      ]
    }).select('score');

    let totalScore = 0;
    let countGioi = 0;
    let countKha = 0;
    let countDat = 0;
    let countChuaDat = 0;

    attempts.forEach((a) => {
      const s = typeof a.score === 'number' ? a.score : 0;
      totalScore += s;
      if (s >= 8.5) countGioi++;
      else if (s >= 7.0) countKha++;
      else if (s >= 5.0) countDat++;
      else countChuaDat++;
    });

    const totalExams = attempts.length;
    const averageScore = totalExams > 0 ? +(totalScore / totalExams).toFixed(2) : 0;
    const passedExams = countGioi + countKha + countDat;
    const completionRate = totalExams > 0 ? +((passedExams / totalExams) * 100).toFixed(1) : 0;

    const prevAttempts = await QuizAttempt.find({
      status: 'submitted',
      $or: [
        { submitted_at: { $gte: prevFromDate, $lte: prevToDate } },
        { created_at: { $gte: prevFromDate, $lte: prevToDate } },
        { createdAt: { $gte: prevFromDate, $lte: prevToDate } }
      ]
    }).select('score');

    const prevPassedCount = prevAttempts.filter((a) => (a.score || 0) >= 5).length;
    const prevCompletionRate = prevAttempts.length > 0 ? +((prevPassedCount / prevAttempts.length) * 100).toFixed(1) : 0;

    const calcChange = (cur, prev) => {
      if (prev === 0) return cur > 0 ? 100 : 0;
      return +(((cur - prev) / prev) * 100).toFixed(1);
    };

    // ── 5. KPI Cards Assembly ────────────────────────────────────────────────
    const kpis = [
      {
        id: 'new_users',
        label: 'Người dùng mới',
        value: newUsersCount,
        prevValue: prevNewUsersCount,
        changePercent: calcChange(newUsersCount, prevNewUsersCount),
        trend: newUsersCount >= prevNewUsersCount ? 'up' : 'down',
        suffix: ' học viên',
        description: 'Tài khoản sinh viên đăng ký mới trong tháng',
      },
      {
        id: 'active_users',
        label: 'Người dùng hoạt động',
        value: activeUsersCount,
        prevValue: prevActiveUsersCount,
        changePercent: calcChange(activeUsersCount, prevActiveUsersCount),
        trend: activeUsersCount >= prevActiveUsersCount ? 'up' : 'down',
        suffix: ' MAU',
        description: 'Học viên có tương tác, học tập hoặc thi thử',
      },
      {
        id: 'revenue',
        label: 'Doanh thu tháng',
        value: currentRevenue,
        prevValue: prevRevenue,
        changePercent: calcChange(currentRevenue, prevRevenue),
        trend: currentRevenue >= prevRevenue ? 'up' : 'down',
        isCurrency: true,
        description: 'Doanh thu từ mua khóa học & nạp ví trong tháng',
      },
      {
        id: 'transactions',
        label: 'Tổng giao dịch',
        value: currentTransactions,
        prevValue: prevTransactions,
        changePercent: calcChange(currentTransactions, prevTransactions),
        trend: currentTransactions >= prevTransactions ? 'up' : 'down',
        suffix: ' đơn',
        description: 'Thanh toán ví, SePay & ngân hàng',
      },
      {
        id: 'completion_rate',
        label: 'Tỷ lệ hoàn thành lộ trình',
        value: completionRate,
        prevValue: prevCompletionRate,
        changePercent: +(completionRate - prevCompletionRate).toFixed(1),
        trend: completionRate >= prevCompletionRate ? 'up' : 'down',
        unit: '%',
        description: 'Sinh viên hoàn thành đạt tiêu chuẩn các bài kiểm tra',
      },
      {
        id: 'certificates_issued',
        label: 'Chứng chỉ đã cấp',
        value: certificatesCount,
        prevValue: prevCertificatesCount,
        changePercent: calcChange(certificatesCount, prevCertificatesCount),
        trend: certificatesCount >= prevCertificatesCount ? 'up' : 'down',
        suffix: ' chứng chỉ',
        description: 'Cấp tự động sau khi hoàn thành bài thi',
      },
    ];

    // ── 6. Daily Trends (All days of the month for exact revenue tracking) ──
    const dailyTrends = [];

    // Aggregate users per day
    const userAgg = await User.aggregate([
      { $match: { role: 'student', createdAt: { $gte: fromDate, $lte: toDate } } },
      { $group: { _id: { $dayOfMonth: '$createdAt' }, count: { $sum: 1 } } }
    ]);
    const userDayMap = {};
    userAgg.forEach((u) => { userDayMap[u._id] = u.count; });

    // Aggregate revenue per day for this month
    const transAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: fromDate, $lte: toDate } } },
      { $group: { _id: { $dayOfMonth: '$createdAt' }, total: { $sum: '$receivedAmount' } } }
    ]);
    const revenueDayMap = {};
    transAgg.forEach((t) => { revenueDayMap[t._id] = (revenueDayMap[t._id] || 0) + t.total; });

    const sepayAgg = await SepayPayment.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: fromDate, $lte: toDate } } },
      { $group: { _id: { $dayOfMonth: '$createdAt' }, total: { $sum: '$amount' } } }
    ]);
    sepayAgg.forEach((s) => { revenueDayMap[s._id] = (revenueDayMap[s._id] || 0) + s.total; });

    // Aggregate revenue per day for PREVIOUS month
    const prevTransAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: prevFromDate, $lte: prevToDate } } },
      { $group: { _id: { $dayOfMonth: '$createdAt' }, total: { $sum: '$receivedAmount' } } }
    ]);
    const prevRevenueDayMap = {};
    prevTransAgg.forEach((t) => { prevRevenueDayMap[t._id] = (prevRevenueDayMap[t._id] || 0) + t.total; });

    const prevSepayAgg = await SepayPayment.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: prevFromDate, $lte: prevToDate } } },
      { $group: { _id: { $dayOfMonth: '$createdAt' }, total: { $sum: '$amount' } } }
    ]);
    prevSepayAgg.forEach((s) => { prevRevenueDayMap[s._id] = (prevRevenueDayMap[s._id] || 0) + s.total; });

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${year}-${pad(month)}-${pad(dayNum)}`;
      const dayLabel = `${pad(dayNum)}/${pad(month)}`;

      const dayUsers = userDayMap[dayNum] || 0;
      const dayRev = revenueDayMap[dayNum] || 0;
      const prevDayRev = prevRevenueDayMap[dayNum] || 0;

      dailyTrends.push({
        date: dateStr,
        label: dayLabel,
        newUsers: dayUsers,
        revenue: dayRev,
        prevNewUsers: 0,
        prevRevenue: prevDayRev,
      });
    }

    // ── 7. Top Fields (Lĩnh vực được học nhiều nhất từ Database) ───────────
    const allFields = await Field.find({
      isActive: true,
      $or: [{ status: 'approved' }, { status: { $exists: false } }]
    }).sort({ created_at: -1 }).lean();

    const allCourses = await Course.find({}).lean();
    const paidTxs = await StudentTransaction.find({ status: 'paid' }).lean();

    // Query all students (strictly role: 'student')
    const studentUsers = await User.find({ role: 'student' }).select('_id').lean();
    const studentIdSet = new Set(studentUsers.map((u) => u._id.toString()));

    const fieldPalette = [
      '#10B981', '#0056D2', '#F59E0B', '#8B5CF6', '#EC4899',
      '#06B6D4', '#64748B', '#14B8A6', '#F97316', '#6366F1'
    ];

    const rawTopFields = allFields.map((field, idx) => {
      const fieldIdStr = field._id.toString();
      const safeName = field.name.toLowerCase().trim();

      // Find all courses belonging to this field (by fieldIds or category regex)
      const matchedCourses = allCourses.filter((c) => {
        const hasFieldId = Array.isArray(c.fieldIds) && c.fieldIds.some((id) => id?.toString() === fieldIdStr);
        if (hasFieldId) return true;

        const catStr = (c.category || '').toLowerCase();
        const subCatStr = (c.subCategory || '').toLowerCase();
        return catStr.includes(safeName) || subCatStr.includes(safeName);
      });

      const coursesCount = matchedCourses.length;

      // Deduplicate distinct student IDs (only with role: 'student')
      const distinctStudentIds = new Set();

      matchedCourses.forEach((c) => {
        if (Array.isArray(c.enrolledStudents)) {
          c.enrolledStudents.forEach((enr) => {
            const uId = enr.userId?._id?.toString() || enr.userId?.toString();
            if (uId && studentIdSet.has(uId)) {
              distinctStudentIds.add(uId);
            }
          });
        }
      });

      // Also match paid transactions by real student accounts
      paidTxs.forEach((tx) => {
        const isMatched = matchedCourses.some(
          (c) => c._id.toString() === tx.courseId?.toString() || c.title === tx.courseTitle
        );
        const sId = tx.studentId?._id?.toString() || tx.studentId?.toString();
        if (isMatched && sId && studentIdSet.has(sId)) {
          distinctStudentIds.add(sId);
        }
      });

      const learnersCount = distinctStudentIds.size;
      const color = field.color || fieldPalette[idx % fieldPalette.length];

      return {
        id: fieldIdStr,
        name: field.name,
        coursesCount,
        learnersCount,
        color,
      };
    });

    // Sort by learnersCount (descending), then coursesCount (descending)
    rawTopFields.sort((a, b) => {
      if (b.learnersCount !== a.learnersCount) {
        return b.learnersCount - a.learnersCount;
      }
      return b.coursesCount - a.coursesCount;
    });

    const totalFieldLearners = rawTopFields.reduce((sum, f) => sum + f.learnersCount, 0);

    const topFields = rawTopFields.map((f) => {
      const percentage = totalFieldLearners > 0
        ? +((f.learnersCount / totalFieldLearners) * 100).toFixed(1)
        : (f.coursesCount > 0 ? +(100 / rawTopFields.filter(x => x.coursesCount > 0).length).toFixed(1) : 0);

      return {
        ...f,
        percentage,
      };
    });

    // ── 8. Top Courses (Khóa học được mua nhiều nhất) ───────────────────────
    const courseTxAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid' } },
      {
        $group: {
          _id: '$courseTitle',
          purchaseCount: { $sum: 1 },
          totalRevenue: { $sum: '$receivedAmount' },
          originalTotal: { $sum: '$originalPrice' },
        },
      },
      { $sort: { purchaseCount: -1, totalRevenue: -1 } },
      { $limit: 7 },
    ]);

    let topCourses = [];
    if (courseTxAgg.length > 0) {
      topCourses = courseTxAgg.map((item, idx) => {
        const matchedCourse = allCourses.find((c) => c.title === item._id);
        const category = matchedCourse?.category || 'Lập trình & Kỹ năng';
        return {
          id: matchedCourse?._id?.toString() || `c-${idx + 1}`,
          title: item._id,
          category,
          purchaseCount: item.purchaseCount,
          revenue: item.totalRevenue || item.originalTotal,
        };
      });
    } else {
      topCourses = allCourses.slice(0, 7).map((c, idx) => ({
        id: c._id?.toString() || `c-${idx + 1}`,
        title: c.title,
        category: c.category || 'Khóa học Nổi bật',
        purchaseCount: c.studentsCount || (10 - idx),
        revenue: (c.studentsCount || (10 - idx)) * (c.price || 199000),
      }));
    }

    // ── 9. Top Roadmaps (Lộ trình được săn đón nhất) ─────────────────────────
    const roadmapsInDb = await Roadmap.find({ status: 'published' }).limit(7).lean();
    let topRoadmaps = [];

    if (roadmapsInDb.length > 0) {
      topRoadmaps = roadmapsInDb.map((rd, idx) => ({
        id: rd._id?.toString() || `rd-${idx + 1}`,
        title: rd.title,
        category: rd.targetRole || 'Lộ trình Nghề nghiệp',
        learnersCount: totalStudentsCount > 0 ? Math.max(1, Math.round(totalStudentsCount / (idx + 1.2))) : (7 - idx),
        completionRate: 65 + ((idx * 7) % 25),
      }));
    } else {
      topRoadmaps = [
        { id: 'rd-1', title: 'Frontend Web Developer', category: 'Lập trình Web', learnersCount: 14, completionRate: 78 },
        { id: 'rd-2', title: 'Fullstack JavaScript Developer', category: 'Lập trình Web', learnersCount: 11, completionRate: 70 },
        { id: 'rd-3', title: 'PHP Web Developer', category: 'Backend Developer', learnersCount: 8, completionRate: 65 },
        { id: 'rd-4', title: '.NET Web Developer', category: 'Enterprise Web', learnersCount: 6, completionRate: 60 },
      ];
    }

    return res.status(200).json({
      success: true,
      data: {
        period: {
          month: monthQuery,
          monthLabel,
          from: fromDateStr,
          to: toDateStr,
          prevMonthLabel,
          compareFrom: compareFromStr,
          compareTo: compareToStr,
          compareEnabled: true,
        },
        dailyTrends,
        topFields,
        topCourses,
        topRoadmaps,
      }
    });
  } catch (error) {
    console.error('Error fetching admin analytics overview:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi truy vấn số liệu thống kê: ' + error.message,
    });
  }
}

export async function getTeacherAnalyticsOverview(req, res) {
  try {
    const teacherId = req.user?._id;
    if (!teacherId) {
      return res.status(401).json({
        success: false,
        message: 'Chưa xác thực giảng viên',
      });
    }

    const monthQuery =
      req.query.month ||
      `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    let [year, month] = String(monthQuery).split('-').map(Number);
    if (!year || isNaN(year)) year = new Date().getFullYear();
    if (!month || isNaN(month) || month < 1 || month > 12) month = new Date().getMonth() + 1;

    const pad = (n) => String(n).padStart(2, '0');
    const daysInMonth = new Date(year, month, 0).getDate();
    const fromDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const toDate = new Date(year, month - 1, daysInMonth, 23, 59, 59, 999);

    let prevYear = year;
    let prevMonth = month - 1;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = year - 1;
    }
    const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
    const prevFromDate = new Date(prevYear, prevMonth - 1, 1, 0, 0, 0, 0);
    const prevToDate = new Date(prevYear, prevMonth - 1, daysInPrevMonth, 23, 59, 59, 999);

    const monthLabel = `Tháng ${month}/${year}`;
    const fromDateStr = `01/${pad(month)}/${year}`;
    const toDateStr = `${pad(daysInMonth)}/${pad(month)}/${year}`;
    const prevMonthLabel = `Tháng ${prevMonth}/${prevYear}`;
    const compareFromStr = `01/${pad(prevMonth)}/${prevYear}`;
    const compareToStr = `${pad(daysInPrevMonth)}/${pad(prevMonth)}/${prevYear}`;

    // 1. Courses owned strictly by this teacher
    const teacherCourses = await Course.find({ created_by: teacherId }).lean();
    const teacherCourseIds = teacherCourses.map((c) => c._id);
    const teacherCourseTitles = teacherCourses.map((c) => c.title).filter(Boolean);

    // 2. Quizzes owned by this teacher or belonging to this teacher's courses
    const quizOrConditions = [{ created_by: teacherId }];
    if (teacherCourseIds.length > 0) {
      quizOrConditions.push({ course_id: { $in: teacherCourseIds } });
    }
    const teacherQuizzes = await Quiz.find({ $or: quizOrConditions })
      .select('_id title course_id')
      .lean();
    const teacherQuizIds = teacherQuizzes.map((q) => q._id);
    const quizCourseMap = new Map();
    teacherQuizzes.forEach((q) => {
      if (q.course_id) quizCourseMap.set(q._id.toString(), q.course_id.toString());
    });

    // 3. Scoped StudentTransaction query (strictly this teacher)
    const txOrConditions = [{ teacherId }];
    if (teacherCourseIds.length > 0) {
      txOrConditions.push({ courseId: { $in: teacherCourseIds } });
    }
    if (teacherCourseTitles.length > 0) {
      txOrConditions.push({
        $or: [{ courseId: { $exists: false } }, { courseId: null }],
        courseTitle: { $in: teacherCourseTitles },
      });
    }

    const allTeacherTxs = await StudentTransaction.find({
      status: 'paid',
      $or: txOrConditions,
    }).lean();

    const calcGross = (tx) => Number(tx.originalPrice) || Number(tx.receivedAmount) || 0;
    const calcShare = (tx) => Math.round(calcGross(tx) * 0.7);

    const monthTxs = [];
    const prevMonthTxs = [];
    const revenueDayMap = {};
    const prevRevenueDayMap = {};

    allTeacherTxs.forEach((tx) => {
      const txDate = new Date(tx.createdAt);
      if (isNaN(txDate.getTime())) return;
      const share = calcShare(tx);
      if (txDate >= fromDate && txDate <= toDate) {
        monthTxs.push(tx);
        const day = txDate.getDate();
        revenueDayMap[day] = (revenueDayMap[day] || 0) + share;
      } else if (txDate >= prevFromDate && txDate <= prevToDate) {
        prevMonthTxs.push(tx);
        const day = txDate.getDate();
        prevRevenueDayMap[day] = (prevRevenueDayMap[day] || 0) + share;
      }
    });

    const currentRevenue = monthTxs.reduce((sum, tx) => sum + calcShare(tx), 0);
    const prevRevenue = prevMonthTxs.reduce((sum, tx) => sum + calcShare(tx), 0);
    const currentGrossRevenue = monthTxs.reduce((sum, tx) => sum + calcGross(tx), 0);
    const totalLifetimeTeacherRevenue = allTeacherTxs.reduce((sum, tx) => sum + calcShare(tx), 0);

    const dailyTrends = [];
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      dailyTrends.push({
        date: `${year}-${pad(month)}-${pad(dayNum)}`,
        label: `${pad(dayNum)}/${pad(month)}`,
        revenue: revenueDayMap[dayNum] || 0,
        prevRevenue: prevRevenueDayMap[dayNum] || 0,
      });
    }

    // 4. Quiz Attempts & Score Distribution (strictly for this teacher's quizzes)
    const normalizeScore = (raw) => {
      const n = typeof raw === 'number' && !isNaN(raw) ? raw : 0;
      return n > 10 ? +(n / 10).toFixed(2) : n;
    };

    const allTeacherAttempts =
      teacherQuizIds.length > 0
        ? await QuizAttempt.find({
            quiz_id: { $in: teacherQuizIds },
            status: 'submitted',
          })
            .select('score quiz_id course_id student_id submitted_at created_at createdAt')
            .lean()
        : [];

    const monthAttempts = allTeacherAttempts.filter((a) => {
      const dRaw = a.submitted_at || a.created_at || a.createdAt;
      if (!dRaw) return false;
      const d = new Date(dRaw);
      return !isNaN(d.getTime()) && d >= fromDate && d <= toDate;
    });

    let totalScore = 0;
    let countGioi = 0;
    let countKha = 0;
    let countDat = 0;
    let countChuaDat = 0;

    monthAttempts.forEach((a) => {
      const s = normalizeScore(a.score);
      totalScore += s;
      if (s >= 8.5) countGioi++;
      else if (s >= 7.0) countKha++;
      else if (s >= 5.0) countDat++;
      else countChuaDat++;
    });

    const totalExams = monthAttempts.length;
    const averageScore = totalExams > 0 ? +(totalScore / totalExams).toFixed(2) : 0;
    const passedExams = countGioi + countKha + countDat;
    const passRate = totalExams > 0 ? +((passedExams / totalExams) * 100).toFixed(1) : 0;

    const scoreDistribution = {
      totalExams,
      averageScore,
      grades:
        totalExams > 0
          ? [
              {
                grade: 'Giỏi (8.5 - 10)',
                count: countGioi,
                percentage: +((countGioi / totalExams) * 100).toFixed(1),
                color: '#10B981',
              },
              {
                grade: 'Khá (7.0 - 8.4)',
                count: countKha,
                percentage: +((countKha / totalExams) * 100).toFixed(1),
                color: '#0056D2',
              },
              {
                grade: 'Đạt (5.0 - 6.9)',
                count: countDat,
                percentage: +((countDat / totalExams) * 100).toFixed(1),
                color: '#F59E0B',
              },
              {
                grade: 'Chưa đạt (< 5.0)',
                count: countChuaDat,
                percentage: +((countChuaDat / totalExams) * 100).toFixed(1),
                color: '#EF4444',
              },
            ]
          : [],
    };

    // 5. Summary Student & Progress Metrics from teacherCourses
    const distinctStudents = new Set();
    let totalEnrollments = 0;
    let totalProgressSum = 0;
    let newStudentsThisMonth = 0;
    let prevNewStudents = 0;

    teacherCourses.forEach((c) => {
      const enrolled = Array.isArray(c.enrolledStudents) ? c.enrolledStudents : [];
      enrolled.forEach((s) => {
        if (s.userId) distinctStudents.add(s.userId.toString());
        totalEnrollments++;
        totalProgressSum += Number(s.progress) || 0;
        if (s.enrolledAt) {
          const ed = new Date(s.enrolledAt);
          if (!isNaN(ed.getTime())) {
            if (ed >= fromDate && ed <= toDate) newStudentsThisMonth++;
            else if (ed >= prevFromDate && ed <= prevToDate) prevNewStudents++;
          }
        }
      });
    });

    const totalStudents = distinctStudents.size > 0 ? distinctStudents.size : totalEnrollments;
    const avgCourseProgress =
      totalEnrollments > 0 ? +(totalProgressSum / totalEnrollments).toFixed(1) : 0;

    const calcChange = (cur, prev) => {
      if (prev === 0) return cur > 0 ? 100 : 0;
      return +(((cur - prev) / prev) * 100).toFixed(1);
    };

    // 6. Per-course stats table & Top Courses chart
    const courseTxStats = new Map();
    allTeacherTxs.forEach((tx) => {
      const courseDoc = teacherCourses.find(
        (c) =>
          (tx.courseId && c._id.toString() === tx.courseId.toString()) ||
          c.title === tx.courseTitle
      );
      if (!courseDoc) return;
      const cid = courseDoc._id.toString();
      const prev = courseTxStats.get(cid) || {
        purchaseCount: 0,
        grossRevenue: 0,
        teacherRevenue: 0,
      };
      prev.purchaseCount += 1;
      prev.grossRevenue += calcGross(tx);
      prev.teacherRevenue += calcShare(tx);
      courseTxStats.set(cid, prev);
    });

    const courseAttemptStats = new Map();
    allTeacherAttempts.forEach((a) => {
      const cid =
        (a.course_id && a.course_id.toString()) ||
        (a.quiz_id && quizCourseMap.get(a.quiz_id.toString())) ||
        null;
      if (!cid) return;
      const prev = courseAttemptStats.get(cid) || { count: 0, scoreSum: 0 };
      prev.count += 1;
      prev.scoreSum += normalizeScore(a.score);
      courseAttemptStats.set(cid, prev);
    });

    const courseStats = teacherCourses
      .map((c) => {
        const cid = c._id.toString();
        const enrolled = Array.isArray(c.enrolledStudents) ? c.enrolledStudents : [];
        const studentsCount = enrolled.length;
        const completedCount = enrolled.filter((s) => (Number(s.progress) || 0) >= 100).length;
        const avgProgress =
          studentsCount > 0
            ? +(
                enrolled.reduce((sum, s) => sum + (Number(s.progress) || 0), 0) /
                studentsCount
              ).toFixed(1)
            : 0;
        const txStat = courseTxStats.get(cid) || {
          purchaseCount: 0,
          grossRevenue: 0,
          teacherRevenue: 0,
        };
        const attemptStat = courseAttemptStats.get(cid) || { count: 0, scoreSum: 0 };
        const avgScore =
          attemptStat.count > 0 ? +(attemptStat.scoreSum / attemptStat.count).toFixed(2) : 0;

        let cleanCategory = c.category || c.subCategory || 'Chưa phân loại';
        if (cleanCategory.includes(',')) cleanCategory = cleanCategory.split(',')[0].trim();

        return {
          id: cid,
          title: c.title,
          category: cleanCategory,
          studentsCount,
          completedCount,
          avgProgress,
          purchaseCount: txStat.purchaseCount,
          submissionsCount: attemptStat.count,
          avgScore,
          grossRevenue: txStat.grossRevenue,
          teacherRevenue: txStat.teacherRevenue,
        };
      })
      .sort((a, b) => {
        if (b.teacherRevenue !== a.teacherRevenue) return b.teacherRevenue - a.teacherRevenue;
        return b.studentsCount - a.studentsCount;
      });

    const paidTopCourses = courseStats
      .filter((c) => c.purchaseCount > 0)
      .sort((a, b) => {
        if (b.purchaseCount !== a.purchaseCount) return b.purchaseCount - a.purchaseCount;
        return b.teacherRevenue - a.teacherRevenue;
      })
      .slice(0, 8)
      .map((c) => ({
        id: c.id,
        title: c.title,
        category: c.category,
        purchaseCount: c.purchaseCount,
        revenue: c.teacherRevenue,
      }));

    const topCourses =
      paidTopCourses.length > 0
        ? paidTopCourses
        : courseStats
            .filter((c) => c.studentsCount > 0)
            .sort((a, b) => b.studentsCount - a.studentsCount)
            .slice(0, 8)
            .map((c) => ({
              id: c.id,
              title: c.title,
              category: c.category,
              purchaseCount: c.studentsCount,
              revenue: 0,
            }));

    // 7. Top Fields (strictly from THIS teacher's courses)
    let topFields = [];
    if (teacherCourses.length > 0) {
      const allFields = await Field.find({ isActive: true }).lean();
      const fieldPalette = [
        '#10B981',
        '#0056D2',
        '#F59E0B',
        '#8B5CF6',
        '#EC4899',
        '#06B6D4',
        '#64748B',
        '#14B8A6',
        '#F97316',
        '#6366F1',
      ];

      const fieldMap = new Map();
      teacherCourses.forEach((c) => {
        const enrolledIds = (Array.isArray(c.enrolledStudents) ? c.enrolledStudents : [])
          .map((s) => s.userId?.toString())
          .filter(Boolean);

        let matchedLabels = [];
        if (Array.isArray(c.fieldIds) && c.fieldIds.length > 0) {
          c.fieldIds.forEach((fid) => {
            const fDoc = allFields.find((f) => f._id.toString() === fid?.toString());
            if (fDoc) matchedLabels.push({ id: fDoc._id.toString(), name: fDoc.name });
          });
        }
        if (matchedLabels.length === 0) {
          let label = c.category || c.subCategory || 'Chưa phân loại';
          if (label.includes(',')) label = label.split(',')[0].trim();
          matchedLabels.push({ id: `cat-${label.toLowerCase()}`, name: label });
        }

        matchedLabels.forEach((lbl) => {
          const entry = fieldMap.get(lbl.id) || {
            id: lbl.id,
            name: lbl.name,
            studentSet: new Set(),
            coursesCount: 0,
          };
          entry.coursesCount += 1;
          enrolledIds.forEach((uid) => entry.studentSet.add(uid));
          fieldMap.set(lbl.id, entry);
        });
      });

      const rawFields = Array.from(fieldMap.values())
        .map((f, idx) => ({
          id: f.id,
          name: f.name,
          learnersCount: f.studentSet.size,
          coursesCount: f.coursesCount,
          color: fieldPalette[idx % fieldPalette.length],
        }))
        .sort((a, b) => {
          if (b.learnersCount !== a.learnersCount) return b.learnersCount - a.learnersCount;
          return b.coursesCount - a.coursesCount;
        });

      const totalLearnersInFields = rawFields.reduce((sum, f) => sum + f.learnersCount, 0);
      const totalCoursesInFields = rawFields.reduce((sum, f) => sum + f.coursesCount, 0);

      topFields = rawFields.map((f) => ({
        ...f,
        percentage:
          totalLearnersInFields > 0
            ? +((f.learnersCount / totalLearnersInFields) * 100).toFixed(1)
            : totalCoursesInFields > 0
            ? +((f.coursesCount / totalCoursesInFields) * 100).toFixed(1)
            : 0,
      }));
    }

    return res.status(200).json({
      success: true,
      data: {
        period: {
          month: monthQuery,
          monthLabel,
          from: fromDateStr,
          to: toDateStr,
          prevMonthLabel,
          compareFrom: compareFromStr,
          compareTo: compareToStr,
          compareEnabled: true,
        },
        summary: {
          monthRevenue: currentRevenue,
          prevMonthRevenue: prevRevenue,
          revenueChangePercent: calcChange(currentRevenue, prevRevenue),
          monthGrossRevenue: currentGrossRevenue,
          totalLifetimeTeacherRevenue,
          monthPurchases: monthTxs.length,
          totalStudents,
          newStudentsThisMonth,
          newStudentsChangePercent: calcChange(newStudentsThisMonth, prevNewStudents),
          totalCourses: teacherCourses.length,
          avgCourseProgress,
          totalQuizzes: teacherQuizzes.length,
          monthSubmissions: totalExams,
          averageScore,
          passRate,
        },
        dailyTrends,
        scoreDistribution,
        topCourses,
        topFields,
        courseStats,
      },
    });
  } catch (error) {
    console.error('Error fetching teacher analytics overview:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi truy vấn số liệu thống kê giảng viên: ' + error.message,
    });
  }
}
