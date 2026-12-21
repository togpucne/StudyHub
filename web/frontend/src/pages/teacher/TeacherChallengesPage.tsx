import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import {
  monthlyExamService,
  MonthlyExamData,
  QuestionItem,
  MatrixConfig,
} from "@/services/quiz/monthlyExam.service";
import { quizService, QuizData } from "@/services/quiz/quiz.service";

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: "Dễ" | "Trung bình" | "Khó" | "Chuyên gia";
  rewardCoins: number;
  rewardXP: number;
  durationMinutes: number;
  startDate: string;
  endDate: string;
  participantsCount: number;
  completedCount: number;
  status: "active" | "upcoming" | "ended";
  createdAt: string;
  matrix?: MatrixConfig;
}

export type TableRowItem =
  | {
    rowType: "exam";
    id: string;
    data: MonthlyExamData;
  }
  | {
    rowType: "challenge";
    id: string;
    data: ChallengeItem;
  };

const ITEMS_PER_PAGE = 10;
let teacherMonthlyExamsMemoryCache: MonthlyExamData[] | null = null;

interface CreatedExamRepoItem {
  id: string;
  title: string;
  field: string;
  duration: number;
  questions: QuestionItem[];
  examType: "trắc nghiệm" | "tự luận" | "project";
}



const mapQuizDataToCreatedExam = (quiz: QuizData): CreatedExamRepoItem => {
  let examType: "trắc nghiệm" | "tự luận" | "project" = "trắc nghiệm";
  if (quiz.quiz_type === "essay") examType = "tự luận";
  else if (quiz.quiz_type === "project") examType = "project";
  else if (quiz.quiz_type === "multiple_choice") examType = "trắc nghiệm";

  const mappedQuestions: QuestionItem[] = (quiz.questions || []).map((q: any, idx: number) => {
    let difficulty: "easy" | "medium" | "hard" = "easy";
    if (q.difficulty === "medium" || q.difficulty === "Trung bình") difficulty = "medium";
    if (q.difficulty === "hard" || q.difficulty === "Khó") difficulty = "hard";

    let type: "single" | "multi" | "tf" | "essay" = "single";
    if (q.question_type === "essay" || q.type === "essay") type = "essay";
    if (q.question_type === "project" || q.type === "project") type = "essay";

    let correctIdx = 0;
    if (typeof q.correctAnswer === "number") correctIdx = q.correctAnswer;
    else if (typeof q.correct_answer === "string" && !isNaN(Number(q.correct_answer))) {
      correctIdx = Number(q.correct_answer);
    }

    const optionsList = Array.isArray(q.options) && q.options.length > 0 ? q.options : [];
    const rawAnswerText = q.fill_blank_answer || q.fillBlankAnswer || q.correct_answer || (typeof q.correctAnswer === "string" ? q.correctAnswer : "");

    return {
      n: idx + 1,
      d: difficulty,
      t: type,
      topic: quiz.title || "Lập trình",
      q: q.content || q.question || `Câu hỏi #${idx + 1}`,
      o: optionsList,
      a: [correctIdx],
      ex: q.grading_guide || q.explanation || q.sampleAnswer || "",
      grading_guide: q.grading_guide || q.explanation || q.sampleAnswer || "",
      rubric: q.rubric || [],
      max_score: q.max_score || (q.rubric && q.rubric.length > 0 ? q.rubric.reduce((acc: number, c: any) => acc + (c.max_score || 0), 0) : 10),
      answerText: rawAnswerText,
    } as QuestionItem;
  });

  return {
    id: quiz._id || `quiz-${Math.random()}`,
    title: quiz.title,
    field: typeof quiz.course_id === "object" ? quiz.course_id?.title || "Chuyên ngành" : "Chuyên ngành",
    duration: quiz.duration || 15,
    examType,
    questions: mappedQuestions,
  };
};

