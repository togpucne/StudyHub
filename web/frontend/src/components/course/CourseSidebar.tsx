import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  FileText,
  ChevronRight,
  Award,
  Layers
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { CourseDetail } from "@/types";
import { cn } from "@/lib/utils";

interface CourseSidebarProps {
  course: CourseDetail;
  activePostId?: string;
  mobile?: boolean;
  onClose?: () => void;
}

export function CourseSidebar({ course, mobile, onClose }: CourseSidebarProps) {
  const { courseId } = useParams();
  const location = useLocation();
  const isTeacher = location.pathname.startsWith("/teacher");
  const base = `${isTeacher ? "/teacher" : "/student"}/courses/${courseId}`;

  const path = location.pathname;

  // Active states for menu tabs
  const isOverviewActive = path === base || path === `${base}/`;
  const isContentActive = path.includes("/posts") || path.includes("/learn");
  const isQuizzesActive = path.includes("/quizzes");
  const isDocumentsActive = path.includes("/documents");
  const isFlashcardsActive = path.includes("/flashcards");
  const isSummaryActive = path.includes("/summary");

  const allCourseQuizIds = [
    ...(course.posts || [])
      .filter((p) => p.lectureType === "quiz" || p.quizId || p.quizTitle)
      .map((p) => p.quizId || p.id)
      .filter(Boolean),
    ...(course.finalQuizId ? [course.finalQuizId] : []),
  ];
  const uniqueQuizIds = Array.from(new Set(allCourseQuizIds));
  const completedQuizIds = new Set((course.completedQuizzes || []).map((q) => q.quizId));
  const hasCompletedAllQuizzes =
    uniqueQuizIds.length > 0 && uniqueQuizIds.every((qId) => completedQuizIds.has(qId));

  const isCourseFullyCompleted =
    (course.progress || 0) >= 100 ||
    Boolean((course as any).allQuizzesDone) ||
    Boolean((course as any).canReceiveCertificate) ||
    hasCompletedAllQuizzes;
  const menuItems = [
    {
      id: "overview",
      label: "Tổng quan",
      icon: LayoutDashboard,
      to: base,
      active: isOverviewActive,
    },
    {
      id: "content",
      label: "Nội dung",
      icon: BookOpen,
      to: `${base}/posts`,
      active: isContentActive,
      badge: `${course.chapters?.length || course.posts?.length || 0} chương`,
    },
    {
      id: "quizzes",
      label: "Bài tập",
      icon: ClipboardList,
      to: `${base}/quizzes`,
      active: isQuizzesActive,
    },
    {
      id: "documents",
      label: "Tài liệu",
      icon: FileText,
      to: `${base}/documents`,
      active: isDocumentsActive,
    },
    {
      id: "flashcards",
      label: "Thẻ ghi",
      icon: Layers,
      to: `${base}/flashcards`,
      active: isFlashcardsActive,
    },
    ...(isCourseFullyCompleted
      ? [
        {
          id: "summary",
          label: "Tổng kết",
          icon: Award,
          to: `${base}/summary`,
          active: isSummaryActive,
        },
      ]
      : []),
  ];

  return (
    <aside
      className={cn(
        "flex flex-col bg-white border-r border-slate-200/80 overflow-y-auto shadow-xs select-none",
        mobile ? "w-[280px] h-full" : "hidden xl:flex w-[260px] shrink-0"
      )}
    >
      {/* Course Header Banner */}
      <div className="p-4 border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white">
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-black shrink-0 text-white bg-[#0056D2] shadow-sm">
            {course.icon || "CS"}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-extrabold text-xs text-slate-900 truncate leading-tight">{course.title}</h3>
            <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{course.instructor}</p>
          </div>
        </div>
      </div>

      {/* Primary Navigation Menu (Main Sidebar Links) */}
      <div className="p-3 space-y-1">
        <p className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
          MENU KHÓA HỌC
        </p>

        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={onClose}
              className={cn(
                "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all group",
                item.active
                  ? "bg-[#0056D2] text-white shadow-sm shadow-blue-500/20"
                  : "text-slate-700 hover:bg-blue-50 hover:text-[#0056D2]"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={cn("h-4 w-4 shrink-0", item.active ? "text-white" : "text-slate-500 group-hover:text-[#0056D2]")} />
                <span>{item.label}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {item.badge && (
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-md text-[10px] font-extrabold",
                      item.active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
                {item.active && <ChevronRight className="h-3.5 w-3.5 text-white" />}
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}

