import { Link, useNavigate } from "react-router-dom";
import { Wrench, ArrowLeft, BookOpen, Sparkles, MessageSquare, Award } from "lucide-react";

interface TeacherFeatureUnderDevProps {
  title?: string;
  description?: string;
  type?: "chat" | "certificate" | "general";
}

export default function TeacherFeatureUnderDev({
  title,
  description,
  type = "general",
}: TeacherFeatureUnderDevProps) {
  const navigate = useNavigate();

  const getDefaultTitle = () => {
    if (title) return title;
    if (type === "chat") return "Tính năng Trò chuyện trực tuyến đang phát triển";
    if (type === "certificate") return "Tính năng Quản lý Chứng chỉ đang phát triển";
    return "Tính năng đang bảo trì / phát triển";
  };

  const getDefaultDescription = () => {
    if (description) return description;
    if (type === "chat")
      return "Phân hệ Trò chuyện trực tuyến giữa Giảng viên và Sinh viên đang được đội ngũ kỹ thuật phát triển và nâng cấp hệ thống nhắn tin thời gian thực (Real-time Chat).";
    if (type === "certificate")
      return "Phân hệ Cấp & Quản lý Chứng chỉ tự động sau khóa học đang được tối ưu hóa giao diện và mẫu chứng chỉ kỹ thuật số.";
    return "Tính năng này hiện đang trong quá trình bảo trì và nâng cấp. Vui lòng quay lại sau!";
  };

  const IconComponent = type === "chat" ? MessageSquare : type === "certificate" ? Award : Wrench;

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-2xl w-full text-center bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-12 border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-none space-y-6">
        {/* Top Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 text-xs font-extrabold tracking-wider uppercase shadow-2xs">
          <Sparkles className="h-3.5 w-3.5" /> 404 • Đang bảo trì / Phát triển
        </div>

        {/* Big Visual Icon Container */}
        <div className="relative flex justify-center">
          <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-3xl bg-gradient-to-tr from-[#0056D2] to-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/30">
            <IconComponent className="h-10 w-10 sm:h-12 sm:w-12 animate-pulse" />
          </div>
        </div>

        {/* Text Details */}
        <div className="space-y-2 max-w-lg mx-auto">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            {getDefaultTitle()}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
            {getDefaultDescription()}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-slate-400 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
          </button>
          <Link
            to="/teacher/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm shadow-blue-500/20"
          >
            <BookOpen className="h-3.5 w-3.5" /> Quản lý Khóa học
          </Link>
        </div>
      </div>
    </div>
  );
}
