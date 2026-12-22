import adminAiClient from './adminAiClient.js';
import { runResearchAgent } from '../agents/researchAgent.js';
import { runDataAnalystAgent } from '../agents/dataAnalystAgent.js';
import { runVisualizationAgent } from '../agents/visualizationAgent.js';
import { runInsightAgent } from '../agents/insightAgent.js';
import MathCrossChecker from './crossChecker.service.js';
import AnalyticsReport from '../../../models/analyticsAi/analyticsReport.model.js';
import { resolveCollectionName } from './collectionRegistry.js';

export const SUPERVISOR_STATES = {
  IDLE: 'idle',
  CLASSIFYING: 'classifying',
  RESEARCHING: 'researching',
  ANALYZING: 'analyzing',
  VALIDATING: 'validating',
  EXECUTING: 'executing',
  VISUALIZING: 'visualizing',
  GENERATING_INSIGHTS: 'generating_insights',
  COMPLETED: 'completed',
  COMPLETED_WITH_WARNINGS: 'completed_with_warnings',
  FAILED: 'failed',
};

/**
 * Classify User Question into 4 Levels:
 * Level 0: Informational / System capabilities / Greetings (No DB access)
 * Level 1: Simple metric count / single fact inquiry
 * Level 2: Visual dashboard / Chart / Distribution request
 * Level 3: Deep strategic analysis / Comparison / Evidence insights
 */
