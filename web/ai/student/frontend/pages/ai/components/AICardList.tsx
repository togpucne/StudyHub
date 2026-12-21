import { motion } from 'framer-motion';
import {
  BookOpen,
  Layers,
  Compass,
  Award,
  HelpCircle,
  ArrowRight,
  Video,
  Clock,
  GraduationCap,
  CheckCircle2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { AICard } from '@/types/aiAdvisor.types';

interface AICardListProps {
  cards?: AICard[];
  onNavigate?: (url: string) => void;
}

export function AICardList({ cards, onNavigate }: AICardListProps) {
  const navigate = useNavigate();

  if (!cards || !Array.isArray(cards) || cards.length === 0) {
    return null;
  }

  const handleCardClick = (url: string) => {
    if (onNavigate) {
      onNavigate(url);
    } else {
      const targetPath = url.replace(/^https?:\/\/[^\/]+/, '');
      navigate(targetPath);
    }
  };

  // Group cards by type
  const instructors = cards.filter((c) => c.type === 'instructor');
  const courses = cards.filter((c) => c.type === 'course');
  const flashcards = cards.filter((c) => c.type === 'flashcard');
  const roadmaps = cards.filter((c) => c.type === 'roadmap');
  const quizzes = cards.filter((c) => c.type === 'quiz');
  const certificates = cards.filter((c) => c.type === 'certificate');

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mt-3.5 space-y-3.5 w-full not-prose"
    >
      {/* ── 0. INSTRUCTORS CARDS ── */}
      {instructors.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <GraduationCap className="h-3.5 w-3.5 text-[#0056D2] shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Giảng viên phù hợp trên StudyHub ({instructors.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {instructors.map((inst) => (
              <div
                key={inst.id}
                onClick={() => handleCardClick(inst.url || `/student/instructors/${inst.id}`)}
                className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-[#0056D2] hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full"
                style={{ borderRadius: '7px' }}
              >
                {/* Left Avatar */}
                <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-full overflow-hidden bg-slate-100 border border-slate-200 relative flex items-center justify-center">
                  {inst.thumbnail ? (
                    <img
                      src={inst.thumbnail}
                      alt={inst.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-blue-50 text-[#0056D2]">
                      <GraduationCap className="h-6 w-6" />
                    </div>
                  )}
                </div>

                {/* Right Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                  <div>
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className="rounded-[4px] bg-blue-50 border border-blue-100/80 px-1.5 py-0.5 text-[9px] font-bold text-[#0056D2] uppercase">
                        Giảng viên
                      </span>
                      {inst.degree && (
                        <span className="text-[10px] text-slate-500 font-medium truncate">
                          {inst.degree}
                        </span>
                      )}
                    </div>

                    <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-1 leading-snug flex items-center gap-1">
                      {inst.title}
                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 shrink-0 inline" />
                    </h4>

                    {inst.major && (
                      <p className="text-[10.5px] text-slate-600 line-clamp-1 mt-0.5 font-medium">
                        Chuyên môn: <span className="text-slate-900 font-semibold">{inst.major}</span>
                        {inst.specialties && inst.specialties.length > 0 && ` (${inst.specialties.join(', ')})`}
                      </p>
                    )}
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">
                      {typeof inst.coursesCount === 'number' ? `${inst.coursesCount} khóa học` : 'Giảng viên chuyên môn'}
                    </span>
                    <button
                      type="button"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0056D2] group-hover:text-[#00419E] group-hover:underline cursor-pointer"
                    >
                      <span>Xem hồ sơ</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* ── 1. COURSES CARDS (Vertical Stack, Full Width, No Horizontal Scroll) ── */}
      {courses.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <BookOpen className="h-3.5 w-3.5 text-[#0056D2] shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Khóa học được đề xuất ({courses.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {courses.map((course, idx) => {
              const formattedPrice = course.isFree
                ? 'Miễn phí'
                : typeof course.price === 'number'
                ? course.price.toLocaleString('vi-VN') + ' đ'
                : 'Liên hệ';

              const stepNumber = course.order || (idx + 1);
              const isSingle = courses.length === 1;
              const hasCorruptedTag =
                (course.description || '').includes('Kiểm thử phần mềm, Lập trình hướng đối tượng') ||
                (course.category || '').includes('Kiểm thử phần mềm, Lập trình hướng đối tượng');
              const cleanCategory =
                course.category && !hasCorruptedTag ? course.category : null;

              return (
                <div
                  key={course.id || `course-${idx}`}
                  onClick={() => handleCardClick(course.url || `/student/courses/${course.id}/detail`)}
                  className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-[#0056D2] hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full relative"
                  style={{ borderRadius: '7px' }}
                >
                  {/* Left Thumbnail (Compact 64x64) with Step Number Badge */}
                  <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[6px] overflow-hidden bg-slate-100 border border-slate-100 relative flex items-center justify-center">
                    {/* Step number badge (only when more than 1 course) */}
                    {!isSingle && (
                      <div className="absolute top-1 left-1 z-10 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shadow-xs bg-[#0056D2] text-white ring-1 ring-white">
                        {stepNumber}
                      </div>
                    )}

                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-blue-50 text-[#0056D2]">
                        <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
                      </div>
                    )}
                  </div>

                  {/* Right Content */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Step Priority Badge */}
                          <span className="rounded-[4px] px-1.5 py-0.5 text-[9px] font-extrabold flex items-center gap-1 bg-blue-50 text-[#0056D2] border border-blue-200">
                            {isSingle ? 'Khóa học đề xuất' : `Bước ${stepNumber}`}
                          </span>

                          {course.level && (
                            <span className="rounded-[4px] bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 uppercase">
                              {course.level}
                            </span>
                          )}

                          {cleanCategory && (
                            <span className="rounded-[4px] bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 truncate max-w-[130px]">
                              {cleanCategory}
                            </span>
                          )}
                        </div>

                        <span
                          className={`text-[11px] sm:text-xs font-extrabold shrink-0 ml-auto ${
                            course.isFree ? 'text-emerald-600' : 'text-slate-900'
                          }`}
                        >
                          {formattedPrice}
                        </span>
                      </div>

                      <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-1 leading-snug">
                        {course.title}
                      </h4>

                      {/* AI Reasoning for this step */}
                      {course.reason && (
                        <div className="mt-1 flex items-start gap-1 text-[10.5px] text-blue-700 bg-blue-50/70 border border-blue-100 rounded px-1.5 py-0.5 leading-relaxed">
                          <span className="font-semibold shrink-0">💡 Lý do:</span>
                          <span className="line-clamp-2">{course.reason}</span>
                        </div>
                      )}

                      {/* Course description/subtitle if clean and distinct */}
                      {course.description &&
                        !hasCorruptedTag &&
                        course.description !== course.reason &&
                        !course.reason && (
                          <p className="text-[10px] text-slate-500 line-clamp-1 leading-relaxed mt-0.5">
                            {course.description}
                          </p>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 mt-1 border-t border-slate-100/80 text-[10px] text-slate-500 font-medium">
                      <div className="flex items-center gap-2">
                        {typeof course.lessonCount === 'number' && course.lessonCount > 0 && (
                          <span className="flex items-center gap-1 truncate">
                            <Video className="h-3 w-3 text-slate-400 shrink-0" />
                            {course.lessonCount} bài
                          </span>
                        )}
                        {course.duration && (
                          <span className="flex items-center gap-1 truncate">
                            <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                            {course.duration}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0056D2] group-hover:text-[#00419E] group-hover:underline cursor-pointer shrink-0 ml-auto"
                      >
                        <span>Xem khóa học</span>
                        <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 2. FLASHCARD SETS CARDS (Vertical Stack, Full Width, No Horizontal Scroll) ── */}
      {flashcards.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Bộ thẻ Flashcard ôn tập ({flashcards.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {flashcards.map((fc) => (
              <div
                key={fc.id}
                onClick={() => handleCardClick(fc.url)}
                className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-indigo-500 hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full"
                style={{ borderRadius: '7px' }}
              >
                {/* Left Thumbnail or Icon Block */}
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[6px] overflow-hidden bg-indigo-50 border border-indigo-100 flex flex-col items-center justify-center text-indigo-600 relative">
                  {fc.thumbnail ? (
                    <img
                      src={fc.thumbnail}
                      alt={fc.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <>
                      <Layers className="h-5 w-5 text-indigo-600 shrink-0" />
                      <span className="text-[9px] font-bold mt-0.5 text-indigo-700">
                        {fc.termCount || 0} thẻ
                      </span>
                    </>
                  )}
                </div>

                {/* Right Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="rounded-[4px] bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600 uppercase">
                        Flashcard
                      </span>
                      {fc.thumbnail && (
                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50/80 px-1.5 py-0.5 rounded-[4px]">
                          {fc.termCount || 0} thẻ
                        </span>
                      )}
                    </div>

                    <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1 leading-snug">
                      {fc.title}
                    </h4>

                    {fc.description && (
                      <p className="text-[10.5px] text-slate-500 line-clamp-1 leading-relaxed mt-0.5">
                        {fc.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100/80 flex items-center justify-between text-[10px] text-slate-500 font-medium">
                    <span className="text-slate-400">
                      {fc.termCount ? `${fc.termCount} thẻ ôn tập` : 'Bộ thẻ ôn tập'}
                    </span>
                    <button
                      type="button"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-600 group-hover:text-indigo-800 group-hover:underline cursor-pointer ml-auto"
                    >
                      <span>Học ngay</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 3. ROADMAPS CARDS (Vertical Stack, Full Width, No Horizontal Scroll) ── */}
      {roadmaps.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <Compass className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Lộ trình học tập ({roadmaps.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {roadmaps.map((rm) => {
              const targetUrl = rm.url?.includes('?')
                ? rm.url
                : `/student/roadmap?id=${rm.id}${rm.slug ? `&slug=${encodeURIComponent(rm.slug)}` : ''}`;
              return (
                <div
                  key={rm.id}
                  onClick={() => {
                    try {
                      window.dispatchEvent(
                        new CustomEvent('studyhub_select_roadmap', {
                          detail: { id: rm.id, slug: rm.slug, title: rm.title },
                        })
                      );
                    } catch {}
                    handleCardClick(targetUrl);
                  }}
                  className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-emerald-600 hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full"
                  style={{ borderRadius: '7px' }}
                >
                  {/* Left Icon Box */}
                  <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[6px] overflow-hidden bg-emerald-50 border border-emerald-100 flex flex-col items-center justify-center text-emerald-600">
                    <Compass className="h-5 w-5 text-emerald-600 shrink-0" />
                    {typeof rm.stepCount === 'number' && rm.stepCount > 0 && (
                      <span className="text-[9px] font-bold mt-0.5 text-emerald-700">
                        {rm.stepCount} bước
                      </span>
                    )}
                  </div>

                  {/* Right Content */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="rounded-[4px] bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 uppercase">
                          {rm.isOfficial ? 'Lộ trình chuẩn' : 'Lộ trình gợi ý'}
                        </span>
                      </div>

                      <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1 leading-snug">
                        {rm.title}
                      </h4>

                      {rm.description && (
                        <p className="text-[10.5px] text-slate-500 line-clamp-1 leading-relaxed mt-0.5">
                          {rm.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-1 mt-1 border-t border-slate-100/80 flex items-center justify-end">
                      <button
                        type="button"
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 group-hover:text-emerald-900 group-hover:underline cursor-pointer"
                      >
                        <span>Xem lộ trình</span>
                        <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 4. QUIZ ASSESSMENTS CARDS (Vertical Stack, Full Width, No Horizontal Scroll) ── */}
      {quizzes.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <HelpCircle className="h-3.5 w-3.5 text-violet-600 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Bài thi & Đánh giá năng lực ({quizzes.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {quizzes.map((quiz) => (
              <div
                key={quiz.id}
                onClick={() => handleCardClick(quiz.url)}
                className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-violet-500 hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full"
                style={{ borderRadius: '7px' }}
              >
                {/* Left Icon Box */}
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[6px] overflow-hidden bg-violet-50 border border-violet-100 flex flex-col items-center justify-center text-violet-600">
                  <HelpCircle className="h-5 w-5 text-violet-600 shrink-0" />
                  <span className="text-[9px] font-bold mt-0.5 text-violet-700">
                    {quiz.questionCount || 10} câu
                  </span>
                </div>

                {/* Right Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="rounded-[4px] bg-violet-50 border border-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-600 uppercase">
                        Trắc nghiệm
                      </span>
                      {quiz.durationMinutes && (
                        <span className="text-[10px] font-semibold text-slate-500">
                          {quiz.durationMinutes} phút
                        </span>
                      )}
                    </div>

                    <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-violet-600 transition-colors line-clamp-1 leading-snug">
                      {quiz.title}
                    </h4>

                    {quiz.description && (
                      <p className="text-[10.5px] text-slate-500 line-clamp-1 leading-relaxed mt-0.5">
                        {quiz.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100/80 flex items-center justify-end">
                    <button
                      type="button"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-violet-600 group-hover:text-violet-800 group-hover:underline cursor-pointer"
                    >
                      <span>Làm bài thi</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 5. CERTIFICATE CARDS (Vertical Stack, Full Width, No Horizontal Scroll) ── */}
      {certificates.length > 0 && (
        <div className="space-y-2 w-full">
          <div className="flex items-center gap-1.5 px-0.5">
            <Award className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              Chứng chỉ đào tạo ({certificates.length})
            </span>
          </div>

          <div className="flex flex-col gap-2 w-full">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                onClick={() => handleCardClick(cert.url)}
                className="rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 shadow-2xs hover:border-amber-500 hover:shadow-xs transition-all flex flex-row items-center gap-2.5 sm:gap-3 group cursor-pointer w-full"
                style={{ borderRadius: '7px' }}
              >
                {/* Left Icon Box */}
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[6px] overflow-hidden bg-amber-50 border border-amber-100 flex flex-col items-center justify-center text-amber-600">
                  <Award className="h-5 w-5 text-amber-600" />
                </div>

                {/* Right Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="rounded-[4px] bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 uppercase">
                        Chứng nhận
                      </span>
                    </div>

                    <h4 className="font-semibold text-xs sm:text-[13px] text-slate-900 group-hover:text-amber-700 transition-colors line-clamp-1 leading-snug">
                      {cert.title}
                    </h4>

                    {cert.description && (
                      <p className="text-[10.5px] text-slate-500 line-clamp-1 leading-relaxed mt-0.5">
                        {cert.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100/80 flex items-center justify-end">
                    <button
                      type="button"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-700 group-hover:text-amber-900 group-hover:underline cursor-pointer"
                    >
                      <span>Xem chứng chỉ</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default AICardList;
