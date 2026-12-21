import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, PlayCircle, Clock, Lock, ArrowRight, Award, Loader2, BookOpen } from "lucide-react";
import { quizService, quizAttemptService, type QuizData, type QuizAttemptApiData } from "@/services/quiz/quiz.service";

interface DisplayQuiz {
  id: string;
  title: string;
  course: string;
  questions: number;
  duration: string;
  status: "available" | "completed" | "locked";
  score?: number;
  difficulty: string;
}

export default function QuizzesListPage() {
  const [filter, setFilter] = useState<"all" | "available" | "completed">("all");
  const [quizzes, setQuizzes] = useState<DisplayQuiz[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [quizListRes, attemptsRes] = await Promise.allSettled([
          quizService.getQuizzes(),
          quizAttemptService.getMyAttempts(),
        ]);

        const rawQuizzes: QuizData[] = quizListRes.status === "fulfilled" && Array.isArray(quizListRes.value) ? quizListRes.value : [];
        const rawAttempts: QuizAttemptApiData[] = attemptsRes.status === "fulfilled" && Array.isArray(attemptsRes.value) ? attemptsRes.value : [];

        // Build a map of submitted attempts by quizId (keeping highest score)
        const attemptMap = new Map<string, QuizAttemptApiData>();
        rawAttempts.forEach((att) => {
          const qId = typeof att.quiz_id === "object" && att.quiz_id !== null ? (att.quiz_id as any)._id : att.quiz_id;
          if (qId && (att.status === "submitted" || att.score !== undefined)) {
            const existing = attemptMap.get(String(qId));
            if (!existing || (Number(att.score) > Number(existing.score))) {
              attemptMap.set(String(qId), att);
            }
          }
        });

        // Map real quizzes from MongoDB
        const mapped: DisplayQuiz[] = rawQuizzes.map((q) => {
          const qId = String(q._id);
          const attempt = attemptMap.get(qId);
          const isCompleted = Boolean(attempt);

          let courseName = "Kiến thức chung";
          if (q.course_id && typeof q.course_id === "object") {
            courseName = q.course_id.title || courseName;
          } else if ((q as any).linked_course_title) {
            courseName = (q as any).linked_course_title;
          }

          let diff = "Trung bình";
          if (q.difficulty) {
            const d = q.difficulty.toLowerCase();
            if (d === "easy" || d === "dễ") diff = "Dễ";
            else if (d === "hard" || d === "khó") diff = "Khó";
            else diff = "Trung bình";
          }

          const qCount = q.questions?.length || q.question_count || 10;
          const dur = q.duration ? `${q.duration} phút` : "20 phút";

          return {
            id: qId,
            title: q.title || "Bài kiểm tra trắc nghiệm",
            course: courseName,
            questions: qCount,
            duration: dur,
            status: isCompleted ? "completed" : q.status === "closed" ? "locked" : "available",
            score: attempt ? Math.round(Number(attempt.score) || 0) : undefined,
            difficulty: diff,
          };
        });

        setQuizzes(mapped);
      } catch (err) {
        console.warn("Lỗi tải danh sách trắc nghiệm:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const availableCount = quizzes.filter((q) => q.status === "available").length;
  const completedCount = quizzes.filter((q) => q.status === "completed").length;

  const filteredQuizzes = quizzes.filter((q) => {
    if (filter === "available") return q.status === "available";
    if (filter === "completed") return q.status === "completed";
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Ngân hàng Trắc nghiệm & Bài kiểm tra
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Luyện tập kiến thức và đánh giá kết quả học tập từ các khóa học
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              filter === "all"
                ? "bg-[#0056D2] text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Tất cả ({quizzes.length})
          </button>
          <button
            onClick={() => setFilter("available")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              filter === "available"
                ? "bg-[#0056D2] text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Sẵn sàng làm bài ({availableCount})
          </button>
          <button
            onClick={() => setFilter("completed")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              filter === "completed"
                ? "bg-[#0056D2] text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Đã hoàn thành ({completedCount})
          </button>
        </div>
      </div>

      {/* Loading state */}
      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-3 bg-white rounded-xl border border-slate-200 shadow-sm">
          <Loader2 className="h-8 w-8 animate-spin text-[#0056D2]" />
          <p className="text-xs font-medium text-slate-500">Đang đồng bộ ngân hàng đề thi...</p>
        </div>
      ) : (
        /* Quizzes List Container */
        <div className="soft-card overflow-hidden border border-slate-200/80 shadow-md">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between text-xs font-extrabold text-slate-500 uppercase tracking-wider">
            <span>Danh sách bài quiz ({filteredQuizzes.length})</span>
            <span>Thao tác</span>
          </div>

          {filteredQuizzes.length === 0 ? (
            <div className="p-12 text-center">
              <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">
                {filter === "completed"
                  ? "Bạn chưa hoàn thành bài thi nào"
                  : "Không tìm thấy bài thi phù hợp"}
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                {filter === "completed"
                  ? "Hãy chọn một bài thi sẵn sàng để làm bài và ghi nhận điểm số vào hồ sơ của bạn."
                  : "Hiện chưa có bài thi nào trong danh mục này."}
              </p>
              {filter === "completed" && availableCount > 0 && (
                <button
                  onClick={() => setFilter("available")}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#0056D2] text-white text-xs font-bold hover:bg-[#00419E] transition-colors"
                >
                  Làm bài ngay ({availableCount} bài sẵn sàng)
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredQuizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-blue-50/40 transition-colors group"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#0056D2] font-bold mt-0.5">
                      <ClipboardList className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 max-w-[200px] truncate">
                          {quiz.course}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {quiz.difficulty}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 leading-snug group-hover:text-[#0056D2] transition-colors">
                        {quiz.title}
                      </h3>
                      <div className="flex items-center gap-4 text-[11px] font-medium text-slate-400 pt-0.5">
                        <span>{quiz.questions} câu hỏi</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" /> {quiz.duration}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end shrink-0">
                    {quiz.status === "completed" && (
                      <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3.5 py-1.5 rounded-xl border border-emerald-200 text-xs font-extrabold">
                        <Award className="h-4 w-4 text-emerald-600" />
                        <span>Điểm số: {quiz.score}%</span>
                      </div>
                    )}

                    {quiz.status === "available" && (
                      <Link to={`/student/quizzes/${quiz.id}`}>
                        <button className="inline-flex items-center gap-1.5 rounded-xl bg-[#0056D2] hover:bg-[#00419E] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer">
                          <span>Vào làm bài</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </Link>
                    )}

                    {quiz.status === "locked" && (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-100 px-3.5 py-1.5 rounded-xl border border-slate-200">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Chưa mở</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LessonsListPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Bài học</h1>
        <p className="text-xs text-slate-500">Danh sách các bài học video và bài đọc</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {[
          { title: "Binary Search Tree Deep Dive", course: "Cấu trúc dữ liệu", duration: "28:00", progress: 45 },
          { title: "React Hooks Custom & Context API", course: "React Web", duration: "35:20", progress: 0 },
          { title: "SQL JOIN & Indexing nâng cao", course: "Cơ sở dữ liệu", duration: "22:15", progress: 100 },
        ].map((lesson) => (
          <div key={lesson.title} className="soft-card p-4 flex items-center justify-between gap-3 border border-slate-200/80">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#0056D2] flex items-center justify-center font-bold">
                <PlayCircle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">{lesson.title}</h4>
                <p className="text-[11px] text-slate-400">{lesson.course} • {lesson.duration}</p>
              </div>
            </div>
            <Link to="/student/courses/js-basic/posts">
              <button className="px-3 py-1.5 rounded-xl bg-[#0056D2] text-white text-xs font-bold shadow-sm">
                {lesson.progress === 100 ? "Xem lại" : "Học tiếp"}
              </button>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DiscussionPage() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "ThS. Nguyễn Văn Bình",
      avatar: "/default-avatar.svg",
      role: "Giảng viên",
      text: "Chào cả lớp! Thầy vừa cập nhật slide giảng và bộ bài tập trắc nghiệm Chương 3 trong mục Tài liệu nhé.",
      time: "09:15",
      isSelf: false,
    },
    {
      id: 2,
      sender: "Nguyễn Văn An",
      avatar: "/default-avatar.svg",
      role: "Sinh viên",
      text: "Dạ thưa thầy, câu 4 bài kiểm tra SQL có phải áp dụng LEFT JOIN không ạ?",
      time: "09:18",
      isSelf: true,
    },
    {
      id: 3,
      sender: "ThS. Nguyễn Văn Bình",
      avatar: "/default-avatar.svg",
      role: "Giảng viên",
      text: "Đúng rồi An nhé. Vì chúng ta muốn giữ lại toàn bộ bản ghi ở bảng bên trái ngay cả khi bảng phải NULL.",
      time: "09:20",
      isSelf: false,
    },
  ]);

  const [inputMsg, setInputMsg] = useState("");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: "Nguyễn Văn An",
        avatar: "/default-avatar.svg",
        role: "Sinh viên",
        text: inputMsg.trim(),
        time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
        isSelf: true,
      },
    ]);
    setInputMsg("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            💬 Thảo luận lớp học (Zalo Chat Style)
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Kênh trao đổi trực tiếp giữa Sinh viên và Giảng viên môn học
          </p>
        </div>
        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> 18 online
        </span>
      </div>

      <div className="soft-card h-[500px] flex flex-col overflow-hidden border border-slate-200/80 shadow-lg">
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.isSelf ? "flex-row-reverse" : "flex-row"}`}
            >
              <img
                src={msg.avatar}
                alt={msg.sender}
                className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div className={`max-w-[75%] space-y-1 ${msg.isSelf ? "text-right" : "text-left"}`}>
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 px-1">
                  <span>{msg.sender}</span>
                  <span className="text-[9px] text-slate-400">({msg.role})</span>
                  <span className="text-[9px] text-slate-300 font-normal">{msg.time}</span>
                </div>
                <div
                  className={`p-3 text-xs leading-relaxed font-medium rounded-2xl shadow-sm inline-block ${
                    msg.isSelf
                      ? "bg-[#0056D2] text-white rounded-tr-none"
                      : "bg-white text-slate-800 border border-slate-200/70 rounded-tl-none"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2">
          <input
            type="text"
            placeholder="Nhập tin nhắn thảo luận với lớp học..."
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            className="flex-1 h-10 rounded-full border border-slate-200 bg-slate-100/70 px-4 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0056D2]/30"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-full bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold shadow-md transition-all"
          >
            Gửi
          </button>
        </form>
      </div>
    </div>
  );
}
