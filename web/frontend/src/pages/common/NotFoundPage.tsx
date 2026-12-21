import { Link, useNavigate } from "react-router-dom";
import {
  Compass,
  ArrowLeft,
  BookOpen,
  PlusCircle,
  GraduationCap,
  Sparkles
} from "lucide-react";

interface NotFoundPageProps {
  title?: string;
  description?: string;
}

export default function NotFoundPage({
  title = "Trang này hiện chưa khả dụng (404 Not Found)",
  description = "Tính năng này hiện đang được phát triển. Hệ thống đang tập trung hoàn thiện Quản lý Khóa học và các mô đun giảng dạy."
}: NotFoundPageProps) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-2xl w-full text-center bg-white rounded-[7px] p-8 sm:p-12 border border-slate-200 shadow-xs space-y-6">
        {/* Top 404 Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-200 text-xs font-extrabold tracking-wider uppercase shadow-xs">
          <Sparkles className="h-3.5 w-3.5" /> 404 • Not Found / Đang phát triển
        </div>

        {/* Big visual number */}
        <div className="relative">
          <div className="text-7xl sm:text-8xl font-black text-slate-100 select-none tracking-tight">
            404
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-[7px] bg-[#0056D2] text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Compass className="h-8 w-8 sm:h-10 sm:w-10 animate-pulse" />
            </div>
          </div>
        </div>

        {/* Text descriptions */}
        <div className="space-y-2 max-w-lg mx-auto">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium">
            {description}
          </p>
        </div>

        {/* Quick action buttons */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[7px] border border-slate-300 hover:border-slate-400 bg-white text-slate-700 text-xs font-bold transition-all cursor-pointer hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
          </button>

          <Link
            to="/student/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5624d0] hover:bg-[#461da8] text-white text-xs font-bold transition-all shadow-md shadow-purple-500/20"
          >
            <Compass className="h-3.5 w-3.5" /> Khám phá khóa học
          </Link>

          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm"
          >
            <BookOpen className="h-3.5 w-3.5" /> Khóa học của tôi
          </Link>

          <Link
            to="/teacher/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#5624d0] border border-purple-200 text-xs font-bold transition-all"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Quản lý khóa học
          </Link>

          <Link
            to="/teacher/courses/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-all"
          >
            <PlusCircle className="h-3.5 w-3.5" /> Tạo khóa học mới
          </Link>
        </div>
      </div>
    </div>
  );
}
