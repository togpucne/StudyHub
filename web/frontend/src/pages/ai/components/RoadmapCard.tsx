import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ArrowRight,
  Flame,
  GraduationCap,
  Layers,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { StructuredRoadmapData } from '@/types/aiAdvisor.types';

interface RoadmapCardProps {
  data: StructuredRoadmapData;
  onAskMore?: (question: string) => void;
}

export function RoadmapCard({ data, onAskMore }: RoadmapCardProps) {
  const navigate = useNavigate();
  const isOfficial = !!data.is_official;
  const isDraft = !isOfficial || !!data.is_ai_draft;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        'my-3 overflow-hidden rounded-[7px] border shadow-2xs transition-all text-slate-900 bg-white',
        isOfficial
          ? 'border-blue-200 ring-1 ring-blue-100'
          : 'border-amber-300 ring-1 ring-amber-100'
      )}
      style={{ borderRadius: '7px' }}
    >
      {/* Header Banner */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 border-b p-4',
          isOfficial
            ? 'border-blue-100 bg-blue-50/60'
            : 'border-amber-200/60 bg-amber-50/50'
        )}
      >
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-[7px] font-bold shadow-xs',
              isOfficial
                ? 'bg-[#0056D2] text-white'
                : 'bg-amber-600 text-white'
            )}
            style={{ borderRadius: '7px' }}
          >
            {isOfficial ? <Award className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-[4px] px-2 py-0.5 text-xs font-bold uppercase tracking-wider',
                  isOfficial
                    ? 'bg-blue-100 text-[#0056D2] border border-blue-200'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                )}
              >
                {isOfficial ? '🌟 Learning Path StudyHub (Chính thức)' : '✨ AI Đề xuất Lộ trình (Chưa chính thức)'}
              </span>
              {data.distinct_students && data.distinct_students > 1 && (
                <span className="flex items-center gap-1 rounded-[4px] bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-700">
                  <Flame className="h-3 w-3 fill-rose-500 text-rose-500" />
                  {data.distinct_students} học viên quan tâm
                </span>
              )}
            </div>
            <h3 className="mt-1 text-base font-extrabold text-slate-950">
              {data.title}
            </h3>
          </div>
        </div>

        {data.certificate_title && (
          <div className="flex items-center gap-1.5 rounded-[6px] bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-800">
            <GraduationCap className="h-4 w-4 text-emerald-600" />
            <span>Chứng chỉ: {data.certificate_title}</span>
          </div>
        )}
      </div>

      {/* Description */}
      {data.description && (
        <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600 font-medium">
          <p>{data.description}</p>
        </div>
      )}

      {/* Steps Timeline */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#0056D2]" />
            Các bước học tập tuần tự ({data.steps?.length || 0} bước)
          </span>
          {isDraft && (
            <span className="text-[11px] text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded-[4px] border border-amber-200">
              * Khóa chưa có đã được ghi nhận vào Demand gửi Giảng viên
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {(data.steps || []).map((step, idx) => {
            const isMissing = !!step.is_missing;

            return (
              <div
                key={idx}
                className={cn(
                  'relative flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-[7px] border p-3 transition-all',
                  isMissing
                    ? 'border-dashed border-amber-300 bg-amber-50/30'
                    : 'border-slate-200 bg-white hover:border-[#0056D2] hover:shadow-2xs'
                )}
                style={{ borderRadius: '7px' }}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {/* Step Number Badge */}
                  <div
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      isMissing
                        ? 'bg-amber-200 text-amber-900'
                        : isOfficial
                        ? 'bg-blue-100 text-[#0056D2]'
                        : 'bg-emerald-100 text-emerald-800'
                    )}
                  >
                    {step.order || idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900 truncate">
                        {step.course_title}
                      </h4>

                      {step.field_category && (
                        <span className="rounded-[4px] bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {step.field_category}
                        </span>
                      )}

                      {isMissing ? (
                        <span className="rounded-[4px] bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          ⏳ Chưa có trên StudyHub (AI Đề xuất)
                        </span>
                      ) : (
                        <span className="rounded-[4px] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Có sẵn trên StudyHub
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {isMissing
                        ? step.missing_description || step.description || 'Khóa học này đang được chuẩn bị giáo trình và nội dung giảng dạy.'
                        : step.description || 'Khóa học chính thức cung cấp bài giảng video, bài tập và dự án thực tế.'}
                    </p>

                    {/* Metadata tags for available course */}
                    {!isMissing && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 font-medium">
                        {step.duration && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {step.duration}
                          </span>
                        )}
                        {step.level && (
                          <span className="flex items-center gap-1">
                            <Compass className="h-3 w-3" /> {step.level}
                          </span>
                        )}
                        {step.rating && step.rating > 0 && (
                          <span className="flex items-center gap-1 text-amber-600 font-bold">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {step.rating}
                          </span>
                        )}
                        {step.students_count !== undefined && step.students_count > 0 && (
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" /> {step.students_count} học viên
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action CTA */}
                <div className="shrink-0 flex items-center gap-2">
                  {!isMissing && step.course_id ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/student/courses/${step.course_id}/detail`)}
                      className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white px-3 py-1.5 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                      style={{ borderRadius: '7px' }}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Xem khóa học</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  ) : isMissing ? (
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-100/70 border border-amber-200 px-2.5 py-1 rounded-[5px]">
                      Đang tìm Giảng viên
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Card Footer Quick Prompt Actions */}
        {onAskMore && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500 font-medium">Hỏi thêm:</span>
            <button
              onClick={() => onAskMore(`Cần học những gì trước khi bắt đầu lộ trình ${data.title}?`)}
              className="rounded-[6px] bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer"
            >
              Kiến thức chuẩn bị trước?
            </button>
            <button
              onClick={() => onAskMore(`Mất khoảng bao lâu để hoàn thành lộ trình ${data.title}?`)}
              className="rounded-[6px] bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer"
            >
              Thời gian học dự kiến?
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default RoadmapCard;
