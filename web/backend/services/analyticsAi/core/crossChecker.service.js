import StudentTransaction from '../../../models/wallet/studentTransaction.model.js';
import User from '../../../models/user/user.model.js';
import { Course, Field, Subject } from '../../../models/course/index.model.js';
import { Quiz, QuizAttempt } from '../../../models/quiz/index.model.js';
import ExamEvent from '../../../models/quiz/examEvent.model.js';
import Roadmap from '../../../models/roadmap/roadmap.model.js';
import IssuedCertificate from '../../../models/certificate/issuedCertificate.model.js';
import Coupon from '../../../models/coupon/coupon.model.js';
import Voucher from '../../../models/coupon/voucher.model.js';
import TeacherWithdrawal from '../../../models/wallet/teacherWithdrawal.model.js';

const MODEL_MAP = {
  student_transactions: StudentTransaction,
  users: User,
  courses: Course,
  fields: Field,
  subjects: Subject,
  quiz_attempts: QuizAttempt,
  quizzes: Quiz,
  roadmaps: Roadmap,
  issued_certificates: IssuedCertificate,
  coupons: Coupon,
  vouchers: Voucher,
  teacher_withdrawals: TeacherWithdrawal,
  exam_events: ExamEvent,
};

/**
 * Deterministic Math Cross-Checker
 * Performs independent, direct verification against MongoDB Atlas.
 * Computes authoritative ground truth metrics using pure JavaScript & deterministic Mongoose queries.
 */
