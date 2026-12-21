import { useState, useEffect } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import {
  FileText,
  ClipboardList,
  Layers,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import type { CourseDetail } from "@/types";
import { udemyCourses } from "@/data/udemyMockCourses";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { parseArticleContent } from "@/lib/articleRenderer";
import { toast } from "sonner";

interface FlattenedLesson {
  id: string;
  chapterTitle: string;
  chapterIndex: number;
  title: string;
  duration: string;
  type: "video" | "article" | "quiz";
  videoUrl?: string;
  htmlContent?: string;
  completed?: boolean;
  quizId?: string;
  quizTitle?: string;
  flashcardId?: string;
  flashcardTitle?: string;
  resources?: { id: string; title: string; type: string; size: string }[];
}

function renderCleanContent(raw?: string) {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();

  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return (
      <div
        className="prose prose-slate max-w-none text-sm sm:text-base leading-relaxed space-y-4 select-text
          [&_h1]:text-2xl [&_h1]:font-black [&_h1]:text-slate-900 [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:pb-2 [&_h1]:border-b [&_h1]:border-slate-200
          [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-5 [&_h2]:mb-2
          [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-4 [&_h3]:mb-2
          [&_p]:text-slate-700 [&_p]:leading-relaxed [&_p]:my-2.5
          [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-3 [&_ul]:space-y-1.5
          [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-3 [&_ol]:space-y-1.5
          [&_li]:text-slate-700 [&_li]:font-medium
          [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-xl [&_pre]:font-mono [&_pre]:text-xs [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:border [&_pre]:border-slate-800
          [&_code]:bg-slate-100 [&_code]:text-[#0056D2] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs [&_code]:font-bold
          [&_blockquote]:border-l-4 [&_blockquote]:border-[#0056D2] [&_blockquote]:bg-blue-50/50 [&_blockquote]:p-3.5 [&_blockquote]:rounded-r-xl [&_blockquote]:italic [&_blockquote]:my-3 [&_blockquote]:text-slate-800"
        dangerouslySetInnerHTML={{ __html: trimmed }}
      />
    );
  }

  const cleanText = trimmed
    .replace(/:\s*Tiêu đề chính\s*-/gi, "• Tiêu đề chính")
    .replace(/:\s*Đoạn văn\s*-/gi, "• Đoạn văn")
    .replace(/:\s*Liên kết\s*-/gi, "• Liên kết")
    .replace(/:\s*Hình ảnh\s*-/gi, "• Hình ảnh");

  const lines = cleanText.split("\n");
  return (
    <div className="space-y-3 text-sm sm:text-base leading-relaxed text-slate-800 select-text font-sans">
      {lines.map((line, idx) => {
        const l = line.trim();
        if (!l) return null;
        if (l.startsWith("•") || l.startsWith("-") || l.startsWith("*")) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-2 font-medium text-slate-700">
              <span className="text-[#0056D2] font-bold">•</span>
              <span>{l.replace(/^[•\-*]\s*/, "")}</span>
            </div>
          );
        }
        if (l.endsWith(":") || l.startsWith("HTML:") || l.startsWith("CSS:") || l.startsWith("JavaScript:") || l.startsWith("Danh sách")) {
          return (
            <h4 key={idx} className="font-extrabold text-slate-900 text-base pt-2">
              {l}
            </h4>
          );
        }
        return (
          <p key={idx} className="font-normal text-slate-700 leading-relaxed">
            {l}
          </p>
        );
      })}
    </div>
  );
}

export default function CoursePostsPage() {
  const { course, reloadCourse } = useOutletContext<{ course: CourseDetail; reloadCourse?: () => Promise<void> }>();
  const { postId } = useParams<{ postId?: string }>();

  const udemyMatch = udemyCourses.find((c) => c.id === course.id);


  // Prepare sections / chapters dynamically from course object (loaded from database)
  const sections = (course as any)?.sections && (course as any).sections.length > 0
    ? (course as any).sections
    : course.chapters && course.chapters.length > 0
    ? course.chapters.map((ch, idx) => {
      const chapterPosts = course.posts.filter((p) => p.chapterId === ch.id);
      return {
        id: ch.id,
        title: ch.title,
        order: ch.order || idx + 1,
        lectures: chapterPosts.map((p) => ({
          id: p.id,
          title: p.title,
          duration: p.duration || "5:00",
          videoUrl: p.videoUrl || "",
          type: p.lectureType || "article",
          completed: course.completedLectures?.includes(p.id) || false,
          articleContent: p.content,
          quizId: (p as any).quizId,
          quizTitle: (p as any).quizTitle,
          flashcardId: (p as any).flashcardId,
          flashcardTitle: (p as any).flashcardTitle,
          resources: p.attachments?.map((a) => ({
            id: a.id,
            title: a.name,
            type: a.type,
            size: a.size
          })) || []
        }))
      };
    })
    : udemyMatch?.sections || [
      {
        id: "sec-1",
        title: "Phần 1: Giới thiệu khóa học & Kiến thức nền tảng",
        order: 1,
        lectures: [
          {
            id: "p1",
            title: "Bài 1: Tổng quan và giới thiệu tổng quát",
            duration: "4:15",
            videoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
            type: "video",
            completed: true,
            articleContent: `<p>Bài học giới thiệu toàn bộ lộ trình và định hướng học tập cho học viên.</p>`,
          },
          {
            id: "p2",
            title: "Bài 2: Hướng dẫn cài đặt môi trường & công cụ",
            duration: "8:00",
            videoUrl: "",
            type: "article",
            completed: true,
            articleContent: `<h3>1. Giới thiệu công cụ</h3>
<p>Để bắt đầu thực hành, sinh viên cần chuẩn bị trình duyệt <strong>Google Chrome / Edge</strong> và trình soạn thảo code <strong>Visual Studio Code</strong>.</p>
<pre><code># Kiểm tra phiên bản node.js
node -v
npm -v</code></pre>
<p>Hãy cài đặt các extension hữu ích: <em>Prettier, Live Server, ES7 React Snippets</em>.</p>`,
          },
          {
            id: "p3",
            title: "Bài 3: Cấu trúc chuẩn của một dự án web",
            duration: "6:00",
            videoUrl: "https://www.youtube.com/watch?v=1PnVor36_40",
            type: "video",
            completed: false,
          },
        ],
      },
      {
        id: "sec-2",
        title: "Phần 2: Nội dung chuyên sâu & Thực hành bài tập",
        order: 2,
        lectures: [
          {
            id: "p4",
            title: "Bài 1: Xử lý dữ liệu và thuật toán cốt lõi",
            duration: "10:30",
            videoUrl: "",
            type: "article",
            completed: false,
            articleContent: `<h3>1. Mô phỏng thuật toán xử lý dữ liệu</h3>
<p>Dưới đây là mã nguồn minh họa việc lọc và chuẩn hóa dữ liệu tín hiệu bằng Python & JS:</p>
<pre><code>import numpy as np

# Khởi tạo mảng dữ liệu 200 phần tử
N = 200
x_clean = np.sin(np.arange(N) / 20.0)
x_noisy = x_clean + 0.05 * np.random.randn(N)

print("Đã hoàn tất xử lý tín hiệu!")</code></pre>
<p>Sinh viên thực hành chạy thử mã nguồn trên trong môi trường VS Code.</p>`,
          },
          {
            id: "p5",
            title: "Bài 2: Video hướng dẫn chi tiết từng bước",
            duration: "15:00",
            videoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
            type: "video",
            completed: false,
          },
          {
            id: "p6",
            title: "Bài 3: Trắc nghiệm kiểm tra kiến thức Phần 2",
            duration: "10 phút",
            videoUrl: "",
            type: "quiz",
            completed: false,
          },
        ],
      },
    ];

  // Flatten all lectures for easy navigation
  const allLessons: FlattenedLesson[] = [];
  sections.forEach((sec: any, secIdx: number) => {
    (sec.lectures || []).forEach((lec: any) => {
      const lessonMeta = lec as unknown as {
        content?: string;
        completed?: boolean;
        resources?: { id: string; title: string; type: string; size: string }[];
        quizId?: string;
        quizTitle?: string;
      };

      const lecType = (lec.type as "video" | "article" | "quiz") || (lec.videoUrl ? "video" : "article");
      allLessons.push({
        id: lec.id,
        chapterTitle: sec.title,
        chapterIndex: secIdx + 1,
        title: lec.title,
        duration: lecType === "article" ? "" : (lec.duration || ""),
        type: lecType,
        videoUrl: lecType === "article" ? "" : (lec.videoUrl || ""),
        htmlContent: lec.articleContent || lessonMeta.content,
        completed: lessonMeta.completed ?? false,
        quizId: lessonMeta.quizId,
        quizTitle: lessonMeta.quizTitle,
        resources: lessonMeta.resources || [],
      });
    });
  });

  // Active lesson selection
  const defaultLessonIndex = postId ? allLessons.findIndex((l) => l.id === postId) : 0;
  const [currentIdx, setCurrentIdx] = useState<number>(defaultLessonIndex !== -1 ? defaultLessonIndex : 0);
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({ 0: true, 1: true, 2: true });
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    allLessons.forEach((l) => {
      if (l.completed) map[l.id] = true;
    });
    return map;
  });

  useEffect(() => {
    if (course.completedLectures) {
      const map: Record<string, boolean> = {};
      course.completedLectures.forEach((id) => {
        map[id] = true;
      });
      setCompletedMap(map);
    }
  }, [course.completedLectures]);

  // Active view tab: video or html if lesson supports both
  const currentLesson = allLessons[currentIdx] || allLessons[0];
  const hasQuiz = currentLesson?.type === "quiz" || !!currentLesson?.quizId || !!currentLesson?.quizTitle;
  const hasDocs = currentLesson?.resources && currentLesson.resources.length > 0;
  const contentDisplayType = currentLesson?.type === "article" ? "html" : (currentLesson?.type === "video" ? "video" : (currentLesson?.videoUrl ? "video" : "html"));
  const [activeContentType, setActiveContentType] = useState<"video" | "html">(
    contentDisplayType
  );

  useEffect(() => {
    if (currentLesson) {
      if (currentLesson.type === "article") {
        setActiveContentType("html");
      } else if (currentLesson.type === "video") {
        setActiveContentType("video");
      } else {
        setActiveContentType(currentLesson.videoUrl ? "video" : "html");
      }
    }
  }, [currentIdx, currentLesson]);

  const toggleSection = (idx: number) => {
    setOpenSections((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleToggleComplete = async (lessonId: string) => {
    const isComp = !!completedMap[lessonId];

    try {
      await udemyCourseService.updateLectureProgress(course.id, lessonId, !isComp);
      setCompletedMap((prev) => ({ ...prev, [lessonId]: !isComp }));
      if (!isComp) {
        toast.success("Đã hoàn thành bài học này! 🎉");
      } else {
        toast.info("Đã chuyển bài học về trạng thái chưa hoàn thành.");
      }
      if (reloadCourse) {
        await reloadCourse();
      }
    } catch {
      toast.error("Lỗi khi cập nhật trạng thái hoàn thành bài giảng.");
    }
  };



  const getYouTubeEmbed = (url?: string) => {
    if (!url) return null;
    const reg = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const m = url.match(reg);
    return m && m[2].length === 11 ? `https://www.youtube.com/embed/${m[2]}?rel=0&autoplay=1` : null;
  };

  const youtubeSrc = getYouTubeEmbed(currentLesson?.videoUrl);
  const isNextLocked = false;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Nội dung bài học</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Học tập qua bài giảng video trực quan và tài liệu bài viết chi tiết của khóa học: {course.title}
          </p>
        </div>
        <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-[7px] border border-blue-100">
          Bài giảng khóa học
        </span>
      </div>

      {/* ── Main LMS Container ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Lesson Content Viewer */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-[7px] overflow-hidden shadow-2xs">
            {/* Title Header Bar */}
            <div className="p-4 sm:p-5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <span className="text-[#0056D2]">{currentLesson?.chapterTitle}</span>
                  <span>•</span>
                  <span>{currentLesson?.type === "article" ? "Bài đọc chi tiết" : (currentLesson?.videoUrl ? "Video bài giảng" : "Bài đọc chi tiết")}</span>
                </div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {currentLesson?.title}
                </h2>
              </div>

              {/* Toggle Video vs HTML tab if lesson is video type and has both video and text */}
              {currentLesson?.type === "video" && currentLesson?.videoUrl && currentLesson?.htmlContent && (
                <div className="flex items-center gap-1 bg-slate-100 p-1 border border-slate-200 rounded-[7px] text-xs">
                  <button
                    onClick={() => setActiveContentType("video")}
                    className={`px-3 py-1.5 rounded-[7px] font-bold transition-all cursor-pointer ${
                      activeContentType === "video"
                        ? "bg-[#0056D2] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Video
                  </button>
                  <button
                    onClick={() => setActiveContentType("html")}
                    className={`px-3 py-1.5 rounded-[7px] font-bold transition-all cursor-pointer ${
                      activeContentType === "html"
                        ? "bg-[#0056D2] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    HTML
                  </button>
                </div>
              )}
            </div>

            {/* Media Box Container */}
            <div className="bg-slate-950 min-h-[360px] sm:min-h-[420px] flex items-center justify-center relative border-b border-slate-100">
              {activeContentType === "video" && youtubeSrc ? (
                <iframe
                  src={youtubeSrc}
                  className="w-full aspect-video min-h-[360px] sm:min-h-[420px]"
                  title={currentLesson?.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : activeContentType === "video" && currentLesson?.videoUrl ? (
                <video controls className="w-full aspect-video min-h-[360px] sm:min-h-[420px] bg-black">
                  <source src={currentLesson.videoUrl} />
                  Trình duyệt không hỗ trợ phát video này.
                </video>
              ) : (
                /* HTML Article Content View */
                <div className="w-full bg-white text-slate-800 p-6 sm:p-8 space-y-6">
                 

                  {currentLesson?.htmlContent ? (
                    renderCleanContent(parseArticleContent(currentLesson.htmlContent))
                  ) : (
                    <div className="space-y-4 text-sm sm:text-base">
                      <h3 className="text-lg font-bold text-slate-900">
                        Nội dung bài học đang cập nhật
                      </h3>
                      <p className="text-slate-600 leading-relaxed">
                        Bài học này hiện chưa có nội dung bài viết cụ thể. Vui lòng sử dụng phần quiz hoặc tài liệu bên dưới nếu có.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Action Footer Bar */}
            <div className="p-4 sm:p-5 bg-slate-50 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-[7px] hover:bg-slate-100 text-slate-800 font-extrabold text-xs flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Bài trước</span>
                </button>

                <button
                  disabled={currentIdx === allLessons.length - 1 || isNextLocked}
                  onClick={() => setCurrentIdx((i) => Math.min(allLessons.length - 1, i + 1))}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-[7px] hover:bg-slate-100 text-slate-800 font-extrabold text-xs flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                  title={isNextLocked ? "Bạn cần hoàn thành bài hiện tại để mở khóa bài tiếp theo! 🔒" : ""}
                >
                  <span>Bài tiếp</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                onClick={() => handleToggleComplete(currentLesson.id)}
                className={`px-5 py-2 rounded-[7px] text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer shadow-2xs ${
                  completedMap[currentLesson.id]
                    ? "bg-[#0056D2] text-white hover:bg-[#0043A4] border border-[#0056D2]"
                    : "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                }`}
              >
                <input
                  type="checkbox"
                  checked={!!completedMap[currentLesson.id]}
                  readOnly
                  className="h-3.5 w-3.5 accent-[#0056D2] cursor-pointer"
                />
                <span>
                  {completedMap[currentLesson.id] ? "Đã hoàn thành" : "Đánh dấu hoàn thành"}
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Attached Feature Cards (Quiz, Flashcards, Documents) */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {/* 1. QUIZ BÀI HỌC CARD */}
            {hasQuiz && (
              <div className="bg-white border border-slate-200 rounded-[7px] p-5 space-y-3.5 shadow-2xs flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-[7px] bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0 border border-rose-100">
                      <ClipboardList className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        QUIZ BÀI HỌC
                      </p>
                      <h3 className="text-xs font-extrabold text-slate-900 truncate">
                        {currentLesson.quizTitle || currentLesson.title}
                      </h3>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    Bài học có bài test trắc nghiệm / tự luận kiểm tra kiến thức.
                  </p>
                </div>
                <Link
                  to={`/student/courses/${course.id}/quizzes/${currentLesson.quizId || currentLesson.id}`}
                  className="inline-flex items-center justify-center rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] px-4 py-2.5 text-xs font-bold text-white transition shadow-2xs w-full text-center cursor-pointer"
                >
                  Xem Quiz
                </Link>
              </div>
            )}

            {/* 2. FLASHCARD GHI NHỚ CARD */}
            <div className="bg-white border border-slate-200 rounded-[7px] p-5 space-y-3.5 shadow-2xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-[7px] bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold shrink-0 border border-indigo-100">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      THẺ GHI THUẬT NGỮ
                    </p>
                    <h3 className="text-xs font-extrabold text-slate-900 truncate">
                      {currentLesson.flashcardTitle || "Bộ thẻ ghi nhớ thuật ngữ"}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Ôn tập bộ thẻ lật ghi nhớ, thuật ngữ & định nghĩa cốt lõi.
                </p>
              </div>
              <Link
                to={currentLesson.flashcardId ? `/student/courses/${course.id}/flashcards/${currentLesson.flashcardId}` : `/student/courses/${course.id}/flashcards`}
                className="inline-flex items-center justify-center rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] px-4 py-2.5 text-xs font-bold text-white transition shadow-2xs w-full text-center cursor-pointer"
              >
                Học thẻ ghi
              </Link>
            </div>

            {/* 3. TÀI LIỆU BÀI GIẢNG CARD */}
            <div className="bg-white border border-slate-200 rounded-[7px] p-5 space-y-3.5 shadow-2xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-[7px] bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0 border border-emerald-100">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      TÀI LIỆU KHÓA HỌC {hasDocs ? `(${currentLesson.resources!.length})` : ""}
                    </p>
                    <h3 className="text-xs font-extrabold text-slate-900 truncate">
                      {hasDocs ? currentLesson.resources![0].title : "Kho tài liệu & slide bài giảng"}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Tải xuống tài liệu PDF, bài viết & tệp tham khảo khóa học.
                </p>
              </div>
              <Link
                to={`/student/courses/${course.id}/documents`}
                className="inline-flex items-center justify-center rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] px-4 py-2.5 text-xs font-bold text-white transition shadow-2xs w-full text-center cursor-pointer"
              >
                Xem Tài liệu
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Playlist Accordion */}
        <div className="lg:col-span-4">
          <div className="bg-white border border-slate-200 rounded-[7px] overflow-hidden shadow-2xs sticky top-20">
            {/* Header */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">Nội dung bài học</h3>
              <span className="text-[11px] font-extrabold bg-blue-50 text-[#0056D2] px-2.5 py-1 rounded-[7px] border border-blue-100">
                {allLessons.length} bài
              </span>
            </div>

            {/* Accordion List of Sections */}
            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {sections.map((sec: any, sIdx: number) => {
                const isOpen = !!openSections[sIdx];
                return (
                  <div key={sec.id || sIdx} className="bg-white">
                    {/* Section Accordion Title Button */}
                    <button
                      onClick={() => toggleSection(sIdx)}
                      className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 border-b border-slate-100 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-extrabold text-slate-900 truncate leading-snug">
                          {sec.title}
                        </p>
                        <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                          {sec.lectures?.length || 0} bài học
                        </p>
                      </div>
                      <div className="text-slate-400 shrink-0">
                        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </div>
                    </button>

                    {/* Section Lessons List */}
                    {isOpen && (
                      <div className="bg-slate-50/50 divide-y divide-slate-100">
                        {(sec.lectures || []).map((lec: any) => {
                          const globalIdx = allLessons.findIndex((l) => l.id === lec.id);
                          const isActive = globalIdx === currentIdx;
                          const isDone = !!completedMap[lec.id];
                          const isLocked = false;

                          return (
                            <button
                              key={lec.id}
                              onClick={() => {
                                if (isLocked) {
                                  toast.error("Bạn cần hoàn thành bài học trước đó để mở khóa bài học này! 🔒");
                                  return;
                                }
                                setCurrentIdx(globalIdx);
                              }}
                              className={`w-full p-3.5 text-left flex items-start justify-between gap-3 transition-all cursor-pointer ${
                                isActive
                                  ? "bg-blue-50/80 border-l-4 border-[#0056D2] font-extrabold"
                                  : isLocked
                                  ? "opacity-50 cursor-not-allowed bg-slate-50/20 text-slate-400"
                                  : "hover:bg-slate-100 text-slate-700"
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div className="mt-0.5 shrink-0">
                                  {isLocked ? (
                                    <span className="text-slate-400 text-xs">🔒</span>
                                  ) : (
                                    <input
                                      type="checkbox"
                                      checked={isDone}
                                      readOnly
                                      className="h-3.5 w-3.5 accent-[#0056D2] rounded cursor-pointer"
                                    />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`text-xs leading-snug truncate ${
                                      isActive ? "text-[#0056D2] font-extrabold" : "text-slate-800 font-medium"
                                    }`}
                                  >
                                    {lec.title}
                                  </p>
                                  {lec.type === "video" && !!lec.duration && (
                                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 font-semibold">
                                      <span>{lec.duration}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
