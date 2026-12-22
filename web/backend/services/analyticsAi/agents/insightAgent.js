import adminAiClient from '../core/adminAiClient.js';
import { INSIGHT_SYSTEM_PROMPT } from '../prompts/insight.prompt.js';
import { extractJsonFromResponse } from './researchAgent.js';
import { COLLECTION_DISPLAY_NAMES } from '../core/collectionRegistry.js';

export { COLLECTION_DISPLAY_NAMES };

/**
 * Convert technical/code metric identifiers into plain, non-technical Vietnamese labels.
 */
export function humanizeMetricLabel(raw) {
  if (!raw || typeof raw !== 'string') return 'Chỉ số kinh doanh';
  const trimmed = raw.trim();
  if (!trimmed) return 'Chỉ số kinh doanh';

  const rules = [
    { pattern: /totaloriginalprice.*totalrevenue|originalprice.*revenue|discount/i, label: 'Chênh lệch giá gốc & thực nhận (giảm giá)' },
    { pattern: /courseinfo/i, label: 'Thông tin danh mục khóa học' },
    { pattern: /revenue.*course|by\s*course|courserevenue|topcourses/i, label: 'Doanh thu theo khóa học' },
    { pattern: /totalrevenue|receivedamount/i, label: 'Tổng doanh thu' },
    { pattern: /totaltransactions|transactioncount|purchasecount|salescount/i, label: 'Số lượng giao dịch' },
    { pattern: /averageordervalue|\baov\b/i, label: 'Giá trị đơn trung bình' },
    { pattern: /totalstudents|studentcount/i, label: 'Số lượng học viên' },
    { pattern: /totalteachers|teachercount/i, label: 'Số lượng giảng viên' },
    { pattern: /totalcourses|coursecount/i, label: 'Số lượng khóa học' },
    { pattern: /growthrate|growth/i, label: 'Tỷ lệ tăng trưởng' },
    { pattern: /completionrate/i, label: 'Tỷ lệ hoàn thành' },
  ];

  for (const rule of rules) {
    if (rule.pattern.test(trimmed)) {
      return rule.label;
    }
  }

  // Strip parenthetical technical clauses containing camelCase/snake_case
  const cleaned = trimmed
    .replace(/\([^)]*([a-z][A-Z]|_|courseId|Period|Current|Compare|join)[^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned || 'Chỉ số kinh doanh';
}

/**
 * Convert technical database/collection source names into plain Vietnamese labels.
 */
export function humanizeSourceLabel(raw, fallbackCollection = 'student_transactions') {
  const defaultLabel = COLLECTION_DISPLAY_NAMES[fallbackCollection] || 'Dữ liệu hệ thống StudyHub';
  if (!raw || typeof raw !== 'string') return defaultLabel;

  const trimmed = raw.trim();
  if (!trimmed) return defaultLabel;

  const lower = trimmed.toLowerCase();
  const hasTransactions = lower.includes('student_transactions');
  const hasCourses = lower.includes('courses') || lower.includes('courseinfo') || lower.includes('join');

  if (hasTransactions && hasCourses) {
    return 'Lịch sử giao dịch & Danh sách khóa học';
  }

  const looksTechnical =
    /_|status:|role:|join|lookup|collection|query|period|courseid|courseinfo|pending|paid/i.test(trimmed);

  if (looksTechnical) {
    const matchedLabels = [];
    for (const [key, label] of Object.entries(COLLECTION_DISPLAY_NAMES)) {
      if (lower.includes(key) && !matchedLabels.includes(label)) {
        matchedLabels.push(label);
      }
    }
    if (matchedLabels.length > 0) {
      return matchedLabels.slice(0, 2).join(' & ');
    }
    return defaultLabel;
  }

  return trimmed;
}

const RAW_ID_KEYS = new Set([
  'courseId',
  'studentId',
  'userId',
  'field_id',
  'subject_id',
  'quiz_id',
  'instructor_id',
  'embedding',
  'rawAssistantResponse',
  'answers',
  'messages',
  'checkInHistory',
  'bankInfo',
  'systemReceivingBank',
]);

const DATA_KEY_LABELS = {
  courseTitle: 'Tên khóa học',
  title: 'Tên',
  fieldName: 'Tên lĩnh vực',
  coursesCount: 'Số khóa học',
  learnersCount: 'Số học viên',
  paidOrders: 'Số lượt mua',
  roadmapTitle: 'Tên lộ trình',
  stepsCount: 'Số khóa học trong lộ trình',
  demandCount: 'Số lượt đề xuất',
  distinctStudentCount: 'Số học viên quan tâm',
  normalizedRole: 'Nghề nghiệp mục tiêu',
  averageRating: 'Điểm đánh giá trung bình',
  totalViews: 'Lượt xem',
  totalLearns: 'Lượt học',
  totalCards: 'Số thẻ',
  totalSizeMB: 'Dung lượng (MB)',
  avgTotalMs: 'Thời gian phản hồi TB (ms)',
  avgExecutionTimeMs: 'Thời gian xử lý TB (ms)',
  unreadCount: 'Số chưa đọc',
  totalTokens: 'Tổng token sử dụng',
  matchedCount: 'Số đã khớp lộ trình',
  unmatchedCount: 'Số chưa khớp lộ trình',
  revenue: 'Doanh thu thực nhận (VNĐ)',
  totalRevenue: 'Doanh thu thực nhận (VNĐ)',
  receivedAmount: 'Doanh thu thực nhận (VNĐ)',
  courseRevenue: 'Doanh thu thực nhận (VNĐ)',
  originalPrice: 'Tổng giá gốc (VNĐ)',
  totalOriginalPrice: 'Tổng giá gốc (VNĐ)',
  discountAmount: 'Tổng tiền giảm giá (VNĐ)',
  totalDiscountAmount: 'Tổng tiền giảm giá (VNĐ)',
  count: 'Số giao dịch',
  transactionCount: 'Số giao dịch',
  sales: 'Số giao dịch',
  percentage: 'Tỷ trọng (%)',
  studentCount: 'Số học viên',
  totalStudents: 'Số học viên',
  teacherName: 'Giảng viên',
  currentPeriod: 'Kỳ hiện tại',
  comparePeriod: 'Kỳ so sánh',
  overallSummary: 'Tổng hợp chung',
  topCoursesCurrent: 'Danh sách khóa học nổi bật',
  topCourses: 'Danh sách khóa học nổi bật',
  byCourse: 'Danh sách khóa học nổi bật',
};

const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

/**
 * Recursively sanitize raw query records so the LLM never receives raw MongoDB keys,
 * 24-hex ObjectIds, or empty $lookup arrays like courseInfo: [].
 */
export function sanitizeDataForInsight(node) {
  if (node === null || node === undefined) return node;
  if (typeof node !== 'object') return node;
  if (node instanceof Date) return node.toISOString();
  if (Array.isArray(node)) {
    return node.map((item) => sanitizeDataForInsight(item));
  }

  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (RAW_ID_KEYS.has(key)) continue;

    if (Array.isArray(value) && value.length === 0 && /info|docs|details|lookup/i.test(key)) {
      continue;
    }

    if (key === '_id') {
      if (value === null || value === undefined) continue;
      if (typeof value === 'string' && OBJECT_ID_REGEX.test(value.trim())) continue;
      if (typeof value === 'object' && typeof value.toString === 'function' && OBJECT_ID_REGEX.test(value.toString())) {
        continue;
      }
      out['Nhóm / Tên'] = sanitizeDataForInsight(value);
      continue;
    }

    const label = DATA_KEY_LABELS[key] || key;
    out[label] = sanitizeDataForInsight(value);
  }
  return out;
}

/**
 * Convert residual technical/code/database jargon in Vietnamese prose or evidence strings
 * into plain business Vietnamese suitable for non-technical admins.
 */
export function humanizeBusinessText(text) {
  if (!text || typeof text !== 'string') return text || '';

  let res = text
    .replace(/\s*\(\s*(?:originalPrice|receivedAmount|totalRevenue|totalOriginalPrice|discountAmount|courseId|courseInfo|_id|status:\s*paid|currentPeriod(?:\s*vs\s*comparePeriod)?|topCoursesCurrent)\s*\)/gi, '')
    .replace(/courseInfo:\s*\[\]\s*(cho|với)\s*(\d+)\s*courseId/gi, 'Thiếu thông tin danh mục cho $2 khóa học')
    .replace(/courseInfo:\s*\[\]/gi, 'Chưa có thông tin danh mục khóa học')
    .replace(/trả về\s+courseInfo\s+rỗng/gi, 'thiếu thông tin trong danh mục khóa học')
    .replace(/courseInfo\s+rỗng\s+với\s+các\s+_id\s+tương\s+ứng/gi, 'chưa có thông tin chi tiết trong danh mục khóa học')
    .replace(/courseInfo\s+rỗng/gi, 'chưa có thông tin danh mục')
    .replace(/bất kỳ\s+courseInfo\s+nào/gi, 'thông tin chi tiết khóa học nào')
    .replace(/\bcourseInfo\b/gi, 'thông tin khóa học')
    .replace(/\bcác\s+_id\s+(tương\s+ứng|liên\s+quan)/gi, 'các khóa học $1')
    .replace(/\b_id\b/gi, 'mã khóa học')
    .replace(/\b(\d+)\s+courseId\b/gi, '$1 khóa học')
    .replace(/có\s+courseId\s+/gi, '')
    .replace(/\bcourseId\b/gi, 'mã khóa học')
    .replace(/\boriginalPrice\b/gi, 'giá gốc')
    .replace(/\breceivedAmount\b/gi, 'tiền thực nhận')
    .replace(/\bdiscountAmount\b/gi, 'tiền giảm giá')
    .replace(/\btotalOriginalPrice\b/gi, 'tổng giá gốc')
    .replace(/\btotalRevenue\b/gi, 'tổng doanh thu')
    .replace(/\bstudent_transactions\b/gi, 'lịch sử giao dịch')
    .replace(/\bcurrentPeriod\b/gi, 'kỳ hiện tại')
    .replace(/\bcomparePeriod\b/gi, 'kỳ so sánh')
    .replace(/\bpublish\/xóa\b/gi, 'đăng bán hoặc đã xóa')
    .replace(/\bjoin\s+theo\b/gi, 'đối chiếu theo')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (/\(1\)\s+/.test(res) && /\(2\)\s+/.test(res)) {
    res = res
      .replace(/([:：])[ \t]*\(1\)[ \t]+/g, '$1\n1. ')
      .replace(/[;.]?[ \t]*\((\d{1,2})\)[ \t]+/g, '\n$1. ');
  }

  return res;
}

/**
 * Format Ground Truth metrics into prompt text appropriate for the queried collection
 */
function formatGroundTruthForPrompt(verifiedMetrics, fallbackCount = 0, analysisPlan = null) {
  if (!verifiedMetrics) {
    return `- Tổng số bản ghi truy vấn được: ${fallbackCount}`;
  }

  const col = verifiedMetrics.collection;
  const curLabel = analysisPlan?.timeRange?.currentPeriod?.label || 'Kỳ hiện tại';
  const compLabel = analysisPlan?.timeRange?.comparePeriod?.label || 'Kỳ so sánh';

  if (col === 'users') {
    return `- Tổng số người dùng: ${verifiedMetrics.totalCount ?? fallbackCount}
- Tổng số học viên: ${verifiedMetrics.totalStudents ?? 0}
- Tổng số giảng viên: ${verifiedMetrics.totalTeachers ?? 0}
- Tổng số quản trị viên: ${verifiedMetrics.totalAdmins ?? 0}`;
  }

  if (col === 'courses') {
    const lines = [
      `- Tổng số khóa học: ${verifiedMetrics.totalCourses ?? verifiedMetrics.totalCount ?? fallbackCount}`,
    ];
    if (Array.isArray(verifiedMetrics.topCoursesByStudents) && verifiedMetrics.topCoursesByStudents.length > 0) {
      lines.push('- Top khóa học theo số học viên:');
      verifiedMetrics.topCoursesByStudents.slice(0, 10).forEach((c, idx) => {
        lines.push(`  ${idx + 1}. ${c.courseTitle}: ${c.studentCount} học viên`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'roadmaps') {
    const lines = [
      `- Tổng số lộ trình học tập: ${verifiedMetrics.totalRoadmaps ?? 0} (đang xuất bản: ${verifiedMetrics.publishedRoadmaps ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.byRoadmap) && verifiedMetrics.byRoadmap.length > 0) {
      lines.push('- Xếp hạng lộ trình học tập theo số học viên tham gia:');
      verifiedMetrics.byRoadmap.slice(0, 10).forEach((r, idx) => {
        lines.push(`  ${idx + 1}. ${r.roadmapTitle} (mục tiêu: ${r.targetRole || 'Đang cập nhật'}): ${r.learnersCount} học viên, ${r.stepsCount} khóa học, ${r.formattedRevenue} doanh thu (${r.paidOrders} đơn), ${r.certificatesIssued} chứng chỉ đã cấp`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'fields') {
    const lines = [`- Tổng số lĩnh vực: ${verifiedMetrics.totalFields ?? 0}`];
    if (Array.isArray(verifiedMetrics.byField) && verifiedMetrics.byField.length > 0) {
      lines.push('- Xếp hạng lĩnh vực theo học viên & doanh thu:');
      verifiedMetrics.byField.slice(0, 10).forEach((f, idx) => {
        lines.push(`  ${idx + 1}. ${f.fieldName}: ${f.learnersCount} học viên (${f.percentage ?? 0}%), ${f.coursesCount} khóa học, ${f.paidOrders ?? 0} lượt mua, ${f.formattedRevenue}`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'quiz_attempts') {
    const lines = [
      `- Tổng lượt làm bài thi: ${verifiedMetrics.totalAttempts ?? 0}`,
      `- Điểm trung bình: ${verifiedMetrics.averageScore ?? 0}/10`,
      `- Tỷ lệ đạt (>= 5.0): ${verifiedMetrics.passRate ?? 0}%`,
    ];
    if (Array.isArray(verifiedMetrics.byGrade)) {
      lines.push(`- Phân bổ kết quả: ${verifiedMetrics.byGrade.map((g) => `${g.grade}: ${g.count} bài`).join(', ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'issued_certificates') {
    const lines = [
      `- Tổng chứng chỉ đã cấp: ${verifiedMetrics.totalCertificates ?? 0} (khóa học: ${verifiedMetrics.courseCertificates ?? 0}, lộ trình: ${verifiedMetrics.roadmapCertificates ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.byTitle) && verifiedMetrics.byTitle.length > 0) {
      lines.push('- Chứng chỉ được cấp nhiều nhất:');
      verifiedMetrics.byTitle.slice(0, 10).forEach((c, idx) => {
        lines.push(`  ${idx + 1}. ${c.title}: ${c.count} chứng chỉ`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'coupons') {
    const lines = [
      `- Tổng mã giảm giá: ${verifiedMetrics.totalCoupons ?? 0} (đang hoạt động: ${verifiedMetrics.activeCoupons ?? 0}), tổng lượt dùng: ${verifiedMetrics.totalUsed ?? 0}`,
    ];
    if (Array.isArray(verifiedMetrics.byCoupon)) {
      verifiedMetrics.byCoupon.slice(0, 8).forEach((c, idx) => {
        lines.push(`  ${idx + 1}. ${c.title} (${c.code}): ${c.usedCount}/${c.usageLimit} lượt`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'vouchers') {
    const lines = [
      `- Tổng voucher đổi điểm: ${verifiedMetrics.totalVouchers ?? 0} (đang hoạt động: ${verifiedMetrics.activeVouchers ?? 0}), tổng lượt đổi: ${verifiedMetrics.totalRedeemed ?? 0}`,
    ];
    if (Array.isArray(verifiedMetrics.byVoucher)) {
      verifiedMetrics.byVoucher.slice(0, 8).forEach((v, idx) => {
        lines.push(`  ${idx + 1}. ${v.name}: ${v.redeemed} lượt đổi`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'teacher_withdrawals') {
    return `- Tổng yêu cầu rút tiền: ${verifiedMetrics.totalWithdrawals ?? 0}
- Tổng số tiền: ${verifiedMetrics.formattedTotalAmount || '0 ₫'} (đã chi trả: ${verifiedMetrics.formattedPaidAmount || '0 ₫'}, chờ duyệt: ${verifiedMetrics.formattedPendingAmount || '0 ₫'})`;
  }

  if (col === 'exam_events') {
    return `- Tổng sự kiện kỳ thi: ${verifiedMetrics.totalEvents ?? 0}
- Trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count}`).join(', ')}`;
  }

  if (col === 'aicourseproposals') {
    const lines = [`- Tổng đề xuất khóa học mới từ AI: ${verifiedMetrics.totalProposals ?? 0}`];
    if (Array.isArray(verifiedMetrics.byStatus)) {
      lines.push(`- Trạng thái: ${verifiedMetrics.byStatus.map((s) => `${s.status}: ${s.count}`).join(', ')}`);
    }
    if (Array.isArray(verifiedMetrics.topProposals) && verifiedMetrics.topProposals.length > 0) {
      lines.push('- Top đề xuất khóa học được học viên quan tâm nhất:');
      verifiedMetrics.topProposals.slice(0, 10).forEach((p, i) => {
        lines.push(`  ${i + 1}. ${p.title} (${p.category || 'Chung'}): ${p.demandCount} lượt đề xuất, ${p.distinctStudentCount} học viên, trạng thái: ${p.status}`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'airoadmapproposals') {
    const lines = [`- Tổng đề xuất lộ trình mới từ AI: ${verifiedMetrics.totalProposals ?? 0}`];
    if (Array.isArray(verifiedMetrics.topProposals) && verifiedMetrics.topProposals.length > 0) {
      verifiedMetrics.topProposals.slice(0, 10).forEach((p, i) => {
        lines.push(`  ${i + 1}. ${p.title} (${p.targetRole || 'Chung'}): ${p.demandCount} lượt đề xuất, ${p.distinctStudentCount} học viên, trạng thái: ${p.status}`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'aicareerintents') {
    const lines = [
      `- Tổng nhu cầu nghề nghiệp ghi nhận: ${verifiedMetrics.totalIntents ?? 0} (đã khớp lộ trình: ${verifiedMetrics.matchedCount ?? 0}, chưa khớp: ${verifiedMetrics.unmatchedCount ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.topRoles) && verifiedMetrics.topRoles.length > 0) {
      lines.push('- Top nghề nghiệp được quan tâm nhất:');
      verifiedMetrics.topRoles.slice(0, 10).forEach((r, i) => {
        lines.push(`  ${i + 1}. ${r.normalizedRole}: ${r.count} lượt`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'advisor_logs') {
    return `- Tổng lượt tư vấn AI: ${verifiedMetrics.totalLogs ?? 0}
- Tạo đề xuất mới: ${verifiedMetrics.proposalCreatedCount ?? 0}, lỗi đọc dữ liệu: ${verifiedMetrics.parseErrorCount ?? 0}, thời gian phản hồi TB: ${verifiedMetrics.avgTotalMs ?? 0} ms
- Phân loại phản hồi: ${(verifiedMetrics.byResponseType || []).map((t) => `${t.responseType}: ${t.count}`).join(', ')}`;
  }

  if (col === 'orders') {
    return `- Tổng đơn hàng thanh toán: ${verifiedMetrics.totalOrders ?? 0}
- Theo trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count} đơn (${s.formattedAmount})`).join(', ')}
- Phương thức thanh toán: ${(verifiedMetrics.byPaymentMethod || []).map((m) => `${m.paymentMethod}: ${m.count}`).join(', ')}`;
  }

  if (col === 'sepaypayments') {
    return `- Tổng lượt thanh toán SePay: ${verifiedMetrics.totalPayments ?? 0}
- Theo trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count} lượt (${s.formattedAmount})`).join(', ')}`;
  }

  if (col === 'adminwallets') {
    return `- Tổng khối lượng giao dịch ví tổng: ${verifiedMetrics.formattedVolume || '0 ₫'}
- Đã chi trả cho giảng viên: ${verifiedMetrics.formattedPaidToTeachers || '0 ₫'}
- Phí nền tảng thu được: ${verifiedMetrics.formattedPlatformFees || '0 ₫'}`;
  }

  if (col === 'monthlyexams') {
    return `- Tổng đề thi định kỳ: ${verifiedMetrics.totalMonthlyExams ?? 0}
- Trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count}`).join(', ')}
- Theo lĩnh vực: ${(verifiedMetrics.byField || []).map((f) => `${f.field}: ${f.count}`).join(', ')}`;
  }

  if (col === 'questionbanks') {
    return `- Tổng ngân hàng câu hỏi: ${verifiedMetrics.totalBanks ?? 0}
- Theo loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}
- Trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count}`).join(', ')}`;
  }

  if (col === 'questions') {
    return `- Tổng câu hỏi: ${verifiedMetrics.totalQuestions ?? 0}
- Độ khó: ${(verifiedMetrics.byDifficulty || []).map((d) => `${d.difficulty}: ${d.count}`).join(', ')}
- Loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}`;
  }

  if (col === 'instructorreviews') {
    const lines = [`- Tổng đánh giá giảng viên: ${verifiedMetrics.totalReviews ?? 0}, điểm trung bình: ${verifiedMetrics.averageRating ?? 0}/5 sao`];
    if (Array.isArray(verifiedMetrics.byCourse) && verifiedMetrics.byCourse.length > 0) {
      lines.push(`- Theo khóa học: ${verifiedMetrics.byCourse.slice(0, 8).map((c) => `${c.courseTitle}: ${c.count} đánh giá (${c.avgRating}/5)`).join('; ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'flashcardsets') {
    const lines = [`- Tổng bộ thẻ Flashcard: ${verifiedMetrics.totalSets ?? 0} (${verifiedMetrics.totalCards ?? 0} thẻ, ${verifiedMetrics.totalViews ?? 0} lượt xem, ${verifiedMetrics.totalLearns ?? 0} lượt học)`];
    if (Array.isArray(verifiedMetrics.topSets) && verifiedMetrics.topSets.length > 0) {
      lines.push(`- Top bộ thẻ nổi bật: ${verifiedMetrics.topSets.slice(0, 8).map((s) => `${s.title} (${s.totalLearns} lượt học, ${s.totalViews} lượt xem)`).join('; ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'drivefiles') {
    return `- Tổng tệp tài liệu Drive: ${verifiedMetrics.totalFiles ?? 0} (tổng dung lượng: ${verifiedMetrics.totalSizeMB ?? 0} MB)
- Theo chức năng: ${(verifiedMetrics.byModule || []).map((m) => `${m.module}: ${m.count}`).join(', ')}`;
  }

  if (col === 'messages') {
    return `- Tổng tin nhắn trao đổi: ${verifiedMetrics.totalMessages ?? 0}
- Theo vai trò: ${(verifiedMetrics.bySenderRole || []).map((r) => `${r.senderRole}: ${r.count}`).join(', ')}`;
  }

  if (col === 'notifications') {
    return `- Tổng thông báo: ${verifiedMetrics.totalNotifications ?? 0} (chưa đọc: ${verifiedMetrics.unreadCount ?? 0})
- Theo loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}`;
  }

  if (col === 'analyticsreports') {
    return `- Tổng báo cáo AI quản trị: ${verifiedMetrics.totalReports ?? 0}, thời gian xử lý TB: ${verifiedMetrics.avgExecutionTimeMs ?? 0} ms, tổng token: ${verifiedMetrics.totalTokens ?? 0}
- Theo cấp độ: ${(verifiedMetrics.byLevel || []).map((l) => `${l.level}: ${l.count}`).join(', ')}`;
  }

  if (col === 'permissionauditlogs') {
    return `- Tổng nhật ký thay đổi phân quyền: ${verifiedMetrics.totalCount ?? 0}
- Theo đối tượng: ${(verifiedMetrics.byTargetType || []).map((t) => `${t.targetType}: ${t.count}`).join(', ')}`;
  }

  if (col === 'rolepermissions') {
    return `- Tổng cấu hình quyền theo vai trò: ${verifiedMetrics.totalCount ?? 0}
- Theo vai trò: ${(verifiedMetrics.byRole || []).map((r) => `${r.role}: ${r.count}`).join(', ')}`;
  }

  if (col === 'resources') {
    return `- Tổng tài nguyên phân quyền: ${verifiedMetrics.totalCount ?? 0}
- Theo nhóm: ${(verifiedMetrics.byGroup || []).map((g) => `${g.group}: ${g.count}`).join(', ')}`;
  }

  if (col === 'student_transactions' || verifiedMetrics.totalRevenue !== undefined) {
    const lines = [
      `- Doanh thu thực nhận (${curLabel}): ${verifiedMetrics.formattedTotalRevenue || '0 ₫'}`,
      `- Tổng số đơn (${curLabel}): ${verifiedMetrics.totalTransactions ?? fallbackCount}`,
      `- Giá trị đơn trung bình: ${verifiedMetrics.formattedAOV || '0 ₫'}`,
    ];
    if (Array.isArray(verifiedMetrics.byCourse) && verifiedMetrics.byCourse.length > 0) {
      lines.push(`- Xếp hạng khóa học theo doanh thu (${curLabel}):`);
      verifiedMetrics.byCourse.slice(0, 10).forEach((c, idx) => {
        lines.push(`  ${idx + 1}. ${c.courseTitle}: ${c.formattedRevenue} (${c.count} giao dịch, ${c.percentage}%)`);
      });
    }
    if (verifiedMetrics.comparePeriod) {
      lines.push(`- Kỳ so sánh (${compLabel}): Doanh thu ${verifiedMetrics.comparePeriod.formattedTotalRevenue || '0 ₫'}, ${verifiedMetrics.comparePeriod.transactionCount ?? 0} giao dịch, Tăng trưởng: ${verifiedMetrics.comparePeriod.formattedGrowthRate}`);
    }
    return lines.join('\n');
  }

  return `- Dữ liệu: ${COLLECTION_DISPLAY_NAMES[col] || 'Dữ liệu hệ thống StudyHub'}
- Tổng số bản ghi: ${verifiedMetrics.totalCount ?? fallbackCount}`;
}

/**
 * Run Insight Agent
 */
export async function runInsightAgent({ query = '', analysisPlan, queryData = [], verifiedMetrics = null, crossCheckResult = null }) {
  const safeDataSample = Array.isArray(queryData) ? queryData.slice(0, 25) : [];

  let discrepancyAlert = '';
  if (crossCheckResult && crossCheckResult.isValid === false && crossCheckResult.discrepancy) {
    discrepancyAlert = `
[CẢNH BÁO ĐỐI SOÁT DỮ LIỆU]:
Phát hiện sai lệch giữa số liệu truy vấn tạm thời (${crossCheckResult.discrepancy.analystRevenue} ₫, ${crossCheckResult.discrepancy.analystCount} giao dịch) 
và số liệu chuẩn đã kiểm chứng (${crossCheckResult.discrepancy.groundTruthRevenue} ₫, ${crossCheckResult.discrepancy.groundTruthCount} giao dịch). Độ lệch: ${crossCheckResult.discrepancy.diffPercentage}%.
YÊU CẦU: Hãy nêu ngắn gọn sự chênh lệch này bằng tiếng Việt dễ hiểu trong executiveSummary, chỉ dùng số liệu chuẩn đã kiểm chứng và không đưa ra nhận định giả định.
`;
  }

  const colKey = analysisPlan?.primaryCollection || verifiedMetrics?.collection || 'student_transactions';
  const friendlySourceName = COLLECTION_DISPLAY_NAMES[colKey] || 'Dữ liệu hệ thống StudyHub';
  const groundTruthSection = formatGroundTruthForPrompt(verifiedMetrics, safeDataSample.length, analysisPlan);

  const promptPayload = `
CÂU HỎI GỐC CỦA ADMIN: "${query || analysisPlan?.userGoal || ''}"

KẾ HOẠCH PHÂN TÍCH:
- Mục tiêu: ${analysisPlan?.userGoal || 'Phân tích hiệu quả kinh doanh'}
- Nguồn dữ liệu: ${friendlySourceName}
- Khoảng thời gian: ${JSON.stringify(analysisPlan?.timeRange || {})}
${discrepancyAlert}
SỐ LIỆU ĐÃ ĐỐI SOÁT KIỂM CHỨNG:
${groundTruthSection}

DỮ LIỆU THỰC TẾ TRUY VẤN ĐƯỢC:
${JSON.stringify(sanitizeDataForInsight(safeDataSample), null, 2)}

Hãy đưa ra các nhận định kinh doanh sâu sắc nhưng thật DỄ HIỂU cho người quản trị không chuyên kỹ thuật.
QUY TẮC BẮT BUỘC: 
1. TRẢ LỜI TRỰC TIẾP ĐÚNG CÂU HỎI GỐC CỦA ADMIN trong executiveSummary và keyFindings (ví dụ: nếu Admin hỏi "Top 5 khóa học có doanh thu cao nhất", BẮT BUỘC liệt kê rõ tên và doanh thu + số giao dịch của từng khóa học từ vị trí 1 đến 5 từ dữ liệu đã kiểm chứng, KHÔNG chỉ nói tổng doanh thu toàn hệ thống).
2. TUYỆT ĐỐI KHÔNG xuất hiện tên bảng database, tên biến code hay thuật ngữ kỹ thuật (student_transactions, users, courses, totalRevenue, originalPrice, courseId, courseInfo, _id, currentPeriod, comparePeriod, join, [], status: paid, AOV) trong BẤT KỲ trường nào của JSON. Hãy viết hoàn toàn bằng tiếng Việt đời thường, tự nhiên.
3. Mọi Key Finding phải có "evidenceMetric" (tên chỉ số tiếng Việt), "evidenceValue" (con số rõ ràng) và "evidenceSource" (tên nguồn dữ liệu tiếng Việt). Không suy đoán vô căn cứ.
4. Ngắn gọn, súc tích: Tối đa 3-5 Key Findings trọng tâm nhất và 2-3 Actionable Recommendations (mỗi mục 1-2 câu). Tránh viết rườm rà dài dòng.
`;

  const messages = [
    { role: 'system', content: INSIGHT_SYSTEM_PROMPT },
    { role: 'user', content: promptPayload }
  ];

  try {
    console.log('[InsightAgent] Requesting Evidence-Based Insights from LLM...');
    const response = await adminAiClient.chatCompletion({
      messages,
      temperature: 0.2,
      max_tokens: 4000,
      timeoutMs: 60000,
    });

    const replyContent = response?.choices?.[0]?.message?.content || '';
    console.log('[InsightAgent] Raw reply content:', replyContent);
    const parsedInsights = extractJsonFromResponse(replyContent);

    if (!parsedInsights || typeof parsedInsights !== 'object') {
      throw new Error('Insight Agent không thể sinh JSON nhận định hợp lệ');
    }

    const keyFindings = Array.isArray(parsedInsights.keyFindings)
      ? parsedInsights.keyFindings.map((item) => ({
          finding: humanizeBusinessText(item.finding || 'Phát hiện dữ liệu'),
          evidenceMetric: humanizeMetricLabel(item.evidenceMetric),
          evidenceValue: humanizeBusinessText(item.evidenceValue || verifiedMetrics?.formattedTotalRevenue || '0 ₫'),
          evidenceSource: humanizeSourceLabel(item.evidenceSource, verifiedMetrics?.collection),
          significance: humanizeBusinessText(item.significance || 'Có ý nghĩa quan trọng đối với hoạt động hệ thống'),
        }))
      : [];

    const actionableRecommendations = Array.isArray(parsedInsights.actionableRecommendations)
      ? parsedInsights.actionableRecommendations.map((rec) => humanizeBusinessText(rec))
      : ['Tăng cường truyền thông cho các khóa học mũi nhọn', 'Theo dõi sát tiến độ hoàn thành bài thi của học viên'];

    console.log(`[InsightAgent] Insights generated successfully (${keyFindings.length} findings, ${actionableRecommendations.length} recommendations).`);

    return {
      success: true,
      insights: {
        executiveSummary: humanizeBusinessText(parsedInsights.executiveSummary || 'Tóm tắt phân tích hiệu quả hoạt động StudyHub.'),
        keyFindings,
        actionableRecommendations,
      }
    };
  } catch (err) {
    console.error('[InsightAgent] Error:', err.message);

    // Deterministic fallback insight based on real verified numbers and collection
    const col = verifiedMetrics?.collection;
    const goalText = `${query || ''} ${analysisPlan?.userGoal || ''}`.toLowerCase();

    if (col === 'users') {
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Hệ thống hiện có ${verifiedMetrics?.totalStudents ?? 0} học viên và ${verifiedMetrics?.totalTeachers ?? 0} giảng viên (tổng cộng ${verifiedMetrics?.totalCount ?? 0} tài khoản).`,
          keyFindings: [
            {
              finding: 'Tổng số học viên đã được đối soát trực tiếp trên hệ thống.',
              evidenceMetric: 'Tổng số học viên',
              evidenceValue: `${verifiedMetrics?.totalStudents ?? 0} học viên`,
              evidenceSource: 'Danh sách người dùng',
              significance: 'Phản ánh quy mô người học hiện tại trên hệ thống',
            },
          ],
          actionableRecommendations: [
            'Theo dõi tỷ lệ học viên hoạt động định kỳ để đánh giá mức độ gắn kết.',
          ],
        },
      };
    }

    if (col === 'courses') {
      const topList = Array.isArray(verifiedMetrics?.topCoursesByStudents) ? verifiedMetrics.topCoursesByStudents.slice(0, 5) : [];
      const topText = topList.length > 0
        ? ` Các khóa học nổi bật: ${topList.map((c, i) => `${i + 1}. ${c.courseTitle} (${c.studentCount} học viên)`).join('; ')}.`
        : '';
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Hệ thống hiện ghi nhận ${verifiedMetrics?.totalCourses ?? 0} khóa học.${topText}`,
          keyFindings: [
            {
              finding: 'Tổng số khóa học đã được đối soát trực tiếp trên hệ thống.',
              evidenceMetric: 'Tổng số khóa học',
              evidenceValue: `${verifiedMetrics?.totalCourses ?? 0} khóa học`,
              evidenceSource: 'Danh sách khóa học',
              significance: 'Phản ánh quy mô danh mục nội dung đào tạo hiện có',
            },
          ],
          actionableRecommendations: [
            'Tập trung quảng bá và cải thiện nội dung cho các khóa học có lượng học viên cao.',
          ],
        },
      };
    }

    if (col === 'roadmaps') {
      const list = Array.isArray(verifiedMetrics?.byRoadmap) ? verifiedMetrics.byRoadmap : [];
      if (list.length > 0) {
        const topLines = list.slice(0, 5).map((r, i) => `${i + 1}. ${r.roadmapTitle} (${r.learnersCount} học viên, ${r.stepsCount} khóa học, ${r.formattedRevenue})`);
        return {
          success: false,
          error: err.message,
          insights: {
            executiveSummary: `Hệ thống hiện có ${verifiedMetrics.totalRoadmaps || list.length} lộ trình học tập. Dẫn đầu là:\n${topLines.join('\n')}`,
            keyFindings: list.slice(0, 5).map((r, i) => ({
              finding: `#${i + 1}: ${r.roadmapTitle} thu hút ${r.learnersCount} học viên qua ${r.stepsCount} khóa học.`,
              evidenceMetric: 'Số lượng học viên theo lộ trình',
              evidenceValue: `${r.learnersCount} học viên • ${r.formattedRevenue}`,
              evidenceSource: 'Lộ trình học tập & Lịch sử giao dịch',
              significance: i === 0 ? 'Lộ trình đang được học viên quan tâm nhiều nhất' : `Xếp hạng #${i + 1} về mức độ tham gia`,
            })),
            actionableRecommendations: [
              'Đẩy mạnh truyền thông và bổ sung bài thực hành cho lộ trình có nhiều học viên nhất để tăng tỷ lệ cấp chứng chỉ.',
            ],
          },
        };
      }
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: 'Hiện hệ thống chưa ghi nhận lộ trình học tập nào.',
          keyFindings: [
            {
              finding: 'Chưa có lộ trình học tập để xếp hạng.',
              evidenceMetric: 'Số lượng lộ trình',
              evidenceValue: '0 lộ trình',
              evidenceSource: 'Lộ trình học tập',
              significance: 'Cần tạo thêm lộ trình học tập cho học viên theo dõi',
            },
          ],
          actionableRecommendations: ['Thiết lập các lộ trình học tập trọng tâm theo vị trí nghề nghiệp.'],
        },
      };
    }

    if (col === 'fields') {
      const list = Array.isArray(verifiedMetrics?.byField) ? verifiedMetrics.byField.slice(0, 5) : [];
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Hệ thống hiện có ${verifiedMetrics?.totalFields ?? 0} lĩnh vực đào tạo.${list.length ? `\n${list.map((f, i) => `${i + 1}. ${f.fieldName}: ${f.learnersCount} học viên (${f.formattedRevenue})`).join('\n')}` : ''}`,
          keyFindings: list.map((f) => ({
            finding: `${f.fieldName} có ${f.learnersCount} học viên và ${f.coursesCount} khóa học.`,
            evidenceMetric: 'Số học viên theo lĩnh vực',
            evidenceValue: `${f.learnersCount} học viên • ${f.formattedRevenue}`,
            evidenceSource: 'Danh mục lĩnh vực',
            significance: 'Phản ánh nhu cầu học tập theo chuyên môn',
          })),
          actionableRecommendations: ['Ưu tiên mở rộng khóa học mới ở các lĩnh vực có lượng học viên cao nhất.'],
        },
      };
    }

    if (col === 'quiz_attempts') {
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Hệ thống ghi nhận ${verifiedMetrics?.totalAttempts ?? 0} lượt làm bài với điểm trung bình ${verifiedMetrics?.averageScore ?? 0}/10 và tỷ lệ đạt ${verifiedMetrics?.passRate ?? 0}%.`,
          keyFindings: [
            {
              finding: `Điểm trung bình toàn hệ thống đạt ${verifiedMetrics?.averageScore ?? 0}/10.`,
              evidenceMetric: 'Điểm trung bình',
              evidenceValue: `${verifiedMetrics?.averageScore ?? 0}/10 (đạt ${verifiedMetrics?.passRate ?? 0}%)`,
              evidenceSource: 'Kết quả làm bài kiểm tra',
              significance: 'Đánh giá chất lượng tiếp thu chung của học viên',
            },
          ],
          actionableRecommendations: ['Rà soát các bài kiểm tra có nhiều học viên chưa đạt để bổ sung nội dung ôn tập.'],
        },
      };
    }

    if (col === 'issued_certificates') {
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Hệ thống đã cấp ${verifiedMetrics?.totalCertificates ?? 0} chứng chỉ (gồm ${verifiedMetrics?.courseCertificates ?? 0} chứng chỉ khóa học và ${verifiedMetrics?.roadmapCertificates ?? 0} chứng chỉ lộ trình).`,
          keyFindings: [
            {
              finding: `Tổng cộng ${verifiedMetrics?.totalCertificates ?? 0} chứng chỉ đã được cấp cho học viên.`,
              evidenceMetric: 'Số chứng chỉ đã cấp',
              evidenceValue: `${verifiedMetrics?.totalCertificates ?? 0} chứng chỉ`,
              evidenceSource: 'Danh sách chứng chỉ đã cấp',
              significance: 'Phản ánh mức độ hoàn thành mục tiêu học tập của học viên',
            },
          ],
          actionableRecommendations: ['Khuyến khích học viên hoàn thành các khóa học còn thiếu để nhận chứng chỉ lộ trình.'],
        },
      };
    }

    const byCourse = Array.isArray(verifiedMetrics?.byCourse) ? verifiedMetrics.byCourse : [];
    const wantsTopCourses = /\btop\s*\d*/i.test(goalText) || goalText.includes('khóa học') || goalText.includes('khoá học');
    const topMatch = goalText.match(/\btop\s*(\d+)\b/i);
    const topN = topMatch ? Math.min(10, Math.max(1, parseInt(topMatch[1], 10))) : 5;

    if (byCourse.length > 0 && wantsTopCourses) {
      const topCourses = byCourse.slice(0, topN);
      const listSummary = topCourses
        .map((c, i) => `${i + 1}. ${c.courseTitle} (${c.formattedRevenue}, ${c.count} giao dịch)`)
        .join('; ');
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Top ${topCourses.length} khóa học có doanh thu cao nhất (trên tổng ${verifiedMetrics?.formattedTotalRevenue || '0 ₫'} / ${verifiedMetrics?.totalTransactions || 0} giao dịch): ${listSummary}.`,
          keyFindings: topCourses.map((c, i) => ({
            finding: `#${i + 1}: ${c.courseTitle} đóng góp ${c.percentage}% tổng doanh thu.`,
            evidenceMetric: 'Doanh thu theo khóa học',
            evidenceValue: `${c.formattedRevenue} (${c.count} giao dịch)`,
            evidenceSource: 'Lịch sử giao dịch đã thanh toán',
            significance: i === 0 ? 'Khóa học dẫn đầu về doanh thu trên hệ thống' : `Xếp hạng #${i + 1} theo doanh thu thực nhận`,
          })),
          actionableRecommendations: [
            'Tiếp tục đầu tư và quảng bá cho nhóm khóa học dẫn đầu doanh thu để duy trì đà tăng trưởng.',
          ],
        },
      };
    }

    if (col && col !== 'student_transactions') {
      const displayName = COLLECTION_DISPLAY_NAMES[col] || 'Dữ liệu hệ thống StudyHub';
      const totalCount = verifiedMetrics?.totalCount ?? 0;
      return {
        success: false,
        error: err.message,
        insights: {
          executiveSummary: `Dữ liệu ${displayName.toLowerCase()} đã được đối soát trực tiếp trên hệ thống với tổng cộng ${totalCount} bản ghi.`,
          keyFindings: [
            {
              finding: `Hệ thống ghi nhận ${totalCount} bản ghi thuộc mục ${displayName}.`,
              evidenceMetric: `Tổng số (${displayName})`,
              evidenceValue: `${totalCount}`,
              evidenceSource: displayName,
              significance: 'Số liệu được đối soát trực tiếp từ cơ sở dữ liệu StudyHub',
            },
          ],
          actionableRecommendations: [
            `Tiếp tục theo dõi xu hướng biến động của ${displayName.toLowerCase()} để hỗ trợ quyết định vận hành.`,
          ],
        },
      };
    }

    return {
      success: false,
      error: err.message,
      insights: {
        executiveSummary: `Hệ thống ghi nhận tổng doanh thu đạt ${verifiedMetrics?.formattedTotalRevenue || '0 ₫'} qua ${verifiedMetrics?.totalTransactions || 0} giao dịch.`,
        keyFindings: [
          {
            finding: 'Tổng doanh thu thực nhận đã được đối soát chính xác trên hệ thống.',
            evidenceMetric: 'Tổng doanh thu',
            evidenceValue: verifiedMetrics?.formattedTotalRevenue || '0 ₫',
            evidenceSource: 'Lịch sử giao dịch đã thanh toán',
            significance: 'Đảm bảo tính minh bạch và chính xác của dòng tiền',
          }
        ],
        actionableRecommendations: [
          'Tiếp tục theo dõi các khóa học có doanh thu ổn định để lên kế hoạch mở rộng nội dung đào tạo.',
        ]
      }
    };
  }
}

export default {
  runInsightAgent,
  COLLECTION_DISPLAY_NAMES,
  humanizeMetricLabel,
  humanizeSourceLabel,
  sanitizeDataForInsight,
  humanizeBusinessText,
};
