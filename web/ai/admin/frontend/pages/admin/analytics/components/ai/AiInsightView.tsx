import React from 'react';
import { AiReport, AiKeyFinding } from '../../types/aiAnalytics.types';
import { AIMarkdownMessage } from '@/components/common/AIMarkdownMessage';

interface AiInsightViewProps {
  report: AiReport;
}

const SOURCE_LABELS: Record<string, string> = {
  student_transactions: 'Lịch sử giao dịch đã thanh toán',
  users: 'Danh sách người dùng',
  courses: 'Danh sách khóa học',
  fields: 'Danh mục lĩnh vực',
  subjects: 'Danh mục môn học',
  quiz_attempts: 'Kết quả làm bài kiểm tra',
  quizzes: 'Danh sách bài kiểm tra',
  roadmaps: 'Lộ trình học tập',
  issued_certificates: 'Danh sách chứng chỉ đã cấp',
  coupons: 'Mã giảm giá',
  vouchers: 'Voucher đổi điểm',
  teacher_withdrawals: 'Yêu cầu rút tiền giảng viên',
  exam_events: 'Sự kiện kỳ thi',
};

function formatMetricLabel(raw?: string): string {
  if (!raw) return 'Chỉ số kinh doanh';
  const trimmed = raw.trim();
  if (!trimmed) return 'Chỉ số kinh doanh';

  const rules: Array<{ pattern: RegExp; label: string }> = [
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
    if (rule.pattern.test(trimmed)) return rule.label;
  }

  return trimmed
    .replace(/\([^)]*([a-z][A-Z]|_|courseId|Period|Current|Compare|join)[^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || 'Chỉ số kinh doanh';
}

function formatSourceLabel(raw?: string): string {
  if (!raw) return 'Dữ liệu hệ thống StudyHub';
  const trimmed = raw.trim();
  if (!trimmed) return 'Dữ liệu hệ thống StudyHub';

  const lower = trimmed.toLowerCase();
  const hasTransactions = lower.includes('student_transactions');
  const hasCourses = lower.includes('courses') || lower.includes('courseinfo') || lower.includes('join');

  if (hasTransactions && hasCourses) {
    return 'Lịch sử giao dịch & Danh sách khóa học';
  }

  const looksTechnical =
    /_|status:|role:|join|lookup|collection|query|period|courseid|courseinfo|pending|paid/i.test(trimmed);

  if (looksTechnical) {
    const matched: string[] = [];
    for (const [key, label] of Object.entries(SOURCE_LABELS)) {
      if (lower.includes(key) && !matched.includes(label)) {
        matched.push(label);
      }
    }
    if (matched.length > 0) return matched.slice(0, 2).join(' & ');
    return 'Dữ liệu hệ thống StudyHub';
  }

  return trimmed;
}

function humanizeBusinessText(text?: string | null): string {
  if (!text) return '';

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

export const AiInsightView: React.FC<AiInsightViewProps> = ({ report }) => {
  const { insights, directAnswer, warnings = [], error, status, level } = report;

  // Level 0 / Direct Informational Answer
  if (level === 0 || directAnswer) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-6 shadow-2xs space-y-3 font-sans">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">
            Thông tin phản hồi từ hệ thống
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Câu trả lời trực tiếp do AI tổng hợp theo thông tin truy vấn.
          </p>
        </div>
        <AIMarkdownMessage
          content={humanizeBusinessText(directAnswer || insights?.executiveSummary)}
          size="sm"
          className="text-xs sm:text-[13px] text-slate-700"
        />
      </div>
    );
  }

  // Failed state
  if (status === 'failed') {
    return (
      <div className="bg-rose-50/80 border border-rose-300 rounded-xl p-5 shadow-2xs space-y-2 font-sans">
        <div className="font-bold text-rose-950 text-sm">
          Quá trình phân tích gặp sự cố
        </div>
        <p className="text-xs text-rose-700 leading-relaxed">
          {error || 'Không thể trích xuất nhận định do lỗi dữ liệu hoặc pipeline bị từ chối.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* ── 1. Executive Summary ────────────────────────────────────── */}
      {insights?.executiveSummary && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-3">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Tóm tắt nhận định quản trị
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Đánh giá tổng quan và kết luận phân tích từ dữ liệu kinh doanh.
            </p>
          </div>
          <AIMarkdownMessage
            content={humanizeBusinessText(insights.executiveSummary)}
            size="sm"
            className="text-xs sm:text-[13px] text-slate-700"
          />
        </div>
      )}

      {/* ── 2. Warnings Banner (if any) ─────────────────────────────── */}
      {warnings && warnings.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-300 rounded-[7px] p-4 sm:p-5 text-xs text-amber-950 space-y-2 shadow-2xs">
          <div className="font-bold text-amber-900 text-xs flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Lưu ý đối soát số liệu:
          </div>
          <div className="space-y-1.5 pl-3.5">
            {warnings.map((w, idx) => (
              <div key={idx} className="text-xs text-amber-900/90 leading-relaxed">
                • {w}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 3. Key Findings with Evidence (Wrapped in Card) ─────────── */}
      {insights?.keyFindings && insights.keyFindings.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Các điểm nổi bật từ dữ liệu
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Bằng chứng số liệu thực tế được đối soát và trích xuất từ hệ thống.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {insights.keyFindings.map((finding: AiKeyFinding, idx: number) => (
              <div
                key={idx}
                className="bg-slate-50/60 border border-slate-200 rounded-[7px] p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <AIMarkdownMessage
                    content={humanizeBusinessText(finding.finding)}
                    size="sm"
                    className="text-xs sm:text-[13px] text-slate-900 leading-snug [&_p]:font-semibold"
                  />
                </div>

                {/* Evidence Box */}
                <div className="bg-white border border-slate-200 rounded-[5px] p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 font-medium shrink-0">Bằng chứng:</span>
                    <span className="font-bold text-[#0056D2] tabular-nums text-right">
                      {humanizeBusinessText(finding.evidenceValue)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1.5 border-t border-slate-100">
                    <span>Chỉ số: {formatMetricLabel(finding.evidenceMetric)}</span>
                    <span title={formatSourceLabel(finding.evidenceSource)}>Nguồn: {formatSourceLabel(finding.evidenceSource)}</span>
                  </div>
                </div>

                {finding.significance && (
                  <div className="text-xs text-slate-600 leading-relaxed pt-1 flex items-start gap-1">
                    <span className="font-semibold text-slate-700 shrink-0">Ý nghĩa:</span>
                    <AIMarkdownMessage
                      content={humanizeBusinessText(finding.significance)}
                      size="sm"
                      className="text-xs text-slate-600 flex-1 [&_p]:inline"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 4. Actionable Recommendations ───────────────────────────── */}
      {insights?.actionableRecommendations && insights.actionableRecommendations.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Đề xuất hành động thực tiễn
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Các khuyến nghị tối ưu hóa vận hành và kinh doanh dựa trên dữ liệu phân tích.
            </p>
          </div>

          <div className="space-y-2.5">
            {insights.actionableRecommendations.map((rec: string, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed"
              >
                <span className="w-5 h-5 rounded-md bg-[#0056D2] text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <AIMarkdownMessage
                  content={humanizeBusinessText(rec)}
                  size="sm"
                  className="text-xs text-slate-800 flex-1"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AiInsightView;