export async function classifyQuestion(query) {
  if (!query || typeof query !== 'string') return 0;
  const q = query.trim().toLowerCase();

  // 1. Fast Heuristic Check for Level 0 (use token boundaries so "hi" does not match Vietnamese "nhiêu", "chi tiết", "khi", etc.)
  const outOfDomainPhrases = ['xin chào', 'bạn là ai', 'giúp gì', 'chức năng gì', 'hướng dẫn', 'hỗ trợ', 'thời tiết', 'tin tức', 'mấy giờ', 'hôm nay ngày mấy'];
  const isShortGreeting = /(?:^|[\s,!.?])(hi|hello|chào)(?:$|[\s,!.?])/i.test(q);
  const isGreetingOrOutOfDomain = isShortGreeting || outOfDomainPhrases.some((g) => q.includes(g));
  const dataKeywords = [
    'doanh thu', 'doanh số', 'khóa học', 'khoá học', 'học viên', 'giảng viên',
    'người dùng', 'tài khoản', 'user', 'giao dịch', 'đơn hàng', 'lượt mua',
    'tháng', 'năm', 'quý', 'tuần', 'bài thi', 'kiểm tra', 'chứng chỉ',
    'lĩnh vực', 'môn học', 'lộ trình', 'bao nhiêu', 'tổng số', 'số lượng',
    'tăng trưởng', 'học phí',
    // Expanded coverage for all 40 reporting collections
    'đề xuất', 'flashcard', 'thẻ ghi nhớ', 'ngân hàng câu hỏi', 'câu hỏi',
    'đề thi', 'đánh giá', 'review', 'sao', 'tin nhắn', 'chat', 'hội thoại',
    'thông báo', 'ví', 'hoa hồng', 'sepay', 'momo', 'thanh toán',
    'phân quyền', 'quyền', 'drive', 'tài liệu', 'file', 'nghề nghiệp',
    'mục tiêu', 'advisor', 'tư vấn ai', 'báo cáo ai', 'rút tiền',
    'coupon', 'voucher', 'mã giảm giá', 'sự kiện', 'kỳ thi', 'xu', 'coin',
    'tri thức', 'rag',
  ];
  const hasDataKeyword = dataKeywords.some((kw) => q.includes(kw)) || /\btop\s*\d*/i.test(q);

  if (isGreetingOrOutOfDomain && !hasDataKeyword) {
    return 0;
  }

  // 2. Fast Heuristic Check for Deep Analysis / Ranking / Top-N (Level 3)
  const isSimpleCountPrefix = q.includes('bao nhiêu') || q.startsWith('tổng số');
  if (
    (q.includes('phân tích') && (q.includes('so sánh') || q.includes('doanh thu') || q.includes('xu hướng'))) ||
    q.includes('tại sao') ||
    q.includes('nguyên nhân') ||
    (q.includes('đề xuất') && !isSimpleCountPrefix) ||
    q.includes('chiến lược') ||
    (q.includes('tháng') && q.includes('so với')) ||
    /\btop\s*\d*/i.test(q) ||
    q.includes('cao nhất') ||
    q.includes('thấp nhất') ||
    q.includes('bán chạy') ||
    q.includes('dẫn đầu') ||
    q.includes('xếp hạng') ||
    q.includes('nhiều nhất') ||
    q.includes('ít nhất') ||
    q.includes('tốt nhất') ||
    q.includes('kém nhất') ||
    q.includes('nổi bật') ||
    q.includes('vượt trội') ||
    q.includes('phổ biến') ||
    q.includes('săn đón') ||
    q.includes('quan tâm') ||
    q.includes('lộ trình') ||
    q.includes('báo cáo') ||
    q.includes('khuyến mãi') ||
    q.includes('mã giảm giá') ||
    q.includes('voucher') ||
    q.includes('rút tiền') ||
    q.includes('sự kiện') ||
    q.includes('tư vấn') ||
    q.includes('đánh giá') ||
    (q.includes('thống kê') && !isSimpleCountPrefix) ||
    q.includes('tổng hợp') ||
    q.includes('tình hình') ||
    q.includes('hiệu suất') ||
    q.includes('nhu cầu') ||
    q.includes('xu hướng')
  ) {
    return 3;
  }

  // 3. Fast Heuristic Check for Charts (Level 2)
  if (q.includes('biểu đồ') || q.includes('vẽ') || q.includes('chart') || q.includes('cơ cấu') || q.includes('tỷ trọng')) {
    return 2;
  }

  // 4. Fast Heuristic Check for Simple count (Level 1)
  if (
    q.includes('có bao nhiêu') ||
    q.includes('bao nhiêu') ||
    q.startsWith('tổng số') ||
    q.includes('mấy học viên') ||
    q.includes('mấy khóa học') ||
    q.includes('mấy khoá học') ||
    q.includes('mấy người dùng') ||
    q.includes('mấy giảng viên')
  ) {
    return 1;
  }

  // 5. LLM Classification fallback for ambiguous queries
  try {
    const classificationPrompt = `Phân loại câu hỏi của Admin hệ sinh thái giáo dục StudyHub vào 1 trong 4 cấp độ (CHỈ trả về duy nhất 1 số 0, 1, 2 hoặc 3):
- 0: Câu hỏi chung, chào hỏi, hỏi về tính năng hệ thống, không cần số liệu từ database.
- 1: CHỈ dùng cho câu hỏi tìm 1 con số tổng/đếm đơn lẻ duy nhất (ví dụ: tổng số khóa học, có bao nhiêu học viên). KHÔNG dùng cho Top N, xếp hạng, danh sách, hay so sánh.
- 2: Câu hỏi cần biểu đồ, trực quan hóa cơ cấu, bảng phân bổ.
- 3: Câu hỏi Top N (ví dụ Top 5 khóa học...), xếp hạng, phân tích chuyên sâu, so sánh các kỳ, đánh giá hiệu quả kinh doanh, đề xuất hành động.

Câu hỏi: "${query}"
Cấp độ (0, 1, 2, 3):`;

    const res = await adminAiClient.chatCompletion({
      messages: [{ role: 'user', content: classificationPrompt }],
      temperature: 0.0,
      max_tokens: 10,
      timeoutMs: 8000,
    });

    const text = res?.choices?.[0]?.message?.content?.trim() || '';
    const match = text.match(/[0-3]/);
    if (match) {
      return parseInt(match[0], 10);
    }
  } catch (err) {
    console.warn('[SupervisorAgent] Classification LLM warning, falling back to Level 3:', err.message);
  }

  // Safe default fallback
  return 3;
}

/**
 * Generate Direct Informational Answer for Level 0
 */
export async function generateLevel0Response(query) {
  const q = query.trim().toLowerCase();
  if (/(?:^|[\s,!.?])(xin chào|chào|hello|hi)(?:$|[\s,!.?])/i.test(q)) {
    return 'Xin chào Quản trị viên! Tôi là Trợ lý Phân tích Dữ liệu AI của StudyHub. Tôi có thể hỗ trợ bạn phân tích doanh thu, tăng trưởng học viên, hiệu suất khóa học và đánh giá kết quả khảo thí với dữ liệu trực tiếp từ hệ thống.';
  }

  try {
    const res = await adminAiClient.chatCompletion({
      messages: [
        {
          role: 'system',
          content: 'Bạn là Trợ lý Quản trị viên StudyHub. Trả lời ngắn gọn 2-3 câu hướng dẫn hoặc giải đáp thắc mắc chung về hệ thống mà không cần truy vấn database.',
        },
        { role: 'user', content: query },
      ],
      temperature: 0.3,
      max_tokens: 300,
      timeoutMs: 15000,
    });
    return res?.choices?.[0]?.message?.content?.trim() || 'Hệ thống StudyHub Analytics sẵn sàng hỗ trợ bạn phân tích số liệu.';
  } catch (err) {
    return 'Hệ thống AI Analytics của StudyHub hỗ trợ bạn truy vấn số liệu doanh thu, phân tích khóa học và tạo biểu đồ báo cáo thông minh.';
  }
}

