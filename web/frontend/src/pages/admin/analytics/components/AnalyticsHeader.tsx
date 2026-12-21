import { BarChart3 } from "lucide-react";

export function AnalyticsHeader() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          Thống kê
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Báo cáo thống kê, phân tích xu hướng tăng trưởng, hiệu quả đào tạo và tình hình tài chính theo từng tháng.
        </p>
      </div>
    </div>
  );
}
