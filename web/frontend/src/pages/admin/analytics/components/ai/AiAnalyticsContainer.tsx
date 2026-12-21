import React, { useState } from 'react';
import { toast } from 'sonner';
import { AiReport, AiReportState } from '../../types/aiAnalytics.types';
import { aiAnalyticsService } from '../../services/aiAnalytics.service';
import { AiChatInput } from './AiChatInput';
import { AgentStatusTracker } from './AgentStatusTracker';
import { DynamicRechartsRenderer } from './DynamicRechartsRenderer';
import { AiInsightView } from './AiInsightView';
import { ReportHistoryDrawer } from './ReportHistoryDrawer';

export const AiAnalyticsContainer: React.FC = () => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentState, setCurrentState] = useState<AiReportState>('idle');
  const [activeReport, setActiveReport] = useState<AiReport | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [historyCount, setHistoryCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  // Handle Query Submission
  const handleQuerySubmit = async (queryText: string) => {
    try {
      setIsLoading(true);
      setError(null);
      setCurrentState('classifying');

      // Optimistic state progression while waiting for server
      const timer1 = setTimeout(() => setCurrentState('researching'), 1000);
      const timer2 = setTimeout(() => setCurrentState('analyzing'), 2500);
      const timer3 = setTimeout(() => setCurrentState('validating'), 4000);

      const report = await aiAnalyticsService.queryAiAnalytics(queryText);

      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);

      setActiveReport(report);
      setCurrentState(report.state || 'completed');
      setHistoryCount((c) => c + 1);

      if (report.status === 'completed_with_warnings') {
        toast.warning('Báo cáo hoàn tất kèm cảnh báo về đối soát dữ liệu.');
      } else if (report.status === 'failed') {
        toast.error('Quá trình phân tích gặp lỗi.');
      } else {
        toast.success('Phân tích dữ liệu hoàn tất thành công!');
      }
    } catch (err: any) {
      console.error('[AiAnalyticsContainer] Query error:', err);
      const msg = err?.message || 'Không thể thực thi phân tích AI. Vui lòng thử lại!';
      setError(msg);
      setCurrentState('failed');
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Selecting a report from History Drawer
  const handleSelectReport = async (reportId: string) => {
    try {
      setIsLoading(true);
      setError(null);
      const fullReport = await aiAnalyticsService.fetchAiAnalyticsReportById(reportId);
      setActiveReport(fullReport);
      setCurrentState(fullReport.state || 'completed');
      toast.info('Đã tải báo cáo từ lịch sử.');
    } catch (err: any) {
      console.error('[AiAnalyticsContainer] Load report error:', err);
      toast.error('Không thể khôi phục báo cáo này.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setActiveReport(null);
    setCurrentState('idle');
    setError(null);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 1. Chat & Query Input Toolbar */}
      <AiChatInput
        onSubmit={handleQuerySubmit}
        isLoading={isLoading}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={historyCount}
        onReset={handleReset}
        hasActiveReport={!!activeReport}
        reportLevel={activeReport?.level}
      />

      {/* 2. Error Display */}
      {error && !isLoading && (
        <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-300 text-rose-950 text-xs shadow-2xs space-y-1">
          <span className="font-bold text-rose-900">Đã xảy ra lỗi:</span>
          <p className="text-rose-700 leading-relaxed">{error}</p>
        </div>
      )}

      {/* 3. Agent Status Tracker */}
      {(isLoading || activeReport) && (
        <AgentStatusTracker
          state={currentState}
          isLoading={isLoading}
          warnings={activeReport?.warnings}
          executionTimeMs={activeReport?.executionTimeMs}
        />
      )}

      {/* 4. Dynamic Dashboard & Visualizations (wrapped in a clean Card) */}
      {activeReport?.dashboardConfig && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Bảng chỉ số & Biểu đồ thống kê
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dữ liệu trực quan hóa tự động do AI trích xuất và tổng hợp từ cơ sở dữ liệu.
            </p>
          </div>
          <DynamicRechartsRenderer dashboardConfig={activeReport.dashboardConfig} />
        </div>
      )}

      {/* 5. Executive Insights & Evidence Findings */}
      {activeReport && (
        <AiInsightView report={activeReport} />
      )}

      {/* ── Report History Drawer ───────────────────────────────────── */}
      <ReportHistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onSelectReport={handleSelectReport}
        activeReportId={activeReport?._id}
      />
    </div>
  );
};

export default AiAnalyticsContainer;
