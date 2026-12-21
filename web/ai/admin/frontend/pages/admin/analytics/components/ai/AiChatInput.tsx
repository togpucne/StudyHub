import React, { useState } from 'react';
import { Button } from '@/components/ui/button';

interface AiChatInputProps {
  onSubmit: (query: string) => void;
  isLoading: boolean;
  onOpenHistory: () => void;
  historyCount?: number;
  onReset?: () => void;
  hasActiveReport?: boolean;
  reportLevel?: number;
}

const QUICK_PROMPTS = [
  {
    label: 'Doanh thu tháng 9/2026',
    query: 'Phân tích doanh thu StudyHub tháng 9/2026 so với tháng 8/2026 và đánh giá khóa học dẫn đầu',
  },
  {
    label: 'Top 5 Khóa học bán chạy',
    query: 'Top 5 khóa học có doanh thu cao nhất trên hệ thống hiện nay là gì?',
  },
  {
    label: 'Cơ cấu & Số lượt mua',
    query: 'Vẽ biểu đồ cơ cấu doanh thu theo các khóa học trong tháng 9 năm 2026',
  },
  {
    label: 'Chức năng hệ thống',
    query: 'Xin chào, hệ thống Multi-Agent AI Analytics hỗ trợ những tính năng phân tích nào?',
  },
];

export const AiChatInput: React.FC<AiChatInputProps> = ({
  onSubmit,
  isLoading,
  onOpenHistory,
  historyCount = 0,
  onReset,
  hasActiveReport = false,
  reportLevel,
}) => {
  const [inputVal, setInputVal] = useState('');

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() || isLoading) return;
    onSubmit(inputVal.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleQuickPromptClick = (query: string) => {
    setInputVal(query);
    onSubmit(query);
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 sm:p-5 shadow-2xs space-y-3.5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">
              Trợ lý Phân tích Dữ liệu AI
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-slate-100 text-slate-700 border border-slate-200">
              Multi-Agent Engine
            </span>
            {hasActiveReport && reportLevel !== undefined && (
              <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-blue-50 text-[#0056D2] border border-blue-200">
                Báo cáo Cấp {reportLevel}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Đặt câu hỏi kinh doanh bằng tiếng Việt — Hệ thống tự động truy vấn dữ liệu, lập biểu đồ và nhận định quản trị.
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {hasActiveReport && onReset && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReset}
              className="text-xs h-8 px-3 rounded-[6px] border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              Làm mới
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenHistory}
            className="text-xs h-8 px-3 rounded-[6px] border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            Lịch sử báo cáo
            {historyCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                {historyCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Main Input Form */}
      <form onSubmit={handleSubmit} className="relative">
        <textarea
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
          rows={2}
          placeholder="Nhập câu hỏi phân tích kinh doanh (ví dụ: 'Phân tích doanh thu tháng 9/2026 so với tháng 8/2026, khóa học nào dẫn đầu?')..."
          className="w-full resize-none rounded-[6px] border border-slate-300 focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] p-3 pr-24 text-xs text-slate-900 placeholder:text-slate-400 transition-all outline-none disabled:bg-slate-50 disabled:cursor-not-allowed"
        />

        <div className="absolute right-2.5 bottom-3">
          <Button
            type="submit"
            disabled={isLoading || !inputVal.trim()}
            className="h-8 px-3.5 bg-[#0056D2] hover:bg-blue-700 text-white font-bold text-xs rounded-[5px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Đang xử lý...' : 'Phân tích'}
          </Button>
        </div>
      </form>

      {/* Quick Prompts Row */}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <span className="text-[11px] font-medium text-slate-500 mr-1">
          Gợi ý nhanh:
        </span>
        {QUICK_PROMPTS.map((prompt, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleQuickPromptClick(prompt.query)}
            disabled={isLoading}
            className="px-2.5 py-1 rounded-[5px] border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-medium hover:border-[#0056D2] hover:text-[#0056D2] hover:bg-white transition-all cursor-pointer disabled:opacity-50"
          >
            {prompt.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default AiChatInput;
