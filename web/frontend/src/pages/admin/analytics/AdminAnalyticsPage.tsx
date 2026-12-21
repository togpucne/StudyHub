import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { AlertCircle, RefreshCw, BarChart2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { AnalyticsData, MonthOption } from "./types";
import { analyticsService } from "./services/analytics.service";
import { exportAnalyticsToExcel } from "./utils/exportExcel";

import { AnalyticsHeader } from "./components/AnalyticsHeader";
import { AnalyticsToolbar } from "./components/AnalyticsToolbar";
import { RevenueLineChart } from "./components/RevenueLineChart";
import { TopFieldsPieChart } from "./components/TopFieldsPieChart";
import { TopCoursesBarChart } from "./components/TopCoursesBarChart";
import { TopRoadmapsBarChart } from "./components/TopRoadmapsBarChart";
import { AnalyticsSkeleton } from "./components/AnalyticsSkeleton";

export default function AdminAnalyticsPage() {
  const [selectedMonth, setSelectedMonth] = useState<MonthOption>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const compareEnabled = true;
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (month: MonthOption, compare: boolean) => {
    try {
      setLoading(true);
      setError(null);
      const res = await analyticsService.fetchAnalytics(month, compare);
      setData(res);
    } catch (err: any) {
      const msg = err?.message || "Không thể tải số liệu thống kê. Vui lòng thử lại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(selectedMonth, compareEnabled);
  }, [loadAnalytics, selectedMonth, compareEnabled]);

  const handleMonthChange = (newMonth: MonthOption) => {
    setSelectedMonth(newMonth);
  };

  const handleExportExcel = () => {
    if (!data) {
      toast.warning("Chưa có dữ liệu để xuất Excel");
      return;
    }

    try {
      exportAnalyticsToExcel(data);
      toast.success("Đã xuất toàn bộ số liệu thống kê ra file Excel thành công!");
    } catch (err: any) {
      console.error("Export Excel error:", err);
      toast.error("Xuất Excel thất bại. Vui lòng thử lại!");
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* 1. Header */}
      <AnalyticsHeader />

      {/* 2. Toolbar */}
      <AnalyticsToolbar
        selectedMonth={selectedMonth}
        onMonthChange={handleMonthChange}
        onExportExcel={handleExportExcel}
        isLoading={loading}
      />

      {/* Error State */}
      {error && !loading && (
        <div className="bg-red-50 border border-red-200 rounded-[7px] p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
          <div>
            <h3 className="text-base font-bold text-red-900">Không thể tải dữ liệu thống kê</h3>
            <p className="text-xs text-red-600 mt-1">{error}</p>
          </div>
          <Button
            onClick={() => loadAnalytics(selectedMonth, compareEnabled)}
            className="bg-red-600 hover:bg-red-700 text-white rounded-[7px] text-xs font-bold gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Thử lại
          </Button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && <AnalyticsSkeleton />}

      {/* Main Content when data ready */}
      {!loading && !error && data && (
        <>
          {data.dailyTrends.length === 0 && data.topRoadmaps.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-[7px] p-12 text-center space-y-3">
              <BarChart2 className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-700">Chưa có dữ liệu trong kỳ này</h3>
              <p className="text-xs text-slate-400">
                Vui lòng chọn khoảng thời gian khác hoặc kiểm tra lại bộ lọc.
              </p>
            </div>
          ) : (
            <div
              id="analytics-charts-container"
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-slate-50/40 p-2 sm:p-3 rounded-[7px] border border-slate-200/40"
            >
              {/* 1. Biểu đồ Doanh thu */}
              <RevenueLineChart
                data={data.dailyTrends}
                compareEnabled={compareEnabled}
              />

              {/* 2. Biểu đồ Lĩnh vực được học nhiều */}
              <TopFieldsPieChart data={data.topFields} />

              {/* 3. Biểu đồ Khóa học được mua nhiều nhất */}
              <TopCoursesBarChart data={data.topCourses} />

              {/* 4. Biểu đồ Lộ trình được săn đón nhất */}
              <TopRoadmapsBarChart data={data.topRoadmaps} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

