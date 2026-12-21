import { apiClient } from "@/services/apiClient";
import {
  AiReport,
  AiReportHistoryResponse,
} from "../types/aiAnalytics.types";

/**
 * Service tích hợp Multi-Agent AI Analytics cho Admin StudyHub
 */
export async function queryAiAnalytics(query: string): Promise<AiReport> {
  const res = await apiClient<{ success: boolean; data?: AiReport; report?: AiReport; message?: string }>(
    "/admin/analytics-ai/query",
    {
      method: "POST",
      body: JSON.stringify({ query }),
    }
  );

  if (res && res.success && (res.data || res.report)) {
    return (res.data || res.report)!;
  }

  throw new Error(res?.message || "Không thể thực thi phân tích AI");
}

export async function fetchAiAnalyticsHistory(
  page: number = 1,
  limit: number = 10,
  status?: string
): Promise<AiReportHistoryResponse> {
  let url = `/admin/analytics-ai/history?page=${page}&limit=${limit}`;
  if (status) {
    url += `&status=${encodeURIComponent(status)}`;
  }

  const res = await apiClient<{ success: boolean; data: AiReportHistoryResponse; message?: string }>(url);

  if (res && res.success && res.data) {
    return res.data;
  }

  throw new Error(res?.message || "Không thể tải lịch sử phân tích AI");
}

export async function fetchAiAnalyticsReportById(id: string): Promise<AiReport> {
  const res = await apiClient<{ success: boolean; data: AiReport; message?: string }>(
    `/admin/analytics-ai/history/${encodeURIComponent(id)}`
  );

  if (res && res.success && res.data) {
    return res.data;
  }

  throw new Error(res?.message || "Không tìm thấy báo cáo phân tích tương ứng");
}

export const aiAnalyticsService = {
  queryAiAnalytics,
  fetchAiAnalyticsHistory,
  fetchAiAnalyticsReportById,
};

export default aiAnalyticsService;

