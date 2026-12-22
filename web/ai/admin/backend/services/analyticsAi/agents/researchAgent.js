import adminAiClient from '../core/adminAiClient.js';
import { RESEARCH_SYSTEM_PROMPT } from '../prompts/research.prompt.js';
import { resolveCollectionName } from '../core/collectionRegistry.js';

/**
 * Safely parse JSON from LLM response (handles markdown fenced code blocks)
 */
export function extractJsonFromResponse(text) {
  if (!text || typeof text !== 'string') return null;

  // 1. Check for ```json ... ``` or ``` ... ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonString = codeBlockMatch ? codeBlockMatch[1].trim() : text.trim();

  try {
    return JSON.parse(jsonString);
  } catch (err) {
    // 2. Fallback: find first { or [ and last matching } or ]
    const firstBrace = jsonString.indexOf('{');
    const firstBracket = jsonString.indexOf('[');
    let start = -1;
    let end = -1;

    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      start = firstBrace;
      end = jsonString.lastIndexOf('}');
    } else if (firstBracket !== -1) {
      start = firstBracket;
      end = jsonString.lastIndexOf(']');
    }

    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(jsonString.substring(start, end + 1));
      } catch (innerErr) {
        return null;
      }
    }
    return null;
  }
}

/**
 * Safely convert a date-like value to ISO string, or return null for all-time / invalid values.
 */