export default function TeacherChallengesPage() {
  const { canAccess } = usePermission("t_exams");
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // ──────── 1. STATE BÀI THỬ THÁCH ────────
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal State Thử thách
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState("Lập trình Web");
  const [formDifficulty, setFormDifficulty] = useState<"Dễ" | "Trung bình" | "Khó" | "Chuyên gia">("Trung bình");
  const [formCoins, setFormCoins] = useState(150);
  const [formXP, setFormXP] = useState(400);
  const [formDuration, setFormDuration] = useState(30);
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [formEndDate, setFormEndDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]
  );

  // ──────── 2. STATE NHIỆM VỤ GIAO ĐỀ ADMIN (MA TRẬN) ────────
  const [exams, setExams] = useState<MonthlyExamData[]>(() => teacherMonthlyExamsMemoryCache || []);
  const [loadingExams, setLoadingExams] = useState(() => teacherMonthlyExamsMemoryCache === null);

  // Composer Modal State
  const [selectedExam, setSelectedExam] = useState<MonthlyExamData | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCreatedExamId, setSelectedCreatedExamId] = useState<string>("");
  const [createdQuizzes, setCreatedQuizzes] = useState<QuizData[]>([]);

  useEffect(() => {
    quizService.getQuizzes().then((res) => {
      if (res && Array.isArray(res)) {
        setCreatedQuizzes(res);
      }
    }).catch(() => { });
  }, []);

  const availableCreatedExams = useMemo(() => {
    const list: CreatedExamRepoItem[] = [];

    // 1. Quizzes created in "Đề thi" section (/teacher/quizzes)
    if (createdQuizzes.length > 0) {
      createdQuizzes.forEach((qz) => {
        list.push(mapQuizDataToCreatedExam(qz));
      });
    }

    // 2. Monthly Exams that have questions
    exams.forEach((ex) => {
      if (ex.questions && ex.questions.length > 0) {
        let exType: "trắc nghiệm" | "tự luận" | "project" = "trắc nghiệm";
        const raw = (ex.examType || "").toLowerCase();
        if (raw.includes("tự luận")) exType = "tự luận";
        else if (raw.includes("project")) exType = "project";

        list.push({
          id: ex._id || ex.id || `exam-${Math.random()}`,
          title: `Đề thi ${ex.field || ex.course} - ${ex.month || "Tháng 10/2026"}`,
          field: ex.field || ex.course || "General",
          duration: ex.duration || 30,
          examType: exType,
          questions: ex.questions,
        });
      }
    });

    // Filter strictly by selectedExam matrix required examType
    const reqRaw = (selectedExam?.examType || "Trắc nghiệm").toLowerCase();
    const requiredType: "trắc nghiệm" | "tự luận" | "project" =
      reqRaw.includes("tự luận") ? "tự luận" : reqRaw.includes("project") ? "project" : "trắc nghiệm";

    return list.filter((item) => item.examType === requiredType);
  }, [createdQuizzes, exams, selectedExam]);

  const displayCreatedExam = useMemo(() => {
    if (selectedCreatedExamId) {
      const found = availableCreatedExams.find((e) => e.id === selectedCreatedExamId);
      if (found) return found;
    }
    if (questions.length > 0) {
      const match = availableCreatedExams.find(
        (e) => e.questions.length === questions.length && e.questions[0]?.q === questions[0]?.q
      );
      if (match) return match;

      return {
        id: "active-matrix-questions",
        title: (selectedExam as any)?.title || `Đề thi ${selectedExam?.field || selectedExam?.course || ""} - ${selectedExam?.month || ""}`,
        field: selectedExam?.field || selectedExam?.course || "Chuyên ngành",
        duration: selectedExam?.duration || 15,
        examType: selectedExam?.examType || "trắc nghiệm",
        questions: questions,
      };
    }
    return null;
  }, [selectedCreatedExamId, availableCreatedExams, questions, selectedExam]);

  const handleSelectCreatedExam = (examId: string) => {
    setSelectedCreatedExamId(examId);
    if (selectedExam) {
      const currentId = selectedExam._id || selectedExam.id;
      if (currentId) {
        localStorage.setItem(`studyhub_matrix_selected_quiz_${currentId}`, examId);
      }
    }
    const found = availableCreatedExams.find((e) => e.id === examId);
    if (found) {
      setQuestions(found.questions);
      toast.success(`Đã chọn "${found.title}" (${found.questions.length} câu)`);
    } else {
      setQuestions([]);
    }
  };

  // History Modal State
  const [historyExam, setHistoryExam] = useState<MonthlyExamData | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("studyhub_teacher_challenges_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        const clean = Array.isArray(parsed) ? parsed.filter((c: any) => !c.id || !String(c.id).startsWith("chal-")) : [];
        setChallenges(clean);
        localStorage.setItem("studyhub_teacher_challenges_v1", JSON.stringify(clean));
      } else {
        setChallenges([]);
      }
    } catch {
      setChallenges([]);
    }
  }, []);

  const fetchAssignedExams = async () => {
    const isSilent = teacherMonthlyExamsMemoryCache !== null;
    if (!isSilent) setLoadingExams(true);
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
      toast.error("Không thể tải danh sách đề thi được giao từ Admin");
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    fetchAssignedExams();
  }, [user]);

  const saveChallengesToStorage = (list: ChallengeItem[]) => {
    setChallenges(list);
    try {
      localStorage.setItem("studyhub_teacher_challenges_v1", JSON.stringify(list));
    } catch (e) {
      console.warn("Lỗi lưu challenges:", e);
    }
  };

  /* const handleOpenCreateModal = () => {
    setEditingId(null);
    setFormTitle("");
    setFormDescription("");
    setFormCategory("Lập trình Web");
    setFormDifficulty("Trung bình");
    setFormCoins(150);
    setFormXP(400);
    setFormDuration(30);
    setFormStartDate(new Date().toISOString().split("T")[0]);
    setFormEndDate(new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]);
    setIsModalOpen(true);
  }; */

  const handleOpenEditModal = (item: ChallengeItem) => {
    setEditingId(item.id);
    setFormTitle(item.title);
    setFormDescription(item.description);
    setFormCategory(item.category);
    setFormDifficulty(item.difficulty);
    setFormCoins(item.rewardCoins);
    setFormXP(item.rewardXP);
    setFormDuration(item.durationMinutes);
    setFormStartDate(item.startDate);
    setFormEndDate(item.endDate);
    setIsModalOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error("Vui lòng nhập tên thử thách!");
      return;
    }

    const nowStr = new Date().toISOString().split("T")[0];
    let computedStatus: "active" | "upcoming" | "ended" = "active";
    if (formStartDate > nowStr) {
      computedStatus = "upcoming";
    } else if (formEndDate < nowStr) {
      computedStatus = "ended";
    }

    if (editingId) {
      const updated = challenges.map((c) => {
        if (c.id === editingId) {
          return {
            ...c,
            title: formTitle.trim(),
            description: formDescription.trim(),
            category: formCategory,
            difficulty: formDifficulty,
            rewardCoins: Number(formCoins),
            rewardXP: Number(formXP),
            durationMinutes: Number(formDuration),
            startDate: formStartDate,
            endDate: formEndDate,
            status: computedStatus,
          };
        }
        return c;
      });
      saveChallengesToStorage(updated);
      toast.success("Cập nhật thử thách thành công!");
    } else {
      const newChal: ChallengeItem = {
        id: `chal-${Date.now()}`,
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        difficulty: formDifficulty,
        rewardCoins: Number(formCoins),
        rewardXP: Number(formXP),
        durationMinutes: Number(formDuration),
        startDate: formStartDate,
        endDate: formEndDate,
        participantsCount: 0,
        completedCount: 0,
        status: computedStatus,
        createdAt: nowStr,
        matrix: { total: 20, easy: 8, medium: 8, hard: 4, single: 12, multi: 4, tf: 4, essay: 0 },
      };
      saveChallengesToStorage([newChal, ...challenges]);
      toast.success("Tạo thử thách mới thành công!");
    }

    setIsModalOpen(false);
  };

  // Composer Modal Actions
  const handleOpenComposer = (exam: MonthlyExamData) => {
    setSelectedExam(exam);
    const examId = exam._id || exam.id;
    if (examId) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("examId", examId);
        return next;
      }, { replace: true });

      const savedQuizId = localStorage.getItem(`studyhub_matrix_selected_quiz_${examId}`);
      if (savedQuizId) {
        setSelectedCreatedExamId(savedQuizId);
      } else {
        setSelectedCreatedExamId("");
      }
    } else {
      setSelectedCreatedExamId("");
    }
    setQuestions(exam.questions || []);
  };

  const handleCloseComposer = () => {
    setSelectedExam(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("examId");
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    const paramExamId = searchParams.get("examId");
    if (paramExamId && exams.length > 0 && !selectedExam) {
      const foundExam = exams.find((e) => e._id === paramExamId || e.id === paramExamId);
      if (foundExam) {
        handleOpenComposer(foundExam);
      }
    }
  }, [searchParams, exams]);

  useEffect(() => {
    if (selectedExam && !selectedCreatedExamId) {
      const examId = selectedExam._id || selectedExam.id;
      const saved = examId ? localStorage.getItem(`studyhub_matrix_selected_quiz_${examId}`) : null;
      if (saved && availableCreatedExams.some((e) => e.id === saved)) {
        setSelectedCreatedExamId(saved);
        return;
      }
      if (questions.length > 0 && availableCreatedExams.length > 0) {
        const match = availableCreatedExams.find(
          (e) => e.questions.length === questions.length && e.questions[0]?.q === questions[0]?.q
        );
        if (match) {
          setSelectedCreatedExamId(match.id);
          if (examId) localStorage.setItem(`studyhub_matrix_selected_quiz_${examId}`, match.id);
        }
      }
    }
  }, [selectedExam, availableCreatedExams, selectedCreatedExamId, questions]);

  const handleSubmitExam = async () => {
    if (!selectedExam?._id && !selectedExam?.id) return;
    const examId = selectedExam._id || selectedExam.id!;

    if (questions.length === 0) {
      toast.error("Vui lòng chọn đề thi có câu hỏi trước khi gửi duyệt!");
      return;
    }

    const targetTotal = selectedExam.matrix?.total || 20;
    if (questions.length < targetTotal) {
      toast.error(
        `Số câu hỏi hiện tại (${questions.length} câu) chưa đạt đủ ma trận yêu cầu (${targetTotal} câu). Không thể gửi duyệt!`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await monthlyExamService.submitMonthlyExam(examId, questions);
      toast.success("Đã nộp đề thi cho Ban quản trị duyệt thành công!");
      setSelectedExam(null);
      await fetchAssignedExams();
    } catch {
      toast.error("Gửi duyệt đề thi thất bại");
    } finally {
      setIsSubmitting(false);
    }
  };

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

  // Combined Rows for unified Table
  const combinedRows = useMemo(() => {
    const list: TableRowItem[] = [];

    // Admin Matrix Assigned Exams first
    exams.forEach((exam) => {
      list.push({
        rowType: "exam",
        id: exam._id || exam.id || `exam-${Math.random()}`,
        data: exam,
      });
    });

    // Teacher Custom Challenges
    challenges.forEach((chal) => {
      list.push({
        rowType: "challenge",
        id: chal.id,
        data: chal,
      });
    });

    return list;
  }, [exams, challenges]);

  const categoriesList = useMemo(() => {
    const catsFromChallenges = challenges.map((c) => c.category);
    const catsFromExams = exams.map((e) => e.field || e.course).filter(Boolean) as string[];
    return Array.from(new Set([...catsFromChallenges, ...catsFromExams]));
  }, [challenges, exams]);

  const filteredRows = useMemo(() => {
    return combinedRows.filter((item) => {
      if (item.rowType === "exam") {
        const exam = item.data;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          (exam.field || "").toLowerCase().includes(q) ||
          (exam.course || "").toLowerCase().includes(q) ||
          (exam.month || "").toLowerCase().includes(q) ||
          (exam.note || "").toLowerCase().includes(q) ||
          (exam.teacherName || "").toLowerCase().includes(q) ||
          (exam.examType || "").toLowerCase().includes(q);

        const fieldName = exam.field || exam.course;
        const matchesCat = categoryFilter === "all" || fieldName === categoryFilter;

        let matchesStatus = true;
        if (statusFilter !== "all") {
          if (statusFilter === "action_needed") matchesStatus = ["assigned", "drafting", "revise"].includes(exam.status);
          else if (statusFilter === "pending") matchesStatus = exam.status === "pending";
          else if (statusFilter === "approved") matchesStatus = exam.status === "approved";
          else matchesStatus = exam.status === statusFilter;
        }

        return matchesSearch && matchesCat && matchesStatus;
      } else {
        const chal = item.data;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          chal.title.toLowerCase().includes(q) ||
          chal.description.toLowerCase().includes(q) ||
          chal.category.toLowerCase().includes(q);

        const matchesCat = categoryFilter === "all" || chal.category === categoryFilter;

        let matchesStatus = true;
        if (statusFilter !== "all") {
          if (statusFilter === "action_needed" || statusFilter === "pending") matchesStatus = false;
          else if (statusFilter === "approved" || statusFilter === "active") matchesStatus = chal.status === "active";
          else matchesStatus = chal.status === statusFilter;
        }

        return matchesSearch && matchesCat && matchesStatus;
      }
    });
  }, [combinedRows, searchQuery, categoryFilter, statusFilter]);

  const totalPages = Math.ceil(filteredRows.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedRows = useMemo(() => {
    return filteredRows.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredRows, startIndex]);

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  // ── FULL PAGE DETAIL VIEW FOR ASSIGNED MATRIX EXAM ──
  if (selectedExam) {
    const targetM = selectedExam.matrix || { total: 20, easy: 8, medium: 8, hard: 4, single: 12, multi: 4, tf: 4, essay: 0 };
    const isNeedRevision = selectedExam.status === "revise";

    return (
      <div className="space-y-5 font-sans pb-16">
        {/* ── Top Navigation & Actions Bar ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
              Đề thi {selectedExam.month || "Tháng 10/2026"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              disabled={isSubmitting || questions.length === 0}
              onClick={handleSubmitExam}
              className="h-9 px-5 text-xs font-bold rounded-[7px] bg-[#0056D2] hover:bg-[#0041a8] text-white cursor-pointer"
            >
              {isSubmitting ? "Đang gửi..." : "Gửi duyệt đề thi"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseComposer}
              className="h-9 px-4 text-xs font-bold rounded-[7px] border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              ← Quay lại
            </Button>
          </div>
        </div>

        {/* ── SECTION 1: THÔNG TIN MA TRẬN GIAO ĐỀ ── */}
        <div className="bg-white border border-slate-200 rounded-[7px] p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                Ma Trận
              </h2>
              <span className="px-2.5 py-0.5 rounded-[7px] text-xs font-bold bg-blue-50 text-[#0056D2] border border-blue-200">
                Loại đề: {selectedExam.examType || "Trắc nghiệm"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500">Hạn nộp:</span>
              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-[7px] border border-slate-200">
                {selectedExam.deadline || "23/09/2026"}
              </span>
            </div>
          </div>

          {/* Admin Feedback Box if Revise */}
          {isNeedRevision && (
            <div className="bg-amber-50 p-2.5 rounded-[7px] border border-amber-200 text-xs text-amber-900 font-medium">
              <span className="font-bold">Yêu cầu chỉnh sửa từ Admin: </span>
              {selectedExam.reviseNote || "Vui lòng điều chỉnh lại câu hỏi theo đúng tỷ lệ ma trận được phân công."}
            </div>
          )}

          {/* Admin Note Banner if present */}
          {selectedExam.note && (
            <div className="bg-slate-50 p-2.5 rounded-[7px] border border-slate-200 text-xs text-slate-700 font-medium">
              <span className="font-bold text-slate-900">Ghi chú cho Giảng viên: </span>
              {selectedExam.note}
            </div>
          )}

          {/* Matrix Requirements - Basic Compact Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs divide-x divide-slate-100 py-0.5">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-400 block uppercase">Tổng số câu</span>
              <span className="font-extrabold text-slate-900 text-base block">{targetM.total} câu</span>
              <span className="text-[10px] text-slate-500">Chỉ tiêu bắt buộc</span>
            </div>

            <div className="space-y-0.5 pl-2">
              <span className="text-[11px] font-bold text-slate-400 block uppercase">Câu dễ</span>
              <span className="font-extrabold text-slate-900 text-base block">{targetM.easy} câu</span>
              <span className="text-[10px] text-slate-500">Mức nhận biết</span>
            </div>

            <div className="space-y-0.5 pl-2">
              <span className="text-[11px] font-bold text-[#0056D2] block uppercase">Trung bình</span>
              <span className="font-extrabold text-[#0056D2] text-base block">{targetM.medium} câu</span>
              <span className="text-[10px] text-blue-600">Mức thông hiểu</span>
            </div>

            <div className="space-y-0.5 pl-2">
              <span className="text-[11px] font-bold text-slate-400 block uppercase">Câu khó</span>
              <span className="font-extrabold text-slate-900 text-base block">{targetM.hard} câu</span>
              <span className="text-[10px] text-slate-500">Mức vận dụng cao</span>
            </div>
          </div>

          {/* Matrix Completion Status Progress Indicator */}
          {currentMatrixStatus && (
            <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-slate-800">
                  Tiến độ đáp ứng: <strong className="text-slate-950">{currentMatrixStatus.actual.total} / {currentMatrixStatus.target.total} câu</strong>
                </span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-[7px] text-[11px] ${currentMatrixStatus.isMatch
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-blue-50 text-[#0056D2] border border-blue-200"
                    }`}
                >
                  {currentMatrixStatus.isMatch ? "Đã đạt đủ ma trận" : `Còn thiếu ${currentMatrixStatus.target.total - currentMatrixStatus.actual.total} câu`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600 font-medium text-[11px]">
                    <span>Câu Dễ:</span>
                    <span className="font-bold text-slate-900">
                      {currentMatrixStatus.actual.easy} / {currentMatrixStatus.target.easy}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-[7px] overflow-hidden">
                    <div
                      className="bg-slate-800 h-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (currentMatrixStatus.actual.easy / (currentMatrixStatus.target.easy || 1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600 font-medium text-[11px]">
                    <span>Trung bình:</span>
                    <span className="font-bold text-slate-900">
                      {currentMatrixStatus.actual.medium} / {currentMatrixStatus.target.medium}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-[7px] overflow-hidden">
                    <div
                      className="bg-[#0056D2] h-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (currentMatrixStatus.actual.medium / (currentMatrixStatus.target.medium || 1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600 font-medium text-[11px]">
                    <span>Câu Khó:</span>
                    <span className="font-bold text-slate-900">
                      {currentMatrixStatus.actual.hard} / {currentMatrixStatus.target.hard}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-[7px] overflow-hidden">
                    <div
                      className="bg-slate-700 h-full transition-all"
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
        </div>

        {/* ── SECTION 2: CHỌN ĐỀ THI ĐÃ TẠO TRONG BẢNG ĐỀ THI & XEM CHI TIẾT ── */}
        <div className="bg-white border border-slate-200 rounded-[7px] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Đề thi 
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Lựa chọn đề thi đã soạn sẵn.
              </p>
            </div>

            <div className="w-full sm:w-88">
              <select
                value={selectedCreatedExamId || (displayCreatedExam && displayCreatedExam.id !== "active-matrix-questions" ? displayCreatedExam.id : "")}
                onChange={(e) => handleSelectCreatedExam(e.target.value)}
                className="w-full appearance-none text-xs font-semibold bg-slate-50 border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-slate-800 outline-none focus:bg-white focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 cursor-pointer transition-all"
              >
                <option value="">-- Bấm vào đây để chọn Đề thi ({selectedExam?.examType || "Trắc nghiệm"}) --</option>
                {availableCreatedExams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title} ({exam.questions.length} câu)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Chi tiết đề thi đã chọn */}
          {displayCreatedExam ? (
            <div className="space-y-4 pt-1">
              <div className="bg-slate-50/80 p-4 rounded-[7px] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-sm text-slate-900">
                      Chi tiết: {displayCreatedExam.title}
                    </h4>
                    <span className="px-2.5 py-0.5 rounded-[7px] bg-blue-50 text-[#0056D2] font-bold text-xs border border-blue-200">
                      {displayCreatedExam.field}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Tổng số câu hỏi: <strong className="text-slate-900">{displayCreatedExam.questions.length} câu</strong> • Thời gian làm bài: <strong className="text-slate-900">{displayCreatedExam.duration || 30} phút</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-[7px] bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                    ✓ Áp dụng đề thi này cho Ma trận
                  </span>
                </div>
              </div>

              {/* Danh sách câu hỏi chi tiết */}
              <div className="overflow-x-auto border border-slate-200/80 rounded-[7px] bg-white">
                <table className="w-full text-left border-collapse text-xs font-sans">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-900 font-bold">
                      <th className="py-3 px-4 w-12 text-center">STT</th>
                      <th className="py-3 px-4 w-1/3">Nội dung câu hỏi</th>
                      <th className="py-3 px-4">Đáp án</th>
                      <th className="py-3 px-4 w-28 text-center">Độ khó</th>
                      <th className="py-3 px-4 w-24 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 font-medium">
                    {displayCreatedExam.questions.map((q, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-4 px-4 text-center font-bold text-slate-600 align-top">
                          {idx + 1}
                        </td>
                        <td className="py-4 px-4 font-bold text-slate-900 leading-snug align-top">
                          {q.q}
                        </td>
                        <td className="py-4 px-4 align-top">
                          {q.o && q.o.length > 0 ? (
                            <div className="space-y-1.5">
                              {q.o.map((opt, oIdx) => {
                                const isCorrect = q.a && q.a.includes(oIdx);
                                return (
                                  <div
                                    key={oIdx}
                                    className={`flex items-start gap-2 text-xs leading-snug ${isCorrect
                                        ? "text-emerald-600 font-bold"
                                        : "text-slate-400 font-normal"
                                      }`}
                                  >
                                    <span
                                      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border mt-0.5 text-[9px] shrink-0 ${isCorrect
                                          ? "bg-emerald-100 border-emerald-500 text-emerald-700 font-extrabold"
                                          : "border-slate-300 bg-white text-transparent"
                                        }`}
                                    >
                                      {isCorrect ? "✓" : ""}
                                    </span>
                                    <span>{opt}</span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="space-y-1.5 text-xs">
                              {(q.grading_guide || q.ex || (q as any).answerText) ? (
                                <div className="p-2 rounded-[6px] bg-slate-50 border border-slate-200">
                                  <span className="font-bold text-slate-700 block text-[11px] mb-0.5">Đáp án / Hướng dẫn:</span>
                                  <p className="text-slate-800 whitespace-pre-line leading-relaxed">
                                    {q.grading_guide || q.ex || (q as any).answerText}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-slate-500 italic">Câu hỏi tự luận</span>
                              )}
                              {q.rubric && q.rubric.length > 0 && (
                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <span className="text-[10px] font-bold text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                    Rubric: {q.rubric.length} tiêu chí ({q.rubric.reduce((acc, c) => acc + (c.max_score || 0), 0)} điểm)
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-center font-semibold text-slate-700 align-top">
                          {q.d === "easy" ? "Dễ" : q.d === "medium" ? "Trung bình" : "Khó"}
                        </td>
                        <td className="py-4 px-4 text-center font-medium text-slate-400 text-xs align-top">
                          Chỉ xem
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center bg-slate-50/60 rounded-[7px] border border-dashed border-slate-200 space-y-1 text-xs">
              <p className="font-bold text-slate-700">Chưa chọn đề thi nào</p>
              <p className="text-slate-500 font-medium">
                Vui lòng chọn 1 đề thi từ menu dropdown ở trên để hiển thị chi tiết câu hỏi và nộp cho Ma trận này.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Thử thách
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Quản lý bài thử thách lập trình và soạn đề thi trực tiếp theo Ma trận phân công từ Ban quản trị.
          </p>
        </div>
      </div>

      {/* ── MAIN UNIFIED DATA TABLE ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-5">
        {/* Table Filter & Search Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900">Danh sách</h3>

          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
            <div className="relative w-full sm:w-60">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm theo từ khóa, lĩnh vực..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50/70 border border-slate-200/80 rounded-[7px] pl-9 pr-3.5 py-1.5 text-xs focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
              />
            </div>

            <div className="relative shrink-0">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="appearance-none text-xs font-semibold bg-white border border-slate-200 rounded-[7px] pl-3 pr-8 py-2 text-slate-700 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 cursor-pointer transition-all"
              >
                <option value="all">Tất cả lĩnh vực</option>
                {categoriesList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>

            <div className="relative shrink-0">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="appearance-none text-xs font-semibold bg-white border border-slate-200 rounded-[7px] pl-3 pr-8 py-2 text-slate-700 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 cursor-pointer transition-all"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="action_needed">Cần làm & Sửa (Admin giao)</option>
                <option value="pending">Chờ Admin duyệt</option>
                <option value="approved">Đã duyệt</option>
                <option value="active">Đang mở</option>
                <option value="ended">Đã khóa</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <th className="py-3.5 px-4 font-extrabold w-14 text-center">STT</th>
                <th className="py-3.5 px-4 font-extrabold">TÊN MA TRẬN</th>
                <th className="py-3.5 px-4 font-extrabold">GHI CHÚ</th>
                <th className="py-3.5 px-4 font-extrabold w-36 text-center">LOẠI ĐỀ</th>
                <th className="py-3.5 px-4 font-extrabold w-36 text-center">HẠN NỘP</th>
                <th className="py-3.5 px-4 font-extrabold w-44 text-center">NGÀY GIAO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 font-medium">
              {loadingExams ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-medium bg-slate-50/30">
                    Đang tải danh sách bài thi và thử thách...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-medium bg-slate-50/30">
                    Chưa có bài thi hoặc thử thách nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((rowItem, idx) => {
                  if (rowItem.rowType === "exam") {
                    const exam = rowItem.data;
                    const createdDateStr = exam.history && exam.history.length > 0 ? exam.history[0]?.t : ((exam as any).createdAt || "23/09/2026 21:12");

                    return (
                      <tr
                        key={`exam-${rowItem.id}`}
                        onClick={() => handleOpenComposer(exam)}
                        className="hover:bg-slate-50/80 transition-colors border-b border-slate-100 cursor-pointer"
                        title="Bấm để xem chi tiết"
                      >
                        <td className="py-4 px-4 text-center font-bold text-slate-500">
                          {startIndex + idx + 1}
                        </td>
                        <td className="py-4 px-4 font-bold text-sm text-slate-900 leading-snug">
                          Ma trận {exam.field || exam.course} - Đề thi {exam.month || "Tháng 10/2026"}
                        </td>
                        <td className="py-4 px-4 text-xs font-medium text-slate-600">
                          {exam.note || exam.reviseNote || "Chưa có ghi chú đặc biệt"}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="inline-block px-3 py-1 rounded-[7px] text-xs font-bold bg-blue-50 text-[#0056D2] border border-blue-200">
                            {exam.examType || "Trắc nghiệm"}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center font-semibold text-xs text-slate-800">
                          {exam.deadline || "23/09/2026"}
                        </td>
                        <td className="py-4 px-4 text-center font-medium text-xs text-slate-600">
                          {createdDateStr}
                        </td>
                      </tr>
                    );
                  } else {
                    const item = rowItem.data;
                    return (
                      <tr
                        key={`chal-${item.id}`}
                        onClick={() => handleOpenEditModal(item)}
                        className="hover:bg-slate-50/80 transition-colors border-b border-slate-100 cursor-pointer"
                        title="Bấm để xem chi tiết"
                      >
                        <td className="py-4 px-4 text-center font-bold text-slate-500">
                          {startIndex + idx + 1}
                        </td>
                        <td className="py-4 px-4 font-bold text-sm text-slate-900 leading-snug">
                          {item.title}
                        </td>
                        <td className="py-4 px-4 text-xs font-medium text-slate-600 line-clamp-1">
                          {item.description || "Chưa có mô tả"}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="inline-block px-3 py-1 rounded-[7px] text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center font-semibold text-xs text-slate-800">
                          {item.endDate}
                        </td>
                        <td className="py-4 px-4 text-center font-medium text-xs text-slate-600">
                          {item.startDate || item.createdAt}
                        </td>
                      </tr>
                    );
                  }
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Total Count & Pagination */}
        {filteredRows.length > 0 && (
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
            <span>
              Hiển thị {startIndex + 1} - {Math.min(startIndex + ITEMS_PER_PAGE, filteredRows.length)} / <strong className="text-slate-900 font-extrabold">{filteredRows.length}</strong> bài thi & thử thách
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  title="Trang đầu"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  title="Trang trước"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${currentPage === pageNum
                      ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs font-bold"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  title="Trang sau"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  title="Trang cuối"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MODAL 2: LỊCH SỬ XỬ LÝ ĐỀ THI ── */}
      {historyExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-[7px] shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Lịch sử xử lý đề thi</h3>
              <button
                onClick={() => setHistoryExam(null)}
                className="w-7 h-7 rounded-[7px] text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(historyExam.history || []).length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4 font-medium">Chưa có thông tin lịch sử</p>
              ) : (
                historyExam.history.map((h, i) => (
                  <div key={i} className="flex items-start gap-3 text-xs border-b border-slate-100 pb-2.5">
                    <div className="w-2 h-2 rounded-full bg-[#0056D2] mt-1.5 shrink-0" />
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{h.who}</span>
                        <span className="text-[10px] text-slate-400">{h.t}</span>
                      </div>
                      <p className="text-slate-600 font-medium">{h.ev}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 text-right">
              <Button onClick={() => setHistoryExam(null)} className="h-8 text-xs font-bold rounded-[7px] bg-slate-900 text-white cursor-pointer">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: TẠO / SỬA BÀI THỬ THÁCH MẶC ĐỊNH ── */}
      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans cursor-pointer animate-in fade-in duration-150"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-150 cursor-default"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {editingId ? "Chỉnh sửa Thử thách" : "Tạo Thử thách mới"}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Thiết lập bài tập challenge kích thích tinh thần học tập của sinh viên.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs font-sans">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">Tên thử thách *</label>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ví dụ: Thử thách 7 ngày Master React 19..."
                  className="h-9 rounded-[7px] text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Danh mục / Chủ đề *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-9 rounded-[7px] px-3 font-semibold border border-slate-200 bg-white text-slate-800 outline-none cursor-pointer focus:border-[#0056D2]"
                  >
                    <option value="Lập trình Web">Lập trình Web</option>
                    <option value="Khoa học Dữ liệu & AI">Khoa học Dữ liệu & AI</option>
                    <option value="An toàn thông tin">An toàn thông tin</option>
                    <option value="Cơ sở dữ liệu">Cơ sở dữ liệu</option>
                    <option value="Kiểm thử phần mềm">Kiểm thử phần mềm</option>
                    <option value="Di động & Mobile App">Di động & Mobile App</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Mức độ khó *</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as any)}
                    className="w-full h-9 rounded-[7px] px-3 font-semibold border border-slate-200 bg-white text-slate-800 outline-none cursor-pointer focus:border-[#0056D2]"
                  >
                    <option value="Dễ">Dễ</option>
                    <option value="Trung bình">Trung bình</option>
                    <option value="Khó">Khó</option>
                    <option value="Chuyên gia">Chuyên gia</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Thưởng Coins</label>
                  <Input
                    type="number"
                    min={0}
                    value={formCoins}
                    onChange={(e) => setFormCoins(Number(e.target.value))}
                    className="h-9 rounded-[7px] text-xs font-semibold border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Thưởng XP</label>
                  <Input
                    type="number"
                    min={0}
                    value={formXP}
                    onChange={(e) => setFormXP(Number(e.target.value))}
                    className="h-9 rounded-[7px] text-xs font-semibold border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Thời gian (Phút)</label>
                  <Input
                    type="number"
                    min={5}
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="h-9 rounded-[7px] text-xs font-semibold border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Ngày bắt đầu *</label>
                  <Input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="h-9 rounded-[7px] text-xs font-semibold border-slate-200"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">Ngày kết thúc *</label>
                  <Input
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="h-9 rounded-[7px] text-xs font-semibold border-slate-200"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">Mô tả & Yêu cầu thử thách</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Mô tả nội dung thử thách, mục tiêu cần hoàn thành..."
                  className="w-full rounded-[7px] border border-slate-200 p-2.5 text-xs font-semibold text-slate-800 outline-none bg-white focus:border-[#0056D2]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 text-xs font-bold rounded-[7px] border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  className="h-9 px-5 bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs rounded-[7px] shadow-2xs cursor-pointer transition-all"
                >
                  {editingId ? "Cập nhật Thử thách" : "Tạo Thử thách ngay"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
