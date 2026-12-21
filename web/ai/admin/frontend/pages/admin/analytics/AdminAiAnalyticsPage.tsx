import React from "react";
import { AiAnalyticsContainer } from "./components/ai/AiAnalyticsContainer";

export default function AdminAiAnalyticsPage() {
  return (
    <div className="space-y-6 font-sans pb-16">
      {/* 1. Header (Matching Thống kê layout exactly) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            Trợ lý Phân tích Dữ liệu AI
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Hệ sinh thái Multi-Agent AI (Supervisor, Research, Data Analyst, Visualization, Insight) phân tích dữ liệu chuyên sâu và hỗ trợ ra quyết định quản trị.
          </p>
        </div>
      </div>

      {/* 2. Multi-Agent AI Analytics Engine */}
      <AiAnalyticsContainer />
    </div>
  );
}

