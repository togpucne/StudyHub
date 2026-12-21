import { FileSpreadsheet, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MonthOption } from "../types";

interface AnalyticsToolbarProps {
  selectedMonth: MonthOption;
  onMonthChange: (month: MonthOption) => void;
  onExportExcel: () => void;
  isLoading: boolean;
}

export function AnalyticsToolbar({
  selectedMonth,
  onMonthChange,
  onExportExcel,
  isLoading,
}: AnalyticsToolbarProps) {
  const handlePrevMonth = () => {
    let [year, month] = (selectedMonth || "2026-10").split("-").map(Number);
    month -= 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
    onMonthChange(`${year}-${String(month).padStart(2, "0")}`);
  };

  const handleNextMonth = () => {
    let [year, month] = (selectedMonth || "2026-10").split("-").map(Number);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    onMonthChange(`${year}-${String(month).padStart(2, "0")}`);
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs flex items-center justify-between gap-4">
      {/* Left side: Month Navigation (< , Month Picker , >) */}
      <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-[7px] border border-slate-200/80">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={isLoading}
          className="p-1.5 rounded-[5px] text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer disabled:opacity-50"
          title="Tháng trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Month Input Picker */}
        <div className="relative">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && onMonthChange(e.target.value)}
            disabled={isLoading}
            className="bg-white text-slate-900 font-bold text-xs px-2.5 py-1.5 rounded-[5px] border border-slate-200 shadow-2xs focus:outline-none focus:border-[#0056D2] cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          disabled={isLoading}
          className="p-1.5 rounded-[5px] text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer disabled:opacity-50"
          title="Tháng sau"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Right side: Action (Xuất Excel đầy đủ dữ liệu) */}
      <Button
        type="button"
        onClick={onExportExcel}
        disabled={isLoading}
        className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-[7px] text-xs font-bold h-9 px-3.5 gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
        title="Xuất toàn bộ bảng số liệu thống kê & KPI ra file Excel"
      >
        <FileSpreadsheet className="w-4 h-4" />
        <span>Xuất Excel</span>
      </Button>
    </div>
  );
}