function toIsoOrNull(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (!trimmed || trimmed === 'null' || trimmed === 'all' || trimmed === 'all_time' || trimmed === 'all-time') {
      return null;
    }
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Infer fallback collection from Vietnamese query keywords when LLM Research fails.
 */
export function inferFallbackCollection(query) {
  const q = (query || '').toLowerCase();
  if (q.includes('lĩnh vực')) return 'fields';
  if (q.includes('đề xuất lộ trình')) return 'airoadmapproposals';
  if (q.includes('đề xuất khóa học') || q.includes('đề xuất khoá học') || q.includes('đề xuất mở khóa') || q.includes('đề xuất')) return 'aicourseproposals';
  if (q.includes('lộ trình')) return 'roadmaps';
  if (q.includes('nghề nghiệp')) return 'aicareerintents';
  if (q.includes('rút tiền')) return 'teacher_withdrawals';
  if (q.includes('voucher')) return 'vouchers';
  if (q.includes('coupon') || q.includes('mã giảm giá')) return 'coupons';
  if (q.includes('chứng chỉ')) return 'issued_certificates';
  if (q.includes('sự kiện')) return 'exam_events';
  if (q.includes('đề thi')) return 'monthlyexams';
  if (q.includes('ngân hàng câu hỏi')) return 'questionbanks';
  if (q.includes('câu hỏi')) return 'questions';
  if (q.includes('bài thi') || q.includes('điểm')) return 'quiz_attempts';
  if (q.includes('đánh giá giảng viên') || q.includes('review')) return 'instructorreviews';
  if (q.includes('flashcard') || q.includes('thẻ ghi nhớ')) return 'flashcardsets';
  if (q.includes('sepay')) return 'sepaypayments';
  if (q.includes('đơn hàng')) return 'orders';
  if (q.includes('ví tổng') || q.includes('ví')) return 'adminwallets';
  if (q.includes('drive') || q.includes('tài liệu')) return 'drivefiles';
  if (q.includes('tin nhắn')) return 'messages';
  if (q.includes('thông báo')) return 'notifications';
  if (q.includes('phân quyền') || q.includes('quyền')) return 'rolepermissions';
  if (q.includes('doanh thu') || q.includes('doanh số') || q.includes('giao dịch')) return 'student_transactions';
  if (q.includes('khóa học') || q.includes('khoá học')) return 'courses';
  if (q.includes('học viên') || q.includes('giảng viên') || q.includes('người dùng')) return 'users';
  return 'student_transactions';
}

/**
 * Run Research Agent
 */
export async function runResearchAgent({ query, currentSystemDate = new Date().toISOString() }) {
  if (!query || typeof query !== 'string') {
    throw new Error('Research Agent requires a valid query string');
  }

  const userPrompt = `
Thời điểm hệ thống hiện tại: ${currentSystemDate}
Câu hỏi phân tích từ Admin: "${query}"

BẮT BUỘC: CHỈ trả về đúng 1 khối JSON hợp lệ duy nhất trong \`\`\`json ... \`\`\`, TUYỆT ĐỐI KHÔNG có bất kỳ lời dẫn hay chữ nào bên ngoài.
Bắt buộc dùng các key: "intent", "userGoal", "timeRange", "primaryCollection", "secondaryCollections", "targetMetrics", "requiresVisualization", "requiresDeepInsights".
Trong "timeRange", bắt buộc định dạng:
{
  "currentPeriod": { "from": "ISO_STRING hoặc null nếu toàn thời gian", "to": "ISO_STRING hoặc null nếu toàn thời gian", "label": "string" },
  "comparePeriod": { "from": "ISO_STRING", "to": "ISO_STRING", "label": "string" } // hoặc null nếu không so sánh
}
Lưu ý: Nếu câu hỏi không nêu rõ khoảng thời gian cụ thể (ví dụ "hiện nay", "trên hệ thống", "tổng số", "Top 5..."), hãy đặt "currentPeriod": { "from": null, "to": null, "label": "Toàn thời gian" } và "comparePeriod": null.
`;

  const messages = [
    { role: 'system', content: RESEARCH_SYSTEM_PROMPT },
    { role: 'user', content: userPrompt }
  ];

  try {
    const response = await adminAiClient.chatCompletion({
      messages,
      temperature: 0.1,
      max_tokens: 3500,
    });

    const replyContent = response?.choices?.[0]?.message?.content || '';
    const parsedPlan = extractJsonFromResponse(replyContent);

    if (!parsedPlan || typeof parsedPlan !== 'object') {
      throw new Error('Research Agent không thể sinh JSON kế hoạch hợp lệ');
    }

    // Validate and sanitize collection (supports real MongoDB names and snake_case aliases)
    const primaryCollection = resolveCollectionName(parsedPlan.primaryCollection) || 'student_transactions';

    const secondaryCollections = Array.isArray(parsedPlan.secondaryCollections)
      ? Array.from(
          new Set(
            parsedPlan.secondaryCollections
              .map((c) => resolveCollectionName(c))
              .filter(Boolean)
          )
        )
      : [];

    // Normalize timeRange
    let timeRange = parsedPlan.timeRange;
    if (!timeRange || typeof timeRange !== 'object') {
      timeRange = {};
    }

    // Normalize currentPeriod
    if (timeRange.currentPeriod && typeof timeRange.currentPeriod === 'object') {
      timeRange.currentPeriod = {
        from: toIsoOrNull(timeRange.currentPeriod.from),
        to: toIsoOrNull(timeRange.currentPeriod.to),
        label: timeRange.currentPeriod.label || (timeRange.currentPeriod.from || timeRange.currentPeriod.to ? 'Kỳ phân tích' : 'Toàn thời gian'),
      };
    } else if (timeRange.primary) {
      const parts = String(timeRange.primary).split('/');
      const from = toIsoOrNull(parts[0]);
      const to = toIsoOrNull(parts[1] || parts[0]);
      timeRange.currentPeriod = {
        from,
        to,
        label: from || to ? 'Kỳ phân tích' : 'Toàn thời gian',
      };
    } else if (timeRange.from || timeRange.to) {
      const from = toIsoOrNull(timeRange.from);
      const to = toIsoOrNull(timeRange.to);
      timeRange.currentPeriod = {
        from,
        to,
        label: from || to ? 'Kỳ phân tích' : 'Toàn thời gian',
      };
    } else {
      timeRange.currentPeriod = {
        from: null,
        to: null,
        label: 'Toàn thời gian',
      };
    }

    // Normalize comparePeriod
    if (timeRange.comparePeriod && typeof timeRange.comparePeriod === 'object') {
      const compFrom = toIsoOrNull(timeRange.comparePeriod.from);
      const compTo = toIsoOrNull(timeRange.comparePeriod.to);
      timeRange.comparePeriod = compFrom || compTo
        ? {
            from: compFrom,
            to: compTo,
            label: timeRange.comparePeriod.label || 'Kỳ đối chiếu',
          }
        : null;
    } else if (timeRange.baseline) {
      const parts = String(timeRange.baseline).split('/');
      const compFrom = toIsoOrNull(parts[0]);
      const compTo = toIsoOrNull(parts[1] || parts[0]);
      timeRange.comparePeriod = compFrom || compTo
        ? {
            from: compFrom,
            to: compTo,
            label: 'Kỳ đối chiếu',
          }
        : null;
    } else {
      timeRange.comparePeriod = null;
    }

    return {
      success: true,
      plan: {
        intent: parsedPlan.intent || 'general_analytics',
        userGoal: parsedPlan.userGoal || query,
        timeRange,
        primaryCollection,
        secondaryCollections,
        targetMetrics: Array.isArray(parsedPlan.targetMetrics) ? parsedPlan.targetMetrics : [],
        requiresVisualization: parsedPlan.requiresVisualization !== false,
        requiresDeepInsights: parsedPlan.requiresDeepInsights !== false
      }
    };
  } catch (error) {
    console.error('[ResearchAgent] Error:', error.message);
    const fallbackCol = inferFallbackCollection(query);
    return {
      success: false,
      error: error.message,
      // Fallback plan inferred from Vietnamese query keywords
      plan: {
        intent: 'fallback_analytics',
        userGoal: query,
        timeRange: {
          currentPeriod: {
            from: null,
            to: null,
            label: 'Toàn thời gian'
          },
          comparePeriod: null,
        },
        primaryCollection: fallbackCol,
        secondaryCollections: fallbackCol === 'fields' || fallbackCol === 'roadmaps' ? ['courses', 'student_transactions'] : ['courses'],
        targetMetrics: fallbackCol === 'student_transactions'
          ? [{ name: 'totalRevenue', field: 'receivedAmount', aggregation: 'sum' }]
          : [],
        requiresVisualization: true,
        requiresDeepInsights: true
      }
    };
  }
}

export default { runResearchAgent, inferFallbackCollection };
