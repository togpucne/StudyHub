import React from 'react';
import { AiReportState } from '../../types/aiAnalytics.types';

interface AgentStatusTrackerProps {
  state: AiReportState;
  isLoading: boolean;
  warnings?: string[];
  executionTimeMs?: number;
}

interface StepItem {
  key: string;
  label: string;
  agent: string;
}

const STEPS: StepItem[] = [
  { key: 'classifying', label: 'Phân loại', agent: 'Supervisor' },
  { key: 'researching', label: 'Lập kế hoạch', agent: 'Research Agent' },
  { key: 'analyzing', label: 'Truy vấn dữ liệu', agent: 'Data Analyst' },
  { key: 'validating', label: 'Đối soát Ground Truth', agent: 'Cross-Checker' },
  { key: 'executing', label: 'Sinh báo cáo & Nhận định', agent: 'Viz & Insight' },
];

export const AgentStatusTracker: React.FC<AgentStatusTrackerProps> = ({
  state,
  isLoading,
  warnings = [],
  executionTimeMs,
}) => {
  const getStepStatus = (index: number) => {
    const stateOrder: Record<string, number> = {
      idle: -1,
      classifying: 0,
      researching: 1,
      analyzing: 2,
      validating: 3,
      executing: 4,
      visualizing: 4,
      generating_insights: 4,
      completed: 5,
      completed_with_warnings: 5,
      failed: -2,
    };

    if (state === 'failed') {
      return index === 2 ? 'error' : index < 2 ? 'done' : 'pending';
    }

    if (state === 'completed' || state === 'completed_with_warnings') {
      return 'done';
    }

    const currentOrder = stateOrder[state] ?? 0;

    if (index < currentOrder) return 'done';
    if (index === currentOrder) return isLoading ? 'active' : 'done';
    return 'pending';
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 sm:p-5 shadow-2xs space-y-3 font-sans">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-900" />
          <span className="text-sm font-bold text-slate-900">
            Tiến trình điều phối Multi-Agent
          </span>
          {isLoading && (
            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[4px] border border-emerald-200 flex items-center gap-1.5">
              <span className="w-2 h-2 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              Đang điều phối AI...
            </span>
          )}
        </div>

        {executionTimeMs ? (
          <div className="text-xs text-slate-500 font-medium">
            Thời gian: {(executionTimeMs / 1000).toFixed(2)}s
          </div>
        ) : null}
      </div>

      {/* Stepper Horizontal */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-0.5">
        {STEPS.map((step, idx) => {
          const status = getStepStatus(idx);

          // 1. Mặc định ban đầu: Màu đen / Slate-900 sạch sẽ
          let itemStyle = 'bg-white border-slate-200 text-slate-800 hover:border-slate-300';
          let numStyle = 'bg-slate-900 text-white';
          let labelStyle = 'text-slate-800 font-bold';
          let agentStyle = 'text-slate-400';
          let isRunning = false;

          // 2. Khi chạy đến đâu: hiện xanh lá cây kèm loader nhỏ
          if (status === 'active') {
            isRunning = true;
            itemStyle = 'bg-emerald-50/70 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500/40';
            numStyle = 'bg-emerald-600 text-white';
            labelStyle = 'text-emerald-950 font-bold';
            agentStyle = 'text-emerald-700 font-medium';
          } else if (status === 'done') {
            // Đã chạy xong: hiện xanh lá cây hoàn tất
            itemStyle = 'bg-emerald-50/50 border-emerald-400 text-emerald-950';
            numStyle = 'bg-emerald-600 text-white font-bold';
            labelStyle = 'text-emerald-950 font-bold';
            agentStyle = 'text-emerald-700';
          } else if (status === 'error') {
            // Bị lỗi: màu đỏ
            itemStyle = 'bg-rose-50 border-rose-500 text-rose-950 shadow-xs ring-1 ring-rose-400';
            numStyle = 'bg-rose-600 text-white font-bold';
            labelStyle = 'text-rose-950 font-bold';
            agentStyle = 'text-rose-700 font-medium';
          }

          return (
            <div
              key={step.key}
              className={`flex items-center gap-2.5 p-2.5 rounded-[7px] border text-xs transition-all relative overflow-hidden ${itemStyle}`}
            >
              {/* Số thứ tự hoặc spinner nếu đang chạy */}
              <span className={`w-5 h-5 rounded-[4px] font-bold text-[10px] flex items-center justify-center shrink-0 transition-colors ${numStyle}`}>
                {isRunning ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  idx + 1
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className={`truncate text-[11px] ${labelStyle}`}>
                    {step.label}
                  </span>
                  {/* Loader nhỏ trong khung khi đang chạy */}
                  {isRunning && (
                    <span className="w-2.5 h-2.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin shrink-0" />
                  )}
                </div>
                <div className={`text-[9px] truncate ${agentStyle}`}>
                  {step.agent}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AgentStatusTracker;