export class MathCrossChecker {
  static formatVND(amount) {
    if (typeof amount !== 'number' || isNaN(amount)) return '0 ₫';
    return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} ₫`;
  }

  static formatPercentage(rate) {
    if (rate === 'new' || rate === 'new_revenue' || rate === null) {
      return 'Doanh thu mới phát sinh';
    }
    if (typeof rate !== 'number' || isNaN(rate)) return '0.0%';
    const sign = rate > 0 ? '+' : '';
    return `${sign}${rate.toFixed(1)}%`;
  }

  static calculateGrowthRate(current, previous) {
    if (!previous || previous === 0) {
      // Khi kỳ trước = 0, nếu kỳ này > 0 thì là doanh thu mới phát sinh, không hiển thị +100% không xác định
      if (current > 0) {
        return 'new';
      }
      return 0.0;
    }
    return +(((current - previous) / Math.abs(previous)) * 100).toFixed(2);
  }

  static parseValidDate(val) {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }

  /**
   * Independently compute authoritative Ground Truth directly from MongoDB
   * for the given collection and time range.
   */
  static async computeGroundTruth({ collection = 'student_transactions', timeRange = {} }) {
    const currentPeriod = timeRange?.currentPeriod || (timeRange?.from || timeRange?.to ? timeRange : null);
    const comparePeriod = timeRange?.comparePeriod || timeRange?.previousPeriod;

    const fromDate = this.parseValidDate(currentPeriod?.from);
    const toDate = this.parseValidDate(currentPeriod?.to);

    if (collection === 'student_transactions') {
      const matchCurrent = { status: 'paid' };
      if (fromDate || toDate) {
        matchCurrent.createdAt = {};
        if (fromDate) matchCurrent.createdAt.$gte = fromDate;
        if (toDate) matchCurrent.createdAt.$lte = toDate;
      }

      // 1. Current Period Metrics
      const currentAgg = await StudentTransaction.aggregate([
        { $match: matchCurrent },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$receivedAmount' },
            totalOriginalPrice: { $sum: '$originalPrice' },
            totalDiscountAmount: { $sum: '$discountAmount' },
            transactionCount: { $sum: 1 },
          }
        }
      ]);

      const currentStats = currentAgg[0] || {
        totalRevenue: 0,
        totalOriginalPrice: 0,
        totalDiscountAmount: 0,
        transactionCount: 0,
      };

      // 2. Course Breakdown for Current Period
      const courseAgg = await StudentTransaction.aggregate([
        { $match: matchCurrent },
        {
          $group: {
            _id: '$courseTitle',
            revenue: { $sum: '$receivedAmount' },
            count: { $sum: 1 },
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 }
      ]);

      const byCourse = courseAgg.map((c) => ({
        courseTitle: c._id || 'Khác',
        revenue: c.revenue,
        count: c.count,
        percentage: currentStats.totalRevenue > 0 ? +((c.revenue / currentStats.totalRevenue) * 100).toFixed(1) : 0,
        formattedRevenue: this.formatVND(c.revenue),
      }));

      // 3. Compare Period Metrics (if requested)
      let compareStats = null;
      let growthRate = null;
      const compFrom = this.parseValidDate(comparePeriod?.from);
      const compTo = this.parseValidDate(comparePeriod?.to);
      if (compFrom && compTo) {
        const compAgg = await StudentTransaction.aggregate([
          {
            $match: {
              status: 'paid',
              createdAt: { $gte: compFrom, $lte: compTo }
            }
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: '$receivedAmount' },
              transactionCount: { $sum: 1 }
            }
          }
        ]);

        compareStats = compAgg[0] || { totalRevenue: 0, transactionCount: 0 };
        growthRate = this.calculateGrowthRate(currentStats.totalRevenue, compareStats.totalRevenue);
      }

      const aov = currentStats.transactionCount > 0
        ? Math.round(currentStats.totalRevenue / currentStats.transactionCount)
        : 0;

      return {
        collection: 'student_transactions',
        isGroundTruth: true,
        totalRevenue: currentStats.totalRevenue,
        formattedTotalRevenue: this.formatVND(currentStats.totalRevenue),
        totalOriginalPrice: currentStats.totalOriginalPrice,
        totalDiscountAmount: currentStats.totalDiscountAmount,
        totalTransactions: currentStats.transactionCount,
        averageOrderValue: aov,
        formattedAOV: this.formatVND(aov),
        byCourse,
        comparePeriod: compareStats ? {
          ...compareStats,
          formattedTotalRevenue: this.formatVND(compareStats.totalRevenue),
          growthRate,
          formattedGrowthRate: this.formatPercentage(growthRate),
        } : null,
      };
    }

    // 4. Ground Truth for 'users'
    if (collection === 'users') {
      const match = {};
      if (fromDate || toDate) {
        match.createdAt = {};
        if (fromDate) match.createdAt.$gte = fromDate;
        if (toDate) match.createdAt.$lte = toDate;
      }

      let totalStudents = await User.countDocuments({ ...match, role: 'student' });
      let totalTeachers = await User.countDocuments({ ...match, role: 'teacher' });
      let totalAdmins = await User.countDocuments({ ...match, role: 'admin' });
      let totalUsers = await User.countDocuments(match);

      // Fallback to all-time totals if timeRange filter yielded 0 (e.g. ResearchAgent defaulted to current month)
      if (totalUsers === 0 && (fromDate || toDate)) {
        totalStudents = await User.countDocuments({ role: 'student' });
        totalTeachers = await User.countDocuments({ role: 'teacher' });
        totalAdmins = await User.countDocuments({ role: 'admin' });
        totalUsers = await User.countDocuments({});
      }

      return {
        collection: 'users',
        isGroundTruth: true,
        totalStudents,
        totalTeachers,
        totalAdmins,
        totalCount: totalUsers,
        formattedTotalStudents: `${new Intl.NumberFormat('vi-VN').format(totalStudents)} học viên`,
      };
    }

    // 5. Ground Truth for 'courses'
    if (collection === 'courses') {
      const match = {};
      if (fromDate || toDate) {
        match.createdAt = {};
        if (fromDate) match.createdAt.$gte = fromDate;
        if (toDate) match.createdAt.$lte = toDate;
      }

      let totalCourses = await Course.countDocuments(match);
      let courseMatch = match;
      if (totalCourses === 0 && (fromDate || toDate)) {
        courseMatch = {};
        totalCourses = await Course.countDocuments({});
      }

      const topByStudents = await Course.aggregate([
        { $match: courseMatch },
        {
          $project: {
            title: 1,
            studentCount: {
              $cond: {
                if: { $isArray: '$enrolledStudents' },
                then: { $size: '$enrolledStudents' },
                else: { $ifNull: ['$studentsCount', 0] },
              },
            },
          },
        },
        { $sort: { studentCount: -1 } },
        { $limit: 10 },
      ]);

      return {
        collection: 'courses',
        isGroundTruth: true,
        totalCourses,
        totalCount: totalCourses,
        topCoursesByStudents: topByStudents.map((c) => ({
          courseTitle: c.title,
          studentCount: c.studentCount || 0,
        })),
      };
    }

    // 6. Ground Truth for 'roadmaps' (joins steps -> courses, paid transactions, issued certificates)
    if (collection === 'roadmaps') {
      const dateMatch = {};
      if (fromDate || toDate) {
        dateMatch.createdAt = {};
        if (fromDate) dateMatch.createdAt.$gte = fromDate;
        if (toDate) dateMatch.createdAt.$lte = toDate;
      }

      let roadmaps = (fromDate || toDate) ? await Roadmap.find(dateMatch).lean() : await Roadmap.find({}).lean();
      if (roadmaps.length === 0 && (fromDate || toDate)) {
        roadmaps = await Roadmap.find({}).lean();
      }

      const [allCourses, paidTxs, roadmapCerts] = await Promise.all([
        Course.find({}).select('_id title enrolledStudents studentsCount').lean(),
        StudentTransaction.find({ status: 'paid' }).select('courseId courseTitle studentId receivedAmount').lean(),
        IssuedCertificate.find({ cert_type: 'roadmap', is_revoked: { $ne: true } }).select('reference_id reference_title').lean(),
      ]);

      const courseById = new Map();
      const courseByTitle = new Map();
      for (const c of allCourses) {
        courseById.set(c._id.toString(), c);
        if (c.title) courseByTitle.set(c.title.trim().toLowerCase(), c);
      }

      const byRoadmap = roadmaps.map((rd) => {
        const rdIdStr = rd._id.toString();
        const rdTitleNorm = (rd.title || '').trim().toLowerCase();
        const steps = Array.isArray(rd.steps) ? rd.steps : [];

        const matchedCourseIds = new Set();
        const matchedCourseTitles = new Set();
        const learnerIds = new Set();
        let enrollmentsCount = 0;
        let fallbackStudentsSum = 0;

        for (const step of steps) {
          const stepCourseId = step.courseId ? String(step.courseId).trim() : '';
          const stepCourseTitle = step.courseTitle ? String(step.courseTitle).trim().toLowerCase() : '';
          const matchedCourse = courseById.get(stepCourseId) || courseByTitle.get(stepCourseTitle);

          if (stepCourseId) matchedCourseIds.add(stepCourseId);
          if (stepCourseTitle) matchedCourseTitles.add(stepCourseTitle);

          if (matchedCourse) {
            matchedCourseIds.add(matchedCourse._id.toString());
            if (matchedCourse.title) matchedCourseTitles.add(matchedCourse.title.trim().toLowerCase());

            if (Array.isArray(matchedCourse.enrolledStudents) && matchedCourse.enrolledStudents.length > 0) {
              enrollmentsCount += matchedCourse.enrolledStudents.length;
              for (const enr of matchedCourse.enrolledStudents) {
                const uid = enr?.userId?._id?.toString() || enr?.userId?.toString();
                if (uid) learnerIds.add(uid);
              }
            } else if (typeof matchedCourse.studentsCount === 'number' && matchedCourse.studentsCount > 0) {
              fallbackStudentsSum += matchedCourse.studentsCount;
            }
          }
        }

        let revenue = 0;
        let paidOrders = 0;
        for (const tx of paidTxs) {
          const txCourseId = tx.courseId ? tx.courseId.toString() : '';
          const txTitleNorm = (tx.courseTitle || '').trim().toLowerCase();
          if (matchedCourseIds.has(txCourseId) || (txTitleNorm && matchedCourseTitles.has(txTitleNorm))) {
            revenue += Number(tx.receivedAmount) || 0;
            paidOrders += 1;
            const sid = tx.studentId?._id?.toString() || tx.studentId?.toString();
            if (sid) learnerIds.add(sid);
          }
        }

        const certificatesIssued = roadmapCerts.filter(
          (cert) =>
            String(cert.reference_id || '') === rdIdStr ||
            (cert.reference_title || '').trim().toLowerCase() === rdTitleNorm
        ).length;

        const learnersCount = learnerIds.size > 0 ? learnerIds.size : fallbackStudentsSum;

        return {
          roadmapTitle: rd.title || 'Lộ trình chưa đặt tên',
          targetRole: rd.targetRole || '',
          status: rd.status || 'published',
          stepsCount: steps.length,
          learnersCount,
          enrollmentsCount: Math.max(enrollmentsCount, learnersCount),
          paidOrders,
          revenue,
          formattedRevenue: this.formatVND(revenue),
          certificatesIssued,
        };
      }).sort((a, b) => {
        if (b.learnersCount !== a.learnersCount) return b.learnersCount - a.learnersCount;
        if (b.revenue !== a.revenue) return b.revenue - a.revenue;
        return b.stepsCount - a.stepsCount;
      });

      return {
        collection: 'roadmaps',
        isGroundTruth: true,
        totalRoadmaps: roadmaps.length,
        publishedRoadmaps: roadmaps.filter((r) => r.status === 'published').length,
        totalCount: roadmaps.length,
        byRoadmap,
      };
    }

    // 7. Ground Truth for 'fields'
    if (collection === 'fields') {
      const [allFields, allCourses, paidTxs, students] = await Promise.all([
        Field.find({ isActive: { $ne: false } }).lean(),
        Course.find({}).select('_id title category subCategory fieldIds enrolledStudents').lean(),
        StudentTransaction.find({ status: 'paid' }).select('courseId courseTitle studentId receivedAmount').lean(),
        User.find({ role: 'student' }).select('_id').lean(),
      ]);

      const studentIdSet = new Set(students.map((u) => u._id.toString()));

      const byField = allFields.map((field) => {
        const fid = field._id.toString();
        const nameLower = (field.name || '').trim().toLowerCase();

        const matchedCourses = allCourses.filter((c) => {
          if (Array.isArray(c.fieldIds) && c.fieldIds.some((id) => id?.toString() === fid)) return true;
          const cat = (c.category || '').toLowerCase();
          const sub = (c.subCategory || '').toLowerCase();
          return nameLower && (cat.includes(nameLower) || sub.includes(nameLower));
        });

        const matchedCourseIds = new Set(matchedCourses.map((c) => c._id.toString()));
        const matchedCourseTitles = new Set(matchedCourses.map((c) => (c.title || '').trim().toLowerCase()));
        const learnerIds = new Set();

        for (const c of matchedCourses) {
          if (Array.isArray(c.enrolledStudents)) {
            for (const enr of c.enrolledStudents) {
              const uid = enr?.userId?._id?.toString() || enr?.userId?.toString();
              if (uid && studentIdSet.has(uid)) learnerIds.add(uid);
            }
          }
        }

        let revenue = 0;
        for (const tx of paidTxs) {
          const cid = tx.courseId?.toString() || '';
          const titleNorm = (tx.courseTitle || '').trim().toLowerCase();
          if (matchedCourseIds.has(cid) || (titleNorm && matchedCourseTitles.has(titleNorm))) {
            revenue += Number(tx.receivedAmount) || 0;
            const sid = tx.studentId?.toString();
            if (sid && studentIdSet.has(sid)) learnerIds.add(sid);
          }
        }

        return {
          fieldName: field.name,
          coursesCount: matchedCourses.length,
          learnersCount: learnerIds.size,
          revenue,
          formattedRevenue: this.formatVND(revenue),
        };
      }).sort((a, b) => {
        if (b.learnersCount !== a.learnersCount) return b.learnersCount - a.learnersCount;
        return b.revenue - a.revenue;
      });

      return {
        collection: 'fields',
        isGroundTruth: true,
        totalFields: allFields.length,
        totalCount: allFields.length,
        byField,
      };
    }

    // 8. Ground Truth for 'quiz_attempts'
    if (collection === 'quiz_attempts') {
      const attemptMatch = { status: 'submitted' };
      if (fromDate || toDate) {
        const range = {};
        if (fromDate) range.$gte = fromDate;
        if (toDate) range.$lte = toDate;
        attemptMatch.$or = [{ submitted_at: range }, { created_at: range }, { createdAt: range }];
      }

      let attempts = await QuizAttempt.find(attemptMatch).select('score').lean();
      if (attempts.length === 0 && (fromDate || toDate)) {
        attempts = await QuizAttempt.find({ status: 'submitted' }).select('score').lean();
      }

      let scoreSum = 0;
      let gioi = 0;
      let kha = 0;
      let dat = 0;
      let chuaDat = 0;

      for (const a of attempts) {
        const raw = typeof a.score === 'number' && !isNaN(a.score) ? a.score : 0;
        const s = raw > 10 ? +(raw / 10).toFixed(2) : raw;
        scoreSum += s;
        if (s >= 8.5) gioi++;
        else if (s >= 7.0) kha++;
        else if (s >= 5.0) dat++;
        else chuaDat++;
      }

      const totalAttempts = attempts.length;
      const averageScore = totalAttempts > 0 ? +(scoreSum / totalAttempts).toFixed(2) : 0;
      const passRate = totalAttempts > 0 ? +(((gioi + kha + dat) / totalAttempts) * 100).toFixed(1) : 0;

      return {
        collection: 'quiz_attempts',
        isGroundTruth: true,
        totalAttempts,
        totalCount: totalAttempts,
        averageScore,
        passRate,
        byGrade: [
          { grade: 'Giỏi (8.5 - 10)', count: gioi },
          { grade: 'Khá (7.0 - 8.4)', count: kha },
          { grade: 'Đạt (5.0 - 6.9)', count: dat },
          { grade: 'Chưa đạt (< 5.0)', count: chuaDat },
        ],
      };
    }

    // 9. Ground Truth for 'issued_certificates'
    if (collection === 'issued_certificates') {
      const certs = await IssuedCertificate.find({ is_revoked: { $ne: true } })
        .select('cert_type reference_title')
        .lean();

      const byTitleMap = new Map();
      let courseCertificates = 0;
      let roadmapCertificates = 0;
      for (const cert of certs) {
        if (cert.cert_type === 'roadmap') roadmapCertificates++;
        else courseCertificates++;
        const key = cert.reference_title || 'Khác';
        byTitleMap.set(key, (byTitleMap.get(key) || 0) + 1);
      }

      const byTitle = Array.from(byTitleMap.entries())
        .map(([title, count]) => ({ title, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return {
        collection: 'issued_certificates',
        isGroundTruth: true,
        totalCertificates: certs.length,
        courseCertificates,
        roadmapCertificates,
        totalCount: certs.length,
        byTitle,
      };
    }

    // 10. Ground Truth for 'coupons'
    if (collection === 'coupons') {
      const coupons = await Coupon.find({}).lean();
      const byCoupon = coupons
        .map((c) => ({
          code: c.code,
          title: c.title,
          usedCount: c.used_count || 0,
          usageLimit: c.usage_limit || 0,
          status: c.status,
        }))
        .sort((a, b) => b.usedCount - a.usedCount)
        .slice(0, 10);

      return {
        collection: 'coupons',
        isGroundTruth: true,
        totalCoupons: coupons.length,
        activeCoupons: coupons.filter((c) => c.status === 'active').length,
        totalUsed: coupons.reduce((s, c) => s + (c.used_count || 0), 0),
        totalCount: coupons.length,
        byCoupon,
      };
    }

    // 11. Ground Truth for 'vouchers'
    if (collection === 'vouchers') {
      const vouchers = await Voucher.find({}).lean();
      const byVoucher = vouchers
        .map((v) => ({
          name: v.name,
          coin: v.coin || 0,
          redeemed: v.redeemed || 0,
          status: v.status,
        }))
        .sort((a, b) => b.redeemed - a.redeemed)
        .slice(0, 10);

      return {
        collection: 'vouchers',
        isGroundTruth: true,
        totalVouchers: vouchers.length,
        activeVouchers: vouchers.filter((v) => v.status === 'active').length,
        totalRedeemed: vouchers.reduce((s, v) => s + (v.redeemed || 0), 0),
        totalCount: vouchers.length,
        byVoucher,
      };
    }

    // 12. Ground Truth for 'teacher_withdrawals'
    if (collection === 'teacher_withdrawals') {
      const withdrawals = await TeacherWithdrawal.find({}).select('teacherName amount status').lean();
      const totalAmount = withdrawals.reduce((s, w) => s + (Number(w.amount) || 0), 0);
      const paidAmount = withdrawals.filter((w) => w.status === 'paid').reduce((s, w) => s + (Number(w.amount) || 0), 0);
      const pendingAmount = withdrawals.filter((w) => w.status === 'pending').reduce((s, w) => s + (Number(w.amount) || 0), 0);

      const teacherMap = new Map();
      for (const w of withdrawals) {
        const name = w.teacherName || 'Giảng viên';
        const cur = teacherMap.get(name) || { teacherName: name, amount: 0, count: 0 };
        cur.amount += Number(w.amount) || 0;
        cur.count += 1;
        teacherMap.set(name, cur);
      }

      const byTeacher = Array.from(teacherMap.values())
        .map((t) => ({ ...t, formattedAmount: this.formatVND(t.amount) }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10);

      return {
        collection: 'teacher_withdrawals',
        isGroundTruth: true,
        totalWithdrawals: withdrawals.length,
        totalCount: withdrawals.length,
        totalAmount,
        formattedTotalAmount: this.formatVND(totalAmount),
        paidAmount,
        formattedPaidAmount: this.formatVND(paidAmount),
        pendingAmount,
        formattedPendingAmount: this.formatVND(pendingAmount),
        byTeacher,
      };
    }

    // 13. Ground Truth for 'exam_events'
    if (collection === 'exam_events') {
      const events = await ExamEvent.find({ deleted_at: null }).select('name status period type').lean();
      const statusMap = new Map();
      for (const e of events) {
        const st = e.status || 'upcoming';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
      const byStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));

      return {
        collection: 'exam_events',
        isGroundTruth: true,
        totalEvents: events.length,
        totalCount: events.length,
        byStatus,
      };
    }

    // Default fallback for other collections
    const TargetModel = MODEL_MAP[collection];
    if (TargetModel) {
      const match = {};
      if (fromDate || toDate) {
        match.createdAt = {};
        if (fromDate) match.createdAt.$gte = fromDate;
        if (toDate) match.createdAt.$lte = toDate;
      }
      const count = await TargetModel.countDocuments(match);
      return {
        collection,
        isGroundTruth: true,
        totalCount: count,
      };
    }

    return { collection, isGroundTruth: false };
  }

  /**
   * Deterministically parses and verifies records returned by Data Analyst Agent.
   * Handles raw document arrays, grouped buckets, or MongoDB $facet output.
   */
  static verifyTransactionMetrics(records = []) {
    if (!Array.isArray(records) || records.length === 0) {
      return {
        totalRevenue: 0,
        formattedTotalRevenue: '0 ₫',
        totalTransactions: 0,
        averageOrderValue: 0,
        formattedAOV: '0 ₫',
        byCourse: [],
      };
    }

    // Case A: Aggregation output is a facet root object [ { overallSummary: [...], topCourses: [...] } ]
    if (records.length === 1 && records[0] && typeof records[0] === 'object' && !records[0].receivedAmount) {
      const root = records[0];
      let totalRevenue = 0;
      let totalTransactions = 0;
      let byCourse = [];

      // Check direct property or facet arrays
      if (root.totalRevenue !== undefined) {
        totalRevenue = Number(root.totalRevenue);
        totalTransactions = Number(root.transactionCount ?? root.count ?? 0);
      } else {
        const summaryKeys = ['overallSummary', 'revenueByPeriod', 'currentPeriod', 'summary', 'data', 'overview', 'totals'];
        let periodData = null;
        for (const k of summaryKeys) {
          if (Array.isArray(root[k]) && root[k].length > 0) {
            periodData = root[k];
            break;
          }
        }
        if (!periodData) {
          for (const val of Object.values(root)) {
            if (Array.isArray(val) && val.length > 0 && (val[0].totalRevenue !== undefined || val[0].revenue !== undefined)) {
              periodData = val;
              break;
            }
          }
        }
        if (periodData && periodData.length > 0) {
          totalRevenue = Number(periodData[0].totalRevenue ?? periodData[0].revenue ?? 0);
          totalTransactions = Number(periodData[0].transactionCount ?? periodData[0].count ?? 0);
        }
      }

      const coursesData = root.revenueByCourse || root.topCourses || root.byCourse || root.courses;
      if (Array.isArray(coursesData)) {
        byCourse = coursesData.map((c) => {
          const rev = Number(c.revenue ?? c.totalRevenue ?? 0);
          return {
            courseTitle: c.courseTitle || c._id || 'Khác',
            revenue: rev,
            count: Number(c.count ?? c.sales ?? 1),
            percentage: totalRevenue > 0 ? +((rev / totalRevenue) * 100).toFixed(1) : 0,
            formattedRevenue: this.formatVND(rev),
          };
        });
      }

      const aov = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;
      return {
        totalRevenue,
        formattedTotalRevenue: this.formatVND(totalRevenue),
        totalTransactions,
        averageOrderValue: aov,
        formattedAOV: this.formatVND(aov),
        byCourse,
      };
    }

    // Case B: Flat document records or flat grouped list
    let totalRevenue = 0;
    let totalTransactions = 0;
    const courseMap = {};

    const first = records[0];
    const hasSharedTotal = records.length > 1 &&
      first.totalRevenue !== undefined &&
      records.every((r) => r.totalRevenue === first.totalRevenue) &&
      (first.courseRevenue !== undefined || first.revenue !== undefined || first.amount !== undefined || first.courseRevenueShare !== undefined);

    if (hasSharedTotal) {
      totalRevenue = Number(first.totalRevenue);
      for (const r of records) {
        const count = Number(r.transactionCount ?? r.count ?? 1);
        totalTransactions += count;

        const title = r.courseTitle || r.title || r._id || (r.courseId ? String(r.courseId) : 'Khác');
        const rev = Number(r.courseRevenue ?? r.revenue ?? r.amount ?? (r.courseRevenueShare ? (r.courseRevenueShare * totalRevenue) / 100 : 0));
        if (!courseMap[title]) courseMap[title] = { revenue: 0, count: 0 };
        courseMap[title].revenue += rev;
        courseMap[title].count += count;
      }
    } else {
      for (const r of records) {
        // Prioritize item-specific breakdown fields over global totalRevenue
        const rev = Number(r.courseRevenue ?? r.receivedAmount ?? r.revenue ?? r.totalRevenue ?? r.amount ?? 0);
        const count = Number(r.transactionCount ?? r.count ?? 1);
        totalRevenue += rev;
        totalTransactions += count;

        const title = r.courseTitle || r.title || r._id || 'Khác';
        if (!courseMap[title]) {
          courseMap[title] = { revenue: 0, count: 0 };
        }
        courseMap[title].revenue += rev;
        courseMap[title].count += count;
      }
    }

    const byCourse = Object.entries(courseMap)
      .map(([courseTitle, data]) => ({
        courseTitle,
        revenue: data.revenue,
        count: data.count,
        percentage: totalRevenue > 0 ? +((data.revenue / totalRevenue) * 100).toFixed(1) : 0,
        formattedRevenue: this.formatVND(data.revenue),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const aov = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;
    return {
      totalRevenue,
      formattedTotalRevenue: this.formatVND(totalRevenue),
      totalTransactions,
      averageOrderValue: aov,
      formattedAOV: this.formatVND(aov),
      byCourse,
    };
  }

  /**
   * Cross-check Data Analyst Agent's query results against the authoritative Ground Truth.
   * Enforces tolerance threshold ±0.5%.
   */
  static crossCheckQueryResults({ analystData = [], groundTruth = {}, analysisPlan = null, query = '' }) {
    if (!groundTruth || !groundTruth.isGroundTruth) {
      return {
        isValid: true,
        reconciledMetrics: groundTruth,
        discrepancy: null,
      };
    }

    // Extract analyst total revenue from data (supports facet, grouped array, or raw records)
    let extractedAnalystRevenue = 0;
    let extractedAnalystCount = 0;

    if (Array.isArray(analystData) && analystData.length > 0) {
      if (analystData.length === 1 && analystData[0] && typeof analystData[0] === 'object' && !analystData[0].receivedAmount && !analystData[0].courseRevenue) {
        const root = analystData[0];
        // 1. Direct properties on root
        if (root.totalRevenue !== undefined && !Array.isArray(root.totalRevenue)) {
          extractedAnalystRevenue = Number(root.totalRevenue);
          extractedAnalystCount = Number(root.count ?? root.transactionCount ?? 0);
        } else {
          // 2. Search across common facet keys or any array in root
          const summaryKeys = ['overallSummary', 'revenueByPeriod', 'currentPeriod', 'summary', 'data', 'overview', 'totals'];
          let foundPeriodArray = null;

          for (const key of summaryKeys) {
            if (Array.isArray(root[key]) && root[key].length > 0) {
              foundPeriodArray = root[key];
              break;
            }
          }

          if (!foundPeriodArray) {
            for (const val of Object.values(root)) {
              if (Array.isArray(val) && val.length > 0 && (val[0].totalRevenue !== undefined || val[0].revenue !== undefined)) {
                foundPeriodArray = val;
                break;
              }
            }
          }

          if (foundPeriodArray && foundPeriodArray.length > 0) {
            extractedAnalystRevenue = Number(foundPeriodArray[0].totalRevenue ?? foundPeriodArray[0].revenue ?? 0);
            extractedAnalystCount = Number(foundPeriodArray[0].transactionCount ?? foundPeriodArray[0].count ?? 0);
          }
        }
      } else {
        // Handle array of buckets or transactions
        const first = analystData[0];
        const hasSharedTotal = analystData.length > 1 &&
          first.totalRevenue !== undefined &&
          analystData.every((i) => i.totalRevenue === first.totalRevenue) &&
          (first.courseRevenue !== undefined || first.revenue !== undefined || first.amount !== undefined || first.courseRevenueShare !== undefined);

        if (hasSharedTotal) {
          extractedAnalystRevenue = Number(first.totalRevenue);
          for (const item of analystData) {
            extractedAnalystCount += Number(item.count ?? item.transactionCount ?? 1);
          }
        } else {
          for (const item of analystData) {
            // Prioritize item-specific breakdown fields over global totalRevenue
            const rev = Number(item.courseRevenue ?? item.receivedAmount ?? item.revenue ?? item.totalRevenue ?? item.amount ?? 0);
            const cnt = Number(item.count ?? item.transactionCount ?? 1);
            extractedAnalystRevenue += rev;
            extractedAnalystCount += cnt;
          }
        }
      }
    }

    // Cross check for non-transaction collections (users, courses, roadmaps, fields, etc.)
    const nonRevenueCollections = new Set([
      'roadmaps', 'fields', 'quiz_attempts', 'issued_certificates',
      'coupons', 'vouchers', 'teacher_withdrawals', 'exam_events',
      'quizzes', 'subjects',
    ]);
    if (nonRevenueCollections.has(groundTruth.collection)) {
      return {
        isValid: true,
        discrepancy: null,
        reconciledMetrics: groundTruth,
      };
    }

    if (groundTruth.collection === 'users' || groundTruth.collection === 'courses') {
      const truthCount = groundTruth.totalStudents ?? groundTruth.totalCourses ?? groundTruth.totalCount ?? 0;
      let countDiff = 0;
      if (truthCount > 0 && extractedAnalystCount > 0) {
        countDiff = Math.abs(extractedAnalystCount - truthCount) / truthCount;
      }
      const isCountValid = countDiff <= 0.05;
      return {
        isValid: isCountValid,
        discrepancy: isCountValid ? null : {
          analystCount: extractedAnalystCount,
          groundTruthCount: truthCount,
          diffPercentage: +(countDiff * 100).toFixed(2),
        },
        reconciledMetrics: groundTruth,
      };
    }

    const truthRevenue = groundTruth.totalRevenue || 0;
    const truthCount = groundTruth.totalTransactions || 0;

    // Check if this is a Top-N query / partial subset
    const combinedQueryText = `${query || ''} ${analysisPlan?.intent || ''} ${analysisPlan?.userGoal || ''}`.toLowerCase();
    const isTopQuery = (
      /\btop\s*\d*/i.test(combinedQueryText) ||
      combinedQueryText.includes('cao nhất') ||
      combinedQueryText.includes('bán chạy') ||
      combinedQueryText.includes('xếp hạng') ||
      combinedQueryText.includes('dẫn đầu') ||
      combinedQueryText.includes('nhiều nhất') ||
      (Array.isArray(analystData) && analystData.length > 0 && analystData.length <= (groundTruth.byCourse?.length || 0))
    );

    let targetGroundTruthRevenue = truthRevenue;
    let targetGroundTruthCount = truthCount;

    if (isTopQuery && Array.isArray(groundTruth.byCourse) && groundTruth.byCourse.length > 0) {
      const topN = analystData.length;
      const expectedTopRevenue = groundTruth.byCourse.slice(0, topN).reduce((sum, c) => sum + (c.revenue || 0), 0);
      const expectedTopCount = groundTruth.byCourse.slice(0, topN).reduce((sum, c) => sum + (c.count || 0), 0);

      const topDiff = expectedTopRevenue > 0
        ? Math.abs(extractedAnalystRevenue - expectedTopRevenue) / expectedTopRevenue
        : 0;

      if (topDiff <= 0.005) {
        targetGroundTruthRevenue = expectedTopRevenue;
        targetGroundTruthCount = expectedTopCount;
      }
    }

    let diffPercentage = 0;

    if (targetGroundTruthRevenue > 0) {
      diffPercentage = Math.abs(extractedAnalystRevenue - targetGroundTruthRevenue) / targetGroundTruthRevenue;
    } else if (extractedAnalystRevenue > 0) {
      diffPercentage = 1.0;
    }

    // Tolerance threshold: 0.5% (0.005)
    const isWithinTolerance = diffPercentage <= 0.005;

    const discrepancy = isWithinTolerance ? null : {
      analystRevenue: extractedAnalystRevenue,
      groundTruthRevenue: targetGroundTruthRevenue,
      analystCount: extractedAnalystCount,
      groundTruthCount: targetGroundTruthCount,
      diffPercentage: +(diffPercentage * 100).toFixed(2),
    };

    return {
      isValid: isWithinTolerance,
      discrepancy,
      reconciledMetrics: groundTruth, // ALWAYS supply ground truth as canonical numbers
    };
  }
}

export default MathCrossChecker;
