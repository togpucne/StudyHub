import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Trash2, Loader2, BookOpen, FileText, Shuffle, Edit2, AlertCircle, ArrowLeft, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, GripVertical, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { quizService, QuizData, QuizQuestionData, RubricCriterion } from "@/services/quiz/quiz.service";
import { questionBankService, QuestionBankData, QuestionData } from "@/services/questionBank/questionBank.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { UdemyCourse } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import FileImportModal from "@/components/questionBank/FileImportModal";
import RichTextEditor from "@/components/ui/RichTextEditor";
import ProjectQuizModal from "@/components/quiz/ProjectQuizModal";
import ProjectQuizDetailView from "@/components/quiz/ProjectQuizDetailView";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

// Global in-memory cache for instant tab switching
let teacherQuizzesMemoryCache: QuizData[] | null = null;

export const isQuizAddedToCourse = (quiz: QuizData | null | undefined): boolean => {
  if (!quiz) return false;
  const hasCourseId = Boolean(
    quiz.course_id && (typeof quiz.course_id === "object" ? quiz.course_id._id : quiz.course_id)
  );
  const isLinkedFlag = Boolean((quiz as any).is_linked_to_course);
  return hasCourseId || isLinkedFlag;
};

export default function TeacherQuizzesPage() {
  const { canAccess, canAdd, canEdit, canDelete } = usePermission("t_exams");
  const [searchParams, setSearchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState<QuizData[]>(() => teacherQuizzesMemoryCache || []);
  const [coursesList, setCourses] = useState<UdemyCourse[]>([]);
  const [banks, setBanks] = useState<QuestionBankData[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<QuizData | null>(null);

  const [loadingQuizzes, setLoadingQuizzes] = useState(() => teacherQuizzesMemoryCache === null);
  const [viewMode, setViewMode] = useState<"list" | "questions">("list");

  const handleSelectQuiz = (quiz: QuizData) => {
    setSelectedQuiz(quiz);
    setViewMode("questions");
    if (quiz._id) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("id", quiz._id!);
        return next;
      }, { replace: true });
    }
  };

  const handleBackToList = () => {
    setViewMode("list");
    setSelectedQuiz(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("id");
      return next;
    }, { replace: true });
  };

  // Project Quiz 3-Step Wizard Modal State
  const [projectQuizModalOpen, setProjectQuizModalOpen] = useState(false);
  const [editingProjectQuestionIndex, setEditingProjectQuestionIndex] = useState<number | null>(null);

  // Search & Filter
  const [searchQuiz, setSearchQuiz] = useState("");
  const [searchQuestion, setSearchQuestion] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "multiple_choice" | "essay" | "project">("all");
  const [currentQuizPage, setCurrentQuizPage] = useState(1);

  const ITEMS_PER_PAGE = 10;

  // Quiz Modal State
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<QuizData | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [quizCourseId, setQuizCourseId] = useState("");
  const [quizQuestionCount, setQuizQuestionCount] = useState(10);
  const [quizDuration, setQuizDuration] = useState(15);
  const [quizShuffle, setQuizShuffle] = useState(false);
  const [quizStatus, setQuizStatus] = useState<"open" | "closed">("open");
  const [quizType, setQuizType] = useState<"multiple_choice" | "essay" | "project">("multiple_choice");
  const [quizTitleError, setQuizTitleError] = useState("");
  const [quizQuestionCountError, setQuizQuestionCountError] = useState("");
  const [quizDurationError, setQuizDurationError] = useState("");

  const [savingQuiz, setSavingQuiz] = useState(false);

  // Delete Quiz state
  const [deleteQuizOpen, setDeleteQuizOpen] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<QuizData | null>(null);
  const [deletingQuiz, setDeletingQuiz] = useState(false);

  // Question Modal State (for quiz specific questions)
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestionData | null>(null);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [questionContent, setQuestionContent] = useState("");
  const [questionType, setQuestionType] = useState<"multiple_choice" | "fill_blank" | "essay" | "project">("multiple_choice");
  const [questionDifficulty, setQuestionDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionOptions, setQuestionOptions] = useState<string[]>(["", "", "", ""]);
  const [correctAnswerIndex, setCorrectAnswerIndex] = useState<number>(0);
  const [fillBlankCorrect, setFillBlankCorrect] = useState<string[]>([]);
  const [questionExplanation, setQuestionExplanation] = useState("");
  // Essay-specific state
  const [essayMaxScore, setEssayMaxScore] = useState<number>(10);
  const [essayGradingGuide, setEssayGradingGuide] = useState("");
  const [essayRubric, setEssayRubric] = useState<RubricCriterion[]>([]);
  // Project-specific state
  const [projectDescription, setProjectDescription] = useState("");
  const [projectCriteria, setProjectCriteria] = useState<string[]>([]);

  const getQuizTypeInfo = (type?: string) => {
    switch (type) {
      case "essay":
        return {
          label: "Tự luận",
          bg: "bg-slate-100",
          text: "text-slate-800",
          border: "border-slate-300",
        };
      case "project":
        return {
          label: "Project",
          bg: "bg-purple-50",
          text: "text-purple-700",
          border: "border-purple-200",
        };
      case "multiple_choice":
      default:
        return {
          label: "Trắc nghiệm",
          bg: "bg-blue-50",
          text: "text-[#0056D2]",
          border: "border-blue-200",
        };
    }
  };

  // Question delete confirmation
  const [deleteQuestionOpen, setDeleteQuestionOpen] = useState(false);
  const [questionIndexToDelete, setQuestionIndexToDelete] = useState<number | null>(null);

  // Import from file state
  const [fileImportModalOpen, setFileImportModalOpen] = useState(false);

  // Import Modal State
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState("");
  const [bankQuestions, setBankQuestions] = useState<QuestionData[]>([]);
  const [loadingBankQuestions, setLoadingBankQuestions] = useState(false);
  const [bankEasyCount, setBankEasyCount] = useState(0);
  const [bankMediumCount, setBankMediumCount] = useState(0);
  const [bankHardCount, setBankHardCount] = useState(0);
  const [bankImportType, setBankImportType] = useState<"all" | "multiple_choice" | "fill_blank" | "essay" | "project">("all");

  // Load everything
  const loadInitialData = async () => {
    const isSilent = teacherQuizzesMemoryCache !== null;
    if (!isSilent) setLoadingQuizzes(true);
    try {
      const [quizzesList, coursesList, banksList] = await Promise.all([
        quizService.getQuizzes(),
        udemyCourseService.getTeacherCourses(),
        questionBankService.getQuestionBanks()
      ]);

      teacherQuizzesMemoryCache = quizzesList;
      setQuizzes(quizzesList);
      setCourses(coursesList);
      setBanks(banksList);

      const urlId = searchParams.get("id");
      if (urlId && quizzesList.length > 0) {
        const found = quizzesList.find((q) => q._id === urlId);
        if (found) {
          setSelectedQuiz(found);
          setViewMode("questions");
        } else {
          setSelectedQuiz(quizzesList[0]);
        }
      } else if (quizzesList.length > 0 && !selectedQuiz) {
        setSelectedQuiz(quizzesList[0]);
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi tải dữ liệu");
    } finally {
      setLoadingQuizzes(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Watch URL search params to update view mode when user reloads or navigates
  useEffect(() => {
    const urlId = searchParams.get("id");
    if (urlId && quizzes.length > 0) {
      const found = quizzes.find((q) => q._id === urlId);
      if (found) {
        setSelectedQuiz(found);
        setViewMode("questions");
      }
    } else if (!urlId && viewMode === "questions") {
      setViewMode("list");
      setSelectedQuiz(null);
    }
  }, [searchParams, quizzes]);

  // Fetch questions of selected bank for import modal
  useEffect(() => {
    const fetchBankQuestions = async () => {
      if (!selectedBankId) {
        setBankQuestions([]);
        return;
      }
      try {
        setLoadingBankQuestions(true);
        const list = await questionBankService.getQuestions(selectedBankId);
        setBankQuestions(list);
        setBankEasyCount(0);
        setBankMediumCount(0);
        setBankHardCount(0);
        setBankImportType("all");
      } catch (err) {
        toast.error("Không thể tải câu hỏi từ ngân hàng");
      } finally {
        setLoadingBankQuestions(false);
      }
    };
    fetchBankQuestions();
  }, [selectedBankId]);

  const refreshQuizzes = async () => {
    try {
      const list = await quizService.getQuizzes();
      teacherQuizzesMemoryCache = list;
      setQuizzes(list);
      if (selectedQuiz) {
        const found = list.find((q) => q._id === selectedQuiz._id);
        if (found) setSelectedQuiz(found);
      }
    } catch (e) { }
  };

  // ==================== QUIZ ACTIONS ====================

  const handleOpenCreateQuiz = () => {
    setEditingQuiz(null);
    setQuizTitle("");
    setQuizDescription("");
    setQuizCourseId("");
    setQuizQuestionCount(10);
    setQuizDuration(15);
    setQuizShuffle(false);
    setQuizStatus("open");
    setQuizType("multiple_choice");
    setQuizTitleError("");
    setQuizQuestionCountError("");
    setQuizDurationError("");
    setQuizModalOpen(true);
  };

  const handleOpenCreateProjectQuestion = (quiz: QuizData) => {
    if (isQuizAddedToCourse(quiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa!");
      return;
    }
    setEditingQuiz(quiz);
    setEditingProjectQuestionIndex(null);
    setProjectQuizModalOpen(true);
  };

  const handleOpenEditProjectQuiz = (quiz: QuizData, questionIndex: number = 0) => {
    if (isQuizAddedToCourse(quiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa!");
      return;
    }
    setEditingQuiz(quiz);
    setEditingProjectQuestionIndex(questionIndex < 0 ? null : questionIndex);
    setProjectQuizModalOpen(true);
  };

  const handleDeleteProjectQuestion = async (quiz: QuizData, questionIndex: number) => {
    if (isQuizAddedToCourse(quiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể xóa bài tập!");
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn xóa bài tập Project #${questionIndex + 1}?`)) return;

    try {
      if (!quiz._id) return;
      const remainingQuestions = (quiz.questions || []).filter((_, i) => i !== questionIndex);
      const updated = await quizService.updateQuiz(quiz._id, {
        questions: remainingQuestions,
        question_count: Math.max(remainingQuestions.length, 1),
      });
      setSelectedQuiz(updated);
      refreshQuizzes();
      toast.success("Đã xóa bài tập Project thành công!");
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa bài tập Project");
    }
  };

  const handleOpenEditQuiz = (quiz: QuizData) => {
    if (isQuizAddedToCourse(quiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa!");
      return;
    }
    setEditingQuiz(quiz);
    setQuizTitle(quiz.title);
    setQuizDescription(quiz.description || "");
    setQuizCourseId(
      quiz.course_id ? (typeof quiz.course_id === "object" ? quiz.course_id._id : quiz.course_id) : ""
    );
    setQuizQuestionCount(quiz.question_count || quiz.questions?.length || 10);
    setQuizDuration(quiz.duration || 15);
    setQuizShuffle(!!quiz.shuffle_questions);
    setQuizStatus(quiz.status || "open");
    setQuizType(quiz.quiz_type || "multiple_choice");
    setQuizTitleError("");
    setQuizQuestionCountError("");
    setQuizDurationError("");
    setQuizModalOpen(true);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    let hasError = false;

    if (!quizTitle.trim()) {
      setQuizTitleError("Vui lòng điền tên bài thi");
      toast.error("Vui lòng điền Tên bài thi");
      hasError = true;
    } else {
      setQuizTitleError("");
    }

    if (!Number.isFinite(Number(quizQuestionCount)) || Number(quizQuestionCount) < 1) {
      setQuizQuestionCountError("Số câu thi phải lớn hơn 0");
      toast.error("Vui lòng nhập Số câu thi hợp lệ (tối thiểu 1 câu)");
      hasError = true;
    } else {
      setQuizQuestionCountError("");
    }

    if (!Number.isFinite(Number(quizDuration)) || Number(quizDuration) < 1) {
      setQuizDurationError("Thời gian làm bài phải lớn hơn 0");
      toast.error("Vui lòng nhập Thời gian làm hợp lệ (tối thiểu 1 phút)");
      hasError = true;
    } else {
      setQuizDurationError("");
    }

    if (hasError) return;

    try {
      setSavingQuiz(true);
      const payload: Partial<QuizData> = {
        title: quizTitle.trim(),
        description: quizDescription.trim(),
        quiz_type: quizType,
        course_id: quizCourseId || undefined,
        question_count: Number(quizQuestionCount) || 1,
        duration: Number(quizDuration),
        duration_unit: "phút",
        shuffle_questions: quizType === "project" ? false : quizShuffle,
        status: quizStatus,
      };

      if (editingQuiz?._id) {
        // Keep existing questions
        payload.questions = editingQuiz.questions;
        const updated = await quizService.updateQuiz(editingQuiz._id, payload);
        toast.success("Cập nhật bài thi thành công!");
        if (selectedQuiz?._id === editingQuiz._id) {
          setSelectedQuiz(updated);
        }
      } else {
        payload.questions = [];
        const created = await quizService.createQuiz(payload);
        toast.success(quizType === "project" ? "Tạo bài tập Project thành công!" : "Tạo bài thi thành công!");
        setSelectedQuiz(created);
      }

      setQuizModalOpen(false);
      refreshQuizzes();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi lưu thông tin");
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleOpenDeleteQuiz = (quiz: QuizData) => {
    setQuizToDelete(quiz);
    setDeleteQuizOpen(true);
  };

  const handleDeleteQuizConfirm = async () => {
    if (!quizToDelete?._id) return;
    try {
      setDeletingQuiz(true);
      await quizService.deleteQuiz(quizToDelete._id);
      toast.success("Xóa bài thi thành công!");
      setDeleteQuizOpen(false);

      const remaining = quizzes.filter((q) => q._id !== quizToDelete._id);
      setQuizzes(remaining);

      if (selectedQuiz?._id === quizToDelete._id) {
        setSelectedQuiz(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa bài thi");
    } finally {
      setDeletingQuiz(false);
    }
  };

  // ==================== QUESTION ACTIONS ====================

  const handleOpenCreateQuestion = () => {
    if (!selectedQuiz) {
      toast.error("Vui lòng chọn hoặc tạo bài thi trước");
      return;
    }
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể thêm câu hỏi!");
      return;
    }
    setEditingQuestion(null);
    setEditingQuestionIndex(null);
    setQuestionContent("");
    // Auto-detect question type from quiz type
    const defaultQType = (selectedQuiz.quiz_type || "multiple_choice") as "multiple_choice" | "fill_blank" | "essay" | "project";
    setQuestionType(defaultQType);
    setQuestionDifficulty("medium");
    setQuestionOptions(["", "", "", ""]);
    setCorrectAnswerIndex(0);
    setFillBlankCorrect([]);
    setQuestionExplanation("");
    setEssayMaxScore(10);
    setEssayGradingGuide("");
    setEssayRubric([]);
    setProjectDescription("");
    setProjectCriteria([]);
    setQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: QuizQuestionData, idx: number) => {
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa câu hỏi!");
      return;
    }
    setEditingQuestion(q);
    setEditingQuestionIndex(idx);
    setQuestionContent(q.content);
    const quizType = selectedQuiz?.quiz_type || "multiple_choice";
    let validQType = q.question_type || "multiple_choice";
    if (quizType === "essay") {
      validQType = "essay";
    } else if (quizType === "project") {
      validQType = "project";
    } else {
      if (validQType !== "multiple_choice" && validQType !== "fill_blank") {
        validQType = "multiple_choice";
      }
    }
    setQuestionType(validQType);
    const mappedDiff: "easy" | "medium" | "hard" = q.difficulty === "Dễ" ? "easy" : q.difficulty === "Khó" ? "hard" : (q.difficulty === "easy" || q.difficulty === "hard" ? q.difficulty : "medium");
    setQuestionDifficulty(mappedDiff);
    setQuestionExplanation(q.explanation || "");

    if (q.question_type === "multiple_choice") {
      setQuestionOptions(q.options || ["", "", "", ""]);
      let correctIdx = -1;
      if (q.correct_answer?.length === 1 && /^[A-Z]$/.test(q.correct_answer)) {
        correctIdx = q.correct_answer.charCodeAt(0) - 65;
      }
      if (correctIdx < 0 || correctIdx >= (q.options?.length ?? 0)) {
        correctIdx = (q.options || []).indexOf(q.correct_answer);
      }
      setCorrectAnswerIndex(correctIdx >= 0 ? correctIdx : 0);
    } else if (q.question_type === "essay") {
      setEssayMaxScore(q.max_score ?? 10);
      setEssayGradingGuide(q.grading_guide || "");
      setEssayRubric(q.rubric || []);
    } else if (q.question_type === "project") {
      setProjectDescription(q.project_description || "");
      setProjectCriteria(q.project_criteria || []);
    } else {
      try {
        const parsed = JSON.parse(q.correct_answer);
        setFillBlankCorrect(Array.isArray(parsed) ? parsed : [q.correct_answer]);
      } catch {
        setFillBlankCorrect(q.correct_answer ? [q.correct_answer] : []);
      }
    }
    setQuestionModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuiz?._id) return;
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa!");
      return;
    }

    if (!questionContent.trim()) {
      toast.error("Vui lòng điền nội dung câu hỏi / tiêu đề dự án");
      return;
    }

    let correct_ans = "";
    let opts: string[] = [];

    if (questionType === "multiple_choice") {
      const nonEmptyOptions = questionOptions.map((o) => o.trim()).filter(Boolean);
      if (nonEmptyOptions.length < 2) {
        toast.error("Vui lòng điền ít nhất 2 đáp án");
        return;
      }
      if (!questionOptions[correctAnswerIndex]?.trim()) {
        toast.error("Đáp án đúng được chọn không được để trống");
        return;
      }
      opts = questionOptions;
      correct_ans = String.fromCharCode(65 + correctAnswerIndex);
    } else if (questionType === "essay") {
      if (!essayMaxScore || essayMaxScore <= 0) {
        toast.error("Vui lòng nhập điểm tối đa hợp lệ");
        return;
      }
      correct_ans = "";
    } else if (questionType === "project") {
      correct_ans = "";
    } else {
      const blankCount = (questionContent.match(/\[\.\.\.\.*?\]/g) || []).length;
      const trimmedBlanks = fillBlankCorrect.map((a) => a.trim());
      const filledCount = trimmedBlanks.filter(Boolean).length;
      if (blankCount === 0) {
        toast.error("Câu hỏi điền từ phải có ít nhất một [...] đánh dấu vị trí điền");
        return;
      }
      if (filledCount < blankCount) {
        toast.error(`Vui lòng điền đủ ${blankCount} đáp án cho ${blankCount} vị trí [...]`);
        return;
      }
      correct_ans = JSON.stringify(trimmedBlanks.slice(0, blankCount));
    }

    try {
      const qPayload: QuizQuestionData = {
        question_type: questionType,
        content: questionContent.trim(),
        options: questionType === "multiple_choice" ? opts : [],
        correct_answer: correct_ans,
        explanation: (questionType !== "essay" && questionType !== "project") ? questionExplanation.trim() : "",
        difficulty: questionDifficulty,
        ...(questionType === "essay" ? {
          max_score: essayMaxScore,
          grading_guide: essayGradingGuide.trim(),
          rubric: essayRubric && essayRubric.length > 0 ? essayRubric : [
            {
              title: "Tiêu chí chấm điểm tổng quát",
              description: essayGradingGuide.trim() ? essayGradingGuide.replace(/<[^>]*>/g, '').trim() : "Đánh giá nội dung câu trả lời tự luận",
              max_score: essayMaxScore || 10,
              levels: [
                { label: "Xuất sắc", score: essayMaxScore || 10, description: "Trả lời đầy đủ và chính xác tất cả các ý." },
                { label: "Tốt", score: Math.round((essayMaxScore || 10) * 0.75 * 10) / 10, description: "Trả lời đúng phần lớn các ý chính." },
                { label: "Đạt", score: Math.round((essayMaxScore || 10) * 0.5 * 10) / 10, description: "Nêu được ý chính cơ bản." },
                { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
              ]
            }
          ],
        } : {}),
        ...(questionType === "project" ? {
          project_description: projectDescription.trim(),
          project_criteria: projectCriteria.filter((c) => c.trim().length > 0),
        } : {}),
      };

      const updatedQuestions = [...(selectedQuiz.questions || [])];

      if (editingQuestionIndex !== null) {
        updatedQuestions[editingQuestionIndex] = qPayload;
      } else {
        if (getRemainingQuestionSlots() <= 0) {
          toast.error(`Đề thi này đã đủ ${getQuestionLimit()} câu hỏi`);
          return;
        }
        updatedQuestions.push(qPayload);
      }

      if (updatedQuestions.length > getQuestionLimit()) {
        toast.error(`Đề thi chỉ được tối đa ${getQuestionLimit()} câu hỏi`);
        return;
      }
      if (hasDuplicateQuestion(updatedQuestions)) {
        toast.error("Câu hỏi bị trùng trong đề thi");
        return;
      }

      const updated = await quizService.updateQuiz(selectedQuiz._id, {
        questions: updatedQuestions,
      });

      setSelectedQuiz(updated);
      toast.success(editingQuestionIndex !== null ? "Cập nhật câu hỏi thành công!" : "Thêm câu hỏi thành công!");
      setQuestionModalOpen(false);
      refreshQuizzes();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi lưu câu hỏi");
    }
  };

  const handleOpenDeleteQuestion = (idx: number) => {
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể xóa câu hỏi!");
      return;
    }
    setQuestionIndexToDelete(idx);
    setDeleteQuestionOpen(true);
  };

  const handleDeleteQuestionConfirm = async () => {
    if (!selectedQuiz?._id || questionIndexToDelete === null) return;
    try {
      const updatedQuestions = (selectedQuiz.questions || []).filter((_, i) => i !== questionIndexToDelete);
      const updated = await quizService.updateQuiz(selectedQuiz._id, {
        questions: updatedQuestions,
      });
      setSelectedQuiz(updated);
      toast.success("Xóa câu hỏi thành công!");
      setDeleteQuestionOpen(false);
      refreshQuizzes();
    } catch (err: any) {
      toast.error("Lỗi khi xóa câu hỏi");
    }
  };

  // ==================== FILE IMPORT ====================

  const handleImportFile = async (file: File) => {
    if (!selectedQuiz?._id) throw new Error("Vui lòng chọn bài thi trước khi import");
    if (isQuizAddedToCourse(selectedQuiz)) {
      throw new Error("Đề thi đã được thêm vào khóa học, không thể nhập thêm câu hỏi!");
    }
    const result = await quizService.importFile(selectedQuiz._id, file);
    setSelectedQuiz(result.data);
    refreshQuizzes();
    return { added: result.added, skipped: result.skipped, message: result.message };
  };

  // ==================== IMPORT ACTIONS ====================

  const getQuestionLimit = () => selectedQuiz?.question_count || 0;
  const getCurrentQuestionCount = () => selectedQuiz?.questions?.length || 0;
  const getRemainingQuestionSlots = () => Math.max(getQuestionLimit() - getCurrentQuestionCount(), 0);
  const normalizeQuestionContent = (content = "") => content.trim().replace(/\s+/g, " ").toLowerCase();

  const hasDuplicateQuestion = (questions: QuizQuestionData[]) => {
    const seen = new Set<string>();
    for (const q of questions) {
      const key = normalizeQuestionContent(q.content);
      if (!key) continue;
      if (seen.has(key)) return true;
      seen.add(key);
    }
    return false;
  };

  const shuffleQuestions = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);

  const existingContentsSet = new Set(
    (selectedQuiz?.questions || []).map((q) => normalizeQuestionContent(q.content))
  );

  const currentQuizType = selectedQuiz?.quiz_type || "multiple_choice";

  const filteredBanks = banks.filter((b) => {
    if (!b.questionTypes || b.questionTypes.length === 0) return true;
    if (currentQuizType === "essay") {
      return b.questionTypes.includes("essay");
    } else if (currentQuizType === "project") {
      return b.questionTypes.includes("project");
    } else {
      return b.questionTypes.includes("multiple_choice") || b.questionTypes.includes("fill_blank");
    }
  });

  const availableBankQuestions = bankQuestions.filter((q) => {
    if (existingContentsSet.has(normalizeQuestionContent(q.content))) return false;
    if (currentQuizType === "essay") {
      if (q.question_type !== "essay") return false;
    } else if (currentQuizType === "project") {
      if (q.question_type !== "project") return false;
    } else {
      if (q.question_type !== "multiple_choice" && q.question_type !== "fill_blank") return false;
    }
    if (bankImportType !== "all" && q.question_type !== bankImportType) return false;
    return true;
  });

  const bankDifficultyCounts = {
    easy: availableBankQuestions.filter((q) => q.difficulty === "easy").length,
    medium: availableBankQuestions.filter((q) => q.difficulty === "medium").length,
    hard: availableBankQuestions.filter((q) => q.difficulty === "hard").length,
  };



  const handleImportQuestionsSubmit = async () => {
    if (!selectedQuiz?._id || !selectedBankId) {
      toast.error("Vui lòng chọn ngân hàng câu hỏi");
      return;
    }
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể nhập thêm câu hỏi!");
      return;
    }

    try {
      const requested = {
        easy: Number(bankEasyCount) || 0,
        medium: Number(bankMediumCount) || 0,
        hard: Number(bankHardCount) || 0,
      };
      const totalRequested = requested.easy + requested.medium + requested.hard;
      const remainingSlots = getRemainingQuestionSlots();

      if (totalRequested <= 0) {
        toast.error("Vui lòng nhập số câu muốn lấy từ ngân hàng");
        return;
      }
      if (totalRequested > remainingSlots) {
        toast.error(`Đề thi chỉ còn ${remainingSlots} chỗ trống`);
        return;
      }

      const availableEasy = availableBankQuestions.filter((q) => q.difficulty === "easy");
      const availableMedium = availableBankQuestions.filter((q) => q.difficulty === "medium");
      const availableHard = availableBankQuestions.filter((q) => q.difficulty === "hard");

      if (availableEasy.length < requested.easy) {
        toast.error(`Ngân hàng không đủ câu Dễ${bankImportType !== "all" ? ` (${bankImportType === "multiple_choice" ? "Trắc nghiệm" : "Điền khuyết"})` : ""} để lấy (chỉ có ${availableEasy.length})`);
        return;
      }
      if (availableMedium.length < requested.medium) {
        toast.error(`Ngân hàng không đủ câu Trung bình${bankImportType !== "all" ? ` (${bankImportType === "multiple_choice" ? "Trắc nghiệm" : "Điền khuyết"})` : ""} để lấy (chỉ có ${availableMedium.length})`);
        return;
      }
      if (availableHard.length < requested.hard) {
        toast.error(`Ngân hàng không đủ câu Khó${bankImportType !== "all" ? ` (${bankImportType === "multiple_choice" ? "Trắc nghiệm" : "Điền khuyết"})` : ""} để lấy (chỉ có ${availableHard.length})`);
        return;
      }

      // Random shuffle each difficulty pool then take needed count
      const pickedEasy = shuffleQuestions(availableEasy).slice(0, requested.easy);
      const pickedMedium = shuffleQuestions(availableMedium).slice(0, requested.medium);
      const pickedHard = shuffleQuestions(availableHard).slice(0, requested.hard);
      const allPicked = [...pickedEasy, ...pickedMedium, ...pickedHard];

      // Convert QuestionData → QuizQuestionData format
      const newQuestions: QuizQuestionData[] = allPicked.map((bq) => {
        const score = bq.max_score || 10;
        return {
          question_type: bq.question_type,
          content: bq.content,
          options: bq.options || [],
          correct_answer: bq.correct_answer || "",
          explanation: bq.explanation || "",
          difficulty: bq.difficulty || "medium",
          ...(bq.question_type === "essay" ? {
            max_score: score,
            grading_guide: bq.grading_guide || "",
            rubric: bq.rubric && bq.rubric.length > 0 ? bq.rubric : [
              {
                title: "Tiêu chí chấm điểm tổng quát",
                description: bq.grading_guide ? bq.grading_guide.replace(/<[^>]*>/g, '').trim() : "Đánh giá nội dung câu trả lời tự luận",
                max_score: score,
                levels: [
                  { label: "Xuất sắc", score: score, description: "Trả lời đầy đủ và chính xác tất cả các ý." },
                  { label: "Tốt", score: Math.round(score * 0.75 * 10) / 10, description: "Trả lời đúng phần lớn các ý chính." },
                  { label: "Đạt", score: Math.round(score * 0.5 * 10) / 10, description: "Nêu được ý chính cơ bản." },
                  { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
                ]
              }
            ]
          } : {}),
          ...(bq.question_type === "project" ? {
            project_description: bq.project_description || "",
            project_criteria: bq.project_criteria || []
          } : {})
        };
      });

      const updatedQuestions: QuizQuestionData[] = [...(selectedQuiz.questions || []), ...newQuestions];

      const updated = await quizService.updateQuiz(selectedQuiz._id, {
        questions: updatedQuestions,
      });

      setSelectedQuiz(updated);
      toast.success(`Đã thêm ngẫu nhiên ${totalRequested} câu hỏi từ ngân hàng!`);
      setImportModalOpen(false);
      setSelectedBankId("");
      setBankQuestions([]);
      setBankEasyCount(0);
      setBankMediumCount(0);
      setBankHardCount(0);
      setBankImportType("all");
      refreshQuizzes();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi nhập câu hỏi từ ngân hàng");
    }
  };

  // ==================== ESSAY QUIZ HELPERS ====================
  const [expandedQuestionIndices, setExpandedQuestionIndices] = useState<number[]>([0]);
  const [rubricTargetQIdx, setRubricTargetQIdx] = useState<number | null>(null);
  const [rubricImportModalOpen, setRubricImportModalOpen] = useState(false);

  const handleImportRubricFile = async (file: File) => {
    if (rubricTargetQIdx === null || !selectedQuiz) {
      throw new Error("Không xác định được câu hỏi cần nạp Rubric");
    }

    const res = await quizService.parseFile(file);
    const parsedQuestions = res.data || [];

    // Collect ALL criteria from ALL parsed blocks in the file
    let importedCriteria: RubricCriterion[] = [];
    for (const pq of parsedQuestions) {
      if (pq.rubric && pq.rubric.length > 0) {
        importedCriteria = [...importedCriteria, ...pq.rubric];
      }
    }

    if (importedCriteria.length === 0) {
      throw new Error("File không đúng định dạng Rubric. Vui lòng kiểm tra lại cấu trúc file (ví dụ: Tiêu chí 1: ...).");
    }

    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[rubricTargetQIdx] };

    // Append to existing rubric list without deduplicating
    const currentRubric = q.rubric || [];
    q.rubric = [...currentRubric, ...importedCriteria];
    q.max_score = q.rubric.reduce((acc, c) => acc + (c.max_score || 0), 0);
    questions[rubricTargetQIdx] = q;

    setSelectedQuiz({ ...selectedQuiz, questions });
    toast.success(`Đã nạp thêm ${importedCriteria.length} tiêu chí Rubric cho Câu ${rubricTargetQIdx + 1}!`);

    return {
      added: importedCriteria.length,
      skipped: 0,
      message: `Đã nạp thành công ${importedCriteria.length} tiêu chí Rubric cho Câu ${rubricTargetQIdx + 1}!`
    };
  };

  const handleAddDirectEssayQuestion = () => {
    if (!selectedQuiz) return;
    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể thêm câu hỏi!");
      return;
    }
    const questions = [...(selectedQuiz.questions || [])];
    const newIdx = questions.length;
    const newQuestion: QuizQuestionData = {
      question_type: "essay",
      content: `Câu hỏi tự luận ${newIdx + 1}: Trình bày khái niệm và giải thích...`,
      difficulty: "medium",
      correct_answer: "",
      max_score: 4.0,
      grading_guide: "• Ý 1: Giải thích rõ ràng bản chất.\n• Ý 2: Đưa ra ví dụ minh họa thực tế.",
      rubric: [
        {
          title: "Lý thuyết & Khái niệm",
          description: "Giải thích đầy đủ và chính xác.",
          max_score: 2.0,
          levels: [
            { label: "Xuất sắc", score: 2.0, description: "Giải thích đầy đủ, chính xác." },
            { label: "Tốt", score: 1.5, description: "Giải thích đúng nhưng còn thiếu ý nhỏ." },
            { label: "Đạt", score: 1.0, description: "Nêu được ý chính." },
            { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
          ]
        },
        {
          title: "Ví dụ minh họa",
          description: "Cung cấp ví dụ thực tế.",
          max_score: 2.0,
          levels: [
            { label: "Xuất sắc", score: 2.0, description: "Ví dụ chuẩn xác, rõ ràng." },
            { label: "Tốt", score: 1.5, description: "Ví dụ đúng nhưng đơn giản." },
            { label: "Đạt", score: 1.0, description: "Ví dụ chưa rõ ràng." },
            { label: "Chưa đạt", score: 0, description: "Không có ví dụ." },
          ]
        }
      ]
    };
    questions.push(newQuestion);
    setSelectedQuiz({ ...selectedQuiz, questions });
    setExpandedQuestionIndices([newIdx]);
    toast.success(`Đã thêm Câu ${newIdx + 1}!`);
  };

  const handleUpdateRubricCriterionTitle = (qIdx: number, cIdx: number, title: string) => {
    if (!selectedQuiz) return;
    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = [...(q.rubric || [])];
    rubric[cIdx] = { ...rubric[cIdx], title };
    q.rubric = rubric;
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleUpdateRubricCriterionScore = (qIdx: number, cIdx: number, score: number) => {
    if (!selectedQuiz) return;
    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = [...(q.rubric || [])];
    const oldScore = rubric[cIdx]?.max_score || 1;
    const newScore = score > 0 ? score : 1;
    rubric[cIdx] = {
      ...rubric[cIdx],
      max_score: newScore,
      levels: (rubric[cIdx]?.levels || []).map((lvl) => ({
        ...lvl,
        score: lvl.score > 0 ? (lvl.score / oldScore) * newScore : 0
      }))
    };
    q.rubric = rubric;
    q.max_score = rubric.reduce((acc, c) => acc + (c.max_score || 0), 0);
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleUpdateRubricLevelDesc = (qIdx: number, cIdx: number, levelIdx: number, text: string) => {
    if (!selectedQuiz) return;
    const defaultLabels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
    const defaultFactors = [1.0, 0.75, 0.5, 0];

    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = [...(q.rubric || [])];
    const criterion = { ...rubric[cIdx] };
    const maxScore = criterion.max_score || 1;

    const levels = [...(criterion.levels || [])];
    while (levels.length < 4) {
      const idx = levels.length;
      levels.push({
        label: defaultLabels[idx] || "",
        score: maxScore * (defaultFactors[idx] ?? 0),
        description: ""
      });
    }

    levels[levelIdx] = {
      ...levels[levelIdx],
      label: levels[levelIdx].label || defaultLabels[levelIdx] || "",
      score: levels[levelIdx].score ?? (maxScore * (defaultFactors[levelIdx] ?? 0)),
      description: text
    };
    criterion.levels = levels;
    rubric[cIdx] = criterion;
    q.rubric = rubric;
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleUpdateRubricLevelScore = (qIdx: number, cIdx: number, levelIdx: number, scoreVal: number) => {
    if (!selectedQuiz) return;
    const defaultLabels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
    const defaultFactors = [1.0, 0.75, 0.5, 0];

    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = [...(q.rubric || [])];
    const criterion = { ...rubric[cIdx] };
    const maxScore = criterion.max_score || 1;

    const levels = [...(criterion.levels || [])];
    while (levels.length < 4) {
      const idx = levels.length;
      levels.push({
        label: defaultLabels[idx] || "",
        score: maxScore * (defaultFactors[idx] ?? 0),
        description: ""
      });
    }

    let newScore = scoreVal;
    if (levelIdx === 0) {
      if (newScore > maxScore) newScore = maxScore;
      if (newScore < 0) newScore = 0;
    } else {
      const prevScore = levels[levelIdx - 1]?.score ?? maxScore;
      if (newScore > prevScore) newScore = prevScore;
      if (newScore < 0) newScore = 0;
    }

    levels[levelIdx] = {
      ...levels[levelIdx],
      score: newScore
    };
    criterion.levels = levels;
    rubric[cIdx] = criterion;
    q.rubric = rubric;
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleAddRubricCriterion = (qIdx: number) => {
    if (!selectedQuiz) return;
    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = [...(q.rubric || [])];
    const newC: RubricCriterion = {
      title: `Tiêu chí ${rubric.length + 1}`,
      description: "Mô tả tiêu chí đánh giá",
      max_score: 1.0,
      levels: [
        { label: "Xuất sắc", score: 1.0, description: "Giải thích đầy đủ, chính xác và có ví dụ." },
        { label: "Tốt", score: 0.75, description: "Giải thích đúng nhưng chưa sâu." },
        { label: "Đạt", score: 0.5, description: "Nêu được ý chính." },
        { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
      ]
    };
    rubric.push(newC);
    q.rubric = rubric;
    q.max_score = rubric.reduce((acc, c) => acc + (c.max_score || 0), 0);
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleDeleteRubricCriterion = (qIdx: number, cIdx: number) => {
    if (!selectedQuiz) return;
    const questions = [...(selectedQuiz.questions || [])];
    const q = { ...questions[qIdx] };
    const rubric = (q.rubric || []).filter((_, i) => i !== cIdx);
    q.rubric = rubric;
    q.max_score = rubric.reduce((acc, c) => acc + (c.max_score || 0), 0);
    questions[qIdx] = q;
    setSelectedQuiz({ ...selectedQuiz, questions });
  };

  const handleSaveAllEssayQuestions = async () => {
    if (!selectedQuiz?._id) return;

    if (isQuizAddedToCourse(selectedQuiz)) {
      toast.error("Đề thi đã được thêm vào khóa học, không thể chỉnh sửa!");
      return;
    }

    // Mandatory Rubric validation check for Essay questions
    const questions = selectedQuiz.questions || [];
    const totalScore = questions.reduce((acc, q) => {
      const qScore = (q.rubric || []).reduce((rAcc, c) => rAcc + (c.max_score || 0), 0) || (q.max_score ?? 4.0);
      return acc + qScore;
    }, 0);

    if (Math.abs(totalScore - 10.0) > 0.01) {
      toast.error(`Tổng điểm đề thi tự luận phải đúng chính xác 10.0 điểm! (Hiện tại: ${totalScore.toFixed(1)} điểm). Vui lòng điều chỉnh lại điểm các câu hỏi.`);
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (q.question_type === "essay" && (!q.rubric || q.rubric.length === 0)) {
        toast.error(`Câu ${i + 1} chưa có bảng Rubric chấm điểm! Tất cả câu hỏi tự luận bắt buộc phải có ít nhất 1 tiêu chí Rubric.`);
        setExpandedQuestionIndices((prev) => Array.from(new Set([...prev, i])));
        return;
      }
    }

    try {
      // 1. Save Quiz with all questions and rubrics
      const updated = await quizService.updateQuiz(selectedQuiz._id, {
        questions: selectedQuiz.questions
      });
      setSelectedQuiz(updated);

      // 2. Automatically sync to Question Bank
      try {
        const banksList = await questionBankService.getQuestionBanks();
        const bankTitle = `Ngân hàng: ${selectedQuiz.title}`;
        let targetBank = banksList.find((b) => b.title === bankTitle || b.title === selectedQuiz.title);

        if (!targetBank) {
          targetBank = await questionBankService.createQuestionBank({
            title: bankTitle,
            description: selectedQuiz.description || `Ngân hàng câu hỏi được tự động lưu từ đề thi ${selectedQuiz.title}`,
            course_id: typeof selectedQuiz.course_id === 'object' ? selectedQuiz.course_id?._id : selectedQuiz.course_id,
            status: true
          });
        }

        if (targetBank?._id) {
          const existingBankQuestions = await questionBankService.getQuestions(targetBank._id);
          const existingMap = new Map(existingBankQuestions.map((q) => [q.content.trim().toLowerCase(), q._id]));

          for (const q of (selectedQuiz.questions || [])) {
            const normalized = q.content.trim().toLowerCase();
            const payload: any = {
              bank_id: targetBank._id,
              question_type: q.question_type || "essay",
              content: q.content,
              options: q.options || [],
              correct_answer: q.correct_answer || "",
              explanation: q.explanation || "",
              difficulty: q.difficulty || "medium",
              max_score: q.max_score,
              grading_guide: q.grading_guide || "",
              rubric: q.rubric || [],
              project_description: q.project_description || "",
              project_criteria: q.project_criteria || [],
              status: true
            };

            if (existingMap.has(normalized)) {
              await questionBankService.updateQuestion(existingMap.get(normalized)!, payload);
            } else {
              await questionBankService.createQuestion(payload);
            }
          }
        }
      } catch (bankErr) {
        console.warn("Tự động đồng bộ ngân hàng câu hỏi thất bại:", bankErr);
      }

      toast.success("Đã hoàn tất! Toàn bộ câu hỏi & bảng Rubric đã được lưu vào Bài thi và Ngân hàng câu hỏi.");
    } catch (err: any) {
      toast.error(err?.message || "Lỗi lưu bài thi tự luận");
    }
  };

  // ==================== HELPERS FOR RENDER ====================


  const filteredQuizzes = quizzes.filter((q) => {
    const matchesSearch = q.title.toLowerCase().includes(searchQuiz.toLowerCase());
    const matchesStatus = statusFilter === "all" || q.status === statusFilter;
    const matchesType = typeFilter === "all" || (q.quiz_type || "multiple_choice") === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  useEffect(() => {
    setCurrentQuizPage(1);
  }, [searchQuiz, statusFilter, typeFilter]);

  const totalQuizPages = Math.ceil(filteredQuizzes.length / ITEMS_PER_PAGE);
  const startQuizIndex = (currentQuizPage - 1) * ITEMS_PER_PAGE;
  const paginatedQuizzes = filteredQuizzes.slice(
    startQuizIndex,
    startQuizIndex + ITEMS_PER_PAGE
  );

  const filteredQuestions = selectedQuiz
    ? (selectedQuiz.questions || []).filter((q) =>
      q.content.toLowerCase().includes(searchQuestion.toLowerCase())
    )
    : [];

  const difficultyLabels: Record<string, string> = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Header ── */}
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          {viewMode === "questions" && (
            <button
              onClick={handleBackToList}
              className="h-10 w-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 transition-all shrink-0 flex items-center justify-center cursor-pointer shadow-2xs"
              title="Quay lại danh sách"
            >
              <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {viewMode === "list" ? "Đề thi" : `Chi tiết đề thi: ${selectedQuiz?.title}`}
              </h1>
              {viewMode === "questions" && selectedQuiz && (() => {
                const b = getQuizTypeInfo(selectedQuiz.quiz_type);
                return (
                  <span className={`inline-flex items-center px-3 py-1 rounded-[7px] text-xs font-extrabold border ${b.bg} ${b.text} ${b.border}`}>
                    {b.label.toUpperCase()}
                  </span>
                );
              })()}
            </div>

            {viewMode === "questions" && selectedQuiz?.quiz_type === "project" ? (
              <div className="flex items-center gap-2 mt-2 flex-wrap text-xs text-slate-600 font-medium">
                <span className="px-2.5 py-0.5 rounded-[7px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                  {selectedQuiz.language || "JavaScript (Node.js)"}
                </span>
                <span className="px-2.5 py-0.5 rounded-[7px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                  Độ khó: {(() => {
                    const d = (selectedQuiz.difficulty || "").toLowerCase();
                    if (d === "easy" || d === "dễ") return "Dễ";
                    if (d === "hard" || d === "khó") return "Khó";
                    return "Trung bình";
                  })()}
                </span>
                <span className="px-2.5 py-0.5 rounded-[7px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                  Thời gian: {selectedQuiz.duration !== undefined ? selectedQuiz.duration : 15} {selectedQuiz.duration_unit && selectedQuiz.duration_unit !== "Giờ" ? selectedQuiz.duration_unit : "phút"}
                </span>
                <span className="px-2.5 py-0.5 rounded-[7px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                  Điểm tối đa: {selectedQuiz.max_score !== undefined ? selectedQuiz.max_score : 100} điểm
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-1 font-medium">
                {viewMode === "list"
                  ? "Thiết kế bài kiểm tra trắc nghiệm/tự luận/project, cài đặt thời gian và gắn trực tiếp vào khóa học."
                  : `Quản lý danh sách câu hỏi / tiêu chí của đề thi này.`}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {viewMode === "list" ? (
            canAdd && (
              <button
                onClick={handleOpenCreateQuiz}
                className="bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="h-4 w-4" /> Thêm đề thi
              </button>
            )
          ) : isQuizAddedToCourse(selectedQuiz) ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
                🔒 Đề thi đã thêm vào khóa học (Chỉ xem)
              </span>
            </div>
          ) : selectedQuiz?.quiz_type === "project" ? (
            <>
              {canEdit && (() => {
                const q0 = selectedQuiz.questions && selectedQuiz.questions.length > 0 ? selectedQuiz.questions[0] : null;
                const isConfigured = !!(
                  q0 &&
                  (q0.content ||
                    q0.project_description ||
                    (q0.requirements && q0.requirements.length > 0) ||
                    (q0.test_cases && q0.test_cases.length > 0))
                );
                return (
                  <button
                    onClick={() => handleOpenEditProjectQuiz(selectedQuiz)}
                    className="bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {isConfigured ? (
                      <>
                        <Edit2 className="h-4 w-4" /> Sửa bài tập
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" /> Tạo bài tập
                      </>
                    )}
                  </button>
                );
              })()}
              {canDelete && (
                <button
                  onClick={() => handleOpenDeleteQuiz(selectedQuiz)}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer border border-rose-200"
                >
                  <Trash2 className="h-4 w-4" /> Xóa
                </button>
              )}
            </>
          ) : (
            <>
              {canAdd && (
                <button
                  onClick={handleOpenCreateQuestion}
                  className="bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="h-4 w-4" /> Thêm câu hỏi
                </button>
              )}
              {canAdd && (
                <button
                  onClick={() => setFileImportModalOpen(true)}
                  className="bg-white hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-200 shadow-2xs"
                >
                  <FileText className="h-3.5 w-3.5" /> Import từ file
                </button>
              )}
              {canAdd && (
                <button
                  onClick={() => setImportModalOpen(true)}
                  className="bg-white hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-200 shadow-2xs"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Lấy từ Ngân hàng đề
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Table Layout Section ── */}
      {viewMode === "list" ? (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900">Bài thi</h3>
              <p className="text-xs text-slate-400 mt-1 font-semibold">Bấm vào một dòng bài thi để xem chi tiết câu hỏi, đáp án và đáp án đúng.</p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm bài thi..."
                  value={searchQuiz}
                  onChange={(e) => setSearchQuiz(e.target.value)}
                  className="w-full bg-slate-50/70 border border-slate-200/80 rounded-[7px] pl-9 pr-3.5 py-1.5 text-xs focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
                />
              </div>
              <div className="relative shrink-0">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="appearance-none text-xs font-semibold bg-white border border-slate-200 rounded-[7px] pl-3 pr-8 py-2 text-slate-700 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 cursor-pointer transition-all"
                >
                  <option value="all">Tất cả loại đề</option>
                  <option value="multiple_choice">Trắc nghiệm</option>
                  <option value="essay">Tự luận</option>
                  <option value="project">Project</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              </div>

              <div className="relative shrink-0">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | "open" | "closed")}
                  className="appearance-none text-xs font-semibold bg-white border border-slate-200 rounded-[7px] pl-3 pr-8 py-2 text-slate-700 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 cursor-pointer transition-all"
                >
                  <option value="all">Mọi trạng thái</option>
                  <option value="open">Đang mở</option>
                  <option value="closed">Đã khóa</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-extrabold w-14 text-center">STT</th>
                  <th className="py-3.5 px-4 font-extrabold">BÀI THI</th>
                  <th className="py-3.5 px-4 font-extrabold w-44 text-center">KHÓA HỌC</th>
                  <th className="py-3.5 px-4 font-extrabold w-36 text-center">LOẠI ĐỀ THI</th>
                  <th className="py-3.5 px-4 font-extrabold w-36 text-center">CẤU HÌNH</th>
                  <th className="py-3.5 px-4 font-extrabold w-36 text-center">TRẠNG THÁI</th>
                  {(canEdit || canDelete) && (
                    <th className="py-3.5 px-4 font-extrabold w-32 text-center">THAO TÁC</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 font-medium">
                {loadingQuizzes ? (
                  <tr>
                    <td colSpan={(canEdit || canDelete) ? 7 : 6} className="py-12 text-center text-slate-400">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-[#0056D2]" />
                      Đang tải danh sách bài thi...
                    </td>
                  </tr>
                ) : filteredQuizzes.length === 0 ? (
                  <tr>
                    <td colSpan={(canEdit || canDelete) ? 7 : 6} className="py-12 text-center text-slate-400 font-medium bg-slate-50/30">
                      Không tìm thấy bài thi nào. Bấm nút Thêm đề thi để bắt đầu!
                    </td>
                  </tr>
                ) : (
                  paginatedQuizzes.map((quiz, idx) => {
                    const qTypeBadge = getQuizTypeInfo(quiz.quiz_type);
                    const linkedCourseTitle = (() => {
                      if (quiz.course_id && typeof quiz.course_id === "object" && quiz.course_id.title) {
                        return quiz.course_id.title;
                      }
                      const cid = typeof quiz.course_id === "string" ? quiz.course_id : (quiz.course_id as any)?._id;
                      if (cid) {
                        const matched = coursesList.find((c) => ((c as any)._id || c.id) === cid);
                        if (matched) return matched.title;
                      }
                      return null;
                    })();

                    return (
                      <tr
                        key={quiz._id}
                        onClick={() => handleSelectQuiz(quiz)}
                        className="hover:bg-slate-50/60 transition-colors cursor-pointer group border-b border-slate-100"
                      >
                        <td className="py-4 px-4 text-center font-bold text-slate-500">{startQuizIndex + idx + 1}</td>
                        <td className="py-4 px-4">
                          <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#0056D2] transition-colors leading-snug">
                            {quiz.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5 font-medium line-clamp-1">
                            {quiz.description || "Chưa có mô tả"}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-center">
                          {isQuizAddedToCourse(quiz) ? (
                            <div className="flex flex-col items-center gap-0.5">
                              <span
                                className="inline-block px-2.5 py-1 rounded-[7px] text-xs font-bold border bg-amber-50 text-amber-700 border-amber-200 whitespace-nowrap"
                                title={linkedCourseTitle ? `Khóa học: ${linkedCourseTitle}` : "Đề thi đã được gắn vào khóa học - Không thể sửa"}
                              >
                                Đã gắn
                              </span>
                              {linkedCourseTitle && (
                                <span className="text-[10px] text-slate-500 font-medium max-w-[150px] truncate" title={linkedCourseTitle}>
                                  {linkedCourseTitle}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-block px-2.5 py-1 rounded-[7px] text-xs font-medium border bg-slate-50 text-slate-400 border-slate-200 whitespace-nowrap">
                              Chưa gắn
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className={`inline-block px-3 py-1 rounded-[7px] text-xs font-bold border ${qTypeBadge.bg} ${qTypeBadge.text} ${qTypeBadge.border}`}>
                            {qTypeBadge.label}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center text-slate-700 leading-relaxed font-bold text-xs">
                          <div>{quiz.questions?.length || 0} câu hỏi</div>
                          <div className="text-[11px] text-slate-400 font-medium">{quiz.duration} phút</div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className={`inline-block px-3 py-1 rounded-[7px] text-xs font-bold border ${quiz.status === "open"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}>
                            {quiz.status === "open" ? "Đang mở" : "Đã khóa"}
                          </span>
                        </td>
                        {(canEdit || canDelete) && (
                          <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-2">
                              {canEdit && (
                                isQuizAddedToCourse(quiz) ? (
                                  <button
                                    type="button"
                                    disabled
                                    title="Đề thi đã được thêm vào khóa học, không thể chỉnh sửa"
                                    className="px-3 py-1 bg-slate-100 text-slate-400 border border-slate-200 text-xs font-bold rounded-[7px] cursor-not-allowed"
                                  >
                                    Sửa
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditQuiz(quiz)}
                                    className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                                  >
                                    Sửa
                                  </button>
                                )
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenDeleteQuiz(quiz)}
                                  className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom Total Count & Pagination for Quizzes */}
          {filteredQuizzes.length > 0 && (
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
              <span>
                Hiển thị {startQuizIndex + 1} - {Math.min(startQuizIndex + ITEMS_PER_PAGE, filteredQuizzes.length)} / <strong className="text-slate-900 font-extrabold">{filteredQuizzes.length}</strong> bài thi
              </span>
              {totalQuizPages > 1 && (
                <div className="flex items-center gap-1">
                  {/* First page << */}
                  <button
                    type="button"
                    onClick={() => setCurrentQuizPage(1)}
                    disabled={currentQuizPage === 1}
                    title="Trang đầu"
                    className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <ChevronsLeft className="h-3.5 w-3.5" />
                  </button>

                  {/* Previous page < */}
                  <button
                    type="button"
                    onClick={() => setCurrentQuizPage((p) => Math.max(1, p - 1))}
                    disabled={currentQuizPage === 1}
                    title="Trang trước"
                    className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>

                  {/* Page numbers with intelligent ellipsis */}
                  {(() => {
                    let pageNumbers: (number | string)[] = [];
                    if (totalQuizPages <= 5) {
                      pageNumbers = Array.from({ length: totalQuizPages }, (_, i) => i + 1);
                    } else if (currentQuizPage <= 3) {
                      pageNumbers = [1, 2, 3, 4, "...", totalQuizPages];
                    } else if (currentQuizPage >= totalQuizPages - 2) {
                      pageNumbers = [1, "...", totalQuizPages - 3, totalQuizPages - 2, totalQuizPages - 1, totalQuizPages];
                    } else {
                      pageNumbers = [1, "...", currentQuizPage - 1, currentQuizPage, currentQuizPage + 1, "...", totalQuizPages];
                    }

                    return pageNumbers.map((item, idx) => {
                      if (item === "...") {
                        return (
                          <span key={`dots-${idx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
                            ...
                          </span>
                        );
                      }
                      const pageNum = item as number;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentQuizPage(pageNum)}
                          className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${
                            currentQuizPage === pageNum
                              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs font-bold"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    });
                  })()}

                  {/* Next page > */}
                  <button
                    type="button"
                    onClick={() => setCurrentQuizPage((p) => Math.min(totalQuizPages, p + 1))}
                    disabled={currentQuizPage === totalQuizPages}
                    title="Trang sau"
                    className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>

                  {/* Last page >> */}
                  <button
                    type="button"
                    onClick={() => setCurrentQuizPage(totalQuizPages)}
                    disabled={currentQuizPage === totalQuizPages}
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
      ) : (
        <div className="space-y-5">
          {selectedQuiz && isQuizAddedToCourse(selectedQuiz) && (
            <div className="bg-amber-50 border border-amber-200 rounded-[7px] p-4 flex items-start gap-3 text-amber-900 shadow-2xs">
              <div className="p-1 bg-amber-100 rounded-md text-amber-700 shrink-0 mt-0.5">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">Đề thi đã được thêm vào khóa học</h4>
                <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  Đề thi này đã được thêm vào khóa học{selectedQuiz.course_id && typeof selectedQuiz.course_id === 'object' ? ` "${selectedQuiz.course_id.title}"` : (selectedQuiz as any).linked_course_title ? ` "${(selectedQuiz as any).linked_course_title}"` : ""}. Toàn bộ chức năng chỉnh sửa nội dung, câu hỏi và cấu hình đề thi đã bị khóa để đảm bảo tính toàn vẹn của khóa học.
                </p>
              </div>
            </div>
          )}
          {selectedQuiz ? (
            selectedQuiz.quiz_type === "project" ? (
              <ProjectQuizDetailView
                quiz={selectedQuiz}
                onEdit={handleOpenEditProjectQuiz}
                onBack={handleBackToList}
              />
            ) : selectedQuiz.quiz_type === "essay" ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* LEFT COLUMN (8 cols): Question List & Rubric Builder */}
                  <div className="lg:col-span-8 space-y-6">
                    {/* Left Column Header Card */}
                    <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-black text-slate-900">Nội dung câu hỏi</h2>
                        <p className="text-xs text-slate-500 mt-1 font-medium">
                          Thêm và chỉnh sửa các câu hỏi tự luận. Mỗi câu hỏi có thể có rubric chấm điểm riêng.
                        </p>
                      </div>
                      {!isQuizAddedToCourse(selectedQuiz) && (
                        <Button
                          onClick={handleAddDirectEssayQuestion}
                          className="bg-blue-50 hover:bg-blue-100 text-[#0056D2] font-bold border border-blue-200 rounded-[7px] text-xs h-9.5 shrink-0 px-4 cursor-pointer"
                        >
                          + Thêm câu hỏi
                        </Button>
                      )}
                    </div>

                    {/* Questions Accordion List */}
                    {selectedQuiz.questions?.length === 0 ? (
                      <div className="bg-white border border-slate-200/80 rounded-[7px] p-12 text-center text-slate-400 space-y-3 shadow-xs">
                        <p className="font-semibold text-sm text-slate-600">Chưa có câu hỏi tự luận nào</p>
                        <p className="text-xs">Bấm "+ Thêm câu hỏi" để soạn đề thi tự luận đầu tiên kèm bảng Rubric chấm điểm!</p>
                        <Button onClick={handleAddDirectEssayQuestion} className="bg-[#0056D2] text-white font-bold rounded-[7px] text-xs h-9 cursor-pointer">
                          + Thêm câu hỏi ngay
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {selectedQuiz.questions?.map((q, qIdx) => {
                          const isExpanded = expandedQuestionIndices.includes(qIdx);
                          const totalRubricScore = (q.rubric || []).reduce((acc, c) => acc + (c.max_score || 0), 0) || (q.max_score ?? 4.0);
                          const qDiff = q.difficulty === "easy" || q.difficulty === "Dễ" ? "easy" : (q.difficulty === "hard" || q.difficulty === "Khó" ? "hard" : "medium");

                          return (
                            <div
                              key={qIdx}
                              id={`essay-question-${qIdx}`}
                              className="bg-white border border-slate-200/90 rounded-[7px] overflow-hidden shadow-xs transition-all"
                            >
                              {/* Card Header (Accordion Control) */}
                              <div
                                onClick={() => {
                                  setExpandedQuestionIndices((prev) =>
                                    prev.includes(qIdx) ? prev.filter((i) => i !== qIdx) : [...prev, qIdx]
                                  );
                                }}
                                className={`p-4 flex items-center justify-between cursor-pointer border-b transition-colors select-none ${isExpanded ? "bg-blue-50/30 border-blue-100" : "bg-white border-slate-150 hover:bg-slate-50/70"
                                  }`}
                              >
                                <div className="flex items-center gap-3">
                                  <GripVertical className="h-4 w-4 text-slate-300" />
                                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900">Câu {qIdx + 1}</h3>
                                  <span
                                    className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold border ${qDiff === "easy"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : qDiff === "hard"
                                          ? "bg-rose-50 text-rose-700 border-rose-200"
                                          : "bg-amber-50 text-amber-700 border-amber-200"
                                      }`}
                                  >
                                    {qDiff === "easy" ? "Dễ" : qDiff === "hard" ? "Khó" : "Trung bình"}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedQuestionIndices((prev) =>
                                        prev.includes(qIdx) ? prev.filter((i) => i !== qIdx) : [...prev, qIdx]
                                      );
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                                  >
                                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                  </button>
                                  {!isQuizAddedToCourse(selectedQuiz) && (
                                    <Button
                                      variant="ghost"
                                      onClick={() => handleOpenDeleteQuestion(qIdx)}
                                      className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 rounded-[7px] cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {/* Card Body (When Expanded) */}
                              {isExpanded && (
                                <div className="divide-y divide-slate-150 bg-white">
                                  {/* RED BOX 1: Content & Sample Answer */}
                                  <div className="p-6 space-y-5">
                                    {/* Field 1: Nội dung câu hỏi + Chọn độ khó */}
                                    <div className="space-y-2">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <label className="text-xs font-bold text-slate-900 flex items-center gap-1">
                                          Nội dung câu hỏi <span className="text-rose-500 font-bold">*</span>
                                        </label>
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-bold text-slate-600">Độ khó:</span>
                                          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-[7px] border border-slate-200">
                                            {[
                                              { value: "easy", label: "Dễ", activeCls: "bg-emerald-600 text-white font-bold shadow-2xs" },
                                              { value: "medium", label: "Trung bình", activeCls: "bg-amber-500 text-white font-bold shadow-2xs" },
                                              { value: "hard", label: "Khó", activeCls: "bg-rose-600 text-white font-bold shadow-2xs" },
                                            ].map((lvl) => {
                                              const isCurrent = qDiff === lvl.value;
                                              return (
                                                <button
                                                  key={lvl.value}
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...(selectedQuiz.questions || [])];
                                                    updated[qIdx] = { ...updated[qIdx], difficulty: lvl.value as any };
                                                    setSelectedQuiz({ ...selectedQuiz, questions: updated });
                                                  }}
                                                  className={`px-2.5 py-1 text-xs rounded-[5px] transition-all cursor-pointer ${
                                                    isCurrent ? lvl.activeCls : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                                                  }`}
                                                >
                                                  {lvl.label}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      </div>
                                      <textarea
                                        value={q.content.replace(/<[^>]*>/g, "")}
                                        onChange={(e) => {
                                          const updated = [...(selectedQuiz.questions || [])];
                                          updated[qIdx] = { ...updated[qIdx], content: e.target.value };
                                          setSelectedQuiz({ ...selectedQuiz, questions: updated });
                                        }}
                                        placeholder="Nhập nội dung câu hỏi tự luận..."
                                        className="w-full text-xs font-medium rounded-[7px] p-3 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 outline-none h-28 bg-white resize-y transition-all placeholder:text-slate-400 whitespace-pre-wrap leading-relaxed"
                                      />
                                    </div>

                                    {/* Field 2: Đáp án tham khảo / Hướng dẫn chấm */}
                                    <div className="space-y-2">
                                      <label className="text-xs font-bold text-slate-900 flex items-center gap-1">
                                        Đáp án tham khảo / Hướng dẫn chấm <span className="text-slate-400 font-normal text-xs lowercase">(không bắt buộc)</span>
                                      </label>
                                      <textarea
                                        value={(q.grading_guide || "").replace(/<[^>]*>/g, "")}
                                        onChange={(e) => {
                                          const updated = [...(selectedQuiz.questions || [])];
                                          updated[qIdx] = { ...updated[qIdx], grading_guide: e.target.value };
                                          setSelectedQuiz({ ...selectedQuiz, questions: updated });
                                        }}
                                        placeholder="Nhập hướng dẫn chấm chi tiết hoặc các ý chính học viên cần trả lời..."
                                        className="w-full text-xs font-medium rounded-[7px] p-3 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 outline-none h-28 bg-white resize-y transition-all placeholder:text-slate-400 whitespace-pre-wrap leading-relaxed"
                                      />
                                    </div>
                                  </div>

                                  {/* RED BOX 2: Rubric Table Builder */}
                                  <div className="p-6 space-y-4 bg-slate-50/30">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                      <div className="flex items-center gap-2">
                                        <ChevronDown className="h-4 w-4 text-slate-500" />
                                        <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                                          Rubric chấm điểm cho Câu {qIdx + 1}
                                        </h4>
                                        <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-[7px] font-extrabold text-xs">
                                          Tổng {totalRubricScore.toFixed(1)} điểm
                                        </span>
                                      </div>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                          setRubricTargetQIdx(qIdx);
                                          setRubricImportModalOpen(true);
                                        }}
                                        className="h-8 text-xs font-bold text-[#0056D2] border-blue-200 bg-blue-50/60 hover:bg-blue-100 rounded-[7px] cursor-pointer"
                                      >
                                        <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5 text-[#0056D2]" /> Import Rubric từ file
                                      </Button>
                                    </div>

                                    {/* Rubric Table */}
                                    <div className="overflow-x-auto border border-slate-200/90 rounded-[7px] bg-white shadow-2xs">
                                      <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                                            <th className="py-3 px-3.5 min-w-[180px] w-52">Tiêu chí đánh giá</th>
                                            <th className="py-3 px-2 w-24 text-center">Trọng số (điểm)</th>
                                            <th className="py-3 px-3 text-center border-l border-slate-200" colSpan={4}>
                                              Mức độ & mô tả
                                            </th>
                                            <th className="py-3 px-2 w-12 text-center border-l border-slate-200 text-slate-500 font-semibold">Xóa</th>
                                          </tr>
                                          <tr className="bg-slate-100/60 border-b border-slate-200 text-[11px] font-extrabold text-center">
                                            <th colSpan={2}></th>
                                            <th className="py-2 px-3 border-l border-slate-200 w-1/4 text-emerald-700 bg-emerald-50/40">Xuất sắc</th>
                                            <th className="py-2 px-3 border-l border-slate-200 w-1/4 text-blue-700 bg-blue-50/40">Tốt</th>
                                            <th className="py-2 px-3 border-l border-slate-200 w-1/4 text-amber-700 bg-amber-50/40">Đạt</th>
                                            <th className="py-2 px-3 border-l border-slate-200 w-1/4 text-rose-700 bg-rose-50/40">Chưa đạt</th>
                                            <th className="border-l border-slate-200 bg-slate-100/40"></th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-150 text-xs">
                                          {(q.rubric || []).length === 0 ? (
                                            <tr>
                                              <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                                                Chưa có tiêu chí rubric nào. Bấm "Import Rubric từ file" hoặc "+ Thêm tiêu chí rubric" bên dưới!
                                              </td>
                                            </tr>
                                          ) : (
                                            q.rubric?.map((criterion, cIdx) => (
                                              <tr key={cIdx} className="hover:bg-slate-50/30 transition-colors">
                                                <td className="p-2.5 align-top min-w-[180px] w-52">
                                                  <textarea
                                                    value={criterion.title}
                                                    onChange={(e) => handleUpdateRubricCriterionTitle(qIdx, cIdx, e.target.value)}
                                                    placeholder="Nhập tiêu chí đánh giá..."
                                                    className="font-extrabold text-slate-900 w-full outline-none border border-transparent hover:border-slate-200 focus:border-[#0056D2] focus:bg-white bg-transparent text-xs p-1.5 rounded-[7px] transition-all placeholder:text-slate-300 resize-none min-h-[60px] leading-relaxed whitespace-pre-wrap scrollbar-none [&::-webkit-scrollbar]:hidden overflow-hidden hover:overflow-y-auto"
                                                  />
                                                </td>
                                                <td className="p-3 align-top text-center w-24">
                                                  <input
                                                    type="number"
                                                    step={0.25}
                                                    min={0.1}
                                                    value={criterion.max_score}
                                                    onChange={(e) => handleUpdateRubricCriterionScore(qIdx, cIdx, Number(e.target.value))}
                                                    className="w-14 text-center font-extrabold border border-transparent hover:border-slate-300 focus:border-[#0056D2] focus:bg-white bg-transparent rounded-[7px] p-1.5 text-xs text-slate-900 outline-none transition-all cursor-pointer"
                                                  />
                                                </td>
                                                {[1.0, 0.75, 0.5, 0].map((factor, fIdx) => {
                                                  const level = criterion.levels?.[fIdx] || {
                                                    label: fIdx === 0 ? "Xuất sắc" : fIdx === 1 ? "Tốt" : fIdx === 2 ? "Đạt" : "Chưa đạt",
                                                    score: criterion.max_score * factor,
                                                    description: ""
                                                  };
                                                  const scoreVal = level.score ?? (criterion.max_score * factor);
                                                  const scoreColor = fIdx === 0 ? "text-emerald-700 font-extrabold" : fIdx === 1 ? "text-emerald-600 font-bold" : fIdx === 2 ? "text-blue-600 font-bold" : "text-rose-600 font-bold";

                                                  return (
                                                    <td key={fIdx} className="p-2.5 align-top border-l border-slate-200/80 w-1/4">
                                                      <textarea
                                                        value={level.description}
                                                        onChange={(e) => handleUpdateRubricLevelDesc(qIdx, cIdx, fIdx, e.target.value)}
                                                        placeholder="Mô tả mức độ..."
                                                        className="w-full text-[11px] text-slate-700 outline-none min-h-[65px] resize-none bg-transparent border border-transparent hover:border-slate-200 focus:border-[#0056D2] focus:bg-white rounded-[7px] p-1.5 leading-relaxed font-medium transition-all placeholder:text-slate-300 scrollbar-none [&::-webkit-scrollbar]:hidden overflow-hidden hover:overflow-y-auto"
                                                      />
                                                      <div className="flex items-center justify-start gap-1 mt-1 px-1">
                                                        <input
                                                          type="number"
                                                          step="0.1"
                                                          min={0}
                                                          max={criterion.max_score}
                                                          value={scoreVal}
                                                          onChange={(e) => handleUpdateRubricLevelScore(qIdx, cIdx, fIdx, Number(e.target.value))}
                                                          className={`w-12 text-left bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0056D2] focus:bg-white rounded-[7px] p-0.5 text-xs outline-none transition-all ${scoreColor}`}
                                                        />
                                                        <span className="text-[10px] text-slate-400 font-medium">điểm</span>
                                                      </div>
                                                    </td>
                                                  );
                                                })}
                                                <td className="p-2.5 align-middle text-center w-12 border-l border-slate-200/80 bg-slate-50/20">
                                                  <button
                                                    type="button"
                                                    onClick={() => handleDeleteRubricCriterion(qIdx, cIdx)}
                                                    className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1.5 rounded-[7px] cursor-pointer transition-colors"
                                                    title="Xóa tiêu chí này"
                                                  >
                                                    <Trash2 className="h-4 w-4 mx-auto" />
                                                  </button>
                                                </td>
                                              </tr>
                                            ))
                                          )}
                                        </tbody>
                                      </table>
                                      <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          onClick={() => handleAddRubricCriterion(qIdx)}
                                          className="text-xs font-bold text-[#0056D2] hover:bg-blue-50 rounded-[7px] cursor-pointer"
                                        >
                                          + Thêm tiêu chí rubric
                                        </Button>
                                        <span className="font-extrabold text-xs text-indigo-700">
                                          Tổng điểm câu {qIdx + 1}: <span className="text-indigo-900 font-black">{totalRubricScore.toFixed(1)}</span>
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                  </div>

                  {/* RIGHT SIDEBAR (4 cols): Quiz Info, Structure */}
                  <div className="lg:col-span-4 space-y-6">
                    {/* Card 1: Thông tin đề thi */}
                    <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-4">
                      <div className="border-b border-slate-100 pb-3">
                        <h3 className="font-extrabold text-sm text-slate-900">Thông tin đề thi</h3>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-slate-400 uppercase">Tên đề thi</div>
                        <div className="text-sm font-extrabold text-slate-900 leading-snug">{selectedQuiz.title}</div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-slate-400 uppercase">Mô tả</div>
                        <p className="text-xs text-slate-600 leading-relaxed font-medium">
                          {selectedQuiz.description || "Chưa có mô tả"}
                        </p>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs font-semibold text-slate-700">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Loại đề thi</span>
                          <span className="font-extrabold text-slate-900">Tự luận</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Thời gian làm bài</span>
                          <span className="font-bold text-slate-900">{selectedQuiz.duration} phút</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Tổng điểm</span>
                          {(() => {
                            const currentTotal = selectedQuiz.questions?.reduce((acc, q) => {
                              const qScore = (q.rubric || []).reduce((rAcc, c) => rAcc + (c.max_score || 0), 0) || (q.max_score ?? 4.0);
                              return acc + qScore;
                            }, 0) || 0;
                            const isInvalid = Math.abs(currentTotal - 10.0) > 0.01;
                            return (
                              <span className={`font-extrabold ${isInvalid ? "text-rose-600 font-black" : "text-[#0056D2]"}`}>
                                {currentTotal.toFixed(1)} / 10.0 điểm
                              </span>
                            );
                          })()}
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Số câu hỏi</span>
                          <span className="font-bold text-slate-900">{selectedQuiz.questions?.length || 0} câu</span>
                        </div>

                      </div>
                    </div>

                    {/* Card 2: Cấu trúc đề thi */}
                    <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-4">
                      <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-3">
                        Cấu trúc đề thi
                      </h3>

                      <div className="space-y-2">
                        {selectedQuiz.questions?.map((q, idx) => {
                          const qScore = (q.rubric || []).reduce((rAcc, c) => rAcc + (c.max_score || 0), 0) || (q.max_score ?? 4.0);
                          return (
                            <div
                              key={idx}
                              onClick={() => {
                                if (!expandedQuestionIndices.includes(idx)) {
                                  setExpandedQuestionIndices((prev) => [...prev, idx]);
                                }
                                setTimeout(() => {
                                  const el = document.getElementById(`essay-question-${idx}`);
                                  if (el) {
                                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }
                                }, 100);
                              }}
                              className="flex items-start justify-between gap-2 text-xs p-2 rounded-[7px] hover:bg-blue-50/70 border border-transparent hover:border-blue-100 cursor-pointer transition-all group"
                            >
                              <div className="space-y-0.5 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors">Câu {idx + 1}</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                                    (q.difficulty === "easy" || q.difficulty === "Dễ")
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : (q.difficulty === "hard" || q.difficulty === "Khó")
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}>
                                    {(q.difficulty === "easy" || q.difficulty === "Dễ") ? "Dễ" : (q.difficulty === "hard" || q.difficulty === "Khó") ? "Khó" : "Trung bình"}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 line-clamp-1 font-medium whitespace-pre-wrap">
                                  {(q.content || q.question || "Chưa có nội dung")
                                    .replace(/data-start="[^"]*"/g, "")
                                    .replace(/data-end="[^"]*"/g, "")
                                    .replace(/<[^>]*>/g, " ")
                                    .replace(/\s+/g, " ")
                                    .trim()}
                                </p>
                              </div>
                              <span className="font-bold text-[#0056D2] text-[11px] bg-blue-50 px-2 py-0.5 rounded-full shrink-0">
                                {qScore.toFixed(1)} điểm
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-black">
                        <span className="text-slate-900">Tổng điểm</span>
                        {(() => {
                          const currentTotal = selectedQuiz.questions?.reduce((acc, q) => {
                            const qScore = (q.rubric || []).reduce((rAcc, c) => rAcc + (c.max_score || 0), 0) || (q.max_score ?? 4.0);
                            return acc + qScore;
                          }, 0) || 0;
                          const isInvalid = Math.abs(currentTotal - 10.0) > 0.01;
                          return (
                            <span className={`text-sm ${isInvalid ? "text-rose-600 font-black" : "text-[#0056D2]"}`}>
                              {currentTotal.toFixed(1)} / 10.0 điểm
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Sticky Action Bar */}
                <div className="bg-white border-t border-slate-200 p-4 rounded-2xl flex items-center justify-between shadow-md">
                  <Button variant="outline" onClick={handleBackToList} className="rounded-xl text-xs h-10 font-bold border-slate-300 cursor-pointer">
                    Quay lại
                  </Button>
                  <div className="flex items-center gap-3">
                    {isQuizAddedToCourse(selectedQuiz) ? (
                      <Button disabled className="bg-slate-200 text-slate-500 rounded-xl text-xs h-10 font-bold px-5 cursor-not-allowed">
                        Đã khóa chỉnh sửa
                      </Button>
                    ) : (
                      <Button onClick={handleSaveAllEssayQuestions} className="bg-[#0056D2] hover:bg-[#00419E] text-white rounded-xl text-xs h-10 font-bold px-5 shadow-sm cursor-pointer">
                        Hoàn tất
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-5">
                {/* Header inside Right Card */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600 font-medium">
                    <span>Thời gian làm bài: <strong className="text-slate-900">{selectedQuiz.duration} phút</strong></span>
                    <span>•</span>
                    <span>Xáo trộn câu hỏi: <strong className="text-slate-900">{selectedQuiz.shuffle_questions ? "Có" : "Không"}</strong></span>
                    {selectedQuiz.description && (
                      <>
                        <span>•</span>
                        <span className="text-slate-500">{selectedQuiz.description}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-xl shadow-2xs">
                      Tổng số: {selectedQuiz.questions?.length || 0} câu hỏi
                    </span>
                  </div>
                </div>

                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm nội dung câu hỏi..."
                      value={searchQuestion}
                      onChange={(e) => setSearchQuestion(e.target.value)}
                      className="w-full bg-slate-50/70 border border-slate-200/80 rounded-xl pl-9 pr-3.5 py-2 text-xs focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Questions Table */}
                <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                        <th className="py-3 px-4 font-extrabold w-12 text-center">STT</th>
                        <th className="py-3 px-4 font-extrabold w-48">Nội dung câu hỏi</th>
                        <th className="py-3 px-4 font-extrabold w-64">Đáp án / Chi tiết</th>
                        <th className="py-3 px-4 font-extrabold w-24 text-center">Độ khó</th>
                        {(canEdit || canDelete) && (
                          <th className="py-3 px-4 font-extrabold w-24 text-center">Thao tác</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150 font-medium">
                      {filteredQuestions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-slate-400 font-medium bg-slate-50/30">
                            Chưa có câu hỏi nào trong đề thi này. Hãy nhấn nút phía trên để thêm mới hoặc import từ ngân hàng đề thi.
                          </td>
                        </tr>
                      ) : (
                        filteredQuestions.map((q, idx) => {
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100">
                              <td className="py-4 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                              <td className="py-4 px-4">
                                <p className="font-bold text-slate-900 leading-snug break-words">
                                  {(q.content || q.question || "")
                                    .replace(/data-start="[^"]*"/g, "")
                                    .replace(/data-end="[^"]*"/g, "")
                                    .replace(/<[^>]*>/g, " ")
                                    .replace(/\s+/g, " ")
                                    .trim()}
                                </p>
                              </td>
                              <td className="py-4 px-4">
                                {q.question_type === "fill_blank" ? (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-[5px] border border-amber-200">
                                      Điền từ [...]
                                    </span>
                                    <div className="text-xs font-bold text-emerald-700 pt-0.5">
                                      Đáp án: <span className="underline font-black">{q.correct_answer || q.fill_blank_answer || "Chưa có đáp án"}</span>
                                    </div>
                                    {q.explanation && (
                                      <p className="text-[11px] text-slate-500 font-normal leading-tight">
                                        {q.explanation}
                                      </p>
                                    )}
                                  </div>
                                ) : q.question_type === "multiple_choice" ? (
                                  <div className="space-y-1.5">
                                    {q.options && q.options.length > 0 ? (
                                      q.options.map((opt, oIdx) => {
                                        const letter = String.fromCharCode(65 + oIdx);
                                        const isCorrect =
                                          q.correct_answer?.length === 1 && /^[A-Z]$/.test(q.correct_answer)
                                            ? letter === q.correct_answer
                                            : opt === q.correct_answer;
                                        return (
                                          <div
                                            key={oIdx}
                                            className={`flex items-center gap-2 text-xs transition-colors ${
                                              isCorrect
                                                ? "text-emerald-700 font-bold"
                                                : "text-slate-500 font-normal"
                                            }`}
                                          >
                                            <div
                                              className={`h-4 w-4 rounded shrink-0 border flex items-center justify-center text-[10px] ${
                                                isCorrect
                                                  ? "bg-emerald-600 text-white border-emerald-600 font-black"
                                                  : "border-slate-300 bg-white"
                                              }`}
                                            >
                                              {isCorrect && "✓"}
                                            </div>
                                            <span>{opt}</span>
                                          </div>
                                        );
                                      })
                                    ) : (
                                      <div className="space-y-1">
                                        <div className="text-xs font-bold text-emerald-700">
                                          Đáp án đúng: <span className="underline font-black">{q.correct_answer || "Chưa thiết lập"}</span>
                                        </div>
                                        {q.explanation && (
                                          <p className="text-[11px] text-slate-500 font-normal">
                                            {q.explanation}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ) : q.question_type === "essay" ? (
                                  <div className="text-xs space-y-1 text-slate-700">
                                    <div><span className="font-bold">Điểm tối đa:</span> {q.max_score ?? 10} điểm</div>
                                    {q.grading_guide && (
                                      <div className="text-[11px] text-slate-500">
                                        <span className="font-semibold">Hướng dẫn:</span> {q.grading_guide}
                                      </div>
                                    )}
                                  </div>
                                ) : q.question_type === "project" ? (
                                  <div className="text-xs space-y-1 text-slate-700">
                                    {q.project_description && (
                                      <div className="text-[11px] line-clamp-2">
                                        <span className="font-bold">Mô tả:</span> {q.project_description}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-xs text-emerald-700 font-bold">
                                    Đáp án: {q.correct_answer}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-4 text-center font-medium text-slate-700 text-xs">
                                {difficultyLabels[q.difficulty || "medium"]}
                              </td>
                              {(canEdit || canDelete) && (
                                <td className="py-4 px-4 text-center">
                                  {isQuizAddedToCourse(selectedQuiz) ? (
                                    <span className="text-[11px] font-semibold text-slate-400 italic">Đã khóa</span>
                                  ) : (
                                    <div className="flex items-center justify-center gap-1.5">
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditQuestion(q, idx)}
                                          className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 py-1.5 rounded-[7px] shadow-2xs transition-colors cursor-pointer"
                                        >
                                          Sửa
                                        </button>
                                      )}
                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenDeleteQuestion(idx)}
                                          className="bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-3 py-1.5 rounded-[7px] shadow-2xs transition-colors cursor-pointer"
                                        >
                                          Xóa
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400 gap-3.5 text-center">
              <div className="h-14 w-14 rounded-[7px] bg-slate-50 flex items-center justify-center border border-slate-200">
                <FileText className="h-7 w-7 text-slate-400" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-800">Chưa chọn bài thi</h4>
                <p className="text-xs text-slate-400 max-w-[280px] mt-1 font-medium leading-relaxed">
                  Vui lòng chọn một bài thi ở danh sách bên trái hoặc tạo bài thi mới để quản lý câu hỏi.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== CREATE/EDIT QUIZ MODAL ==================== */}
      <Dialog open={quizModalOpen} onOpenChange={setQuizModalOpen}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto rounded-[7px] p-6 sm:p-7 border border-slate-200/90 shadow-2xl">
          {/* Header */}
          <div className="pb-3 text-center border-b border-slate-100">
            <DialogTitle className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight text-center">
              {editingQuiz ? "Cập nhật bài thi" : "Thêm bài thi mới"}
            </DialogTitle>
          </div>

          <form onSubmit={handleSaveQuiz} noValidate className="space-y-4 pt-2">
            {/* Tên bài thi */}
            <div className="space-y-1.5">
              <label htmlFor="quiztitle" className="text-xs font-bold text-slate-700 flex items-center gap-1">
                Tên bài thi <span className="text-rose-500 font-bold">*</span>
              </label>
              <Input
                id="quiztitle"
                placeholder="Ví dụ: Kiểm tra trắc nghiệm Chương 2"
                value={quizTitle}
                onChange={(e) => {
                  setQuizTitle(e.target.value);
                  if (quizTitleError) setQuizTitleError("");
                }}
                className={`rounded-[7px] h-10 text-xs font-medium transition-all ${quizTitleError
                  ? "border-rose-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                  : "border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15"
                  }`}
              />
              {quizTitleError && (
                <p className="text-[11px] font-bold text-rose-500 mt-1 flex items-center gap-1">
                  • {quizTitleError}
                </p>
              )}
            </div>

            {/* Loại đề thi (Pills selection - Disabled when editing) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="quiztype" className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  Loại đề thi <span className="text-rose-500 font-bold">*</span>
                </label>

              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "multiple_choice", label: "Trắc nghiệm" },
                  { value: "essay", label: "Tự luận" },
                  { value: "project", label: "Project" },
                ].map((t) => {
                  const isSelected = quizType === t.value;
                  const isEditing = !!editingQuiz;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      disabled={isEditing}
                      onClick={() => {
                        if (isEditing) return;
                        const newType = t.value as any;
                        setQuizType(newType);
                        if (newType === "project") {
                          setQuizQuestionCount(1);
                        }
                      }}
                      className={`h-9 rounded-[7px] text-xs font-bold transition-all border ${isEditing
                        ? isSelected
                          ? "bg-slate-200 text-slate-800 border-slate-300 cursor-not-allowed opacity-90"
                          : "bg-slate-50 text-slate-400 border-slate-200/50 cursor-not-allowed opacity-40"
                        : isSelected
                          ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs cursor-pointer"
                          : "bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100 cursor-pointer"
                        }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grid 3 cột: Số câu thi, Thời gian làm bài & Trạng thái */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div className="space-y-1.5">
                <label htmlFor="quizQuestionCount" className="h-5 flex items-center gap-1 text-xs font-bold text-slate-700">
                  Số câu thi <span className="text-rose-500 font-bold">*</span>
                </label>
                <Input
                  id="quizQuestionCount"
                  type="number"
                  min={1}
                  step={1}
                  value={quizType === "project" ? 1 : quizQuestionCount}
                  onChange={(e) => {
                    setQuizQuestionCount(Number(e.target.value));
                    if (quizQuestionCountError) setQuizQuestionCountError("");
                  }}
                  disabled={quizType === "project"}
                  className={`rounded-[7px] h-10 text-xs font-medium disabled:opacity-60 transition-all ${quizQuestionCountError
                    ? "border-rose-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                    : "border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15"
                    }`}
                />
                {quizQuestionCountError && (
                  <p className="text-[11px] font-bold text-rose-500 mt-1 flex items-center gap-1">
                    • {quizQuestionCountError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="quizDuration" className="h-5 flex items-center gap-1 text-xs font-bold text-slate-700">
                  Thời gian (phút) <span className="text-rose-500 font-bold">*</span>
                </label>
                <Input
                  id="quizDuration"
                  type="number"
                  min={1}
                  step={1}
                  value={quizDuration}
                  onChange={(e) => {
                    setQuizDuration(Number(e.target.value));
                    if (quizDurationError) setQuizDurationError("");
                  }}
                  className={`rounded-[7px] h-10 text-xs font-medium transition-all ${quizDurationError
                    ? "border-rose-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                    : "border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15"
                    }`}
                />
                {quizDurationError && (
                  <p className="text-[11px] font-bold text-rose-500 mt-1 flex items-center gap-1">
                    • {quizDurationError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="quizstatus" className="h-5 flex items-center text-xs font-bold text-slate-700">
                  Trạng thái
                </label>
                <div className="relative">
                  <select
                    id="quizstatus"
                    value={quizStatus}
                    onChange={(e) => setQuizStatus(e.target.value as any)}
                    className="w-full appearance-none rounded-[7px] h-10 border border-slate-200 bg-white px-3 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 transition-all cursor-pointer"
                  >
                    <option value="open">Đang mở (Cho phép thi)</option>
                    <option value="closed">Đóng (Khóa đề thi)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Miêu tả bài thi */}
            <div className="space-y-1.5">
              <label htmlFor="quizdesc" className="text-xs font-bold text-slate-700">
                Miêu tả / Lưu ý bài thi
              </label>
              <textarea
                id="quizdesc"
                placeholder="Mô tả các lưu ý, quy chế hoặc nội dung chính bài thi..."
                value={quizDescription}
                onChange={(e) => setQuizDescription(e.target.value)}
                className="w-full text-xs font-medium rounded-[7px] p-3 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 outline-none h-20 bg-white resize-none transition-all placeholder:text-slate-400"
              />
            </div>

            {/* Footer Buttons & Xáo trộn câu hỏi */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                {quizType !== "project" ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="quizshuffle"
                      checked={quizShuffle}
                      onChange={(e) => setQuizShuffle(e.target.checked)}
                      className="h-4 w-4 rounded-[7px] border-slate-300 text-[#0056D2] focus:ring-[#0056D2] cursor-pointer"
                    />
                    <label htmlFor="quizshuffle" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                      Xáo trộn thứ tự câu hỏi và đáp án
                    </label>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 font-medium">
                    Các trường <span className="text-rose-500 font-bold">*</span> là bắt buộc
                  </p>
                )}
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setQuizModalOpen(false)}
                  className="rounded-[7px] h-9.5 px-4 text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  disabled={savingQuiz}
                  className="rounded-[7px] h-9.5 px-5 bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs shadow-xs cursor-pointer"
                >
                  {savingQuiz ? <Loader2 className="h-4 w-4 animate-spin" /> : editingQuiz ? "Cập nhật bài thi" : "Tạo bài thi mới"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== DELETE QUIZ CONFIRM DIALOG ==================== */}
      <Dialog open={deleteQuizOpen} onOpenChange={setDeleteQuizOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-center">Xóa bài thi?</DialogTitle>
          </DialogHeader>
          <div className="py-2.5 text-center text-xs text-slate-500 space-y-2">
            <p>
              Bạn có chắc chắn muốn xóa đề thi: <strong className="text-slate-900">{quizToDelete?.title}</strong>?
            </p>
            <p className="text-rose-500 font-bold flex items-center justify-center gap-1">
              <AlertCircle className="h-4 w-4" /> Hành động này không thể hoàn tác và sẽ xóa toàn bộ câu hỏi liên kết!
            </p>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteQuizOpen(false)} className="rounded-[7px] h-9.5 text-xs font-bold cursor-pointer">
              Hủy
            </Button>
            <Button
              onClick={handleDeleteQuizConfirm}
              disabled={deletingQuiz}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] h-9.5 text-xs font-bold cursor-pointer"
            >
              {deletingQuiz ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Xóa ngay"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== CREATE/EDIT QUESTION MODAL ==================== */}
      <Dialog open={questionModalOpen} onOpenChange={setQuestionModalOpen}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-2xl">
          {/* Header */}
          <div className="pb-3 text-center border-b border-slate-100">
            <DialogTitle className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight text-center">
              {editingQuestion ? "Sửa câu hỏi bài thi" : "Thêm mới câu hỏi bài thi"}
            </DialogTitle>
            <p className="text-xs text-slate-500 font-medium mt-1">
              Đề thi: <strong className="text-slate-800">{selectedQuiz?.title}</strong>
            </p>
          </div>

          <form onSubmit={handleSaveQuestion} noValidate className="space-y-4 pt-2">
            {/* Dạng câu hỏi & Độ khó */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label htmlFor="qtype" className="text-xs font-bold text-slate-700">Dạng câu hỏi</label>
                <div className="relative">
                  <select
                    id="qtype"
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value as any)}
                    disabled={selectedQuiz?.quiz_type === "essay" || selectedQuiz?.quiz_type === "project"}
                    className="w-full appearance-none rounded-xl h-10 border border-slate-200 bg-white px-3 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 transition-all disabled:bg-slate-100 disabled:opacity-80 cursor-pointer"
                  >
                    {selectedQuiz?.quiz_type === "essay" ? (
                      <option value="essay">Tự luận</option>
                    ) : selectedQuiz?.quiz_type === "project" ? (
                      <option value="project">Project</option>
                    ) : (
                      <>
                        <option value="multiple_choice">Trắc nghiệm</option>
                        <option value="fill_blank">Điền từ</option>
                      </>
                    )}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="qdiff" className="text-xs font-bold text-slate-700">Độ khó</label>
                <div className="relative">
                  <select
                    id="qdiff"
                    value={questionDifficulty}
                    onChange={(e) => setQuestionDifficulty(e.target.value as any)}
                    className="w-full appearance-none rounded-xl h-10 border border-slate-200 bg-white px-3 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 transition-all cursor-pointer"
                  >
                    <option value="easy">Dễ</option>
                    <option value="medium">Trung bình</option>
                    <option value="hard">Khó</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Nội dung câu hỏi */}
            <div className="space-y-1.5">
              <label htmlFor="qcontent" className="text-xs font-bold text-slate-700 flex items-center gap-1">
                {questionType === "project" ? "Tên dự án / Yêu cầu chính" : questionType === "essay" ? "Nội dung câu hỏi tự luận" : "Nội dung câu hỏi"} <span className="text-rose-500 font-bold">*</span>
              </label>
              <textarea
                id="qcontent"
                placeholder={
                  questionType === "project"
                    ? "Nhập tên hoặc đề bài dự án (VD: Xây dựng Landing Page giới thiệu sản phẩm)..."
                    : questionType === "essay"
                      ? "Nhập đề bài câu hỏi tự luận..."
                      : "Nhập câu hỏi... Đối với câu hỏi điền từ, dùng [...] đại diện cho vị trí điền khuyết."
                }
                value={questionContent}
                onChange={(e) => setQuestionContent(e.target.value)}
                className="w-full text-xs font-medium rounded-xl p-3 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 outline-none h-24 bg-white resize-none transition-all placeholder:text-slate-400"
              />
            </div>

            {/* Render form fields based on questionType */}
            {questionType === "multiple_choice" ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Các lựa chọn đáp án</label>
                  <button
                    type="button"
                    onClick={() => setQuestionOptions([...questionOptions, ""])}
                    className="h-7 text-xs px-3 rounded-xl border border-dashed border-[#0056D2]/40 bg-blue-50/50 hover:bg-blue-50 text-[#0056D2] font-bold cursor-pointer transition-colors"
                  >
                    + Thêm đáp án
                  </button>
                </div>
                <div className="space-y-2.5">
                  {questionOptions.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2.5">
                      <span className="text-xs font-bold w-5 shrink-0 text-slate-500 text-center">
                        {String.fromCharCode(65 + oIdx)}.
                      </span>
                      <Input
                        placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}...`}
                        value={opt}
                        onChange={(e) => {
                          const list = [...questionOptions];
                          list[oIdx] = e.target.value;
                          setQuestionOptions(list);
                        }}
                        className="rounded-xl h-10 border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 text-xs font-medium flex-1 bg-white"
                      />
                      <label className={`flex items-center gap-1.5 cursor-pointer shrink-0 border px-3 h-10 rounded-xl text-xs transition-colors ${correctAnswerIndex === oIdx
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700 font-bold"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}>
                        <input
                          type="radio"
                          name="correctAnswer"
                          checked={correctAnswerIndex === oIdx}
                          onChange={() => setCorrectAnswerIndex(oIdx)}
                          className="h-3.5 w-3.5 text-emerald-600 cursor-pointer"
                        />
                        <span className="select-none">Đúng</span>
                      </label>
                      {questionOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const filtered = questionOptions.filter((_, i) => i !== oIdx);
                            setQuestionOptions(filtered);
                            if (correctAnswerIndex >= filtered.length) {
                              setCorrectAnswerIndex(filtered.length - 1);
                            }
                          }}
                          className="h-10 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : questionType === "essay" ? (
              <div className="space-y-4 p-4 rounded-2xl bg-indigo-50/40 border border-indigo-100">
                <div className="space-y-1.5">
                  <label htmlFor="essayMaxScore" className="text-xs font-bold text-indigo-900">
                    Điểm tối đa <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <Input
                    id="essayMaxScore"
                    type="number"
                    min={1}
                    max={100}
                    value={essayMaxScore}
                    onChange={(e) => setEssayMaxScore(Number(e.target.value))}
                    className="rounded-xl h-10 text-xs border-indigo-200 bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="essayGradingGuide" className="text-xs font-bold text-indigo-900">
                    Hướng dẫn chấm chi tiết / Thang điểm Rubric
                  </label>
                  <RichTextEditor
                    value={essayGradingGuide}
                    onChange={(html) => setEssayGradingGuide(html)}
                    placeholder="Nhập tiêu chí chấm, đáp án gợi ý hoặc hướng dẫn cho người chấm bài..."
                    minHeight="min-h-[100px]"
                  />
                </div>
              </div>
            ) : questionType === "project" ? (
              <div className="space-y-4 p-4 rounded-2xl bg-amber-50/40 border border-amber-100">
                <div className="space-y-1.5">
                  <label htmlFor="projectDescription" className="text-xs font-bold text-amber-900">
                    Mô tả chi tiết dự án
                  </label>
                  <textarea
                    id="projectDescription"
                    placeholder="Mô tả bối cảnh, kết quả đầu ra mong muốn và hướng dẫn thực hiện dự án..."
                    value={projectDescription}
                    onChange={(e) => setProjectDescription(e.target.value)}
                    className="w-full text-xs rounded-xl p-3 border border-amber-200 focus:border-amber-500 focus:ring-1 focus:ring-amber-300 outline-none h-24 bg-white resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-amber-900">
                      Tiêu chí đánh giá Project ({projectCriteria.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => setProjectCriteria([...projectCriteria, ""])}
                      className="h-7 text-xs px-3 rounded-xl border border-dashed border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold cursor-pointer"
                    >
                      + Thêm tiêu chí
                    </button>
                  </div>

                  {projectCriteria.length === 0 ? (
                    <p className="text-[11px] italic text-amber-700/70 text-center py-2">
                      Chưa có tiêu chí nào. Nhấn "+ Thêm tiêu chí" để khai báo các mục chấm điểm!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {projectCriteria.map((criterion, cIdx) => (
                        <div key={cIdx} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-amber-800 w-5 shrink-0 text-center">{cIdx + 1}.</span>
                          <Input
                            placeholder={`Tiêu chí ${cIdx + 1} (VD: Giao diện chuẩn responsive, Code sạch)...`}
                            value={criterion}
                            onChange={(e) => {
                              const updated = [...projectCriteria];
                              updated[cIdx] = e.target.value;
                              setProjectCriteria(updated);
                            }}
                            className="rounded-xl h-10 text-xs border-amber-200 bg-white flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setProjectCriteria(projectCriteria.filter((_, i) => i !== cIdx));
                            }}
                            className="h-10 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                          >
                            Xóa
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (() => {
              const blankCount = Math.max(1, (questionContent.match(/\[\.\.\.\.*?\]/g) || []).length);
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      Đáp án điền từ ({blankCount} ô trống)
                    </label>
                    <p className="text-[10px] text-slate-400 italic">
                      Dùng <code className="bg-slate-100 px-1 rounded">[...]</code> trong câu hỏi để đánh dấu ô trống
                    </p>
                  </div>
                  <div className="space-y-2">
                    {Array.from({ length: blankCount }).map((_, bIdx) => (
                      <div key={bIdx} className="flex items-center gap-2.5">
                        <span className="text-xs font-bold w-16 shrink-0 text-slate-500 text-right">
                          Ô [{bIdx + 1}]:
                        </span>
                        <Input
                          placeholder={`Đáp án cho ô trống thứ ${bIdx + 1}...`}
                          value={fillBlankCorrect[bIdx] ?? ""}
                          onChange={(e) => {
                            const updated = [...fillBlankCorrect];
                            while (updated.length <= bIdx) updated.push("");
                            updated[bIdx] = e.target.value;
                            setFillBlankCorrect(updated);
                          }}
                          className="rounded-xl h-10 flex-1 text-xs border-slate-200"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {questionType !== "essay" && questionType !== "project" && (
              <div className="space-y-1.5 pt-1">
                <label htmlFor="qexp" className="text-xs font-bold text-slate-700">
                  Giải thích / Lời giải
                </label>
                <textarea
                  id="qexp"
                  placeholder="Giải thích tại sao đáp án này đúng để hỗ trợ ôn tập..."
                  value={questionExplanation}
                  onChange={(e) => setQuestionExplanation(e.target.value)}
                  className="w-full text-xs font-medium rounded-xl p-3 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 outline-none h-20 bg-white resize-none transition-all placeholder:text-slate-400"
                />
              </div>
            )}

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuestionModalOpen(false)}
                className="rounded-xl h-9.5 px-4 text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                className="rounded-xl h-9.5 px-5 bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs shadow-xs cursor-pointer"
              >
                Lưu câu hỏi
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== DELETE QUESTION CONFIRM DIALOG ==================== */}
      <Dialog open={deleteQuestionOpen} onOpenChange={setDeleteQuestionOpen}>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-center">Xóa câu hỏi khỏi bài thi?</DialogTitle>
          </DialogHeader>
          <div className="py-2.5 text-center text-xs text-slate-500">
            Bạn có chắc chắn muốn xóa câu hỏi này khỏi đề thi hiện tại?
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="outline" onClick={() => setDeleteQuestionOpen(false)} className="rounded-xl h-9 text-xs">
              Hủy
            </Button>
            <Button
              onClick={handleDeleteQuestionConfirm}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-9 text-xs font-bold"
            >
              Xóa câu hỏi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== IMPORT FROM QUESTION BANK MODAL ==================== */}
      <Dialog open={importModalOpen} onOpenChange={setImportModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-center">
              Nhập câu hỏi từ Ngân hàng câu hỏi
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="importbank" className="text-xs font-bold uppercase text-slate-400">Chọn Ngân hàng nguồn</Label>
              <select
                id="importbank"
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
                className="w-full text-xs rounded-xl h-10 border border-input bg-transparent px-3 py-1 outline-none focus:border-[#0056D2] font-semibold"
              >
                <option value="">-- Chọn một ngân hàng câu hỏi --</option>
                {filteredBanks.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.title} ({b.questionCount || 0} câu)
                  </option>
                ))}
              </select>
            </div>

            {selectedBankId && (
              <div className="space-y-4 pt-2">
                {/* Filter by question type */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-slate-400">Loại câu hỏi</Label>
                  <div className="flex gap-2">
                    {(currentQuizType === "essay"
                      ? [
                        { value: "all", label: "Tất cả (Tự luận)" },
                        { value: "essay", label: "Tự luận" },
                      ]
                      : currentQuizType === "project"
                        ? [
                          { value: "all", label: "Tất cả (Project)" },
                          { value: "project", label: "Project" },
                        ]
                        : [
                          { value: "all", label: "Tất cả" },
                          { value: "multiple_choice", label: "Trắc nghiệm" },
                          { value: "fill_blank", label: "Điền khuyết" },
                        ]
                    ).map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setBankImportType(value as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${bankImportType === value
                          ? "bg-[#0056D2] text-white border-[#0056D2]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                          }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingBankQuestions ? (
                  <div className="flex justify-center items-center py-12 text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Đang tải câu hỏi...
                  </div>
                ) : bankQuestions.length === 0 ? (
                  <p className="text-xs italic text-center py-8 text-slate-400">Ngân hàng này không có câu hỏi nào</p>
                ) : (
                  <>
                    {/* Info bar: current/limit/remaining */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                        <span>Đề thi: <span className="text-slate-900 font-bold">{getCurrentQuestionCount()}</span>/{getQuestionLimit()} câu</span>
                        <span className={`font-bold ${getRemainingQuestionSlots() === 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
                          Còn {getRemainingQuestionSlots()} chỗ trống
                        </span>
                      </div>
                      {/* Bank difficulty breakdown */}
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-white border border-emerald-100 p-2">
                          <div className="text-[10px] font-bold uppercase text-emerald-600">Dễ</div>
                          <div className="text-sm font-extrabold text-slate-900">{bankDifficultyCounts.easy}</div>
                          <div className="text-[9px] text-slate-400">trong ngân hàng</div>
                        </div>
                        <div className="rounded-xl bg-white border border-amber-100 p-2">
                          <div className="text-[10px] font-bold uppercase text-amber-600">Trung bình</div>
                          <div className="text-sm font-extrabold text-slate-900">{bankDifficultyCounts.medium}</div>
                          <div className="text-[9px] text-slate-400">trong ngân hàng</div>
                        </div>
                        <div className="rounded-xl bg-white border border-rose-100 p-2">
                          <div className="text-[10px] font-bold uppercase text-rose-600">Khó</div>
                          <div className="text-sm font-extrabold text-slate-900">{bankDifficultyCounts.hard}</div>
                          <div className="text-[9px] text-slate-400">trong ngân hàng</div>
                        </div>
                      </div>
                    </div>

                    {/* Count inputs */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="bankEasyCount" className="text-xs font-bold uppercase text-emerald-600">Lấy câu Dễ</Label>
                        <Input
                          id="bankEasyCount"
                          type="number"
                          min={0}
                          max={bankDifficultyCounts.easy}
                          value={bankEasyCount}
                          onChange={(e) => setBankEasyCount(Math.min(Number(e.target.value), bankDifficultyCounts.easy))}
                          className="rounded-xl h-10 border-emerald-200 focus:border-emerald-500"
                        />
                        <p className="text-[10px] text-slate-400">Tối đa {bankDifficultyCounts.easy}</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bankMediumCount" className="text-xs font-bold uppercase text-amber-600">Lấy câu Trung bình</Label>
                        <Input
                          id="bankMediumCount"
                          type="number"
                          min={0}
                          max={bankDifficultyCounts.medium}
                          value={bankMediumCount}
                          onChange={(e) => setBankMediumCount(Math.min(Number(e.target.value), bankDifficultyCounts.medium))}
                          className="rounded-xl h-10 border-amber-200 focus:border-amber-500"
                        />
                        <p className="text-[10px] text-slate-400">Tối đa {bankDifficultyCounts.medium}</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bankHardCount" className="text-xs font-bold uppercase text-rose-600">Lấy câu Khó</Label>
                        <Input
                          id="bankHardCount"
                          type="number"
                          min={0}
                          max={bankDifficultyCounts.hard}
                          value={bankHardCount}
                          onChange={(e) => setBankHardCount(Math.min(Number(e.target.value), bankDifficultyCounts.hard))}
                          className="rounded-xl h-10 border-rose-200 focus:border-rose-500"
                        />
                        <p className="text-[10px] text-slate-400">Tối đa {bankDifficultyCounts.hard}</p>
                      </div>
                    </div>

                    {/* Total summary */}
                    {(() => {
                      const total = (Number(bankEasyCount) || 0) + (Number(bankMediumCount) || 0) + (Number(bankHardCount) || 0);
                      const remaining = getRemainingQuestionSlots();
                      const isOver = total > remaining;
                      if (total === 0) return null;
                      return (
                        <div className={`flex items-center justify-between text-xs px-3 py-2 rounded-xl border ${isOver
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'bg-blue-50 border-blue-200 text-blue-700'
                          }`}>
                          <span className="font-semibold">Tổng sẽ nhập: <strong>{total} câu</strong></span>
                          {isOver && <span className="font-bold">⚠ Vượt quá {total - remaining} câu!</span>}
                          {!isOver && <span className="text-slate-500">Còn lại sau: {remaining - total} chỗ</span>}
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="pt-4 border-t border-slate-100 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportModalOpen(false);
                setSelectedBankId("");
                setBankQuestions([]);
              }}
              className="rounded-xl h-10 text-xs"
            >
              Hủy
            </Button>
            <Button
              onClick={handleImportQuestionsSubmit}
              disabled={(
                (Number(bankEasyCount) || 0) + (Number(bankMediumCount) || 0) + (Number(bankHardCount) || 0)
              ) === 0 || (
                (Number(bankEasyCount) || 0) + (Number(bankMediumCount) || 0) + (Number(bankHardCount) || 0)
              ) > getRemainingQuestionSlots()}
              className="bg-[#0056D2] hover:bg-[#00419E] text-white rounded-xl h-10 text-xs font-bold shadow-md disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5 mr-1.5" />
              Nhập ngẫu nhiên {(Number(bankEasyCount) || 0) + (Number(bankMediumCount) || 0) + (Number(bankHardCount) || 0)} câu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== FILE IMPORT MODAL ==================== */}
      <FileImportModal
        open={fileImportModalOpen}
        onOpenChange={setFileImportModalOpen}
        onImport={handleImportFile}
        quizType={selectedQuiz?.quiz_type}
        title={`Import câu hỏi vào đề thi (${selectedQuiz?.quiz_type === "essay" ? "Tự luận" : "Trắc nghiệm"})`}
      />

      {/* ==================== RUBRIC FILE IMPORT MODAL ==================== */}
      <FileImportModal
        open={rubricImportModalOpen}
        onOpenChange={setRubricImportModalOpen}
        onImport={handleImportRubricFile}
        mode="rubric"
        title={rubricTargetQIdx !== null ? `Import bảng Rubric cho Câu ${rubricTargetQIdx + 1}` : undefined}
      />

      {/* ==================== PROJECT QUIZ 3-STEP WIZARD MODAL ==================== */}
      <ProjectQuizModal
        open={projectQuizModalOpen}
        onOpenChange={setProjectQuizModalOpen}
        editingQuiz={editingQuiz}
        courses={coursesList}
        onSaved={(savedQuiz) => {
          setSelectedQuiz(savedQuiz);
          refreshQuizzes();
        }}
      />
    </div>
  );
}
