import { motion } from "framer-motion";
import { ArrowLeft, Menu } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { CourseSidebar } from "@/components/course/CourseSidebar";
import { StudentNavbar } from "@/components/layout/StudentNavbar";
import { getCourseDetail, isCourseJoined } from "@/data/courseContent";
import { courses } from "@/data/mock";
import { useAuth } from "@/context/AuthContext";
import { useEffect } from "react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { CourseDetail } from "@/types";

export function CourseLayout() {
  const { courseId, postId } = useParams();
  const location = useLocation();
  const [mobileMenu, setMobileMenu] = useState(false);
  const { user } = useAuth();
  const isTeacherView = location.pathname.startsWith("/teacher");

  // Prevent students from accessing teacher course layout
  if (isTeacherView && user?.role === "student") {
    return <Navigate to={`/student/courses/${courseId}`} replace />;
  }

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!courseId) return;
    if (!course) {
      setLoading(true);
    }

    // 1. Check local store or dynamic backend detail first for latest teacher updates
    try {
      const dynamicData = await udemyCourseService.getCourseLMSData(courseId);
      if (dynamicData) {
        // Convert UdemyCourse to CourseDetail structure
        const converted: CourseDetail = {
          id: dynamicData.id,
          title: dynamicData.title,
          description: dynamicData.description || "",
          instructor: dynamicData.instructorName || "Giảng viên",
          instructorAvatar: dynamicData.instructorAvatar || "/default-avatar.svg",
          icon: dynamicData.category?.slice(0, 2).toUpperCase() || "CS",
          iconColor: "#0056D2",
          thumbnail: dynamicData.thumbnail || "",
          progress: dynamicData.progress || 0,
          totalLessons: dynamicData.sections?.reduce((acc, s) => acc + s.lectures.length, 0) || 0,
          completedLessons: dynamicData.completedLectures?.length || 0,
          category: dynamicData.category || "",
          students: dynamicData.studentsCount ?? (dynamicData as any).enrolledCount ?? 0,
          duration: dynamicData.duration || "",
          whatYouWillLearn: dynamicData.whatYouWillLearn || [],
          requirements: dynamicData.requirements || [],
          targetAudience: dynamicData.targetAudience || [],
          instructorTitle: dynamicData.instructorTitle,
          instructorBio: dynamicData.instructorBio,
          status: "active",
          isPrivate: false,
          inviteCode: "",
          midtermQuizId: dynamicData.midtermQuizId,
          midtermQuizTitle: dynamicData.midtermQuizTitle,
          finalQuizId: dynamicData.finalQuizId,
          finalQuizTitle: dynamicData.finalQuizTitle,
          completedQuizzes: dynamicData.completedQuizzes,
          completedLectures: dynamicData.completedLectures || [],
          downloadedDocuments: dynamicData.downloadedDocuments,
          grade: dynamicData.grade,
          gpa: dynamicData.gpa,
          letterGrade: dynamicData.letterGrade,
          welcomeMessage: dynamicData.welcomeMessage || (dynamicData as any).welcome_message,
          congratulationsMessage: dynamicData.congratulationsMessage || (dynamicData as any).congratulations_message,
          chapters: dynamicData.sections.map((s, idx) => ({
            id: s.id,
            title: s.title,
            order: idx + 1,
            lectures: s.lectures,
            items: s.lectures.map((l) => ({
              id: l.id,
              title: l.title,
              type: l.type === "quiz" ? "quiz" : "lesson",
              completed: l.completed || false,
              flashcardId: (l as any).flashcardId,
              flashcardTitle: (l as any).flashcardTitle,
            }))
          })),
          posts: dynamicData.sections.flatMap((s) =>
            s.lectures.map((l) => ({
              id: l.id,
              chapterId: s.id,
              title: l.title,
              author: dynamicData.instructorName,
              authorAvatar: dynamicData.instructorAvatar,
              publishedAt: new Date().toISOString(),
              content: l.articleContent || "",
              videoUrl: l.type === "article" ? "" : (l.videoUrl || ""),
              lectureType: (l.type as any) || (l.videoUrl ? "video" : "article"),
              duration: l.type === "article" ? "" : (l.duration || ""),
              quizId: (l as any).quizId,
              quizTitle: (l as any).quizTitle,
              flashcardId: (l as any).flashcardId,
              flashcardTitle: (l as any).flashcardTitle,
              attachments: l.resources?.map((r) => ({
                id: r.id,
                name: r.title,
                type: (r.type === "excel" ? "excel" : r.type === "pdf" ? "pdf" : "word") as any,
                size: r.size
              })) || []
            }))
          ),
          sections: dynamicData.sections,
          members: [],
          schedule: [],
          // Trường thông tin chứng nhận
          certificate_id: (dynamicData as any).certificate_id || (dynamicData as any).certificateId || null,
          certificate_template: (dynamicData as any).certificate_template || "",
          certificate_color: (dynamicData as any).certificate_color || "",
          certificate_title: (dynamicData as any).certificate_title || "",
          certificate_course_name: (dynamicData as any).certificate_course_name || "",
          certificate_issue_date: (dynamicData as any).certificate_issue_date || "",
          certificate_instructor: (dynamicData as any).certificate_instructor || "",
          canReceiveCertificate: (dynamicData as any).canReceiveCertificate || false,
          allQuizzesDone: (dynamicData as any).allQuizzesDone || false,
        };
        setCourse(converted);
        setLoading(false);
        return;
      }
    } catch (err) {
      console.warn("Failed to load dynamic course in layout:", err);
    }

    // 2. Check static detailed map fallback
    const staticDetail = getCourseDetail(courseId);
    if (staticDetail) {
      setCourse(staticDetail);
      setLoading(false);
      return;
    }

    // 3. Fallback to basic course
    const basicCourse = courses.find((c) => c.id === courseId);
    if (basicCourse) {
      setCourse({
        id: courseId,
        title: basicCourse.title,
        description: basicCourse.description,
        instructor: basicCourse.instructor,
        icon: basicCourse.category.slice(0, 2).toUpperCase(),
        iconColor: "#0056D2",
        thumbnail: basicCourse.thumbnail,
        progress: basicCourse.progress,
        totalLessons: basicCourse.totalLessons,
        completedLessons: basicCourse.completedLessons,
        category: basicCourse.category,
        students: basicCourse.students,
        duration: basicCourse.duration,
        status: basicCourse.status,
        isPrivate: true,
        inviteCode: "STUDY26",
        chapters: [],
        posts: [],
        members: [],
        schedule: [],
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "studyhub_quiz_progress") {
        load();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [courseId]);



  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!course) {
    return <Navigate to="/student/courses" replace />;
  }

  // Prevent accessing private courses if not enrolled
  const isEnrolled = isCourseJoined(courseId ?? "") || !course.isPrivate;
  if (courseId && !isEnrolled && course.isPrivate && !isTeacherView) {
    return <Navigate to={`/student/courses/join?course=${courseId}`} replace />;
  }

  const progressPercent = Math.min(
    100,
    Math.max(
      0,
      typeof course.progress === "number" ? course.progress : 0
    )
  );

  const isTakingQuiz = location.pathname.includes('/quizzes/') && !location.pathname.endsWith('/quizzes') && !location.pathname.endsWith('/result');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans">
      {/* Global Main Header */}
      {!isTakingQuiz && <StudentNavbar />}

      {/* Header Bar màu xanh (Nút trở lại — Tên khóa học — Tiến trình) */}
      {!isTakingQuiz && (
        <div className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 shadow-xs sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            className="xl:hidden flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
            onClick={() => setMobileMenu(true)}
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link
            to={isTeacherView ? "/teacher/courses" : "/student/my-courses"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#0056D2] text-xs font-extrabold transition-all shrink-0 border border-slate-200/60"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Trở lại</span>
          </Link>

          <div className="min-w-0 flex-1 flex items-center gap-2">
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded bg-blue-50 text-[#0056D2] border border-blue-100 text-[10px] font-black uppercase">
              Khóa học
            </span>
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {course.title}
            </h2>
          </div>
        </div>

        {/* GPA & Xếp hạng học tập */}
        {course.letterGrade && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-200 rounded-xl shrink-0">
            <div className="flex items-center justify-center h-6 w-6 rounded-lg bg-[#0056D2] text-white text-[11px] font-black tracking-tighter shadow-2xs">
              {course.letterGrade}
            </div>
            <div className="text-left leading-none">
              <span className="text-[9px] font-bold uppercase text-slate-400 tracking-wider block">Xếp loại</span>
              <p className="text-xs font-black text-slate-900 mt-0.5 block">{(course.grade || 0).toFixed(1)}/10</p>
            </div>
          </div>
        )}

        {/* Tiến trình học tập */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tiến trình</div>
            <div className="text-xs font-black text-[#0056D2]">{progressPercent}% Hoàn thành</div>
          </div>
          <div className="w-24 sm:w-36 bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200 p-0.5">
            <div
              className="bg-gradient-to-r from-blue-600 to-indigo-600 h-full rounded-full transition-all duration-500 shadow-xs"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        </div>
      )}

      {/* Mobile sidebar overlay */}
      {!isTakingQuiz && mobileMenu && (
        <>
          <div className="fixed inset-0 z-50 bg-black/40 xl:hidden" onClick={() => setMobileMenu(false)} />
          <div className="fixed inset-y-0 left-0 z-50 xl:hidden">
            <CourseSidebar course={course} activePostId={postId} mobile onClose={() => setMobileMenu(false)} />
          </div>
        </>
      )}

      {/* Main Layout (Left Sidebar + Content Area) */}
      <div className="flex flex-1 overflow-hidden">
        {!isTakingQuiz && <CourseSidebar course={course} activePostId={postId} />}

        <main className="flex-1 overflow-y-auto min-w-0 bg-[#F8FAFC]">
          {isTakingQuiz ? (
            <div className="p-3 sm:p-5 lg:p-6 max-w-7xl mx-auto">
              <Outlet context={{ course, reloadCourse: load }} />
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="p-3 sm:p-5 lg:p-6 max-w-7xl mx-auto"
            >
              <Outlet context={{ course, reloadCourse: load }} />
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}

