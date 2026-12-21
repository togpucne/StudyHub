import { motion } from 'framer-motion';
import {
  CheckCircle2,
  BookOpen,
  Clock,
  Compass,
  Star,
  Users,
  ArrowRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { RealDBCourseItem } from '@/types/aiAdvisor.types';

interface CourseRecommendationCardsProps {
  courses: RealDBCourseItem[];
}

export function CourseRecommendationCards({ courses }: CourseRecommendationCardsProps) {
  const navigate = useNavigate();

  if (!courses || courses.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="my-3 space-y-2.5 w-full"
    >
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-[#0056D2]" />
          Khóa học chính thức phù hợp ({courses.length})
        </span>
        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-[5px] flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" /> Có sẵn trên StudyHub
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {courses.map((course) => {
          const formattedPrice = course.is_free
            ? 'Miễn phí'
            : typeof course.price === 'number'
            ? course.price.toLocaleString('vi-VN') + 'đ'
            : 'Liên hệ';

          return (
            <div
              key={course.course_id}
              className="rounded-[7px] border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-[#0056D2] hover:shadow-xs transition-all flex flex-col justify-between group"
              style={{ borderRadius: '7px' }}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-[4px] bg-blue-50 border border-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0056D2] uppercase">
                    {course.category || 'Khóa học'}
                  </span>
                  <span className="font-extrabold text-xs text-slate-900">
                    {formattedPrice}
                  </span>
                </div>

                <h4 className="font-bold text-[14px] text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-2 leading-snug">
                  {course.title}
                </h4>

                <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 font-medium">
                  {course.level && (
                    <span className="flex items-center gap-1">
                      <Compass className="h-3 w-3" />
                      {course.level}
                    </span>
                  )}
                  {course.duration && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {course.duration}
                    </span>
                  )}
                  {typeof course.rating === 'number' && course.rating > 0 && (
                    <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {course.rating.toFixed(1)}
                    </span>
                  )}
                  {typeof course.students_count === 'number' && course.students_count > 0 && (
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {course.students_count}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Database thật
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/student/courses/${course.course_id}/detail`)}
                  className="inline-flex items-center gap-1 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white px-2.5 py-1 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                  style={{ borderRadius: '7px' }}
                >
                  <span>Xem khóa học</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

export default CourseRecommendationCards;
