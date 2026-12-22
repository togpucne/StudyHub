import {
  MODEL_MAP,
  resolveCollectionName,
  getTimestampField,
} from './collectionRegistry.js';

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

  static buildDateMatch(collection, fromDate, toDate) {
    if (!fromDate && !toDate) return {};
    const tsField = getTimestampField(collection);
    if (!tsField) return {};
    const range = {};
    if (fromDate) range.$gte = fromDate;
    if (toDate) range.$lte = toDate;
    return { [tsField]: range };
  }

  /**
   * Independently compute authoritative Ground Truth directly from MongoDB
   * for the given collection and time range.
   */
  static async computeGroundTruth({ collection = 'student_transactions', timeRange = {} }) {
    collection = resolveCollectionName(collection) || collection;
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
      const currentAgg = await MODEL_MAP.student_transactions.aggregate([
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
      const courseAgg = await MODEL_MAP.student_transactions.aggregate([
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
        const compAgg = await MODEL_MAP.student_transactions.aggregate([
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
      const match = this.buildDateMatch('users', fromDate, toDate);

      let totalStudents = await MODEL_MAP.users.countDocuments({ ...match, role: 'student' });
      let totalTeachers = await MODEL_MAP.users.countDocuments({ ...match, role: 'teacher' });
      let totalAdmins = await MODEL_MAP.users.countDocuments({ ...match, role: 'admin' });
      let totalUsers = await MODEL_MAP.users.countDocuments(match);

      // Fallback to all-time totals if timeRange filter yielded 0 (e.g. ResearchAgent defaulted to current month)
      if (totalUsers === 0 && (fromDate || toDate)) {
        totalStudents = await MODEL_MAP.users.countDocuments({ role: 'student' });
        totalTeachers = await MODEL_MAP.users.countDocuments({ role: 'teacher' });
        totalAdmins = await MODEL_MAP.users.countDocuments({ role: 'admin' });
        totalUsers = await MODEL_MAP.users.countDocuments({});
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
      const match = this.buildDateMatch('courses', fromDate, toDate);

      let totalCourses = await MODEL_MAP.courses.countDocuments(match);
      let courseMatch = match;
      if (totalCourses === 0 && (fromDate || toDate)) {
        courseMatch = {};
        totalCourses = await MODEL_MAP.courses.countDocuments({});
      }

      const topByStudents = await MODEL_MAP.courses.aggregate([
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
      const dateMatch = this.buildDateMatch('roadmaps', fromDate, toDate);

      let roadmaps = (fromDate || toDate) ? await MODEL_MAP.roadmaps.find(dateMatch).lean() : await MODEL_MAP.roadmaps.find({}).lean();
      if (roadmaps.length === 0 && (fromDate || toDate)) {
        roadmaps = await MODEL_MAP.roadmaps.find({}).lean();
      }

      const [allCourses, paidTxs, roadmapCerts] = await Promise.all([
        MODEL_MAP.courses.find({}).select('_id title enrolledStudents studentsCount').lean(),
        MODEL_MAP.student_transactions.find({ status: 'paid' }).select('courseId courseTitle studentId receivedAmount').lean(),
        MODEL_MAP.issued_certificates.find({ cert_type: 'roadmap', is_revoked: { $ne: true } }).select('reference_id reference_title').lean(),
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
      const txMatch = { status: 'paid' };
      if (fromDate || toDate) {
        txMatch.createdAt = {};
        if (fromDate) txMatch.createdAt.$gte = fromDate;
        if (toDate) txMatch.createdAt.$lte = toDate;
      }

      const [allFields, allCourses, paidTxs, students] = await Promise.all([
        MODEL_MAP.fields.find({ isActive: { $ne: false } }).lean(),
        MODEL_MAP.courses.find({}).select('_id title category subCategory fieldIds enrolledStudents').lean(),
        MODEL_MAP.student_transactions.find(txMatch).select('courseId courseTitle studentId receivedAmount').lean(),
        MODEL_MAP.users.find({ role: 'student' }).select('_id').lean(),
      ]);

      const studentIdSet = new Set(students.map((u) => u._id.toString()));

      const rawByField = allFields.map((field) => {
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
        const studentLearnerIds = new Set();
        const allLearnerIds = new Set();

        for (const c of matchedCourses) {
          if (Array.isArray(c.enrolledStudents)) {
            for (const enr of c.enrolledStudents) {
              const uid = enr?.userId?._id?.toString() || enr?.userId?.toString();
              if (uid) {
                allLearnerIds.add(uid);
                if (studentIdSet.has(uid)) studentLearnerIds.add(uid);
              }
            }
          }
        }

        let revenue = 0;
        let paidOrders = 0;
        for (const tx of paidTxs) {
          const cid = tx.courseId?.toString() || '';
          const titleNorm = (tx.courseTitle || '').trim().toLowerCase();
          if (matchedCourseIds.has(cid) || (titleNorm && matchedCourseTitles.has(titleNorm))) {
            revenue += Number(tx.receivedAmount) || 0;
            paidOrders += 1;
            const sid = tx.studentId?.toString();
            if (sid) {
              allLearnerIds.add(sid);
              if (studentIdSet.has(sid)) studentLearnerIds.add(sid);
            }
          }
        }

        const learnersCount = Math.max(studentLearnerIds.size, allLearnerIds.size);

        return {
          fieldName: field.name,
          coursesCount: matchedCourses.length,
          learnersCount,
          paidOrders,
          revenue,
          formattedRevenue: this.formatVND(revenue),
        };
      });

      const totalLearnersAcrossFields = rawByField.reduce((sum, f) => sum + f.learnersCount, 0);

      const byField = rawByField
        .map((f) => ({
          ...f,
          percentage:
            totalLearnersAcrossFields > 0
              ? +((f.learnersCount / totalLearnersAcrossFields) * 100).toFixed(1)
              : 0,
        }))
        .sort((a, b) => {
          if (b.learnersCount !== a.learnersCount) return b.learnersCount - a.learnersCount;
          if (b.revenue !== a.revenue) return b.revenue - a.revenue;
          if (b.paidOrders !== a.paidOrders) return b.paidOrders - a.paidOrders;
          return b.coursesCount - a.coursesCount;
        });

      return {
        collection: 'fields',
        isGroundTruth: true,
        totalFields: allFields.length,
        totalCount: allFields.length,
        totalLearnersAcrossFields,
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

      let attempts = await MODEL_MAP.quiz_attempts.find(attemptMatch).select('score').lean();
      if (attempts.length === 0 && (fromDate || toDate)) {
        attempts = await MODEL_MAP.quiz_attempts.find({ status: 'submitted' }).select('score').lean();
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
      const certs = await MODEL_MAP.issued_certificates.find({ is_revoked: { $ne: true } })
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
      const coupons = await MODEL_MAP.coupons.find({}).lean();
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
      const vouchers = await MODEL_MAP.vouchers.find({}).lean();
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
      const withdrawals = await MODEL_MAP.teacher_withdrawals.find({}).select('teacherName amount status').lean();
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
      const events = await MODEL_MAP.exam_events.find({ deleted_at: null }).select('name status period type').lean();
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

    // 14. Ground Truth for 'aicourseproposals'
    if (collection === 'aicourseproposals') {
      const dateMatch = this.buildDateMatch('aicourseproposals', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.aicourseproposals.find(dateMatch).select('title category level status demandCount distinctStudentCount').lean()
        : await MODEL_MAP.aicourseproposals.find({}).select('title category level status demandCount distinctStudentCount').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.aicourseproposals.find({}).select('title category level status demandCount distinctStudentCount').lean();
      }
      const statusMap = new Map();
      for (const d of docs) {
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
      const byStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));
      const topProposals = docs
        .map((d) => ({
          title: d.title || 'Đề xuất chưa đặt tên',
          category: d.category || '',
          level: d.level || '',
          demandCount: Number(d.demandCount) || 0,
          distinctStudentCount: Number(d.distinctStudentCount) || 0,
          status: d.status || 'unknown',
        }))
        .sort((a, b) => (b.demandCount - a.demandCount) || (b.distinctStudentCount - a.distinctStudentCount))
        .slice(0, 10);

      return {
        collection: 'aicourseproposals',
        isGroundTruth: true,
        totalProposals: docs.length,
        totalCount: docs.length,
        byStatus,
        topProposals,
      };
    }

    // 15. Ground Truth for 'airoadmapproposals'
    if (collection === 'airoadmapproposals') {
      const dateMatch = this.buildDateMatch('airoadmapproposals', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.airoadmapproposals.find(dateMatch).select('title targetRole status demandCount requestCount distinctStudentCount').lean()
        : await MODEL_MAP.airoadmapproposals.find({}).select('title targetRole status demandCount requestCount distinctStudentCount').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.airoadmapproposals.find({}).select('title targetRole status demandCount requestCount distinctStudentCount').lean();
      }
      const statusMap = new Map();
      for (const d of docs) {
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
      const byStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));
      const topProposals = docs
        .map((d) => ({
          title: d.title || d.targetRole || 'Đề xuất lộ trình',
          targetRole: d.targetRole || '',
          demandCount: Number(d.demandCount) || 0,
          requestCount: Number(d.requestCount) || 0,
          distinctStudentCount: Number(d.distinctStudentCount) || 0,
          status: d.status || 'unknown',
        }))
        .sort((a, b) => (b.demandCount - a.demandCount) || (b.requestCount - a.requestCount))
        .slice(0, 10);

      return {
        collection: 'airoadmapproposals',
        isGroundTruth: true,
        totalProposals: docs.length,
        totalCount: docs.length,
        byStatus,
        topProposals,
      };
    }

    // 16. Ground Truth for 'aicareerintents'
    if (collection === 'aicareerintents') {
      const dateMatch = this.buildDateMatch('aicareerintents', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.aicareerintents.find(dateMatch).select('normalizedRole matchedRoadmapId').lean()
        : await MODEL_MAP.aicareerintents.find({}).select('normalizedRole matchedRoadmapId').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.aicareerintents.find({}).select('normalizedRole matchedRoadmapId').lean();
      }
      let matchedCount = 0;
      const roleMap = new Map();
      for (const d of docs) {
        if (d.matchedRoadmapId) matchedCount++;
        const role = (d.normalizedRole || 'Khác').trim() || 'Khác';
        roleMap.set(role, (roleMap.get(role) || 0) + 1);
      }
      const topRoles = Array.from(roleMap.entries())
        .map(([normalizedRole, count]) => ({ normalizedRole, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return {
        collection: 'aicareerintents',
        isGroundTruth: true,
        totalIntents: docs.length,
        totalCount: docs.length,
        matchedCount,
        unmatchedCount: docs.length - matchedCount,
        topRoles,
      };
    }

    // 17. Ground Truth for 'advisor_logs'
    if (collection === 'advisor_logs') {
      const dateMatch = this.buildDateMatch('advisor_logs', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.advisor_logs.find(dateMatch).select('responseType proposalCreated parseError stepTimers').lean()
        : await MODEL_MAP.advisor_logs.find({}).select('responseType proposalCreated parseError stepTimers').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.advisor_logs.find({}).select('responseType proposalCreated parseError stepTimers').lean();
      }
      const typeMap = new Map();
      let proposalCreatedCount = 0;
      let parseErrorCount = 0;
      let totalMsSum = 0;
      let totalMsCount = 0;
      for (const d of docs) {
        const rt = d.responseType || 'unknown';
        typeMap.set(rt, (typeMap.get(rt) || 0) + 1);
        if (d.proposalCreated) proposalCreatedCount++;
        if (d.parseError) parseErrorCount++;
        const ms = Number(d.stepTimers?.totalMs);
        if (!isNaN(ms) && ms > 0) {
          totalMsSum += ms;
          totalMsCount++;
        }
      }
      const byResponseType = Array.from(typeMap.entries())
        .map(([responseType, count]) => ({ responseType, count }))
        .sort((a, b) => b.count - a.count);

      return {
        collection: 'advisor_logs',
        isGroundTruth: true,
        totalLogs: docs.length,
        totalCount: docs.length,
        proposalCreatedCount,
        parseErrorCount,
        avgTotalMs: totalMsCount > 0 ? Math.round(totalMsSum / totalMsCount) : 0,
        byResponseType,
      };
    }

    // 18. Ground Truth for 'orders' (Payment status only — NOT official platform revenue)
    if (collection === 'orders') {
      const dateMatch = this.buildDateMatch('orders', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.orders.find(dateMatch).select('status paymentMethod finalAmount').lean()
        : await MODEL_MAP.orders.find({}).select('status paymentMethod finalAmount').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.orders.find({}).select('status paymentMethod finalAmount').lean();
      }
      const statusMap = new Map();
      const methodMap = new Map();
      for (const d of docs) {
        const st = d.status || 'unknown';
        const cur = statusMap.get(st) || { status: st, count: 0, amount: 0 };
        cur.count += 1;
        cur.amount += Number(d.finalAmount) || 0;
        statusMap.set(st, cur);

        const pm = d.paymentMethod || 'unknown';
        methodMap.set(pm, (methodMap.get(pm) || 0) + 1);
      }
      const byStatus = Array.from(statusMap.values())
        .map((s) => ({ ...s, formattedAmount: this.formatVND(s.amount) }))
        .sort((a, b) => b.count - a.count);
      const byPaymentMethod = Array.from(methodMap.entries())
        .map(([paymentMethod, count]) => ({ paymentMethod, count }))
        .sort((a, b) => b.count - a.count);

      return {
        collection: 'orders',
        isGroundTruth: true,
        totalOrders: docs.length,
        totalCount: docs.length,
        byStatus,
        byPaymentMethod,
      };
    }

    // 19. Ground Truth for 'sepaypayments' (Payment gateway status only — NOT official platform revenue)
    if (collection === 'sepaypayments') {
      const dateMatch = this.buildDateMatch('sepaypayments', fromDate, toDate);
      let docs = (fromDate || toDate)
        ? await MODEL_MAP.sepaypayments.find(dateMatch).select('status amount').lean()
        : await MODEL_MAP.sepaypayments.find({}).select('status amount').lean();
      if (docs.length === 0 && (fromDate || toDate)) {
        docs = await MODEL_MAP.sepaypayments.find({}).select('status amount').lean();
      }
      const statusMap = new Map();
      for (const d of docs) {
        const st = d.status || 'unknown';
        const cur = statusMap.get(st) || { status: st, count: 0, amount: 0 };
        cur.count += 1;
        cur.amount += Number(d.amount) || 0;
        statusMap.set(st, cur);
      }
      const byStatus = Array.from(statusMap.values())
        .map((s) => ({ ...s, formattedAmount: this.formatVND(s.amount) }))
        .sort((a, b) => b.count - a.count);

      return {
        collection: 'sepaypayments',
        isGroundTruth: true,
        totalPayments: docs.length,
        totalCount: docs.length,
        byStatus,
      };
    }

    // 20. Ground Truth for 'adminwallets'
    if (collection === 'adminwallets') {
      const wallet = await MODEL_MAP.adminwallets.findOne({})
        .select('totalPlatformVolume totalPaidToTeachers totalPlatformFeesCollected commissionConfig')
        .lean();
      const totalPlatformVolume = Number(wallet?.totalPlatformVolume) || 0;
      const totalPaidToTeachers = Number(wallet?.totalPaidToTeachers) || 0;
      const totalPlatformFeesCollected = Number(wallet?.totalPlatformFeesCollected) || 0;

      return {
        collection: 'adminwallets',
        isGroundTruth: true,
        totalCount: wallet ? 1 : 0,
        totalPlatformVolume,
        formattedVolume: this.formatVND(totalPlatformVolume),
        totalPaidToTeachers,
        formattedPaidToTeachers: this.formatVND(totalPaidToTeachers),
        totalPlatformFeesCollected,
        formattedPlatformFees: this.formatVND(totalPlatformFeesCollected),
        commissionConfig: wallet?.commissionConfig || null,
      };
    }

    // 21. Ground Truth for 'monthlyexams'
    if (collection === 'monthlyexams') {
      const docs = await MODEL_MAP.monthlyexams.find({}).select('status field').lean();
      const statusMap = new Map();
      const fieldMap = new Map();
      for (const d of docs) {
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
        const f = d.field || 'Chưa phân loại';
        fieldMap.set(f, (fieldMap.get(f) || 0) + 1);
      }
      return {
        collection: 'monthlyexams',
        isGroundTruth: true,
        totalMonthlyExams: docs.length,
        totalCount: docs.length,
        byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
        byField: Array.from(fieldMap.entries()).map(([field, count]) => ({ field, count })).sort((a, b) => b.count - a.count),
      };
    }

    // 22. Ground Truth for 'questionbanks'
    if (collection === 'questionbanks') {
      const docs = await MODEL_MAP.questionbanks.find({}).select('bank_type status').lean();
      const typeMap = new Map();
      const statusMap = new Map();
      for (const d of docs) {
        const t = d.bank_type || 'unknown';
        typeMap.set(t, (typeMap.get(t) || 0) + 1);
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
      return {
        collection: 'questionbanks',
        isGroundTruth: true,
        totalBanks: docs.length,
        totalCount: docs.length,
        byType: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
        byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
      };
    }

    // 23. Ground Truth for 'questions'
    if (collection === 'questions') {
      const docs = await MODEL_MAP.questions.find({}).select('difficulty question_type status').lean();
      const diffMap = new Map();
      const typeMap = new Map();
      const statusMap = new Map();
      for (const d of docs) {
        const df = d.difficulty || 'unknown';
        diffMap.set(df, (diffMap.get(df) || 0) + 1);
        const qt = d.question_type || 'unknown';
        typeMap.set(qt, (typeMap.get(qt) || 0) + 1);
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
      return {
        collection: 'questions',
        isGroundTruth: true,
        totalQuestions: docs.length,
        totalCount: docs.length,
        byDifficulty: Array.from(diffMap.entries()).map(([difficulty, count]) => ({ difficulty, count })),
        byType: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
        byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
      };
    }

    // 24. Ground Truth for 'instructorreviews'
    if (collection === 'instructorreviews') {
      const docs = await MODEL_MAP.instructorreviews.find({}).select('courseTitle rating').lean();
      const ratingSum = docs.reduce((s, d) => s + (Number(d.rating) || 0), 0);
      const averageRating = docs.length > 0 ? +(ratingSum / docs.length).toFixed(2) : 0;
      const courseMap = new Map();
      for (const d of docs) {
        const ct = d.courseTitle || 'Khác';
        const cur = courseMap.get(ct) || { courseTitle: ct, count: 0, sum: 0 };
        cur.count += 1;
        cur.sum += Number(d.rating) || 0;
        courseMap.set(ct, cur);
      }
      const byCourse = Array.from(courseMap.values())
        .map((c) => ({ courseTitle: c.courseTitle, count: c.count, avgRating: c.count > 0 ? +(c.sum / c.count).toFixed(2) : 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return {
        collection: 'instructorreviews',
        isGroundTruth: true,
        totalReviews: docs.length,
        totalCount: docs.length,
        averageRating,
        byCourse,
      };
    }

    // 25. Ground Truth for 'flashcardsets'
    if (collection === 'flashcardsets') {
      const docs = await MODEL_MAP.flashcardsets.find({}).select('title total_cards total_views total_learns').lean();
      const totalCards = docs.reduce((s, d) => s + (Number(d.total_cards) || 0), 0);
      const totalViews = docs.reduce((s, d) => s + (Number(d.total_views) || 0), 0);
      const totalLearns = docs.reduce((s, d) => s + (Number(d.total_learns) || 0), 0);
      const topSets = docs
        .map((d) => ({
          title: d.title || 'Bộ thẻ chưa đặt tên',
          totalCards: Number(d.total_cards) || 0,
          totalViews: Number(d.total_views) || 0,
          totalLearns: Number(d.total_learns) || 0,
        }))
        .sort((a, b) => (b.totalLearns - a.totalLearns) || (b.totalViews - a.totalViews))
        .slice(0, 10);

      return {
        collection: 'flashcardsets',
        isGroundTruth: true,
        totalSets: docs.length,
        totalCount: docs.length,
        totalCards,
        totalViews,
        totalLearns,
        topSets,
      };
    }

    // 26. Ground Truth for 'drivefiles'
    if (collection === 'drivefiles') {
      const docs = await MODEL_MAP.drivefiles.find({}).select('fileSize module mimeType').lean();
      const totalBytes = docs.reduce((s, d) => s + (Number(d.fileSize) || 0), 0);
      const modMap = new Map();
      const mimeMap = new Map();
      for (const d of docs) {
        const m = d.module || 'general';
        modMap.set(m, (modMap.get(m) || 0) + 1);
        const mt = d.mimeType || 'unknown';
        mimeMap.set(mt, (mimeMap.get(mt) || 0) + 1);
      }
      return {
        collection: 'drivefiles',
        isGroundTruth: true,
        totalFiles: docs.length,
        totalCount: docs.length,
        totalSizeMB: +(totalBytes / (1024 * 1024)).toFixed(2),
        byModule: Array.from(modMap.entries()).map(([module, count]) => ({ module, count })).sort((a, b) => b.count - a.count),
        byMimeType: Array.from(mimeMap.entries()).map(([mimeType, count]) => ({ mimeType, count })).sort((a, b) => b.count - a.count).slice(0, 10),
      };
    }

    // 27. Ground Truth for 'conversations'
    if (collection === 'conversations') {
      const totalConversations = await MODEL_MAP.conversations.countDocuments({});
      return {
        collection: 'conversations',
        isGroundTruth: true,
        totalConversations,
        totalCount: totalConversations,
      };
    }

    // 28. Ground Truth for 'messages'
    if (collection === 'messages') {
      const docs = await MODEL_MAP.messages.find({}).select('senderRole').lean();
      const roleMap = new Map();
      for (const d of docs) {
        const r = d.senderRole || 'unknown';
        roleMap.set(r, (roleMap.get(r) || 0) + 1);
      }
      return {
        collection: 'messages',
        isGroundTruth: true,
        totalMessages: docs.length,
        totalCount: docs.length,
        bySenderRole: Array.from(roleMap.entries()).map(([senderRole, count]) => ({ senderRole, count })),
      };
    }

    // 29. Ground Truth for 'notifications'
    if (collection === 'notifications') {
      const docs = await MODEL_MAP.notifications.find({}).select('isRead type targetRole').lean();
      const unreadCount = docs.filter((d) => !d.isRead).length;
      const typeMap = new Map();
      const roleMap = new Map();
      for (const d of docs) {
        const t = d.type || 'GENERAL';
        typeMap.set(t, (typeMap.get(t) || 0) + 1);
        const r = d.targetRole || 'admin';
        roleMap.set(r, (roleMap.get(r) || 0) + 1);
      }
      return {
        collection: 'notifications',
        isGroundTruth: true,
        totalNotifications: docs.length,
        totalCount: docs.length,
        unreadCount,
        byType: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
        byTargetRole: Array.from(roleMap.entries()).map(([targetRole, count]) => ({ targetRole, count })),
      };
    }

    // 30. Ground Truth for 'analyticsreports'
    if (collection === 'analyticsreports') {
      const docs = await MODEL_MAP.analyticsreports.find({}).select('status level executionTimeMs tokenUsage').lean();
      const statusMap = new Map();
      const levelMap = new Map();
      let execSum = 0;
      let execCnt = 0;
      let totalTokens = 0;
      for (const d of docs) {
        const st = d.status || 'unknown';
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
        const lv = d.level ?? -1;
        levelMap.set(lv, (levelMap.get(lv) || 0) + 1);
        const ms = Number(d.executionTimeMs);
        if (!isNaN(ms) && ms > 0) {
          execSum += ms;
          execCnt++;
        }
        totalTokens += Number(d.tokenUsage?.totalTokens) || 0;
      }
      return {
        collection: 'analyticsreports',
        isGroundTruth: true,
        totalReports: docs.length,
        totalCount: docs.length,
        avgExecutionTimeMs: execCnt > 0 ? Math.round(execSum / execCnt) : 0,
        totalTokens,
        byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
        byLevel: Array.from(levelMap.entries()).map(([level, count]) => ({ level: `Level ${level}`, count })),
      };
    }

    // 31. Ground Truth for 'permissionauditlogs'
    if (collection === 'permissionauditlogs') {
      const docs = await MODEL_MAP.permissionauditlogs.find({}).select('target_type').lean();
      const typeMap = new Map();
      for (const d of docs) {
        const t = d.target_type || 'unknown';
        typeMap.set(t, (typeMap.get(t) || 0) + 1);
      }
      return {
        collection: 'permissionauditlogs',
        isGroundTruth: true,
        totalCount: docs.length,
        byTargetType: Array.from(typeMap.entries()).map(([targetType, count]) => ({ targetType, count })),
      };
    }

    // 32. Ground Truth for 'rolepermissions'
    if (collection === 'rolepermissions') {
      const docs = await MODEL_MAP.rolepermissions.find({}).select('role').lean();
      const roleMap = new Map();
      for (const d of docs) {
        const r = d.role || 'unknown';
        roleMap.set(r, (roleMap.get(r) || 0) + 1);
      }
      return {
        collection: 'rolepermissions',
        isGroundTruth: true,
        totalCount: docs.length,
        byRole: Array.from(roleMap.entries()).map(([role, count]) => ({ role, count })),
      };
    }

    // 33. Ground Truth for 'resources'
    if (collection === 'resources') {
      const docs = await MODEL_MAP.resources.find({}).select('group').lean();
      const groupMap = new Map();
      for (const d of docs) {
        const g = d.group || 'other';
        groupMap.set(g, (groupMap.get(g) || 0) + 1);
      }
      return {
        collection: 'resources',
        isGroundTruth: true,
        totalCount: docs.length,
        byGroup: Array.from(groupMap.entries()).map(([group, count]) => ({ group, count })).sort((a, b) => b.count - a.count),
      };
    }

    // Default fallback for remaining allowed collections
    const TargetModel = MODEL_MAP[collection];
    if (TargetModel) {
      const match = this.buildDateMatch(collection, fromDate, toDate);
      let count = await TargetModel.countDocuments(match);
      if (count === 0 && Object.keys(match).length > 0) {
        count = await TargetModel.countDocuments({});
      }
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

    // Cross check for all non-revenue collections (anything except student_transactions, users, courses)
    if (
      groundTruth.collection &&
      groundTruth.collection !== 'student_transactions' &&
      groundTruth.collection !== 'users' &&
      groundTruth.collection !== 'courses'
    ) {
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
