import { motion } from 'framer-motion';
import {
  Sparkles,
  Flame,
  CheckCircle,
  Layers,
  Compass,
  Clock,
  UserCheck,
  Lightbulb,
} from 'lucide-react';
import type { AICourseProposalData } from '@/types/aiAdvisor.types';

interface AICourseProposalCardProps {
  proposal: AICourseProposalData;
  onAskMore?: (q: string) => void;
}

export function AICourseProposalCard({ proposal }: AICourseProposalCardProps) {
  if (!proposal) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="my-3 rounded-[7px] border border-amber-300/80 bg-amber-50/30 p-4 shadow-2xs space-y-3.5 text-slate-900"
      style={{ borderRadius: '7px' }}
    >
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[5px] bg-amber-100 border border-amber-300 px-2 py-0.5 text-xs font-bold text-amber-900 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            AI đề xuất – Chưa có trên StudyHub
          </span>
          <span className="rounded-[5px] bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {proposal.category || 'Công nghệ mới'}
          </span>
        </div>

        {proposal.distinct_students && proposal.distinct_students > 0 && (
          <span className="inline-flex items-center gap-1 rounded-[5px] bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-700">
            <Flame className="h-3.5 w-3.5 text-rose-600 fill-rose-500" />
            {proposal.distinct_students} học viên quan tâm
          </span>
        )}
      </div>

      {/* Title & Description */}
      <div>
        <h3 className="text-base font-extrabold text-slate-950 leading-snug">
          {proposal.title}
        </h3>
        {proposal.description && (
          <p className="mt-1 text-xs text-slate-600 leading-relaxed font-normal">
            {proposal.description}
          </p>
        )}
      </div>

      {/* Metadata Tags */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
        {proposal.level && (
          <span className="flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 text-amber-700" /> Cấp độ: <strong className="font-bold text-slate-900">{proposal.level}</strong>
          </span>
        )}
        {proposal.estimated_duration && (
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-amber-700" /> Thời lượng dự kiến: <strong className="font-bold text-slate-900">{proposal.estimated_duration}</strong>
          </span>
        )}
        {proposal.target_audience && (
          <span className="flex items-center gap-1">
            <UserCheck className="h-3.5 w-3.5 text-amber-700" /> Đối tượng: <strong className="font-bold text-slate-900">{proposal.target_audience}</strong>
          </span>
        )}
      </div>

      {/* Learning Objectives */}
      {proposal.learning_objectives && proposal.learning_objectives.length > 0 && (
        <div className="space-y-1.5 rounded-[7px] bg-white border border-amber-200/80 p-3">
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5 text-emerald-600" /> Mục tiêu khóa học gợi ý:
          </h4>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[12px] text-slate-700 pl-1">
            {proposal.learning_objectives.map((obj, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-bold">•</span>
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Suggested Modules Breakdown */}
      {proposal.suggested_modules && proposal.suggested_modules.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-amber-700" />
            Dàn ý chương trình gợi ý ({proposal.suggested_modules.length} modules)
          </span>
          <div className="space-y-1.5">
            {proposal.suggested_modules.map((mod, idx) => (
              <div
                key={idx}
                className="rounded-[6px] border border-slate-200 bg-white p-2.5 text-xs text-slate-800 flex items-start gap-2.5"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-900">
                  {mod.order || idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <h5 className="font-bold text-slate-900">{mod.title}</h5>
                  {mod.lessons && mod.lessons.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Bài học: {mod.lessons.join(' • ')}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notice info banner */}
      <div className="rounded-[6px] bg-amber-100/70 border border-amber-200 p-2.5 text-[11px] text-amber-950 flex items-start gap-2">
        <Lightbulb className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold">Đề xuất này đã được ghi nhận vào hệ thống Demand Tracking.</strong>
          <p className="mt-0.5 text-amber-900 font-medium">
            Khi có nhiều học viên cùng quan tâm, hệ thống sẽ tự động thông báo tới Giảng viên để chuẩn bị giáo trình và mở khóa học chính thức.
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export default AICourseProposalCard;
