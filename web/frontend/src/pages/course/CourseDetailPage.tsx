import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Layers,
  Lock,
  MessageSquare,
  Play,
  Star,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { courses } from "@/data/mock";
import { cn } from "@/lib/utils";

const lessons = [
  { id: "1", title: "Giới thiệu về Cấu trúc dữ liệu", duration: "15:30", completed: true, locked: false, chapter: "Chương 1" },
  { id: "2", title: "Mảng và Linked List", duration: "22:45", completed: true, locked: false, chapter: "Chương 1" },
  { id: "3", title: "Binary Search Tree", duration: "28:00", completed: false, locked: false, chapter: "Chương 2" },
  { id: "4", title: "AVL Tree và Red-Black Tree", duration: "35:20", completed: false, locked: true, chapter: "Chương 2" },
  { id: "5", title: "Graph — BFS và DFS", duration: "30:15", completed: false, locked: true, chapter: "Chương 3" },
  { id: "6", title: "Dijkstra và Bellman-Ford", duration: "40:00", completed: false, locked: true, chapter: "Chương 3" },
];

const TABS = ["Tổng quan", "Bài học", "Tài liệu", "Quiz", "Flashcards", "Thảo luận"];

export default function CourseDetail() {
  const { id } = useParams();
  const course = courses.find((c) => c.id === id) || courses[0];
  const [activeTab, setActiveTab] = useState("Bài học");
  const [openChapters, setOpenChapters] = useState<string[]>(["Chương 1", "Chương 2"]);

  const toggleChapter = (ch: string) => {
    setOpenChapters((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  };

  const chapters = ["Chương 1", "Chương 2", "Chương 3"];

  return (
    <div className="space-y-6 pb-10">

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
        <Link to="/student/courses" className="hover:text-[#0056D2] transition-colors">Khóa học</Link>
        <span>/</span>
        <span className="text-slate-700 truncate max-w-[200px]">{course.title}</span>
      </nav>

      {/* ── Course Hero: Light Coursera Style ── */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="grid lg:grid-cols-3 gap-0">

          {/* Left: Info */}
          <div className="lg:col-span-2 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-[#0056D2]/10 text-[#0056D2] border-0 text-xs font-semibold">
                {course.category}
              </Badge>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500 font-medium">Chứng chỉ hoàn thành</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">{course.title}</h1>
              <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">{course.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                {course.instructor}
              </span>
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                {course.totalLessons} bài học
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {course.duration}
              </span>
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {course.rating}
              </span>
            </div>

            <div className="space-y-1.5 max-w-xs">
              <div className="flex justify-between text-xs font-medium text-slate-500">
                <span>Tiến độ của bạn</span>
                <span className="text-[#0056D2] font-semibold">{course.progress}%</span>
              </div>
              <Progress value={course.progress} className="h-2 bg-blue-50" />
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Link to={`/student/courses/${course.id}/lesson/3`}>
                <button className="inline-flex items-center gap-2 rounded-lg bg-[#0056D2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00419E] transition-colors shadow-sm">
                  <Play className="h-4 w-4" />
                  Tiếp tục học
                </button>
              </Link>
              <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                Xem lộ trình
              </button>
            </div>
          </div>

          {/* Right: Thumbnail */}
          <div className="relative hidden lg:block overflow-hidden bg-slate-100">
            <img
              src={course.thumbnail}
              alt={course.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-transparent to-white/10" />
          </div>
        </div>
      </div>

      {/* ── Tabs (Underline style) ── */}
      <div className="border-b border-slate-200">
        <div className="flex items-center gap-0 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? "border-[#0056D2] text-[#0056D2]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab Content ── */}
      {activeTab === "Tổng quan" && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Giới thiệu khóa học</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{course.description}</p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Khóa học này cung cấp kiến thức toàn diện về cấu trúc dữ liệu và giải thuật, từ cơ bản đến nâng cao.
            Bạn sẽ học cách phân tích độ phức tạp, triển khai các cấu trúc dữ liệu quan trọng và giải quyết bài toán thực tế.
          </p>
        </div>
      )}

      {activeTab === "Bài học" && (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          {chapters.map((chapter) => {
            const chapterLessons = lessons.filter((l) => l.chapter === chapter);
            const isOpen = openChapters.includes(chapter);
            const completedCount = chapterLessons.filter((l) => l.completed).length;
            return (
              <div key={chapter} className="border-b border-slate-100 last:border-0">
                <button
                  onClick={() => toggleChapter(chapter)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "" : "-rotate-90"}`} />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{chapter}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{completedCount}/{chapterLessons.length} bài đã hoàn thành</p>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="bg-slate-50/50 border-t border-slate-100">
                    {chapterLessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className={cn(
                          "flex items-center gap-4 px-6 py-3.5 border-b border-slate-100 last:border-0",
                          lesson.locked && "opacity-50"
                        )}
                      >
                        <div className="shrink-0">
                          {lesson.completed ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
                          ) : lesson.locked ? (
                            <Lock className="h-4.5 w-4.5 text-slate-400" />
                          ) : (
                            <div className="h-4.5 w-4.5 rounded-full border-2 border-[#0056D2]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn("text-sm font-medium truncate", lesson.completed ? "text-slate-500 line-through-none" : "text-slate-800")}>
                            {lesson.title}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">{lesson.duration}</p>
                        </div>
                        {!lesson.locked && (
                          <Link to={`/student/courses/${course.id}/lesson/${lesson.id}`}>
                            <button className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#0056D2] hover:underline">
                              {lesson.completed ? "Xem lại" : "Học ngay"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "Tài liệu" && (
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { name: "Slide Chương 1-2.pdf", size: "2.4 MB", type: "PDF" },
            { name: "Source Code Examples.zip", size: "1.8 MB", type: "Code" },
            { name: "Bài tập thực hành.pdf", size: "890 KB", type: "PDF" },
          ].map((file) => (
            <div key={file.name} className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center gap-4 hover:shadow-sm transition-shadow">
              <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">{file.size}</p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0 text-xs">Tải xuống</Button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "Quiz" && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5 text-[#0056D2]" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-slate-800">Quiz Chương 2 — Cây nhị phân</h3>
            <p className="text-xs text-slate-400 mt-0.5">20 câu hỏi · 30 phút</p>
          </div>
          <Link to="/student/quizzes/1">
            <button className="rounded-lg bg-[#0056D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00419E] transition-colors">
              Làm bài
            </button>
          </Link>
        </div>
      )}

      {activeTab === "Flashcards" && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-slate-800">Flashcards — Cấu trúc dữ liệu</h3>
            <p className="text-xs text-slate-400 mt-0.5">45 thẻ · 4 chủ đề</p>
          </div>
          <Link to="/student/flashcards">
            <button className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors">
              Ôn tập
            </button>
          </Link>
        </div>
      )}

      {activeTab === "Thảo luận" && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-10 text-center space-y-3">
          <MessageSquare className="h-10 w-10 mx-auto text-slate-200" />
          <p className="text-sm font-medium text-slate-500">Chưa có thảo luận nào.</p>
          <p className="text-xs text-slate-400">Hãy bắt đầu cuộc trò chuyện với giảng viên và học viên khác!</p>
          <button className="mt-2 inline-flex items-center gap-2 rounded-lg border border-[#0056D2] text-[#0056D2] px-4 py-2 text-xs font-semibold hover:bg-blue-50 transition-colors">
            Tạo chủ đề mới
          </button>
        </div>
      )}
    </div>
  );
}
