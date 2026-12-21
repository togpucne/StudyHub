import { useState, useEffect, useMemo } from "react";
import {
  CalendarCheck2,
  Search,
  Clock,
  CheckCircle2,
  FileText,
  Plus,
  Trash2,
  Edit3,
  Send,
  Save,
  Sparkles,
  X,
  History as HistoryIcon,
  Info,
  AlertTriangle,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import {
  monthlyExamService,
  MonthlyExamData,
  QuestionItem,
  MatrixConfig,
} from "@/services/quiz/monthlyExam.service";
import { toast } from "sonner";

import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

const DIFFICULTY_MAP: Record<string, { label: string; cls: string }> = {
  easy: { label: "Dễ", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  medium: { label: "Trung bình", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  hard: { label: "Khó", cls: "bg-slate-100 text-slate-700 border-slate-200" },
};

const TYPE_MAP: Record<string, string> = {
  single: "Trắc nghiệm 1 đáp án",
  multi: "Trắc nghiệm nhiều đáp án",
  tf: "Đúng / Sai",
  essay: "Tự luận",
};

const STATUS_MAP: Record<string, { label: string; badgeCls: string; borderCls: string }> = {
  assigned: { label: "Mới giao", badgeCls: "bg-slate-100 text-slate-700 border-slate-200", borderCls: "border-slate-200" },
  drafting: { label: "Đang soạn", badgeCls: "bg-slate-100 text-slate-700 border-slate-200", borderCls: "border-slate-200" },
  pending: { label: "Chờ duyệt", badgeCls: "bg-blue-50 text-[#0056D2] border-blue-200", borderCls: "border-blue-200" },
  revise: { label: "Cần chỉnh sửa", badgeCls: "bg-amber-50 text-amber-700 border-amber-200", borderCls: "border-amber-300" },
  approved: { label: "Đã duyệt", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200", borderCls: "border-emerald-200" },
  rejected: { label: "Từ chối", badgeCls: "bg-red-50 text-red-700 border-red-200", borderCls: "border-red-200" },
};

function formatDateTimeDisplay(dateStr?: string): string {
  if (!dateStr) return "-";
  if (dateStr.includes("/") && !dateStr.includes("T")) return dateStr;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

let teacherMonthlyExamsMemoryCache: MonthlyExamData[] | null = null;

export default function TeacherMonthlyExamsPage() {
  const { canAccess } = usePermission("t_exams");
  const { user } = useAuth();
  const [exams, setExams] = useState<MonthlyExamData[]>(() => teacherMonthlyExamsMemoryCache || []);
  const [loading, setLoading] = useState(() => teacherMonthlyExamsMemoryCache === null);

  // Tabs & Search
  const [activeTab, setActiveTab] = useState<"all" | "action_needed" | "pending" | "approved">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Composer Modal State
  const [selectedExam, setSelectedExam] = useState<MonthlyExamData | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // Question Form State (Add / Edit inside composer)
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [qTopic, setQTopic] = useState("");
  const [qDifficulty, setQDifficulty] = useState<"easy" | "medium" | "hard">("easy");
  const [qType, setQType] = useState<"single" | "multi" | "tf" | "essay">("single");
  const [qText, setQText] = useState("");
  const [qOptions, setQOptions] = useState<string[]>(["", "", "", ""]);
  const [qAnswers, setQAnswers] = useState<number[]>([0]);
  const [qExplanation, setQExplanation] = useState("");

  // History Modal State
  const [historyExam, setHistoryExam] = useState<MonthlyExamData | null>(null);

  const fetchAssignedExams = async () => {
    const isSilent = teacherMonthlyExamsMemoryCache !== null;
    if (!isSilent) setLoading(true);
    try {
      const data = await monthlyExamService.getMonthlyExams();
      const userTeacherName = ((user as any)?.full_name || user?.name || "").toLowerCase().trim();
      const userEmail = user?.email?.toLowerCase().trim() || "";

      const teacherExams = data.filter((item) => {
        if (!userTeacherName && !userEmail) return true;
        const name = (item.teacherName || "").toLowerCase().trim();
        const teacherObj = (item as any).teacher;
        const email = typeof teacherObj === "object" ? teacherObj?.email?.toLowerCase()?.trim() : "";
        const teacherId = typeof teacherObj === "object" ? (teacherObj?._id || teacherObj?.id) : "";

        if (name.includes("tất cả")) return true;

        if (userTeacherName && (name.includes(userTeacherName) || userTeacherName.includes(name))) {
          return true;
        }
        if (userEmail && email && email === userEmail) {
          return true;
        }
        if (user?._id && teacherId && String(teacherId) === String(user._id)) {
          return true;
        }

        return false;
      });

      teacherMonthlyExamsMemoryCache = teacherExams;
      setExams(teacherExams);
    } catch {
      toast.error("Không thể tải danh sách đề thi được giao");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignedExams();
  }, [user]);

  // Statistics
  const stats = useMemo(() => {
    const total = exams.length;
    const actionNeeded = exams.filter((e) => ["assigned", "drafting", "revise"].includes(e.status)).length;
    const pending = exams.filter((e) => e.status === "pending").length;
    const approved = exams.filter((e) => e.status === "approved").length;
    return { total, actionNeeded, pending, approved };
  }, [exams]);

  // Filtered list
  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      // Tab filter
      if (activeTab === "action_needed" && !["assigned", "drafting", "revise"].includes(exam.status)) return false;
      if (activeTab === "pending" && exam.status !== "pending") return false;
      if (activeTab === "approved" && exam.status !== "approved") return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchField = (exam.field || "").toLowerCase().includes(q);
        const matchCourse = (exam.course || "").toLowerCase().includes(q);
        const matchMonth = (exam.month || "").toLowerCase().includes(q);
        const matchNote = (exam.note || "").toLowerCase().includes(q);
        return matchField || matchCourse || matchMonth || matchNote;
      }
      return true;
    });
  }, [exams, activeTab, searchQuery]);

  // Open Composer Modal
  const handleOpenComposer = (exam: MonthlyExamData) => {
    setSelectedExam(exam);
    setQuestions(exam.questions || []);
    resetQuestionForm();
    setIsComposerOpen(true);
  };

  const resetQuestionForm = () => {
    setEditingIndex(null);
    setQTopic("");
    setQDifficulty("easy");
    setQType("single");
    setQText("");
    setQOptions(["", "", "", ""]);
    setQAnswers([0]);
    setQExplanation("");
  };

  // Populate single question for editing
  const handleEditQuestionClick = (index: number) => {
    const q = questions[index];
    if (!q) return;
    setEditingIndex(index);
    setQTopic(q.topic || "");
    setQDifficulty(q.d);
    setQType(q.t);
    setQText(q.q);
    setQOptions(q.o && q.o.length > 0 ? q.o : ["", "", "", ""]);
    setQAnswers(q.a || [0]);
    setQExplanation(q.ex || "");
  };

  // Add or Update Question in current list
  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim()) {
      toast.error("Vui lòng nhập nội dung câu hỏi");
      return;
    }

    if (qType !== "essay") {
      const validOptions = qOptions.filter((o) => o.trim() !== "");
      if (validOptions.length < 2) {
        toast.error("Vui lòng nhập ít nhất 2 đáp án lựa chọn");
        return;
      }
    }

    const newQuestion: QuestionItem = {
      n: editingIndex !== null ? questions[editingIndex].n : questions.length + 1,
      d: qDifficulty,
      t: qType,
      topic: qTopic.trim() || selectedExam?.field || "General",
      q: qText.trim(),
      o: qType === "essay" ? [] : qOptions,
      a: qType === "essay" ? [] : qAnswers,
      ex: qExplanation.trim(),
    };

    if (editingIndex !== null) {
      const updated = [...questions];
      updated[editingIndex] = newQuestion;
      setQuestions(updated);
      toast.success("Đã cập nhật câu hỏi");
    } else {
      setQuestions([...questions, newQuestion]);
      toast.success("Đã thêm câu hỏi vào bộ đề");
    }

    resetQuestionForm();
  };

  // Remove question
  const handleDeleteQuestion = (index: number) => {
    const updated = questions.filter((_, idx) => idx !== index).map((q, idx) => ({ ...q, n: idx + 1 }));
    setQuestions(updated);
    toast.info("Đã xóa câu hỏi");
  };

  // Auto-generate Mock Questions based on Matrix for quick testing
  const handleAutoGenerateMockQuestions = () => {
    if (!selectedExam) return;
    const m: MatrixConfig = selectedExam.matrix || {
      total: 20,
      easy: 8,
      medium: 8,
      hard: 4,
      single: 12,
      multi: 4,
      tf: 4,
      essay: 0,
    };

    const generated: QuestionItem[] = [];
    let count = 1;

    // Helper to generate items
    const generateCategory = (difficulty: "easy" | "medium" | "hard", num: number) => {
      const diffLabel = difficulty === "easy" ? "Cơ bản" : difficulty === "medium" ? "Thông hiểu" : "Nâng cao";
      for (let i = 0; i < num; i++) {
        generated.push({
          n: count++,
          d: difficulty,
          t: "single",
          topic: selectedExam.field || "Kiến thức chuyên ngành",
          q: `Câu hỏi ${diffLabel} #${i + 1}: Cho biết cú pháp hoặc khái niệm chuẩn xác nhất trong ${selectedExam.field}?`,
          o: [
            "Phương án A - Đúng theo tiêu chuẩn kĩ thuật",
            "Phương án B - Thiếu điều kiện biên",
            "Phương án C - Sai định dạng cú pháp",
            "Phương án D - Không hỗ trợ trong phiên bản hiện tại",
          ],
          a: [0],
          ex: `Lời giải chi tiết: Phương án A là đáp án chính xác nhất đối với nội dung thuộc chuyên mục ${selectedExam.field}.`,
        });
      }
    };

    generateCategory("easy", m.easy || 0);
    generateCategory("medium", m.medium || 0);
    generateCategory("hard", m.hard || 0);

    setQuestions(generated);
    toast.success(`Đã tự động tạo ${generated.length} câu hỏi chuẩn theo ma trận!`);
  };

  // Save Draft
  const handleSaveDraft = async () => {
    if (!selectedExam?._id && !selectedExam?.id) return;
    const examId = selectedExam._id || selectedExam.id!;

    setIsSavingDraft(true);
    try {
      await monthlyExamService.updateMonthlyExam(examId, {
        questions,
        status: "drafting",
      });
      toast.success("Lưu bản nháp đề thi thành công!");
      await fetchAssignedExams();
    } catch {
      toast.error("Không thể lưu bản nháp");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Submit Exam to Admin
  const handleSubmitExam = async () => {
    if (!selectedExam?._id && !selectedExam?.id) return;
    const examId = selectedExam._id || selectedExam.id!;

    if (questions.length === 0) {
      toast.error("Vui lòng thêm câu hỏi trước khi gửi duyệt đề thi!");
      return;
    }

    const targetTotal = selectedExam.matrix?.total || 20;
    if (questions.length < targetTotal) {
      const confirmProceed = confirm(
        `Số câu hỏi hiện tại (${questions.length}) chưa đạt đủ ma trận yêu cầu (${targetTotal} câu). Bạn có chắc chắn muốn nộp?`
      );
      if (!confirmProceed) return;
    }

    setIsSubmitting(true);
    try {
      await monthlyExamService.submitMonthlyExam(examId, questions);
      toast.success("Đã nộp đề thi cho Ban quản trị duyệt thành công!");
      setIsComposerOpen(false);
      await fetchAssignedExams();
    } catch {
      toast.error("Gửi duyệt đề thi thất bại");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Matrix Comparison analysis
  const currentMatrixStatus = useMemo(() => {
    if (!selectedExam) return null;
    const target = selectedExam.matrix || { total: 20, easy: 8, medium: 8, hard: 4, single: 12, multi: 4, tf: 4, essay: 0 };
    const actual = {
      total: questions.length,
      easy: questions.filter((q) => q.d === "easy").length,
      medium: questions.filter((q) => q.d === "medium").length,
      hard: questions.filter((q) => q.d === "hard").length,
    };
    return { target, actual, isMatch: actual.total === target.total };
  }, [selectedExam, questions]);

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  return (
    <div className="max-w-[1280px] mx-auto p-4 sm:p-6 space-y-6 font-sans">
      {/* ── Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-[7px] border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Quản lý Kỳ thi & Giao đề
            </h1>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Danh sách yêu cầu ra đề thi được Ban quản trị phân công và trạng thái soạn bài của giảng viên.
          </p>
        </div>
      </div>

      {/* ── Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 rounded-[7px] border border-slate-200 bg-white shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Tổng số yêu cầu</span>
            <Layers className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.total}</div>
          <p className="text-[11px] text-slate-400 font-medium">Nhiệm vụ ra đề thi được giao</p>
        </Card>

        <Card className="p-4 rounded-[7px] border border-slate-200 bg-white shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Cần soạn / Sửa lại</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-700">{stats.actionNeeded}</div>
          <p className="text-[11px] text-slate-400 font-medium">Yêu cầu cần cập nhật ngay</p>
        </Card>

        <Card className="p-4 rounded-[7px] border border-slate-200 bg-white shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Chờ Admin duyệt</span>
            <FileText className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-black text-[#0056D2]">{stats.pending}</div>
          <p className="text-[11px] text-slate-400 font-medium">Đề thi đã gửi đi thẩm định</p>
        </Card>

        <Card className="p-4 rounded-[7px] border border-slate-200 bg-white shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Đã duyệt hoàn tất</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700">{stats.approved}</div>
          <p className="text-[11px] text-slate-400 font-medium">Sẵn sàng xuất đề thi</p>
        </Card>
      </div>

      {/* ── Search Bar & Filter Tabs ── */}
      <div className="bg-white p-4 rounded-[7px] border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Tìm theo lĩnh vực, từ khóa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs rounded-[7px] border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0056D2]"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-[7px] w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setActiveTab("all")}
            className={`px-3.5 py-1 text-xs font-bold rounded-[5px] transition-all cursor-pointer ${
              activeTab === "all" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Tất cả ({stats.total})
          </button>
          <button
            onClick={() => setActiveTab("action_needed")}
            className={`px-3.5 py-1 text-xs font-bold rounded-[5px] transition-all cursor-pointer ${
              activeTab === "action_needed" ? "bg-white text-amber-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Cần làm & Sửa ({stats.actionNeeded})
          </button>
          <button
            onClick={() => setActiveTab("pending")}
            className={`px-3.5 py-1 text-xs font-bold rounded-[5px] transition-all cursor-pointer ${
              activeTab === "pending" ? "bg-white text-[#0056D2] shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Chờ duyệt ({stats.pending})
          </button>
          <button
            onClick={() => setActiveTab("approved")}
            className={`px-3.5 py-1 text-xs font-bold rounded-[5px] transition-all cursor-pointer ${
              activeTab === "approved" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Đã duyệt ({stats.approved})
          </button>
        </div>
      </div>

      {/* ── Main Request Grid / List ── */}
      {loading ? (
        <div className="bg-white p-12 rounded-[7px] border border-slate-200 text-center text-slate-500 text-sm font-medium shadow-2xs">
          Đang tải danh sách yêu cầu đề thi...
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="bg-white p-12 rounded-[7px] border border-slate-200 text-center space-y-3 shadow-2xs">
          <Info className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-700 font-bold">Không tìm thấy yêu cầu giao đề thi phù hợp</p>
          <p className="text-xs text-slate-400 font-medium">Các nhiệm vụ ra đề thi do Ban quản trị phân công sẽ hiển thị ở đây.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExams.map((exam) => {
            const st = STATUS_MAP[exam.status] || STATUS_MAP.assigned;
            const targetM = exam.matrix || { total: 20, easy: 8, medium: 8, hard: 4, single: 12, multi: 4, tf: 4, essay: 0 };
            const qCount = (exam.questions || []).length;
            const isFinished = exam.status === "approved";
            const isNeedRevision = exam.status === "revise";

            return (
              <Card
                key={exam._id || exam.id}
                className={`p-5 rounded-[7px] border ${st.borderCls} bg-white shadow-2xs hover:shadow-md hover:border-blue-200 transition-all flex flex-col justify-between space-y-4 group`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-[7px] bg-slate-100 text-slate-700 border border-slate-200">
                      Lĩnh vực: {exam.field || exam.course}
                    </span>
                    <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-[7px] border ${st.badgeCls}`}>
                      {st.label}
                    </span>
                  </div>

                  {/* Title & Month */}
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors leading-snug">
                      Đề thi {exam.month || "Tháng 09/2026"} ({exam.examType || "Trắc nghiệm"})
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">Giảng viên đảm nhận: {exam.teacherName}</p>
                  </div>

                  {/* Admin Feedback Box if Revise */}
                  {isNeedRevision && (
                    <div className="bg-amber-50 p-3 rounded-[7px] border border-amber-200 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 text-amber-800 font-bold">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Yêu cầu chỉnh sửa từ Ban quản trị:</span>
                      </div>
                      <p className="text-amber-900 font-medium leading-relaxed pl-5">
                        {exam.reviseNote || "Vui lòng kiểm tra lại cấu trúc ma trận câu hỏi và đáp án."}
                      </p>
                    </div>
                  )}

                  {/* Admin Note if present */}
                  {exam.note && !isNeedRevision && (
                    <div className="bg-slate-50 p-2.5 rounded-[7px] border border-slate-200 text-xs text-slate-600 font-medium">
                      <span className="font-bold text-slate-800">Ghi chú yêu cầu: </span>
                      {exam.note}
                    </div>
                  )}

                  {/* Matrix Requirement Box */}
                  <div className="bg-slate-50/80 p-3 rounded-[7px] border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-700">
                      <span>Cấu hình ma trận yêu cầu:</span>
                      <span className="font-extrabold text-slate-900">{targetM.total} câu</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] text-center">
                      <div className="bg-white p-1.5 rounded-[5px] border border-slate-200">
                        <span className="text-slate-400 block font-medium">Dễ</span>
                        <span className="font-bold text-slate-700">{targetM.easy} câu</span>
                      </div>
                      <div className="bg-white p-1.5 rounded-[5px] border border-slate-200">
                        <span className="text-slate-400 block font-medium">Trung bình</span>
                        <span className="font-bold text-slate-700">{targetM.medium} câu</span>
                      </div>
                      <div className="bg-white p-1.5 rounded-[5px] border border-slate-200">
                        <span className="text-slate-400 block font-medium">Khó</span>
                        <span className="font-bold text-slate-700">{targetM.hard} câu</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium pt-1 border-t border-slate-200/60">
                      <span>Đã soạn: <strong className="text-slate-800 font-bold">{qCount} / {targetM.total} câu</strong></span>
                      <span>Hạn nộp: <strong className="text-slate-800 font-bold">{formatDateTimeDisplay(exam.deadline)}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setHistoryExam(exam)}
                    className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-bold transition-colors cursor-pointer"
                  >
                    <HistoryIcon className="w-3.5 h-3.5" />
                    Lịch sử
                  </button>

                  <Button
                    onClick={() => handleOpenComposer(exam)}
                    className={`h-8 px-4 text-xs font-bold rounded-[7px] transition-all flex items-center gap-1.5 cursor-pointer ${
                      isFinished
                        ? "bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200"
                        : isNeedRevision
                        ? "bg-amber-600 hover:bg-amber-700 text-white shadow-2xs"
                        : "bg-[#0056D2] hover:bg-[#0041a8] text-white shadow-2xs"
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isFinished ? "Xem đề thi đã nộp" : isNeedRevision ? "Sửa & Nộp lại" : "Soạn đề thi ngay"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Full Question Composer & Matrix Checker */}
      {isComposerOpen && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[7px] shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-blue-100 text-[#0056D2]">
                    Soạn Đề Thi
                  </span>
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedExam.field} - Đề thi {selectedExam.month}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hạn GV nộp đề: <strong className="text-slate-800">{formatDateTimeDisplay(selectedExam.deadline)}</strong> | Yêu cầu loại đề:{" "}
                  <strong className="text-slate-800">{selectedExam.examType || "Trắc nghiệm"}</strong>
                </p>
              </div>

              <button
                onClick={() => setIsComposerOpen(false)}
                className="w-8 h-8 rounded-[7px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Matrix Status Indicator Box */}
              {currentMatrixStatus && (
                <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#0056D2]" />
                      Tiến độ hoàn thành Ma trận đề thi:
                    </h4>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-[5px] ${
                        currentMatrixStatus.isMatch
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Đã có: {currentMatrixStatus.actual.total} / {currentMatrixStatus.target.total} câu
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white p-2.5 rounded-[5px] border border-slate-200 text-xs">
                      <div className="flex justify-between text-slate-600 mb-1">
                        <span>Câu Dễ:</span>
                        <span className="font-bold">
                          {currentMatrixStatus.actual.easy} / {currentMatrixStatus.target.easy}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              (currentMatrixStatus.actual.easy / (currentMatrixStatus.target.easy || 1)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="bg-white p-2.5 rounded-[5px] border border-slate-200 text-xs">
                      <div className="flex justify-between text-slate-600 mb-1">
                        <span>Trung bình:</span>
                        <span className="font-bold">
                          {currentMatrixStatus.actual.medium} / {currentMatrixStatus.target.medium}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              (currentMatrixStatus.actual.medium / (currentMatrixStatus.target.medium || 1)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="bg-white p-2.5 rounded-[5px] border border-slate-200 text-xs">
                      <div className="flex justify-between text-slate-600 mb-1">
                        <span>Câu Khó:</span>
                        <span className="font-bold">
                          {currentMatrixStatus.actual.hard} / {currentMatrixStatus.target.hard}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-purple-500 h-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              (currentMatrixStatus.actual.hard / (currentMatrixStatus.target.hard || 1)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action bar above questions */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Danh sách câu hỏi ({questions.length} câu)
                </h3>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAutoGenerateMockQuestions}
                  className="h-8 text-xs rounded-[7px] border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#0056D2]" />
                  Sinh bộ câu hỏi chuẩn Ma trận
                </Button>
              </div>

              {/* Form Add / Edit Question */}
              <form onSubmit={handleSaveQuestion} className="bg-white p-5 rounded-[7px] border border-slate-200 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    {editingIndex !== null ? `Chỉnh sửa câu hỏi #${editingIndex + 1}` : "Thêm câu hỏi mới"}
                  </h4>
                  {editingIndex !== null && (
                    <button
                      type="button"
                      onClick={resetQuestionForm}
                      className="text-xs text-slate-500 hover:text-slate-800 font-medium"
                    >
                      Hủy chỉnh sửa
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">Chủ đề kiến thức</label>
                    <Input
                      placeholder="VD: Custom Hooks, Async/Await..."
                      value={qTopic}
                      onChange={(e) => setQTopic(e.target.value)}
                      className="h-8 text-xs rounded-[7px] border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">Mức độ khó</label>
                    <select
                      value={qDifficulty}
                      onChange={(e: any) => setQDifficulty(e.target.value)}
                      className="w-full h-8 px-3 text-xs rounded-[7px] border border-slate-200 bg-white"
                    >
                      <option value="easy">Dễ</option>
                      <option value="medium">Trung bình</option>
                      <option value="hard">Khó</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">Dạng câu hỏi</label>
                    <select
                      value={qType}
                      onChange={(e: any) => setQType(e.target.value)}
                      className="w-full h-8 px-3 text-xs rounded-[7px] border border-slate-200 bg-white"
                    >
                      <option value="single">Trắc nghiệm 1 đáp án</option>
                      <option value="multi">Trắc nghiệm nhiều đáp án</option>
                      <option value="tf">Đúng / Sai</option>
                      <option value="essay">Tự luận</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Nội dung câu hỏi *</label>
                  <textarea
                    rows={2}
                    placeholder="Nhập nội dung câu hỏi..."
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-[7px] border border-slate-200 focus:outline-none focus:border-[#0056D2]"
                  />
                </div>

                {/* Options section for single/multi/tf */}
                {qType !== "essay" && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 block">Các phương án trả lời & Chọn đáp án đúng:</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {qOptions.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={qAnswers.includes(oIdx)}
                            onChange={(e) => {
                              if (qType === "single" || qType === "tf") {
                                setQAnswers([oIdx]);
                              } else {
                                if (e.target.checked) setQAnswers([...qAnswers, oIdx]);
                                else setQAnswers(qAnswers.filter((a) => a !== oIdx));
                              }
                            }}
                            className="w-4 h-4 accent-[#0056D2] cursor-pointer"
                          />
                          <Input
                            placeholder={`Phương án ${String.fromCharCode(65 + oIdx)}`}
                            value={opt}
                            onChange={(e) => {
                              const updated = [...qOptions];
                              updated[oIdx] = e.target.value;
                              setQOptions(updated);
                            }}
                            className="h-8 text-xs rounded-[7px] border-slate-200"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Lời giải / Ghi chú đáp án</label>
                  <Input
                    placeholder="Nhập giải thích cho câu hỏi..."
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    className="h-8 text-xs rounded-[7px] border-slate-200"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" className="h-8 px-4 text-xs font-semibold rounded-[7px] bg-slate-900 text-white hover:bg-slate-800">
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    {editingIndex !== null ? "Lưu chỉnh sửa câu hỏi" : "Thêm vào danh sách câu hỏi"}
                  </Button>
                </div>
              </form>

              {/* Questions List Render */}
              {questions.length === 0 ? (
                <div className="bg-slate-50 p-8 text-center rounded-[7px] border border-dashed border-slate-300 text-xs text-slate-400">
                  Chưa có câu hỏi nào trong bộ đề này. Vui lòng thêm thủ công hoặc bấm nút "Sinh bộ câu hỏi chuẩn Ma trận".
                </div>
              ) : (
                <div className="space-y-3">
                  {questions.map((q, idx) => {
                    const diffInfo = DIFFICULTY_MAP[q.d] || DIFFICULTY_MAP.easy;
                    return (
                      <div key={idx} className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-2 relative group hover:border-slate-300 transition-all">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${diffInfo.cls}`}>
                              {diffInfo.label}
                            </span>
                            <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600">
                              {TYPE_MAP[q.t] || q.t}
                            </span>
                            <span className="text-xs text-slate-400 font-medium">Chủ đề: {q.topic}</span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditQuestionClick(idx)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(idx)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs font-semibold text-slate-900 leading-relaxed pl-8">{q.q}</p>

                        {q.o && q.o.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-8 text-xs text-slate-700 pt-1">
                            {q.o.map((opt, oIdx) => {
                              const isCorrect = q.a && q.a.includes(oIdx);
                              return (
                                <div
                                  key={oIdx}
                                  className={`p-2 rounded-[5px] border ${
                                    isCorrect ? "bg-emerald-50 border-emerald-300 font-semibold text-emerald-900" : "bg-slate-50 border-slate-200"
                                  }`}
                                >
                                  {String.fromCharCode(65 + oIdx)}. {opt}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {q.ex && (
                          <p className="text-[11px] text-slate-500 italic pl-8 pt-1">
                            Lời giải: {q.ex}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Đóng
              </button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingDraft}
                  onClick={handleSaveDraft}
                  className="h-9 px-4 text-xs font-semibold rounded-[7px] border-slate-200 text-slate-700 hover:bg-slate-100"
                >
                  <Save className="w-3.5 h-3.5 mr-1" />
                  {isSavingDraft ? "Đang lưu..." : "Lưu bản nháp"}
                </Button>

                <Button
                  type="button"
                  disabled={isSubmitting || questions.length === 0}
                  onClick={handleSubmitExam}
                  className="h-9 px-5 text-xs font-semibold rounded-[7px] bg-[#0056D2] hover:bg-[#0041a8] text-white shadow-sm"
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  {isSubmitting ? "Đang gửi..." : "Gửi duyệt đề thi ngay"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: History Timeline */}
      {historyExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[7px] shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Lịch sử xử lý đề thi</h3>
              <button
                onClick={() => setHistoryExam(null)}
                className="w-7 h-7 rounded-[7px] text-slate-400 hover:text-slate-700 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(historyExam.history || []).length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Chưa có thông tin lịch sử</p>
              ) : (
                historyExam.history.map((h, i) => (
                  <div key={i} className="flex items-start gap-3 text-xs border-b border-slate-100 pb-2.5">
                    <div className="w-2 h-2 rounded-full bg-[#0056D2] mt-1.5 shrink-0" />
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{h.who}</span>
                        <span className="text-[10px] text-slate-400">{h.t}</span>
                      </div>
                      <p className="text-slate-600">{h.ev}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 text-right">
              <Button onClick={() => setHistoryExam(null)} className="h-8 text-xs rounded-[7px] bg-slate-900 text-white">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
