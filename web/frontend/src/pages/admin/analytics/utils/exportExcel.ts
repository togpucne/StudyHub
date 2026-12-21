import * as XLSX from "xlsx";
import { AnalyticsData } from "../types";

// Helper tính toán độ rộng cột tự động
function autoFitColumns(rows: any[]) {
  if (!rows || rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const r of rows) {
      const valStr = r[key] !== undefined && r[key] !== null ? String(r[key]) : "";
      if (valStr.length > maxLen) {
        maxLen = valStr.length;
      }
    }
    return { wch: Math.min(Math.max(maxLen + 4, 12), 45) };
  });
}

export function exportAnalyticsToExcel(data: AnalyticsData) {
  const wb = XLSX.utils.book_new();

  // 1. Tính toán số liệu tổng quan & KPI
  const currentTotalRevenue = (data.dailyTrends || []).reduce((sum, d) => sum + (d.revenue || 0), 0);
  const prevTotalRevenue = (data.dailyTrends || []).reduce((sum, d) => sum + (d.prevRevenue || 0), 0);
  const revenueGrowth =
    prevTotalRevenue > 0
      ? (((currentTotalRevenue - prevTotalRevenue) / prevTotalRevenue) * 100).toFixed(1) + "%"
      : "N/A";

  const totalCoursePurchases = (data.topCourses || []).reduce((sum, c) => sum + (c.purchaseCount || 0), 0);
  const totalCourseRevenue = (data.topCourses || []).reduce((sum, c) => sum + (c.revenue || 0), 0);
  const totalFieldLearners = (data.topFields || []).reduce((sum, f) => sum + (f.learnersCount || 0), 0);
  const totalRoadmapLearners = (data.topRoadmaps || []).reduce((sum, r) => sum + (r.learnersCount || 0), 0);

  const topCourse = data.topCourses && data.topCourses.length > 0 ? data.topCourses[0].title : "N/A";
  const topRoadmap = data.topRoadmaps && data.topRoadmaps.length > 0 ? data.topRoadmaps[0].title : "N/A";

  // ── Sheet 1: Tổng quan & KPI Báo cáo ────────────────────────────────────
  const overviewRows = [
    { "CHỈ SỐ THỐNG KÊ": "Kỳ báo cáo thống kê", "GIÁ TRỊ": data.period.monthLabel || data.period.month, "ĐƠN VỊ / GHI CHÚ": `Từ ngày ${data.period.from} đến ${data.period.to}` },
    { "CHỈ SỐ THỐNG KÊ": "Tổng doanh thu tháng này", "GIÁ TRỊ": currentTotalRevenue.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "VNĐ" },
    { "CHỈ SỐ THỐNG KÊ": "Tổng doanh thu tháng trước", "GIÁ TRỊ": prevTotalRevenue.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "VNĐ (Đối soát so sánh)" },
    { "CHỈ SỐ THỐNG KÊ": "Tỷ lệ tăng trưởng doanh thu", "GIÁ TRỊ": revenueGrowth, "ĐƠN VỊ / GHI CHÚ": "So với cùng kỳ tháng trước" },
    { "CHỈ SỐ THỐNG KÊ": "Tổng số lượt mua khóa học", "GIÁ TRỊ": totalCoursePurchases.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "Lượt thanh toán thành công" },
    { "CHỈ SỐ THỐNG KÊ": "Tổng doanh thu từ khóa học", "GIÁ TRỊ": totalCourseRevenue.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "VNĐ" },
    { "CHỈ SỐ THỐNG KÊ": "Tổng học viên theo lĩnh vực", "GIÁ TRỊ": totalFieldLearners.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "Sinh viên ghi danh học tập" },
    { "CHỈ SỐ THỐNG KÊ": "Tổng học viên theo lộ trình", "GIÁ TRỊ": totalRoadmapLearners.toLocaleString("vi-VN"), "ĐƠN VỊ / GHI CHÚ": "Sinh viên tham gia lộ trình" },
    { "CHỈ SỐ THỐNG KÊ": "Khóa học bán chạy nhất (Top 1)", "GIÁ TRỊ": topCourse, "ĐƠN VỊ / GHI CHÚ": "Nhiều lượt mua nhất" },
    { "CHỈ SỐ THỐNG KÊ": "Lộ trình săn đón nhất (Top 1)", "GIÁ TRỊ": topRoadmap, "ĐƠN VỊ / GHI CHÚ": "Nhiều học viên tham gia nhất" },
  ];
  const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
  wsOverview["!cols"] = autoFitColumns(overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, "Tổng quan & KPI");

  // ── Sheet 2: Doanh thu theo ngày ─────────────────────────────────────────
  const dailyRows = (data.dailyTrends || []).map((d, idx) => {
    const diff = (d.revenue || 0) - (d.prevRevenue || 0);
    return {
      STT: idx + 1,
      "Ngày": d.date,
      "Nhãn ngày": d.label,
      "Doanh thu tháng này (VNĐ)": d.revenue || 0,
      ...(data.period.compareEnabled
        ? {
            "Doanh thu tháng trước (VNĐ)": d.prevRevenue ?? 0,
            "Chênh lệch (VNĐ)": diff,
            "Tăng / Giảm (%)":
              d.prevRevenue && d.prevRevenue > 0
                ? `${((diff / d.prevRevenue) * 100).toFixed(1)}%`
                : "—",
          }
        : {}),
    };
  });
  const wsDaily = XLSX.utils.json_to_sheet(dailyRows);
  wsDaily["!cols"] = autoFitColumns(dailyRows);
  XLSX.utils.book_append_sheet(wb, wsDaily, "Doanh thu theo ngày");

  // ── Sheet 3: Lĩnh vực đào tạo ────────────────────────────────────────────
  const fieldRows = (data.topFields || []).map((f, idx) => ({
    STT: idx + 1,
    "Tên Lĩnh vực": f.name,
    "Số học viên tham gia": f.learnersCount,
    "Tỷ lệ phân bổ (%)": `${f.percentage}%`,
  }));
  const wsFields = XLSX.utils.json_to_sheet(fieldRows);
  wsFields["!cols"] = autoFitColumns(fieldRows);
  XLSX.utils.book_append_sheet(wb, wsFields, "Lĩnh vực đào tạo");

  // ── Sheet 4: Top Khóa học được mua nhiều nhất ────────────────────────────
  const courseRows = (data.topCourses || []).map((c, idx) => ({
    STT: idx + 1,
    "Tên Khóa học": c.title,
    "Lĩnh vực / Chuyên môn": c.category,
    "Số lượt mua (lượt)": c.purchaseCount,
    "Doanh thu tạo ra (VNĐ)": c.revenue,
    "Tỷ trọng doanh thu (%)":
      totalCourseRevenue > 0 ? `${(((c.revenue || 0) / totalCourseRevenue) * 100).toFixed(1)}%` : "0%",
  }));
  const wsCourses = XLSX.utils.json_to_sheet(courseRows);
  wsCourses["!cols"] = autoFitColumns(courseRows);
  XLSX.utils.book_append_sheet(wb, wsCourses, "Top Khóa học");

  // ── Sheet 5: Top Lộ trình được săn đón nhất ──────────────────────────────
  const roadmapRows = (data.topRoadmaps || []).map((rd, idx) => ({
    STT: idx + 1,
    "Tên Lộ trình nghề nghiệp": rd.title,
    "Lĩnh vực / Mục tiêu": rd.category,
    "Số học viên ghi danh": rd.learnersCount,
    "Tỷ lệ hoàn thành (%)": `${rd.completionRate}%`,
  }));
  const wsRoadmaps = XLSX.utils.json_to_sheet(roadmapRows);
  wsRoadmaps["!cols"] = autoFitColumns(roadmapRows);
  XLSX.utils.book_append_sheet(wb, wsRoadmaps, "Top Lộ trình");

  // Format filename: thong-ke-studyhub-YYYY-MM.xlsx
  const monthStr = data.period.month || "thang";
  const filename = `bao-cao-thong-ke-studyhub-${monthStr}.xlsx`;

  XLSX.writeFile(wb, filename);
}

