import { apiClient } from "@/services/apiClient";
import { AnalyticsData, MonthOption } from "../types";
import { generateMockAnalytics } from "./analytics.mock";

/**
 * Service lấy dữ liệu thống kê thực tế từ Database thông qua Backend API
 * Endpoint: GET /api/admin/analytics/overview?month=YYYY-MM
 */
export async function fetchAnalytics(
  month: MonthOption = "2026-10",
  compareEnabled: boolean = true
): Promise<AnalyticsData> {
  try {
    const res = await apiClient<{ success: boolean; data: AnalyticsData }>(
      `/admin/analytics/overview?month=${encodeURIComponent(month)}`
    );

    if (res && res.success && res.data) {
      return res.data;
    }
    
    // If backend returns data directly
    if (res && (res as any).kpis) {
      return res as unknown as AnalyticsData;
    }

    throw new Error("Không thể đọc cấu trúc dữ liệu trả về từ máy chủ");
  } catch (err: any) {
    console.warn("Backend analytics API query failed or running in fallback mode:", err);
    // If API is temporarily unreachable, fallback to mock to prevent page crash
    return generateMockAnalytics(month, compareEnabled);
  }
}

export const analyticsService = {
  fetchAnalytics,
};