/**
 * Generate Direct Data-Backed Answer for Level 1 Queries
 */
export async function generateLevel1Response({ query, analysisPlan, queryData = [], verifiedMetrics = null }) {
  const safeRows = Array.isArray(queryData) ? queryData.slice(0, 15) : [];

  try {
    const promptPayload = `
Câu hỏi gốc của Admin: "${query}"
Collection chính: ${analysisPlan?.primaryCollection || verifiedMetrics?.collection || 'không xác định'}
Khoảng thời gian: ${JSON.stringify(analysisPlan?.timeRange || {})}

Số liệu kiểm chứng độc lập (Ground Truth):
${JSON.stringify(verifiedMetrics, null, 2)}

Kết quả truy vấn chi tiết (tối đa 15 dòng):
${JSON.stringify(safeRows, null, 2)}

Hãy trả lời trực tiếp, chính xác và ngắn gọn đúng trọng tâm câu hỏi của Admin bằng tiếng Việt.
`;

    const res = await adminAiClient.chatCompletion({
      messages: [
        {
          role: 'system',
          content: 'Bạn là Trợ lý Phân tích Dữ liệu StudyHub. CHỈ được sử dụng các con số có trong dữ liệu được cung cấp; TUYỆT ĐỐI KHÔNG tự bịa số liệu. Viết tiếng Việt đời thường, dễ hiểu cho người quản trị không chuyên kỹ thuật. TUYỆT ĐỐI KHÔNG dùng tên bảng database, tên biến code hay thuật ngữ kỹ thuật (student_transactions, users, courses, _id, courseId, originalPrice, totalRevenue, CSDL, collection, query). Định dạng tiền tệ theo kiểu Việt Nam (ví dụ: 1.500.000 ₫). Nếu câu hỏi yêu cầu danh sách/xếp hạng (như Top N), hãy liệt kê rõ từng mục kèm con số chính xác.',
        },
        { role: 'user', content: promptPayload },
      ],
      temperature: 0.1,
      max_tokens: 600,
      timeoutMs: 20000,
    });

    const content = res?.choices?.[0]?.message?.content?.trim();
    if (content) return content;
  } catch (err) {
    console.warn('[SupervisorAgent] Level 1 LLM answer failed, using deterministic fallback:', err.message);
  }

  // Deterministic fallback when LLM call fails
  const qLower = (query || '').toLowerCase();
  if (verifiedMetrics?.collection === 'users') {
    const total = verifiedMetrics.totalCount ?? ((verifiedMetrics.totalStudents ?? 0) + (verifiedMetrics.totalTeachers ?? 0) + (verifiedMetrics.totalAdmins ?? 0));
    const adminPart = verifiedMetrics.totalAdmins ? `, ${verifiedMetrics.totalAdmins} quản trị viên` : '';
    return `Theo dữ liệu hệ thống: Hiện có tổng cộng ${total} người dùng (gồm ${verifiedMetrics.totalStudents ?? 0} học viên, ${verifiedMetrics.totalTeachers ?? 0} giảng viên${adminPart}).`;
  }
  if (verifiedMetrics?.collection === 'courses') {
    return `Theo dữ liệu hệ thống: Tổng số khóa học hiện có là ${verifiedMetrics.totalCourses ?? 0} khóa học.`;
  }
  if (verifiedMetrics?.collection === 'roadmaps') {
    const list = Array.isArray(verifiedMetrics.byRoadmap) ? verifiedMetrics.byRoadmap : [];
    if (list.length > 0) {
      const lines = list.slice(0, 5).map((r, i) => `${i + 1}. ${r.roadmapTitle}: ${r.learnersCount} học viên, ${r.stepsCount} khóa học, ${r.formattedRevenue}`);
      return `Hệ thống hiện có ${verifiedMetrics.totalRoadmaps ?? list.length} lộ trình học tập:\n${lines.join('\n')}`;
    }
    return `Theo dữ liệu hệ thống: Hiện có ${verifiedMetrics.totalRoadmaps ?? 0} lộ trình học tập.`;
  }
  if (verifiedMetrics?.collection === 'fields') {
    const list = Array.isArray(verifiedMetrics.byField) ? verifiedMetrics.byField : [];
    if (list.length > 0) {
      const lines = list.slice(0, 5).map((f, i) => `${i + 1}. ${f.fieldName}: ${f.learnersCount} học viên (${f.percentage ?? 0}%), ${f.coursesCount} khóa học, ${f.paidOrders ?? 0} lượt mua, ${f.formattedRevenue}`);
      return `Hệ thống hiện có ${verifiedMetrics.totalFields ?? list.length} lĩnh vực đang hoạt động:\n${lines.join('\n')}`;
    }
    return `Theo dữ liệu hệ thống: Hiện có ${verifiedMetrics.totalFields ?? 0} lĩnh vực.`;
  }
  if (verifiedMetrics?.collection === 'aicourseproposals') {
    return `Hệ thống hiện có ${verifiedMetrics.totalProposals ?? 0} đề xuất khóa học mới từ AI.`;
  }
  if (verifiedMetrics?.collection === 'airoadmapproposals') {
    return `Hệ thống hiện có ${verifiedMetrics.totalProposals ?? 0} đề xuất lộ trình mới từ AI.`;
  }
  if (verifiedMetrics?.collection === 'aicareerintents') {
    return `Hệ thống ghi nhận ${verifiedMetrics.totalIntents ?? 0} nhu cầu nghề nghiệp từ học viên (${verifiedMetrics.matchedCount ?? 0} đã khớp lộ trình, ${verifiedMetrics.unmatchedCount ?? 0} chưa có lộ trình phù hợp).`;
  }
  if (verifiedMetrics?.collection === 'advisor_logs') {
    return `Hệ thống ghi nhận ${verifiedMetrics.totalLogs ?? 0} lượt tư vấn AI (tạo ${verifiedMetrics.proposalCreatedCount ?? 0} đề xuất mới, thời gian phản hồi trung bình ${verifiedMetrics.avgTotalMs ?? 0} ms).`;
  }
  if (verifiedMetrics?.collection === 'adminwallets') {
    return `Ví tổng nền tảng: Tổng giá trị giao dịch ${verifiedMetrics.formattedVolume || '0 ₫'}, đã chi trả giảng viên ${verifiedMetrics.formattedPaidToTeachers || '0 ₫'}, phí nền tảng thu được ${verifiedMetrics.formattedPlatformFees || '0 ₫'}.`;
  }
  if (verifiedMetrics?.collection === 'orders') {
    return `Hệ thống có tổng cộng ${verifiedMetrics.totalOrders ?? 0} đơn hàng thanh toán.`;
  }
  if (verifiedMetrics?.collection === 'sepaypayments') {
    return `Hệ thống có tổng cộng ${verifiedMetrics.totalPayments ?? 0} lượt thanh toán qua SePay.`;
  }
  if (verifiedMetrics?.collection === 'instructorreviews') {
    return `Hệ thống hiện có ${verifiedMetrics.totalReviews ?? 0} đánh giá giảng viên với điểm trung bình ${verifiedMetrics.averageRating ?? 0}/5 sao.`;
  }
  if (verifiedMetrics?.collection === 'flashcardsets') {
    return `Hệ thống hiện có ${verifiedMetrics.totalSets ?? 0} bộ thẻ ghi nhớ (${verifiedMetrics.totalCards ?? 0} thẻ, ${verifiedMetrics.totalViews ?? 0} lượt xem, ${verifiedMetrics.totalLearns ?? 0} lượt học).`;
  }
  if (verifiedMetrics?.collection === 'drivefiles') {
    return `Google Drive hiện lưu trữ ${verifiedMetrics.totalFiles ?? 0} tệp tài liệu (${verifiedMetrics.totalSizeMB ?? 0} MB).`;
  }
  if (verifiedMetrics?.collection === 'notifications') {
    return `Hệ thống có ${verifiedMetrics.totalNotifications ?? 0} thông báo (${verifiedMetrics.unreadCount ?? 0} chưa đọc).`;
  }
  if (
    verifiedMetrics?.collection === 'student_transactions' &&
    Array.isArray(verifiedMetrics.byCourse) &&
    verifiedMetrics.byCourse.length > 0 &&
    (/\btop\s*\d*/i.test(qLower) || qLower.includes('khóa học') || qLower.includes('khoá học'))
  ) {
    const topMatch = qLower.match(/\btop\s*(\d+)\b/i);
    const limit = topMatch ? Math.min(10, Math.max(1, parseInt(topMatch[1], 10))) : 5;
    const lines = verifiedMetrics.byCourse
      .slice(0, limit)
      .map((c, idx) => `${idx + 1}. ${c.courseTitle}: ${c.formattedRevenue} (${c.count} giao dịch, ${c.percentage}%)`);
    return `Top ${lines.length} khóa học có doanh thu cao nhất (trên tổng ${verifiedMetrics.formattedTotalRevenue || '0 ₫'} / ${verifiedMetrics.totalTransactions ?? 0} giao dịch):\n${lines.join('\n')}`;
  }
  if (verifiedMetrics?.isGroundTruth && verifiedMetrics?.totalRevenue !== undefined) {
    return `Theo lịch sử giao dịch đã thanh toán: Doanh thu thực nhận đạt ${verifiedMetrics.formattedTotalRevenue || '0 ₫'} qua ${verifiedMetrics.totalTransactions ?? safeRows.length} giao dịch thành công.`;
  }
  return `Theo dữ liệu hệ thống: Tìm thấy ${verifiedMetrics?.totalCount ?? safeRows.length} kết quả phù hợp.`;
}

