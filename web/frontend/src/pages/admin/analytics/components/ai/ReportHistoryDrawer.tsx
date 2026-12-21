import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AiReportHistoryItem, AiReportHistoryResponse } from '../../types/aiAnalytics.types';
import { aiAnalyticsService } from '../../services/aiAnalytics.service';

interface ReportHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectReport: (reportId: string) => void;
  activeReportId?: string;
}

export const ReportHistoryDrawer: React.FC<ReportHistoryDrawerProps> = ({
  isOpen,
  onClose,
  onSelectReport,
  activeReportId,
}) => {
  const [data, setData] = useState<AiReportHistoryResponse | null>(null);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    async function loadHistory() {
      try {
        setLoading(true);
        setError(null);
        const res = await aiAnalyticsService.fetchAiAnalyticsHistory(page, 8);
        if (isMounted) {
          setData(res);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Không thể tải lịch sử báo cáo');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [isOpen, page]);

  if (!isOpen) return null;

  const drawerElement = (
    <div className="fixed inset-0 z-[9999] flex justify-end bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150">
      {/* Click outside backdrop to close */}
      <div className="flex-1 cursor-pointer" onClick={onClose} />

      {/* Drawer Content */}
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col font-sans z-10">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              Lịch sử báo cáo phân tích
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Danh sách các báo cáo do Multi-Agent tạo trước đây
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading && (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs text-slate-500">Đang tải lịch sử báo cáo...</p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[6px] bg-slate-100 text-slate-800 text-xs text-center border border-slate-300">
              {error}
            </div>
          )}

          {!loading && !error && data && data.reports.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-xs space-y-1">
              <p className="font-bold text-slate-600">Chưa có báo cáo nào</p>
              <p>Hãy đặt câu hỏi phân tích đầu tiên của bạn!</p>
            </div>
          )}

          {!loading &&
            data?.reports.map((item: AiReportHistoryItem) => {
              const isActive = activeReportId === item._id;
              const isSuccess = item.status === 'completed';
              const isWarning = item.status === 'completed_with_warnings';

              return (
                <div
                  key={item._id}
                  onClick={() => {
                    onSelectReport(item._id);
                    onClose();
                  }}
                  className={`p-3.5 rounded-[7px] border text-xs cursor-pointer transition-all space-y-1.5 ${
                    isActive
                      ? 'border-[#0056D2] bg-blue-50/40 shadow-xs ring-1 ring-[#0056D2]'
                      : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isSuccess
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                          : isWarning
                          ? 'bg-amber-50 text-amber-700 border border-amber-300'
                          : 'bg-rose-50 text-rose-700 border border-rose-300'
                      }`}
                    >
                      {isSuccess ? 'Hoàn tất' : isWarning ? 'Lưu ý đối soát' : 'Lỗi'}
                    </span>

                    <span className="text-[10px] text-slate-400 font-medium">
                      {item.executionTimeMs ? `${(item.executionTimeMs / 1000).toFixed(1)}s` : ''}
                    </span>
                  </div>

                  <div className="font-bold text-slate-900 line-clamp-2 leading-snug">
                    {item.query}
                  </div>

                  {item.summary && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {item.summary}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-100">
                    <span>
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')} {new Date(item.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="font-semibold text-slate-600">Cấp {item.level}</span>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Footer Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2.5 text-[11px] rounded-[5px] border-slate-300 text-slate-700"
            >
              Trước
            </Button>

            <span className="text-[11px] text-slate-500 font-medium">
              Trang {data.pagination.page} / {data.pagination.totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
              className="h-7 px-2.5 text-[11px] rounded-[5px] border-slate-300 text-slate-700"
            >
              Sau
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerElement, document.body)
    : drawerElement;
};

export default ReportHistoryDrawer;
