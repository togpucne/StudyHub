import mongoose from 'mongoose';
import AnalyticsReport from '../../models/analyticsAi/analyticsReport.model.js';
import SupervisorAgent from '../../services/analyticsAi/core/supervisorAgent.js';

/**
 * POST /api/admin/analytics-ai/query
 * Execute Multi-Agent AI Analytics Query for Admin
 */
export async function postAnalyticsQuery(req, res) {
  try {
    const { query } = req.body;
    const adminId = req.user?._id;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu xác thực tài khoản Quản trị viên.',
      });
    }

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung câu hỏi phân tích không được để trống.',
      });
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung câu hỏi quá ngắn (tối thiểu 3 ký tự).',
      });
    }

    if (trimmedQuery.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung câu hỏi quá dài (tối đa 500 ký tự).',
      });
    }

    // Sanitize input to prevent HTML/XSS injection
    const sanitizedQuery = trimmedQuery.replace(/<[^>]*>?/gm, '');

    console.log(`[AnalyticsAiController] Admin ${adminId} submitted query: "${sanitizedQuery}"`);

    // CON SUPERVISOR       
    const supervisor = new SupervisorAgent({ adminId });
    const result = await supervisor.processQuery({ query: sanitizedQuery, saveToHistory: true });
    // 
    if (!result.success && result.report?.status === 'failed') {
      return res.status(422).json({
        success: false,
        message: result.error || 'Quá trình phân tích dữ liệu thất bại.',
        report: result.report,
      });
    }

    return res.status(200).json({
      success: true,
      data: result.report,
    });
  } catch (error) {
    console.error('[AnalyticsAiController] Error in postAnalyticsQuery:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ nội bộ trong quá trình điều phối Agent AI.',
      error: error.message,
    });
  }
}

/**
 * GET /api/admin/analytics-ai/history
 * Retrieve Paginated Query History for current Admin
 */
export async function getAnalyticsHistory(req, res) {
  try {
    const adminId = req.user?._id;
    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu xác thực tài khoản Quản trị viên.',
      });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = { adminId };
    if (req.query.status && ['completed', 'completed_with_warnings', 'failed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const [reports, total] = await Promise.all([
      AnalyticsReport.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('_id query level state status directAnswer insights.executiveSummary warnings executionTimeMs createdAt')
        .lean(),
      AnalyticsReport.countDocuments(filter),
    ]);

    const formattedReports = reports.map((r) => ({
      _id: r._id,
      query: r.query,
      level: r.level,
      state: r.state,
      status: r.status,
      summary: r.insights?.executiveSummary || r.directAnswer || 'Không có tóm tắt',
      warningsCount: Array.isArray(r.warnings) ? r.warnings.length : 0,
      executionTimeMs: r.executionTimeMs,
      createdAt: r.createdAt,
    }));

    return res.status(200).json({
      success: true,
      data: {
        reports: formattedReports,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[AnalyticsAiController] Error in getAnalyticsHistory:', error);
    return res.status(500).json({
      success: false,
      message: 'Không thể tải lịch sử báo cáo phân tích AI.',
      error: error.message,
    });
  }
}

/**
 * GET /api/admin/analytics-ai/history/:id
 * Retrieve Full Report Details by ID (Strict IDOR protection: only owning Admin)
 */
export async function getAnalyticsReportById(req, res) {
  try {
    const adminId = req.user?._id;
    const { id } = req.params;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu xác thực tài khoản Quản trị viên.',
      });
    }

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Mã định danh báo cáo không hợp lệ.',
      });
    }

    const report = await AnalyticsReport.findById(id).lean();
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Báo cáo phân tích không tồn tại hoặc đã bị xóa.',
      });
    }

    // Strict IDOR Protection: each Admin can ONLY view reports created by themselves
    if (report.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Truy cập bị từ chối. Bạn không có quyền xem báo cáo của Quản trị viên khác.',
      });
    }

    return res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error('[AnalyticsAiController] Error in getAnalyticsReportById:', error);
    return res.status(500).json({
      success: false,
      message: 'Không thể truy xuất chi tiết báo cáo.',
      error: error.message,
    });
  }
}

export default {
  postAnalyticsQuery,
  getAnalyticsHistory,
  getAnalyticsReportById,
};