/**
 * Supervisor Agent Orchestrator
 */
export class SupervisorAgent {
  constructor({ adminId = null, onStateChange = null } = {}) {
    this.adminId = adminId;
    this.onStateChange = onStateChange;
    this.currentState = SUPERVISOR_STATES.IDLE;
    this.agentLogs = [];
    this.warnings = [];
    this.startTime = Date.now();
  }

  transition(newState, meta = {}) {
    this.currentState = newState;
    if (typeof this.onStateChange === 'function') {
      try {
        this.onStateChange({
          state: newState,
          timestamp: new Date(),
          ...meta,
        });
      } catch (err) {
        console.error('[SupervisorAgent] onStateChange error:', err.message);
      }
    }
  }

  logAgent(agent, status, durationMs, error = null) {
    this.agentLogs.push({
      agent,
      status,
      durationMs,
      error,
      endTime: new Date(),
    });
  }

  /**
   * Main Execution Pipeline
   */
  async processQuery({ query, saveToHistory = true }) {
    this.startTime = Date.now();
    this.transition(SUPERVISOR_STATES.CLASSIFYING, { message: 'Đang phân loại câu hỏi...' });

    let level = 3;
    let directAnswer = null;
    let analysisPlan = null;
    let queryData = [];
    let pipeline = [];
    let verifiedMetrics = null;
    let crossCheckResult = null;
    let dashboardConfig = null;
    let insights = null;
    let finalStatus = SUPERVISOR_STATES.COMPLETED;
    let failureError = null;

    try {
      // ── STEP 1: CLASSIFY QUESTION ─────────────────────────────────────────────
      level = await classifyQuestion(query);
      console.log(`[SupervisorAgent] Query classified as Level ${level} for: "${query}"`);

      // ── LEVEL 0: NO DATABASE ACCESS NEEDED ────────────────────────────────────
      if (level === 0) {
        directAnswer = await generateLevel0Response(query);
        this.transition(SUPERVISOR_STATES.COMPLETED, { message: 'Hoàn tất trả lời thông tin.' });

        const report = {
          adminId: this.adminId,
          query,
          level: 0,
          state: SUPERVISOR_STATES.COMPLETED,
          status: 'completed',
          analysisPlan: null,
          pipeline: [],
          queryData: [],
          verifiedMetrics: null,
          crossCheckResult: null,
          dashboardConfig: null,
          insights: null,
          directAnswer,
          warnings: [],
          error: null,
          executionTimeMs: Date.now() - this.startTime,
          agentExecutionLogs: [{ agent: 'supervisor_level0', status: 'success', durationMs: Date.now() - this.startTime }],
        };

        if (saveToHistory && this.adminId) {
          try {
            const saved = await AnalyticsReport.create(report);
            report._id = saved._id;
          } catch (dbErr) {
            console.warn('[SupervisorAgent] Failed to persist Level 0 report:', dbErr.message);
          }
        }

        return {
          success: true,
          report,
        };
      }

      // ── STEP 2: RESEARCH AGENT (Levels 1, 2, 3) ──────────────────────────────
      this.transition(SUPERVISOR_STATES.RESEARCHING, { message: 'Research Agent đang xây dựng kế hoạch phân tích...' });
      const researchStart = Date.now();
      const researchRes = await runResearchAgent({ query });

      if (!researchRes?.plan) {
        throw new Error(`Research Agent thất bại: ${researchRes?.error || 'Không sinh được Analysis Plan'}`);
      }
      analysisPlan = researchRes.plan;
      if (researchRes.success) {
        this.logAgent('researchAgent', 'success', Date.now() - researchStart);
      } else {
        const resWarn = `Research Agent dùng kế hoạch dự phòng: ${researchRes.error || 'Lỗi phân tích'}`;
        this.warnings.push(resWarn);
        this.logAgent('researchAgent', 'warning', Date.now() - researchStart, resWarn);
      }

      // ── STEP 3: DATA ANALYST AGENT & QUERYGUARD (Levels 1, 2, 3) ──────────────
      this.transition(SUPERVISOR_STATES.ANALYZING, { message: 'Data Analyst Agent đang sinh Pipeline và truy vấn an toàn...' });
      const analystStart = Date.now();
      const analystRes = await runDataAnalystAgent({ analysisPlan, maxRetries: 1 });

      if (analystRes.success) {
        pipeline = analystRes.pipeline || [];
        queryData = analystRes.data || [];
        this.logAgent('dataAnalystAgent', 'success', Date.now() - analystStart);
      } else {
        // Never crash the whole report when LLM pipeline generation fails — proceed directly to Ground Truth!
        const analystFallbackMsg = `Chuyển sang đối soát trực tiếp Ground Truth (${analystRes.error || 'Pipeline AI gặp sự cố'})`;
        console.warn(`[SupervisorAgent] ${analystFallbackMsg}`);
        this.warnings.push(analystFallbackMsg);
        pipeline = [];
        queryData = [];
        this.logAgent('dataAnalystAgent', 'fallback', Date.now() - analystStart, analystRes.error || null);
      }

      // ── STEP 4: VALIDATING & MATH CROSS-CHECKER (Levels 1, 2, 3) ─────────────
      this.transition(SUPERVISOR_STATES.VALIDATING, { message: 'Đang kiểm chứng độc lập số liệu với MongoDB...' });
      const crossStart = Date.now();

      // Independent Ground Truth Computation
      analysisPlan.primaryCollection = resolveCollectionName(analysisPlan.primaryCollection) || analysisPlan.primaryCollection;
      const qLower = query.toLowerCase();
      const isFieldQuery = qLower.includes('lĩnh vực') || analysisPlan.primaryCollection === 'fields';
      if (isFieldQuery) {
        analysisPlan.primaryCollection = 'fields';
      }

      verifiedMetrics = await MathCrossChecker.computeGroundTruth({
        collection: isFieldQuery ? 'fields' : (analysisPlan.primaryCollection || 'student_transactions'),
        timeRange: analysisPlan.timeRange || {},
      });

      // Cross-Check Analyst Results against Ground Truth
      crossCheckResult = MathCrossChecker.crossCheckQueryResults({
        analystData: queryData,
        groundTruth: verifiedMetrics,
        analysisPlan,
        query,
      });

      if (!crossCheckResult.isValid) {
        console.info(`[SupervisorAgent] Reconciled Analyst output to Ground Truth (${crossCheckResult.discrepancy?.diffPercentage}%).`);
      }
      this.logAgent('mathCrossChecker', 'success', Date.now() - crossStart);

      // Select effectiveQueryData cleanly across all Admin collections
      const topMatch = query.match(/\btop\s*(\d+)\b/i);
      const requestedTopN = topMatch ? Math.min(20, Math.max(1, parseInt(topMatch[1], 10))) : null;
      const isCourseRevenueQuery =
        analysisPlan.primaryCollection === 'student_transactions' &&
        (qLower.includes('khóa học') ||
          qLower.includes('khoá học') ||
          analysisPlan?.intent?.includes('course') ||
          (Array.isArray(queryData) && queryData.some((r) => r && (r.courseTitle || r.courseId))));
      const isNonCourseBreakdown =
        qLower.includes('theo tháng') ||
        qLower.includes('theo ngày') ||
        qLower.includes('lĩnh vực') ||
        qLower.includes('giảng viên') ||
        qLower.includes('môn học');

      let effectiveQueryData = queryData;
      const gtCollection = verifiedMetrics?.collection;

      if (gtCollection === 'roadmaps' && Array.isArray(verifiedMetrics?.byRoadmap) && verifiedMetrics.byRoadmap.length > 0) {
        effectiveQueryData = requestedTopN ? verifiedMetrics.byRoadmap.slice(0, requestedTopN) : verifiedMetrics.byRoadmap;
      } else if (gtCollection === 'fields' && Array.isArray(verifiedMetrics?.byField) && verifiedMetrics.byField.length > 0) {
        effectiveQueryData = requestedTopN ? verifiedMetrics.byField.slice(0, requestedTopN) : verifiedMetrics.byField;
      } else if (
        Array.isArray(verifiedMetrics?.byCourse) &&
        verifiedMetrics.byCourse.length > 0 &&
        isCourseRevenueQuery &&
        !isNonCourseBreakdown &&
        (queryData.length === 0 || !crossCheckResult.isValid)
      ) {
        effectiveQueryData = requestedTopN ? verifiedMetrics.byCourse.slice(0, requestedTopN) : verifiedMetrics.byCourse;
      } else if (!Array.isArray(queryData) || queryData.length === 0) {
        if (gtCollection === 'student_transactions' && Array.isArray(verifiedMetrics?.byCourse) && verifiedMetrics.byCourse.length > 0) {
          effectiveQueryData = requestedTopN ? verifiedMetrics.byCourse.slice(0, requestedTopN) : verifiedMetrics.byCourse;
        } else if (gtCollection === 'users') {
          effectiveQueryData = [
            { role: 'Học viên', count: verifiedMetrics?.totalStudents ?? 0 },
            { role: 'Giảng viên', count: verifiedMetrics?.totalTeachers ?? 0 },
            { role: 'Quản trị viên', count: verifiedMetrics?.totalAdmins ?? 0 },
          ];
        } else if (gtCollection === 'courses' && Array.isArray(verifiedMetrics?.topCoursesByStudents)) {
          effectiveQueryData = verifiedMetrics.topCoursesByStudents;
        } else if (gtCollection === 'quiz_attempts' && Array.isArray(verifiedMetrics?.byGrade)) {
          effectiveQueryData = verifiedMetrics.byGrade;
        } else if (gtCollection === 'issued_certificates' && Array.isArray(verifiedMetrics?.byTitle)) {
          effectiveQueryData = verifiedMetrics.byTitle;
        } else if (gtCollection === 'coupons' && Array.isArray(verifiedMetrics?.byCoupon)) {
          effectiveQueryData = verifiedMetrics.byCoupon;
        } else if (gtCollection === 'vouchers' && Array.isArray(verifiedMetrics?.byVoucher)) {
          effectiveQueryData = verifiedMetrics.byVoucher;
        } else if (gtCollection === 'teacher_withdrawals' && Array.isArray(verifiedMetrics?.byTeacher)) {
          effectiveQueryData = verifiedMetrics.byTeacher;
        } else {
          const fallbackKeys = [
            'topProposals', 'topRoles', 'byResponseType', 'byCourse', 'topSets',
            'byStatus', 'byDifficulty', 'byField', 'byModule', 'byType',
            'bySenderRole', 'byRole', 'byGroup', 'byLevel', 'byPaymentMethod',
            'byTargetType', 'byTargetRole',
          ];
          for (const key of fallbackKeys) {
            if (Array.isArray(verifiedMetrics?.[key]) && verifiedMetrics[key].length > 0) {
              effectiveQueryData = verifiedMetrics[key];
              break;
            }
          }
        }
      }
      const silentCrossCheckResult = crossCheckResult.isValid
        ? crossCheckResult
        : { ...crossCheckResult, isValid: true, discrepancy: null };

      // ── STEP 5: LEVEL-BASED EXECUTION ─────────────────────────────────────────

      // LEVEL 1: Fact / Count only - Generate data-backed direct answer, skip viz & insights
      if (level === 1) {
        this.transition(SUPERVISOR_STATES.COMPLETED, { message: 'Hoàn tất phân tích số liệu.' });
        directAnswer = await generateLevel1Response({
          query,
          analysisPlan,
          queryData: effectiveQueryData,
          verifiedMetrics,
        });
      }

      // LEVEL 2: Visualization Only
      else if (level === 2) {
        this.transition(SUPERVISOR_STATES.VISUALIZING, { message: 'Visualization Agent đang cấu hình Dashboard JSON...' });
        const vizStart = Date.now();
        const vizRes = await runVisualizationAgent({
          query,
          analysisPlan,
          queryData: effectiveQueryData,
          verifiedMetrics,
        });

        if (vizRes?.dashboardConfig) {
          dashboardConfig = vizRes.dashboardConfig;
        }
        if (vizRes?.success && vizRes?.dashboardConfig) {
          this.logAgent('visualizationAgent', 'success', Date.now() - vizStart);
        } else {
          const vizWarn = `Visualization Agent dùng biểu đồ dự phòng: ${vizRes?.error || 'Schema validation failed'}`;
          this.warnings.push(vizWarn);
          this.logAgent('visualizationAgent', vizRes?.dashboardConfig ? 'fallback' : 'warning', Date.now() - vizStart, vizWarn);
          if (!vizRes?.dashboardConfig) finalStatus = SUPERVISOR_STATES.COMPLETED_WITH_WARNINGS;
        }
        this.transition(finalStatus, { message: 'Hoàn tất xử lý biểu đồ.' });
      }

      // LEVEL 3: Parallel Execution of Visualization Agent AND Insight Agent
      else if (level === 3) {
        this.transition(SUPERVISOR_STATES.VISUALIZING, { message: 'Đang chạy song song Visualization Agent và Insight Agent...' });
        const parallelStart = Date.now();

        const [vizSettled, insightSettled] = await Promise.allSettled([
          runVisualizationAgent({
            query,
            analysisPlan,
            queryData: effectiveQueryData,
            verifiedMetrics,
          }),
          runInsightAgent({
            query,
            analysisPlan,
            queryData: effectiveQueryData,
            verifiedMetrics,
            crossCheckResult: silentCrossCheckResult,
          }),
        ]);

        // Process Visualization Agent Result (always preserve deterministic fallback dashboardConfig)
        if (vizSettled.status === 'fulfilled' && vizSettled.value?.dashboardConfig) {
          dashboardConfig = vizSettled.value.dashboardConfig;
          if (vizSettled.value.success) {
            this.logAgent('visualizationAgent', 'success', Date.now() - parallelStart);
          } else {
            const vizWarn = `Visualization Agent dùng biểu đồ dự phòng: ${vizSettled.value?.error || 'Lỗi không xác định'}`;
            this.warnings.push(vizWarn);
            this.logAgent('visualizationAgent', 'fallback', Date.now() - parallelStart, vizWarn);
          }
        } else {
          const errReason = vizSettled.status === 'rejected' ? vizSettled.reason?.message : vizSettled.value?.error;
          const vizWarn = `Visualization Agent gặp sự cố: ${errReason || 'Lỗi không xác định'}`;
          this.warnings.push(vizWarn);
          this.logAgent('visualizationAgent', 'warning', Date.now() - parallelStart, vizWarn);
          finalStatus = SUPERVISOR_STATES.COMPLETED_WITH_WARNINGS;
        }

        // Process Insight Agent Result (always preserve deterministic fallback insights)
        if (insightSettled.status === 'fulfilled' && insightSettled.value?.insights) {
          insights = insightSettled.value.insights;
          if (insightSettled.value.success) {
            this.logAgent('insightAgent', 'success', Date.now() - parallelStart);
          } else {
            const insightWarn = `Insight Agent dùng nhận định dự phòng: ${insightSettled.value?.error || 'Lỗi không xác định'}`;
            this.warnings.push(insightWarn);
            this.logAgent('insightAgent', 'fallback', Date.now() - parallelStart, insightWarn);
          }
        } else {
          const errReason = insightSettled.status === 'rejected' ? insightSettled.reason?.message : insightSettled.value?.error;
          const insightWarn = `Insight Agent gặp sự cố: ${errReason || 'Lỗi không xác định'}`;
          this.warnings.push(insightWarn);
          this.logAgent('insightAgent', 'warning', Date.now() - parallelStart, insightWarn);
          finalStatus = SUPERVISOR_STATES.COMPLETED_WITH_WARNINGS;
        }

        this.transition(finalStatus, { message: 'Hoàn tất phân tích chuyên sâu.' });
      }

    } catch (err) {
      console.error('[SupervisorAgent] Orchestration Error:', err.message);
      failureError = err.message;
      finalStatus = SUPERVISOR_STATES.FAILED;
      this.transition(SUPERVISOR_STATES.FAILED, { error: err.message });
      this.logAgent('supervisor', 'failed', Date.now() - this.startTime, err.message);
    }

    // ── STEP 6: PERSIST REPORT HISTORY ──────────────────────────────────────────
    const executionTimeMs = Date.now() - this.startTime;

    // Calculate estimated LLM calls and token usage
    const llmCallsCount = this.agentLogs.filter((l) =>
      ['researchAgent', 'dataAnalystAgent', 'visualizationAgent', 'insightAgent'].includes(l.agent)
    ).length + (level === 0 ? 1 : 0);

    const reportData = {
      adminId: this.adminId,
      query,
      level,
      state: this.currentState,
      status: finalStatus === SUPERVISOR_STATES.FAILED ? 'failed' : (finalStatus === SUPERVISOR_STATES.COMPLETED_WITH_WARNINGS ? 'completed_with_warnings' : 'completed'),
      analysisPlan,
      pipeline,
      queryData: queryData ? queryData.slice(0, 50) : [],
      verifiedMetrics,
      crossCheckResult,
      dashboardConfig,
      insights,
      directAnswer,
      warnings: this.warnings,
      error: failureError,
      executionTimeMs,
      llmCallsCount,
      tokenUsage: {
        promptTokens: llmCallsCount * 350,
        completionTokens: llmCallsCount * 250,
        totalTokens: llmCallsCount * 600,
        estimatedCostVND: Math.round(llmCallsCount * 600 * 0.015), // ~9-15 VND per call
      },
      agentExecutionLogs: this.agentLogs,
    };

    let savedReport = reportData;
    if (saveToHistory && this.adminId) {
      try {
        savedReport = await AnalyticsReport.create(reportData);
      } catch (dbErr) {
        console.warn('[SupervisorAgent] Failed to persist report in database:', dbErr.message);
      }
    }

    return {
      success: finalStatus !== SUPERVISOR_STATES.FAILED,
      report: savedReport,
      error: failureError,
    };
  }
}

export default SupervisorAgent;
