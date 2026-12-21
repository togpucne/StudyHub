import { useEffect, useState } from "react";
import { Plus, Search, Trash2, Loader2, Upload, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { toast } from "sonner";
import { questionBankService, QuestionBankData, QuestionData } from "@/services/questionBank/questionBank.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FileImportModal from "@/components/questionBank/FileImportModal";
import type { RubricCriterion, RubricLevel } from "@/services/quiz/quiz.service";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

// Global in-memory cache for Question Bank page (eliminates spinners when switching tabs)
let questionBanksMemoryCache: QuestionBankData[] | null = null;
let selectedBankMemoryCache: QuestionBankData | null = null;
let questionsMemoryCache: Record<string, QuestionData[]> = {};

export default function QuestionBankPage() {
  const { canAccess, canAdd, canEdit, canDelete } = usePermission("t_bank");

  const [banks, setBanks] = useState<QuestionBankData[]>(() => questionBanksMemoryCache || []);
  const [selectedBank, setSelectedBank] = useState<QuestionBankData | null>(() => selectedBankMemoryCache || (questionBanksMemoryCache && questionBanksMemoryCache[0] ? questionBanksMemoryCache[0] : null));
  const [questions, setQuestions] = useState<QuestionData[]>(() => (selectedBankMemoryCache?._id && questionsMemoryCache[selectedBankMemoryCache._id]) ? questionsMemoryCache[selectedBankMemoryCache._id] : []);

  const [loadingBanks, setLoadingBanks] = useState(() => questionBanksMemoryCache === null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // Search & Filter
  const [searchBank, setSearchBank] = useState("");
  const [searchQuestion, setSearchQuestion] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
const stripHtml = (html: string) => {
  if (!html) return "";
  return html.replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim();
};

  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [currentBankPage, setCurrentBankPage] = useState(1);
  const [currentQuestionPage, setCurrentQuestionPage] = useState(1);

  const BANK_ITEMS_PER_PAGE = 5;
  const ITEMS_PER_PAGE = 10;

  // Question Bank Modal State
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<QuestionBankData | null>(null);
  const [bankTitle, setBankTitle] = useState("");
  const [bankDescription, setBankDescription] = useState("");
  const [bankType, setBankType] = useState<"multiple_choice" | "essay" | "project">("multiple_choice");
  const [bankStatus, setBankStatus] = useState(true);
  const [savingBank, setSavingBank] = useState(false);

  // Delete Bank confirmation
  const [deleteBankOpen, setDeleteBankOpen] = useState(false);
  const [bankToDelete, setBankToDelete] = useState<QuestionBankData | null>(null);
  const [deletingBank, setDeletingBank] = useState(false);

  // Question Modal State
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionData | null>(null);
  const [questionContent, setQuestionContent] = useState("");
  const [questionType, setQuestionType] = useState<"multiple_choice" | "fill_blank" | "essay" | "project">("multiple_choice");
  const [questionDifficulty, setQuestionDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionStatus, setQuestionStatus] = useState(true);
  const [questionOptions, setQuestionOptions] = useState<string[]>(["", "", "", ""]);
  const [correctAnswerIndex, setCorrectAnswerIndex] = useState<number>(0);
  const [fillBlankCorrectList, setFillBlankCorrectList] = useState<string[]>([]);
  const [essayMaxScore, setEssayMaxScore] = useState<number>(10);
  const [essayGradingGuide, setEssayGradingGuide] = useState("");
  const [essayRubric, setEssayRubric] = useState<RubricCriterion[]>([]);
  const [projectDescription, setProjectDescription] = useState("");
  const [projectCriteria, setProjectCriteria] = useState<string[]>([]);
  const [questionExplanation, setQuestionExplanation] = useState("");
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Delete Question confirmation
  const [deleteQuestionOpen, setDeleteQuestionOpen] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<QuestionData | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState(false);

  // Import file Modal mock
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [fileImportModalOpen, setFileImportModalOpen] = useState(false);
  const [importingFile, setImportingFile] = useState(false);

  // Load everything
  const loadInitialData = async () => {
    const isSilent = questionBanksMemoryCache !== null;
    if (!isSilent) setLoadingBanks(true);

    try {
      const banksList = await questionBankService.getQuestionBanks();
      questionBanksMemoryCache = banksList;
      setBanks(banksList);

      if (banksList.length > 0) {
        if (!selectedBankMemoryCache) {
          selectedBankMemoryCache = banksList[0];
          setSelectedBank(banksList[0]);
        } else {
          const found = banksList.find((b) => b._id === selectedBankMemoryCache?._id);
          if (found) {
            selectedBankMemoryCache = found;
            setSelectedBank(found);
          }
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi tải dữ liệu");
    } finally {
      setLoadingBanks(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Fetch questions whenever selected bank changes
  useEffect(() => {
    const fetchQuestions = async () => {
      if (!selectedBank?._id) {
        setQuestions([]);
        return;
      }
      const bankId = selectedBank._id;
      selectedBankMemoryCache = selectedBank;

      const cached = questionsMemoryCache[bankId];
      if (cached) {
        setQuestions(cached);
        setLoadingQuestions(false);
      } else {
        setLoadingQuestions(true);
      }

      try {
        const list = await questionBankService.getQuestions(bankId);
        questionsMemoryCache[bankId] = list;
        setQuestions(list);
      } catch (err: any) {
        toast.error("Không thể tải danh sách câu hỏi");
      } finally {
        setLoadingQuestions(false);
      }
    };
    fetchQuestions();
  }, [selectedBank?._id]);

  // Refresh banks list
  const refreshBanksList = async () => {
    try {
      const banksList = await questionBankService.getQuestionBanks();
      setBanks(banksList);

      // Update selectedBank structure in case details updated
      if (selectedBank) {
        const found = banksList.find((b) => b._id === selectedBank._id);
        if (found) setSelectedBank(found);
      }
    } catch (e) { }
  };

  // ==================== BANK ACTIONS ====================

  const handleOpenCreateBank = () => {
    setEditingBank(null);
    setBankTitle("");
    setBankDescription("");
    setBankType("multiple_choice");
    setBankStatus(true);
    setBankModalOpen(true);
  };

  const handleOpenEditBank = (bank: QuestionBankData) => {
    setEditingBank(bank);
    setBankTitle(bank.title);
    setBankDescription(bank.description || "");
    setBankType(bank.bank_type || "multiple_choice");
    setBankStatus(bank.status);
    setBankModalOpen(true);
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankTitle.trim()) {
      toast.error("Vui lòng điền Tên ngân hàng");
      return;
    }

    try {
      setSavingBank(true);
      const payload: Partial<QuestionBankData> = {
        title: bankTitle.trim(),
        description: bankDescription.trim(),
        bank_type: bankType,
        status: bankStatus,
      };

    if (editingBank?._id) {
      const qCount = (editingBank.questionCount || 0) || (editingBank._id === selectedBank?._id ? questions.length : 0);
      if (qCount > 0 && bankType !== editingBank.bank_type) {
        toast.error("Ngân hàng đã có câu hỏi, không thể thay đổi loại ngân hàng.");
        return;
      }
      const updated = await questionBankService.updateQuestionBank(editingBank._id, payload);
      toast.success("Cập nhật ngân hàng thành công!");
      if (selectedBank?._id === editingBank._id) {
        setSelectedBank(updated);
      }
    } else {
      const created = await questionBankService.createQuestionBank(payload);
      toast.success("Tạo ngân hàng câu hỏi thành công!");
      setSelectedBank(created);
    }

    setBankModalOpen(false);
    refreshBanksList();
  } catch (err: any) {
    toast.error(err?.message || "Lỗi lưu thông tin");
  } finally {
    setSavingBank(false);
  }
};

  const handleOpenDeleteBank = (bank: QuestionBankData) => {
    setBankToDelete(bank);
    setDeleteBankOpen(true);
  };

  const handleDeleteBankConfirm = async () => {
    if (!bankToDelete?._id) return;
    try {
      setDeletingBank(true);
      await questionBankService.deleteQuestionBank(bankToDelete._id);
      toast.success("Xóa ngân hàng câu hỏi thành công!");
      setDeleteBankOpen(false);

      const remainingBanks = banks.filter((b) => b._id !== bankToDelete._id);
      setBanks(remainingBanks);

      if (selectedBank?._id === bankToDelete._id) {
        setSelectedBank(remainingBanks.length > 0 ? remainingBanks[0] : null);
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa ngân hàng câu hỏi");
    } finally {
      setDeletingBank(false);
    }
  };

  // ==================== QUESTION ACTIONS ====================

  const handleAddRubricCriterion = () => {
    const defaultScore = 1.0;
    const newCriterion: RubricCriterion = {
      title: `Tiêu chí ${essayRubric.length + 1}`,
      description: "",
      max_score: defaultScore,
      levels: [
        { label: "Xuất sắc", score: defaultScore, description: "" },
        { label: "Tốt", score: Number((defaultScore * 0.75).toFixed(2)), description: "" },
        { label: "Đạt", score: Number((defaultScore * 0.5).toFixed(2)), description: "" },
        { label: "Chưa đạt", score: 0, description: "" },
      ]
    };
    setEssayRubric([...essayRubric, newCriterion]);
  };

  const handleUpdateRubricCriterionTitle = (cIdx: number, val: string) => {
    const list = [...essayRubric];
    list[cIdx] = { ...list[cIdx], title: val };
    setEssayRubric(list);
  };


  const handleUpdateRubricCriterionScore = (cIdx: number, score: number) => {
    const list = [...essayRubric];
    const item = list[cIdx];
    const factors = [1.0, 0.75, 0.5, 0];
    const labels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
    const updatedLevels: RubricLevel[] = (item.levels && item.levels.length === 4 ? item.levels : labels.map((l, i) => ({ label: l, score: score * factors[i], description: "" }))).map((lvl, fIdx) => ({
      ...lvl,
      label: labels[fIdx],
      score: Number((score * factors[fIdx]).toFixed(2))
    }));

    list[cIdx] = {
      ...item,
      max_score: score,
      levels: updatedLevels
    };
    setEssayRubric(list);
  };

  const handleUpdateRubricLevelDesc = (cIdx: number, fIdx: number, desc: string) => {
    const list = [...essayRubric];
    const item = list[cIdx];
    const factors = [1.0, 0.75, 0.5, 0];
    const labels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
    const currentLevels: RubricLevel[] = item.levels && item.levels.length === 4 ? [...item.levels] : labels.map((l, i) => ({ label: l, score: Number((item.max_score * factors[i]).toFixed(2)), description: "" }));
    currentLevels[fIdx] = {
      ...currentLevels[fIdx],
      label: labels[fIdx],
      description: desc
    };
    list[cIdx] = { ...item, levels: currentLevels };
    setEssayRubric(list);
  };

  const handleUpdateRubricLevelScore = (cIdx: number, fIdx: number, newScore: number) => {
    const list = [...essayRubric];
    const item = list[cIdx];
    const factors = [1.0, 0.75, 0.5, 0];
    const labels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
    const currentLevels: RubricLevel[] = item.levels && item.levels.length === 4 ? [...item.levels] : labels.map((l, i) => ({ label: l, score: Number((item.max_score * factors[i]).toFixed(2)), description: "" }));

    let validatedScore = Math.max(0, newScore);
    if (fIdx === 0) {
      validatedScore = Math.min(item.max_score, validatedScore);
    } else {
      const prevScore = currentLevels[fIdx - 1]?.score ?? item.max_score;
      validatedScore = Math.min(prevScore, validatedScore);
    }

    currentLevels[fIdx] = {
      ...currentLevels[fIdx],
      label: labels[fIdx],
      score: Number(validatedScore.toFixed(2))
    };

    // Cascading downward constraint: Trọng số >= Xuất sắc >= Tốt >= Đạt >= Chưa đạt
    for (let i = fIdx + 1; i < currentLevels.length; i++) {
      if (currentLevels[i].score > currentLevels[i - 1].score) {
        currentLevels[i] = {
          ...currentLevels[i],
          score: currentLevels[i - 1].score
        };
      }
    }

    list[cIdx] = { ...item, levels: currentLevels };
    setEssayRubric(list);
  };

  const handleRemoveRubricCriterion = (cIdx: number) => {
    setEssayRubric(essayRubric.filter((_, i) => i !== cIdx));
  };

  const handleOpenCreateQuestion = () => {
    if (!selectedBank) {
      toast.error("Vui lòng chọn hoặc tạo ngân hàng câu hỏi trước");
      return;
    }
    setEditingQuestion(null);
    setQuestionContent("");
    const defaultType = (selectedBank.bank_type || "multiple_choice") as any;
    setQuestionType(defaultType);
    setQuestionDifficulty("medium");
    setQuestionStatus(true);
    setQuestionOptions(["", "", "", ""]);
    setCorrectAnswerIndex(0);
    setFillBlankCorrectList([]);
    setQuestionExplanation("");
    setEssayMaxScore(10);
    setEssayGradingGuide("");
    setEssayRubric([]);
    setProjectDescription("");
    setProjectCriteria([]);
    setQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: QuestionData) => {
    setEditingQuestion(q);
    setQuestionContent(q.content);
    setQuestionType(q.question_type);
    setQuestionDifficulty(q.difficulty);
    setQuestionStatus(q.status);
    setQuestionExplanation(q.explanation || "");

    if (q.question_type === "multiple_choice") {
      setQuestionOptions(q.options && q.options.length > 0 ? [...q.options] : ["", "", "", ""]);
      let idx = -1;
      if (q.correct_answer?.length === 1 && /^[A-Z]$/.test(q.correct_answer)) {
        idx = q.correct_answer.charCodeAt(0) - 65;
      }
      if (idx < 0 || idx >= (q.options?.length ?? 0)) {
        idx = q.options.indexOf(q.correct_answer);
      }
      setCorrectAnswerIndex(idx >= 0 ? idx : 0);
    } else if (q.question_type === "essay") {
      setEssayMaxScore(q.max_score || 10);
      setEssayGradingGuide(q.grading_guide || "");
      setEssayRubric(q.rubric || []);
    } else if (q.question_type === "project") {
      setProjectDescription(q.project_description || "");
      setProjectCriteria(q.project_criteria || []);
    } else {
      setQuestionOptions([]);
      try {
        const parsed = JSON.parse(q.correct_answer);
        setFillBlankCorrectList(Array.isArray(parsed) ? parsed : [q.correct_answer]);
      } catch {
        if (q.correct_answer?.includes("|")) {
          setFillBlankCorrectList(q.correct_answer.split("|").map((s) => s.trim()));
        } else {
          setFillBlankCorrectList(q.correct_answer ? [q.correct_answer] : []);
        }
      }
    }

    setQuestionModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank?._id) return;

    if (!questionContent.trim()) {
      toast.error("Vui lòng nhập nội dung câu hỏi!");
      return;
    }

    let correct_answer = "";
    let opts: string[] = [];

    if (questionType === "multiple_choice") {
      const validOptions = questionOptions.map((o) => o.trim());
      if (validOptions.length < 2) {
        toast.error("Vui lòng tạo ít nhất 2 phương án đáp án!");
        return;
      }
      if (validOptions.some((o) => o === "")) {
        toast.error("Vui lòng nhập đầy đủ nội dung cho tất cả các đáp án!");
        return;
      }
      if (correctAnswerIndex < 0 || correctAnswerIndex >= validOptions.length) {
        toast.error("Vui lòng chọn một đáp án đúng!");
        return;
      }
      opts = validOptions;
      correct_answer = String.fromCharCode(65 + correctAnswerIndex);
    } else if (questionType === "essay") {
      if (essayRubric.length === 0) {
        toast.error("Vui lòng thêm ít nhất 1 tiêu chí Rubric cho câu hỏi tự luận!");
        return;
      }
      for (let i = 0; i < essayRubric.length; i++) {
        const r = essayRubric[i];
        if (!r.title.trim()) {
          toast.error(`Vui lòng nhập tên tiêu chí cho dòng Rubric thứ ${i + 1}!`);
          return;
        }
        if (!r.max_score || r.max_score <= 0) {
          toast.error(`Trọng số điểm của tiêu chí "${r.title}" phải lớn hơn 0!`);
          return;
        }
      }
      correct_answer = "";
    } else if (questionType === "project") {
      if (!projectDescription.trim()) {
        toast.error("Vui lòng nhập mô tả chi tiết dự án!");
        return;
      }
      correct_answer = "";
    } else {
      const blankMatches = questionContent.match(/\[\.\.\.\.*?\]/g) || [];
      if (blankMatches.length === 0) {
        toast.error("Câu hỏi điền từ phải chứa ít nhất một ký hiệu [...] để đánh dấu vị trí ô trống!");
        return;
      }
      const blankCount = blankMatches.length;
      const trimmedBlanks = fillBlankCorrectList.map((a) => a.trim());
      for (let i = 0; i < blankCount; i++) {
        if (!trimmedBlanks[i]) {
          toast.error(`Vui lòng nhập đầy đủ đáp án cho vị trí ô trống thứ ${i + 1}!`);
          return;
        }
      }
      correct_answer = JSON.stringify(trimmedBlanks.slice(0, blankCount));
    }

    try {
      setSavingQuestion(true);
      const payload: Partial<QuestionData> = {
        bank_id: selectedBank._id,
        question_type: questionType,
        content: questionContent.trim(),
        options: questionType === "multiple_choice" ? opts : [],
        correct_answer,
        explanation: (questionType !== "essay" && questionType !== "project") ? questionExplanation.trim() : "",
        difficulty: questionDifficulty,
        status: questionStatus,
        ...(questionType === "essay" ? {
          max_score: essayRubric.length > 0 ? essayRubric.reduce((acc, r) => acc + (Number(r.max_score) || 0), 0) || essayMaxScore : essayMaxScore,
          grading_guide: essayGradingGuide.trim(),
          rubric: essayRubric.filter((r) => r.title.trim().length > 0),
        } : {}),
        ...(questionType === "project" ? {
          project_description: projectDescription.trim(),
          project_criteria: projectCriteria.filter((c) => c.trim().length > 0),
        } : {}),
      };

      if (editingQuestion?._id) {
        await questionBankService.updateQuestion(editingQuestion._id, payload);
        toast.success("Cập nhật câu hỏi thành công!");
      } else {
        await questionBankService.createQuestion(payload);
        toast.success("Thêm câu hỏi thành công!");
      }

      setQuestionModalOpen(false);

      // Reload questions
      const list = await questionBankService.getQuestions(selectedBank._id);
      setQuestions(list);

      // Update counts
      refreshBanksList();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi lưu thông tin câu hỏi");
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleOpenDeleteQuestion = (q: QuestionData) => {
    setQuestionToDelete(q);
    setDeleteQuestionOpen(true);
  };

  const handleDeleteQuestionConfirm = async () => {
    if (!questionToDelete?._id || !selectedBank?._id) return;
    try {
      setDeletingQuestion(true);
      await questionBankService.deleteQuestion(questionToDelete._id);
      toast.success("Xóa câu hỏi thành công!");
      setDeleteQuestionOpen(false);

      // Reload list
      const list = await questionBankService.getQuestions(selectedBank._id);
      setQuestions(list);

      // Update count
      refreshBanksList();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa câu hỏi");
    } finally {
      setDeletingQuestion(false);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!selectedBank?._id) throw new Error("Vui lòng chọn ngân hàng câu hỏi trước khi import");
    const result = await questionBankService.importFile(selectedBank._id, file);
    const list = await questionBankService.getQuestions(selectedBank._id);
    setQuestions(list);
    refreshBanksList();
    return { added: result.added, skipped: result.skipped, message: result.message };
  };

  // Mock File Import Parser
  const handleImportSample = async () => {
    if (!selectedBank?._id) return;
    try {
      setImportingFile(true);
      // Generate some dummy questions locally to send to api
      const sampleQuestions = [
        {
          bank_id: selectedBank._id,
          question_type: "multiple_choice" as const,
          content: "Thuật toán nào phù hợp nhất để tìm đường đi ngắn nhất giữa tất cả các cặp đỉnh?",
          options: ["Dijkstra algoritmo", "Bellman-Ford algoritmo", "Floyd-Warshall algoritmo", "Kruskal algoritmo"],
          correct_answer: "Floyd-Warshall algoritmo",
          explanation: "Thuật toán Floyd-Warshall giải bài toán tìm đường đi ngắn nhất giữa mọi cặp đỉnh trong đồ thị có trọng số hướng.",
          difficulty: "hard" as const
        },
        {
          bank_id: selectedBank._id,
          question_type: "multiple_choice" as const,
          content: "Độ phức tạp thời gian trường hợp trung bình của tìm kiếm nhị phân là gì?",
          options: ["O(1)", "O(n)", "O(log n)", "O(n log n)"],
          correct_answer: "O(log n)",
          explanation: "Tìm kiếm nhị phân chia đôi không gian tìm kiếm ở mỗi bước nên độ phức tạp là logarithmic.",
          difficulty: "easy" as const
        }
      ];

      await Promise.all(sampleQuestions.map(q => questionBankService.createQuestion(q)));
      toast.success("Đã hoàn tất import! Đã thêm 2 câu hỏi mẫu.");

      // Reload list
      const list = await questionBankService.getQuestions(selectedBank._id);
      setQuestions(list);

      // Update count
      refreshBanksList();
      setImportModalOpen(false);
    } catch (error) {
      toast.error("Lỗi khi import file mẫu");
    } finally {
      setImportingFile(false);
    }
  };

  // Filtering calculations
  const filteredBanks = banks.filter((b) =>
    b.title.toLowerCase().includes(searchBank.toLowerCase())
  );

  useEffect(() => {
    setCurrentBankPage(1);
  }, [searchBank]);

  const totalBankPages = Math.ceil(filteredBanks.length / BANK_ITEMS_PER_PAGE);
  const startBankIndex = (currentBankPage - 1) * BANK_ITEMS_PER_PAGE;
  const paginatedBanks = filteredBanks.slice(
    startBankIndex,
    startBankIndex + BANK_ITEMS_PER_PAGE
  );

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch = q.content.toLowerCase().includes(searchQuestion.toLowerCase());
    const matchesDifficulty = difficultyFilter === "all" || q.difficulty === difficultyFilter;
    const matchesType = typeFilter === "all" || q.question_type === typeFilter;
    return matchesSearch && matchesDifficulty && matchesType;
  });

  useEffect(() => {
    setCurrentQuestionPage(1);
  }, [selectedBank?._id, searchQuestion, difficultyFilter, typeFilter]);

  const totalQuestionPages = Math.ceil(filteredQuestions.length / ITEMS_PER_PAGE);
  const startQuestionIndex = (currentQuestionPage - 1) * ITEMS_PER_PAGE;
  const paginatedQuestions = filteredQuestions.slice(
    startQuestionIndex,
    startQuestionIndex + ITEMS_PER_PAGE
  );

  const difficultyLabel = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Quản lý Ngân hàng câu hỏi
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tạo ngân hàng đề, phân loại môn học và quản lý danh sách câu hỏi trắc nghiệm / tự luận.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {canAdd && (
            <button
              onClick={handleOpenCreateBank}
              className="bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Thêm ngân hàng
            </button>
          )}
          {canAdd && (
            <button
              onClick={handleOpenCreateQuestion}
              className="bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Thêm câu hỏi
            </button>
          )}
          {canAdd && (
            <button
              onClick={() => setFileImportModalOpen(true)}
              className="bg-white text-slate-700 hover:bg-slate-50 font-bold py-2.5 px-4 rounded-[7px] text-xs transition-all flex items-center gap-1.5 cursor-pointer border border-slate-200 shadow-2xs"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" /> Import File
            </button>
          )}
        </div>
      </div>

      {/* ── Two Column Master-Detail Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Left Column: Danh sách ngân hàng */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200 rounded-[7px] p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Danh sách ngân hàng</h3>
              <p className="text-[11px] text-slate-400 font-medium">{filteredBanks.length} ngân hàng</p>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm ngân hàng..."
              value={searchBank}
              onChange={(e) => setSearchBank(e.target.value)}
              className="w-full bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
            />
          </div>

          <div className="flex flex-col space-y-3 max-h-[650px] overflow-y-auto pr-1">
            {loadingBanks ? (
              <div className="flex flex-col py-12 items-center text-slate-400 justify-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-[#0056D2]" />
                <span className="text-xs">Đang tải ngân hàng...</span>
              </div>
            ) : filteredBanks.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-[7px] p-6 text-slate-400 text-xs border border-dashed border-slate-200">
                Không tìm thấy ngân hàng nào.
              </div>
            ) : (
              paginatedBanks.map((bank) => {
                const isSelected = selectedBank?._id === bank._id;
                return (
                  <div
                    key={bank._id}
                    className={`cursor-pointer transition-all duration-150 border rounded-[7px] p-4 shadow-2xs hover:shadow-xs space-y-2.5 ${isSelected
                      ? "border-[#0056D2] bg-blue-50/40 ring-1 ring-[#0056D2]/30"
                      : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    onClick={() => setSelectedBank(bank)}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 leading-snug break-words flex-1">
                          {bank.title}
                        </h4>
                        <span className={`inline-block px-2 py-0.5 rounded-[7px] text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                          bank.status
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        }`}>
                          {bank.status ? "Hoạt động" : "Đã khóa"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-600">
                          {bank.bank_type === "essay" ? "Tự luận" : bank.bank_type === "project" ? "Project" : "Trắc nghiệm"}
                        </span>
                        <span>•</span>
                        <span>{bank.questionCount || 0} câu hỏi</span>
                      </div>
                    </div>

                    {(canEdit || canDelete) && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        {canEdit && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditBank(bank);
                            }}
                            className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                          >
                            Sửa
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDeleteBank(bank);
                            }}
                            className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Pagination for Bank List */}
          {filteredBanks.length > 0 && totalBankPages > 1 && (
            <div className="pt-2 flex items-center justify-between gap-1 text-xs text-slate-500 font-medium border-t border-slate-100">
              <span className="text-[11px]">
                {startBankIndex + 1}-{Math.min(startBankIndex + BANK_ITEMS_PER_PAGE, filteredBanks.length)} / {filteredBanks.length}
              </span>
              <div className="flex items-center gap-1">
                {/* First page << */}
                <button
                  type="button"
                  onClick={() => setCurrentBankPage(1)}
                  disabled={currentBankPage === 1}
                  title="Trang đầu"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>

                {/* Previous page < */}
                <button
                  type="button"
                  onClick={() => setCurrentBankPage((p) => Math.max(1, p - 1))}
                  disabled={currentBankPage === 1}
                  title="Trang trước"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {/* Page numbers with intelligent ellipsis */}
                {(() => {
                  let pageNumbers: (number | string)[] = [];
                  if (totalBankPages <= 5) {
                    pageNumbers = Array.from({ length: totalBankPages }, (_, i) => i + 1);
                  } else if (currentBankPage <= 3) {
                    pageNumbers = [1, 2, 3, 4, "...", totalBankPages];
                  } else if (currentBankPage >= totalBankPages - 2) {
                    pageNumbers = [1, "...", totalBankPages - 3, totalBankPages - 2, totalBankPages - 1, totalBankPages];
                  } else {
                    pageNumbers = [1, "...", currentBankPage - 1, currentBankPage, currentBankPage + 1, "...", totalBankPages];
                  }

                  return pageNumbers.map((item, idx) => {
                    if (item === "...") {
                      return (
                        <span key={`dots-b-${idx}`} className="px-0.5 text-slate-400 text-xs font-bold select-none">
                          ...
                        </span>
                      );
                    }
                    const pageNum = item as number;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentBankPage(pageNum)}
                        className={`h-7 min-w-[28px] px-1.5 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${
                          currentBankPage === pageNum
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
                  onClick={() => setCurrentBankPage((p) => Math.min(totalBankPages, p + 1))}
                  disabled={currentBankPage === totalBankPages}
                  title="Trang sau"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                {/* Last page >> */}
                <button
                  type="button"
                  onClick={() => setCurrentBankPage(totalBankPages)}
                  disabled={currentBankPage === totalBankPages}
                  title="Trang cuối"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Quản lý câu hỏi trong ngân hàng */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-[7px] p-5 sm:p-6 shadow-xs space-y-5">
          {selectedBank ? (
            <>
              {/* Header inside Right Card */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                    {selectedBank.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 font-medium">
                    Tổng số <strong className="text-slate-700">{questions.length}</strong> câu hỏi đang hiển thị
                  </p>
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
                    className="w-full bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={difficultyFilter}
                    onChange={(e) => setDifficultyFilter(e.target.value)}
                    className="text-xs rounded-[7px] h-9 border border-slate-200 bg-slate-50 px-3 py-1 outline-none text-slate-600 focus:border-[#0056D2]"
                  >
                    <option value="all">Mọi độ khó</option>
                    <option value="easy">Dễ</option>
                    <option value="medium">Trung bình</option>
                    <option value="hard">Khó</option>
                  </select>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="text-xs rounded-[7px] h-9 border border-slate-200 bg-slate-50 px-3 py-1 outline-none text-slate-600 focus:border-[#0056D2]"
                  >
                    <option value="all">Mọi loại</option>
                    <option value="multiple_choice">Trắc nghiệm</option>
                    <option value="fill_blank">Điền từ</option>
                  </select>
                </div>
              </div>

              {/* Questions Table (Exact Image 1 columns) */}
              <div className="overflow-x-auto rounded-[7px] border border-slate-200">
                {loadingQuestions ? (
                  <div className="flex flex-col items-center py-20 gap-2 text-slate-400">
                    <Loader2 className="h-7 w-7 animate-spin text-[#0056D2]" />
                    <span className="text-xs">Đang tải câu hỏi...</span>
                  </div>
                ) : filteredQuestions.length === 0 ? (
                  <div className="text-center py-16 text-slate-400 text-xs p-6 bg-slate-50/30">
                    Không tìm thấy câu hỏi nào. Nhấp vào <span className="font-bold text-[#0056D2]">Thêm câu hỏi</span> để soạn thảo.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold text-[11px] uppercase tracking-wider whitespace-nowrap">
                        <th className="py-3 px-3 w-10 text-center whitespace-nowrap">STT</th>
                        <th className="py-3 px-3 min-w-[180px] max-w-[260px] whitespace-nowrap">Nội dung câu hỏi</th>
                        <th className="py-3 px-3 min-w-[200px] max-w-[280px] whitespace-nowrap">ĐÁP ÁN / CHI TIẾT</th>
                        <th className="py-3 px-3 text-center w-24 whitespace-nowrap">Độ khó</th>
                        <th className="py-3 px-3 text-center w-28 whitespace-nowrap">Trạng thái</th>
                        {(canEdit || canDelete) && (
                          <th className="py-3 px-3 text-right w-24 whitespace-nowrap">Thao tác</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {paginatedQuestions.map((q, idx) => (
                        <tr key={q._id} className="hover:bg-slate-50/70 transition-colors">
                          {/* STT */}
                          <td className="py-3.5 px-3 text-center font-semibold text-slate-400">
                            {startQuestionIndex + idx + 1}
                          </td>

                          {/* Nội dung câu hỏi */}
                          <td className="py-3.5 px-3 max-w-[260px]">
                            <p className="font-bold text-slate-900 leading-snug line-clamp-2" title={stripHtml(q.content)}>
                              {stripHtml(q.content)}
                            </p>
                            {q.explanation && (
                              <p className="text-[10px] text-[#0056D2] font-medium mt-0.5 italic line-clamp-1" title={stripHtml(q.explanation)}>
                                Gợi ý: {stripHtml(q.explanation)}
                              </p>
                            )}
                          </td>

                          {/* Đáp án / Chi tiết */}
                          <td className="py-3.5 px-3 leading-relaxed max-w-[280px]">
                            {q.question_type === "multiple_choice" ? (
                              <div className="space-y-1.5 py-0.5">
                                {q.options && q.options.map((opt, i) => {
                                  const letter = String.fromCharCode(65 + i);
                                  const isCorrect =
                                    q.correct_answer?.length === 1 && /^[A-Z]$/.test(q.correct_answer)
                                      ? letter === q.correct_answer
                                      : opt === q.correct_answer;
                                  return (
                                    <div
                                      key={i}
                                      className="flex items-center gap-2 text-xs"
                                    >
                                      {isCorrect ? (
                                        <div className="h-4 w-4 rounded shrink-0 border border-emerald-600 bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px] shadow-2xs">
                                          ✓
                                        </div>
                                      ) : (
                                        <div className="h-4 w-4 rounded shrink-0 border border-slate-300 bg-white" />
                                      )}
                                      <span className={`line-clamp-1 ${isCorrect ? "font-normal text-slate-900" : "text-slate-500 font-normal"}`} title={stripHtml(opt)}>
                                        {stripHtml(opt)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : q.question_type === "essay" ? (
                              <p className="text-xs text-slate-800 font-normal leading-relaxed line-clamp-3" title={stripHtml(q.grading_guide || q.correct_answer || "")}>
                                {stripHtml(q.grading_guide || q.correct_answer || "Chưa có đáp án / hướng dẫn chấm")}
                              </p>
                            ) : q.question_type === "project" ? (
                              <div className="p-2 bg-amber-50/50 rounded-xl border border-amber-100 text-xs space-y-1">
                                {q.project_description && (
                                  <div className="text-[11px] text-slate-700 font-medium line-clamp-2" title={stripHtml(q.project_description)}>
                                    <span className="font-bold text-amber-900">Mô tả:</span> {stripHtml(q.project_description)}
                                  </div>
                                )}
                                {q.project_criteria && q.project_criteria.length > 0 && (
                                  <div className="text-[10px] text-slate-600 line-clamp-1">
                                    <span className="font-bold text-amber-900">Tiêu chí ({q.project_criteria.length}):</span> {q.project_criteria.join(", ")}
                                  </div>
                                )}
                              </div>
                            ) : (() => {
                              let blankAnswers: string[] = [];
                              try {
                                const p = JSON.parse(q.correct_answer);
                                blankAnswers = Array.isArray(p) ? p : [q.correct_answer];
                              } catch {
                                if (q.correct_answer?.includes("|")) {
                                  blankAnswers = q.correct_answer.split("|").map((s) => s.trim());
                                } else {
                                  blankAnswers = q.correct_answer ? [q.correct_answer] : [];
                                }
                              }
                              return (
                                <div className="space-y-1">
                                  {blankAnswers.map((a, ai) => (
                                    <div key={ai} className="text-xs text-slate-600 font-semibold">
                                      Ô [{ai + 1}]: <span className="underline">{a}</span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                          </td>

                          {/* Độ khó */}
                          <td className="py-3.5 px-3 text-center">
                            <span className="text-xs font-semibold text-slate-700">
                              {difficultyLabel[q.difficulty]}
                            </span>
                          </td>

                          {/* Trạng thái */}
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                              q.status
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 shadow-2xs"
                                : "bg-slate-50 text-slate-500 border-slate-200"
                            }`}>
                              {q.status ? "Hoạt động" : "Đã khóa"}
                            </span>
                          </td>

                          {/* Thao tác (Sửa, Xóa) */}
                          {(canEdit || canDelete) && (
                            <td className="py-3.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                {canEdit && (
                                  <button
                                    onClick={() => handleOpenEditQuestion(q)}
                                    className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                                  >
                                    Sửa
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => handleOpenDeleteQuestion(q)}
                                    className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                                  >
                                    Xóa
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Bottom Total Count & Pagination for Questions */}
              {filteredQuestions.length > 0 && (
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
                  <span>
                    Hiển thị {startQuestionIndex + 1} - {Math.min(startQuestionIndex + ITEMS_PER_PAGE, filteredQuestions.length)} / <strong className="text-slate-900 font-extrabold">{filteredQuestions.length}</strong> câu hỏi
                  </span>
                  {totalQuestionPages > 1 && (
                    <div className="flex items-center gap-1">
                      {/* First page << */}
                      <button
                        type="button"
                        onClick={() => setCurrentQuestionPage(1)}
                        disabled={currentQuestionPage === 1}
                        title="Trang đầu"
                        className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <ChevronsLeft className="h-3.5 w-3.5" />
                      </button>

                      {/* Previous page < */}
                      <button
                        type="button"
                        onClick={() => setCurrentQuestionPage((p) => Math.max(1, p - 1))}
                        disabled={currentQuestionPage === 1}
                        title="Trang trước"
                        className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>

                      {/* Page numbers with intelligent ellipsis */}
                      {(() => {
                        let pageNumbers: (number | string)[] = [];
                        if (totalQuestionPages <= 5) {
                          pageNumbers = Array.from({ length: totalQuestionPages }, (_, i) => i + 1);
                        } else if (currentQuestionPage <= 3) {
                          pageNumbers = [1, 2, 3, 4, "...", totalQuestionPages];
                        } else if (currentQuestionPage >= totalQuestionPages - 2) {
                          pageNumbers = [1, "...", totalQuestionPages - 3, totalQuestionPages - 2, totalQuestionPages - 1, totalQuestionPages];
                        } else {
                          pageNumbers = [1, "...", currentQuestionPage - 1, currentQuestionPage, currentQuestionPage + 1, "...", totalQuestionPages];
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
                              onClick={() => setCurrentQuestionPage(pageNum)}
                              className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${
                                currentQuestionPage === pageNum
                                  ? "bg-[#0056D2] text-[#fff] border-[#0056D2] shadow-2xs font-bold"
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
                        onClick={() => setCurrentQuestionPage((p) => Math.min(totalQuestionPages, p + 1))}
                        disabled={currentQuestionPage === totalQuestionPages}
                        title="Trang sau"
                        className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>

                      {/* Last page >> */}
                      <button
                        type="button"
                        onClick={() => setCurrentQuestionPage(totalQuestionPages)}
                        disabled={currentQuestionPage === totalQuestionPages}
                        title="Trang cuối"
                        className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <ChevronsRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-24 text-slate-400 text-xs">
              Vui lòng chọn một ngân hàng ở danh sách bên trái để xem câu hỏi.
            </div>
          )}
        </div>
      </div>

      {/* ==================== CREATE/EDIT BANK MODAL ==================== */}
      <Dialog open={bankModalOpen} onOpenChange={setBankModalOpen}>
        <DialogContent className="max-w-lg rounded-[28px] p-6 sm:p-8 border border-slate-200 shadow-2xl">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="text-xl font-bold text-slate-900 text-center w-full">
              {editingBank ? "Cập nhật ngân hàng câu hỏi" : "Tạo ngân hàng câu hỏi"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBank} className="space-y-5 pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="bankname" className="text-xs font-bold text-slate-700">Tên ngân hàng <span className="text-rose-500">*</span></Label>
              <Input
                id="bankname"
                placeholder="Ví dụ: Ngân hàng câu hỏi phần Tree & Graph"
                value={bankTitle}
                onChange={(e) => setBankTitle(e.target.value)}
                required
                className="rounded-2xl h-11 text-sm border-slate-200 focus:border-[#0056D2]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">Loại ngân hàng <span className="text-rose-500">*</span></Label>
              <div className="flex items-center gap-2">
                {[
                  { id: "multiple_choice", label: "Trắc nghiệm" },
                  { id: "essay", label: "Tự luận" },
                  { id: "project", label: "Project" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBankType(t.id as any)}
                    disabled={
                      !!editingBank &&
                      (((editingBank.questionCount || 0) > 0) || (editingBank._id === selectedBank?._id && questions.length > 0))
                    }
                    className={`flex-1 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      bankType === t.id
                        ? "bg-[#0056D2] text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    } disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {!!editingBank && (((editingBank.questionCount || 0) > 0) || (editingBank._id === selectedBank?._id && questions.length > 0)) && (
                <p className="text-[11px] text-amber-600 font-medium italic mt-1">
                  * Ngân hàng đã có câu hỏi, không thể thay đổi loại ngân hàng.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bankdesc" className="text-xs font-bold text-slate-700">Mô tả</Label>
              <textarea
                id="bankdesc"
                placeholder="Mô tả nội dung các chương học hoặc độ bao phủ kiến thức..."
                value={bankDescription}
                onChange={(e) => setBankDescription(e.target.value)}
                className="w-full text-xs rounded-2xl p-3.5 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none h-20 bg-white resize-none text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2 px-1 pt-1">
              <input
                type="checkbox"
                id="bankstatus"
                checked={bankStatus}
                onChange={(e) => setBankStatus(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0056D2] focus:ring-[#0056D2]/30 cursor-pointer"
              />
              <Label htmlFor="bankstatus" className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
                Trạng thái: Hoạt động (Cho phép sử dụng ngân hàng để tạo đề thi)
              </Label>
            </div>

            <DialogFooter className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setBankModalOpen(false)} className="rounded-full px-6 h-10 text-xs font-semibold border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer">
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={savingBank} className="rounded-full px-8 h-10 bg-[#0056D2] hover:bg-[#0046b8] text-white text-xs font-bold shadow-md cursor-pointer">
                {savingBank ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu ngân hàng"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== DELETE BANK CONFIRM MODAL ==================== */}
      <Dialog open={deleteBankOpen} onOpenChange={setDeleteBankOpen}>
        <DialogContent className="max-w-sm text-center p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 mx-auto mb-4">
            <Trash2 className="h-6 w-6" />
          </div>
          <DialogTitle className="text-lg font-bold text-center">Xóa ngân hàng câu hỏi?</DialogTitle>
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
            Bạn có chắc muốn xóa ngân hàng <strong>{bankToDelete?.title}</strong>?
            <br />
            <strong className="text-red-500 font-bold">Hành động này sẽ xóa toàn bộ câu hỏi bên trong ngân hàng này!</strong>
          </p>
          <DialogFooter className="flex sm:justify-center gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeleteBankOpen(false)} className="rounded-xl h-10 text-xs w-24">
              Hủy
            </Button>
            <Button
              onClick={handleDeleteBankConfirm}
              disabled={deletingBank}
              className="bg-destructive text-white hover:bg-destructive/90 rounded-xl h-10 text-xs w-24 font-bold"
            >
              {deletingBank ? <Loader2 className="h-4 w-4 animate-spin" /> : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== CREATE/EDIT QUESTION MODAL ==================== */}
      <Dialog open={questionModalOpen} onOpenChange={setQuestionModalOpen}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[88vh] overflow-y-auto rounded-[28px] p-6 sm:p-8 border border-slate-200 shadow-2xl">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="text-xl font-bold text-slate-900 text-center w-full">
              {editingQuestion ? "Cập nhật câu hỏi ngân hàng" : "Thêm mới câu hỏi ngân hàng"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveQuestion} className="space-y-5 pt-3">
            {/* Top Bar: Loại câu hỏi + Độ khó + Trạng thái (Select Options trên CÙNG 1 HÀNG) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              {/* Loại câu hỏi */}
              <div className="space-y-1.5">
                <Label htmlFor="qtype" className="text-xs font-bold text-slate-700">
                  Loại câu hỏi <span className="text-rose-500">*</span>
                </Label>
                <select
                  id="qtype"
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as any)}
                  disabled={selectedBank?.bank_type === "essay" || selectedBank?.bank_type === "project"}
                  className="w-full text-xs rounded-2xl h-10 border border-slate-200 bg-white px-3.5 py-2 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 font-semibold text-slate-800 shadow-2xs cursor-pointer disabled:bg-slate-100 disabled:opacity-80 disabled:cursor-not-allowed"
                >
                  {selectedBank?.bank_type === "essay" ? (
                    <option value="essay">Tự luận</option>
                  ) : selectedBank?.bank_type === "project" ? (
                    <option value="project">Project</option>
                  ) : (
                    <>
                      <option value="multiple_choice">Trắc nghiệm</option>
                      <option value="fill_blank">Điền từ</option>
                    </>
                  )}
                </select>
              </div>

              {/* Độ khó */}
              <div className="space-y-1.5">
                <Label htmlFor="qdiff" className="text-xs font-bold text-slate-700">Độ khó</Label>
                <select
                  id="qdiff"
                  value={questionDifficulty}
                  onChange={(e) => setQuestionDifficulty(e.target.value as any)}
                  className="w-full text-xs rounded-2xl h-10 border border-slate-200 bg-white px-3.5 py-2 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 font-semibold text-slate-800 shadow-2xs cursor-pointer"
                >
                  <option value="easy">Dễ</option>
                  <option value="medium">Trung bình</option>
                  <option value="hard">Khó</option>
                </select>
              </div>

              {/* Trạng thái */}
              <div className="space-y-1.5">
                <Label htmlFor="qstatus" className="text-xs font-bold text-slate-700">Trạng thái</Label>
                <select
                  id="qstatus"
                  value={questionStatus ? "active" : "locked"}
                  onChange={(e) => setQuestionStatus(e.target.value === "active")}
                  className="w-full text-xs rounded-2xl h-10 border border-slate-200 bg-white px-3.5 py-2 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none font-semibold text-slate-800 shadow-2xs cursor-pointer"
                >
                  <option value="active">Đang hoạt động</option>
                  <option value="locked">Đã khóa</option>
                </select>
              </div>
            </div>

            {/* Nội dung câu hỏi Textarea */}
            <div className="space-y-2">
              <Label htmlFor="qcontent" className="text-xs font-bold text-slate-700">
                {questionType === "project" ? "Tên dự án / Yêu cầu chính" : questionType === "essay" ? "Nội dung câu hỏi tự luận" : "Nội dung câu hỏi"} <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="qcontent"
                placeholder={
                  questionType === "project"
                    ? "Nhập tên hoặc đề bài dự án..."
                    : questionType === "essay"
                      ? "Nhập đề bài câu hỏi tự luận..."
                      : "Nhập câu hỏi... Đối với câu hỏi điền từ, dùng [...] đại diện cho vị trí điền khuyết."
                }
                value={questionContent}
                onChange={(e) => setQuestionContent(e.target.value)}
                required
                className="w-full text-sm rounded-2xl p-4 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none h-28 bg-white shadow-2xs text-slate-800 placeholder:text-slate-400"
              />
            </div>

            {/* Answers Section (Format per Image 2 & Image 3) */}
            {questionType === "multiple_choice" ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-800 tracking-wide">Các lựa chọn đáp án</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setQuestionOptions([...questionOptions, ""])}
                    className="h-8 text-xs px-4 rounded-full border border-dashed border-[#0056D2]/40 text-[#0056D2] bg-blue-50/50 hover:bg-blue-100/50 font-bold cursor-pointer"
                  >
                    + Thêm đáp án
                  </Button>
                </div>
                <div className="space-y-3">
                  {questionOptions.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-3">
                      <span className="text-xs font-bold w-6 shrink-0 text-slate-700 text-center">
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
                        className="rounded-2xl h-11 flex-1 text-xs border-slate-200 focus:border-[#0056D2]"
                      />
                      <button
                        type="button"
                        onClick={() => setCorrectAnswerIndex(oIdx)}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 border ${
                          correctAnswerIndex === oIdx
                            ? "bg-emerald-50 text-emerald-700 border-emerald-400 shadow-2xs"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="correctAnswer"
                          checked={correctAnswerIndex === oIdx}
                          onChange={() => setCorrectAnswerIndex(oIdx)}
                          className="h-3.5 w-3.5 text-emerald-600 cursor-pointer"
                        />
                        <span>{correctAnswerIndex === oIdx ? "Đúng" : "Đúng"}</span>
                      </button>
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
                          className="px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-full text-xs font-bold transition-all cursor-pointer border border-rose-100"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : questionType === "essay" ? (
              <div className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50/40 p-5">
                {/* Đáp án tham khảo / Hướng dẫn chấm (không bắt buộc) */}
                <div className="space-y-2">
                  <Label htmlFor="essayGradingGuide" className="text-xs font-bold text-slate-800">
                    Đáp án tham khảo / Hướng dẫn chấm <span className="text-slate-400 font-normal">(không bắt buộc)</span>
                  </Label>
                  <textarea
                    id="essayGradingGuide"
                    placeholder="- Ý 1: ... &#10;- Ý 2: ..."
                    value={essayGradingGuide}
                    onChange={(e) => setEssayGradingGuide(e.target.value)}
                    className="w-full text-xs rounded-2xl p-4 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none h-24 bg-white shadow-2xs text-slate-800 placeholder:text-slate-400 leading-relaxed"
                  />
                </div>

                {/* ── Rubric Table ── */}
                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-800 flex items-center gap-2">
                        Bảng tiêu chí Rubric
                        <span className="text-[10px] font-bold bg-[#0056D2]/10 text-[#0056D2] px-2.5 py-0.5 rounded-full border border-[#0056D2]/20">
                          Tổng {(essayRubric.reduce((acc, r) => acc + (Number(r.max_score) || 0), 0) || essayMaxScore).toFixed(1)} điểm
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                        4 mức độ: Xuất sắc · Tốt · Đạt · Chưa đạt
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddRubricCriterion}
                      className="h-8 text-[11px] px-3.5 rounded-full border border-dashed border-[#0056D2]/50 text-[#0056D2] bg-white hover:bg-[#0056D2]/5 font-bold shrink-0 cursor-pointer"
                    >
                      + Thêm tiêu chí
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse table-fixed">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-700 font-extrabold text-xs">
                          <th className="py-3 px-3 text-left bg-slate-50/50 w-[22%]">Tiêu chí đánh giá</th>
                          <th className="py-3 px-2 text-center border-l border-slate-100 bg-slate-50/50 w-[12%]">
                            Trọng số<br /><span className="text-[11px] font-semibold text-slate-500">(điểm)</span>
                          </th>
                          <th className="py-3 px-2 text-center border-l border-slate-100 bg-slate-50/50" colSpan={4}>
                            Mức độ & mô tả
                          </th>
                          <th className="py-3 px-2 text-center border-l border-slate-100 bg-slate-50/50 w-[6%]">Xóa</th>
                        </tr>
                        <tr className="border-b border-slate-200 text-xs font-bold">
                          <th colSpan={2} className="bg-white"></th>
                          <th className="py-2 px-2 text-center border-l border-slate-100 w-[15%] bg-emerald-50/40 text-emerald-700 font-extrabold text-[12px]">Xuất sắc</th>
                          <th className="py-2 px-2 text-center border-l border-slate-100 w-[15%] bg-[#0056D2]/5 text-[#0056D2] font-extrabold text-[12px]">Tốt</th>
                          <th className="py-2 px-2 text-center border-l border-slate-100 w-[15%] bg-amber-50/40 text-amber-700 font-extrabold text-[12px]">Đạt</th>
                          <th className="py-2 px-2 text-center border-l border-slate-100 w-[15%] bg-rose-50/40 text-rose-700 font-extrabold text-[12px]">Chưa đạt</th>
                          <th className="bg-white"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150">
                        {essayRubric.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center">
                              <p className="text-slate-400 text-xs">Chưa có tiêu chí nào.</p>
                              <p className="text-slate-400 text-[11px] mt-1">Nhấn <span className="font-semibold text-[#0056D2]">+ Thêm tiêu chí</span> để bắt đầu.</p>
                            </td>
                          </tr>
                        ) : (
                          essayRubric.map((criterion, cIdx) => (
                            <tr key={cIdx} className="hover:bg-slate-50/40 transition-colors">
                              {/* Tiêu chí đánh giá */}
                              <td className="p-2.5 align-middle">
                                <input
                                  type="text"
                                  value={criterion.title}
                                  onChange={(e) => handleUpdateRubricCriterionTitle(cIdx, e.target.value)}
                                  className="font-bold text-slate-900 w-full outline-none border border-transparent hover:border-slate-300 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 hover:bg-white focus:bg-white rounded-full px-3 py-1.5 bg-transparent text-xs text-center transition-all placeholder:font-normal placeholder:text-slate-300 cursor-pointer focus:cursor-text"
                                  placeholder="Tên tiêu chí..."
                                />
                              </td>

                              {/* Trọng số (điểm) */}
                              <td className="p-2.5 align-middle text-center border-l border-slate-100">
                                <input
                                  type="number"
                                  step="any"
                                  min={0.1}
                                  value={criterion.max_score}
                                  onChange={(e) => handleUpdateRubricCriterionScore(cIdx, Number(e.target.value))}
                                  className="w-14 h-8 text-center font-extrabold border border-transparent hover:border-slate-300 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 hover:bg-white focus:bg-white rounded-full py-1 px-1 text-xs text-slate-900 outline-none bg-transparent transition-all mx-auto cursor-pointer focus:cursor-text"
                                />
                              </td>

                              {/* 4 Mức độ (Xuất sắc, Tốt, Đạt, Chưa đạt) */}
                              {[1.0, 0.75, 0.5, 0].map((factor, fIdx) => {
                                const level = criterion.levels?.[fIdx] || {
                                  label: fIdx === 0 ? "Xuất sắc" : fIdx === 1 ? "Tốt" : fIdx === 2 ? "Đạt" : "Chưa đạt",
                                  score: Number((criterion.max_score * factor).toFixed(2)),
                                  description: ""
                                };
                                const scoreNum = level.score ?? Number((criterion.max_score * factor).toFixed(2));
                                const scoreColors = [
                                  "text-emerald-700 font-bold",
                                  "text-[#0056D2] font-bold",
                                  "text-amber-700 font-bold",
                                  "text-rose-600 font-bold"
                                ];
                                return (
                                  <td key={fIdx} className="p-2 align-top border-l border-slate-100">
                                    <textarea
                                      value={level.description || ""}
                                      onChange={(e) => handleUpdateRubricLevelDesc(cIdx, fIdx, e.target.value)}
                                      placeholder={`Mô tả...`}
                                      className="w-full text-[11px] p-1.5 rounded-xl border border-transparent hover:border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 hover:bg-white focus:bg-white outline-none resize-none h-14 bg-transparent text-slate-700 placeholder:text-slate-300 leading-tight transition-all"
                                    />
                                    <div className="flex items-center justify-center gap-1 mt-1 text-[11px]">
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        max={fIdx === 0 ? criterion.max_score : (criterion.levels?.[fIdx - 1]?.score ?? criterion.max_score)}
                                        value={scoreNum}
                                        onChange={(e) => handleUpdateRubricLevelScore(cIdx, fIdx, Number(e.target.value))}
                                        className={`w-10 text-center font-extrabold outline-none border-b border-slate-200 focus:border-[#0056D2] bg-transparent ${scoreColors[fIdx]}`}
                                      />
                                      <span className="text-slate-400 font-normal select-none">điểm</span>
                                    </div>
                                  </td>
                                );
                              })}

                              {/* Xóa */}
                              <td className="p-1.5 text-center align-middle border-l border-slate-100">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRubricCriterion(cIdx)}
                                  className="text-slate-300 hover:text-rose-500 transition-colors p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer mx-auto block"
                                  title="Xóa tiêu chí"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : questionType === "project" ? (
              <div className="space-y-4 p-5 rounded-2xl bg-amber-50/40 border border-amber-100">
                <div className="space-y-1.5">
                  <Label htmlFor="projectDescription" className="text-xs font-bold uppercase text-amber-900">
                    Mô tả chi tiết dự án
                  </Label>
                  <textarea
                    id="projectDescription"
                    placeholder="Mô tả bối cảnh, kết quả đầu ra mong muốn và hướng dẫn thực hiện dự án..."
                    value={projectDescription}
                    onChange={(e) => setProjectDescription(e.target.value)}
                    className="w-full text-xs rounded-2xl p-3.5 border border-amber-200 focus:border-amber-500 focus:ring-1 focus:ring-amber-300 outline-none h-24 bg-white resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase text-amber-900">
                      Tiêu chí đánh giá Project ({projectCriteria.length})
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setProjectCriteria([...projectCriteria, ""])}
                      className="h-8 text-xs px-3.5 rounded-full border border-dashed text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 font-bold"
                    >
                      + Thêm tiêu chí
                    </Button>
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
                            placeholder={`Tiêu chí ${cIdx + 1}...`}
                            value={criterion}
                            onChange={(e) => {
                              const updated = [...projectCriteria];
                              updated[cIdx] = e.target.value;
                              setProjectCriteria(updated);
                            }}
                            className="rounded-2xl h-10 text-xs border-amber-200 bg-white flex-1"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              setProjectCriteria(projectCriteria.filter((_, i) => i !== cIdx));
                            }}
                            className="h-9 px-2 text-rose-600 hover:bg-rose-50 rounded-xl"
                          >
                            Xóa
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : questionType === "fill_blank" ? (() => {
              const blankCount = Math.max(1, (questionContent.match(/\[\.\.\.\.*?\]/g) || []).length);
              return (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-800">
                      Đáp án điền từ ({blankCount} ô trống)
                    </Label>
                    <p className="text-xs text-slate-400 italic">
                      Dùng <code className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono text-[11px] border border-slate-200">[...]</code> trong câu hỏi để đánh dấu ô trống
                    </p>
                  </div>
                  <div className="space-y-3">
                    {Array.from({ length: blankCount }).map((_, bIdx) => (
                      <div key={bIdx} className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-700 w-12 shrink-0 text-right">
                          Ô [{bIdx + 1}]:
                        </span>
                        <Input
                          placeholder={`Đáp án cho ô trống thứ ${bIdx + 1}...`}
                          value={fillBlankCorrectList[bIdx] ?? ""}
                          onChange={(e) => {
                            const updated = [...fillBlankCorrectList];
                            while (updated.length <= bIdx) updated.push("");
                            updated[bIdx] = e.target.value;
                            setFillBlankCorrectList(updated);
                          }}
                          required
                          className="rounded-2xl h-11 flex-1 text-xs border-slate-200 focus:border-[#0056D2]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })() : null}

            {/* Giải thích / Lời giải */}
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="qexp" className="text-xs font-bold text-slate-800">Giải thích / Lời giải</Label>
              <textarea
                id="qexp"
                placeholder="Giải thích tại sao đáp án này đúng để hỗ trợ ôn tập..."
                value={questionExplanation}
                onChange={(e) => setQuestionExplanation(e.target.value)}
                className="w-full text-xs rounded-2xl p-4 border border-slate-200 focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none h-24 bg-white shadow-2xs text-slate-800 placeholder:text-slate-400"
              />
            </div>

            {/* Modal Footer Action Buttons */}
            <DialogFooter className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuestionModalOpen(false)}
                className="rounded-full px-6 h-10 text-xs font-semibold border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={savingQuestion}
                className="rounded-full px-8 h-10 bg-[#0056D2] hover:bg-[#0046b8] text-white text-xs font-bold shadow-md cursor-pointer"
              >
                {savingQuestion ? <Loader2 className="h-4 w-4 animate-spin" /> : editingQuestion ? "Cập nhật câu hỏi" : "Lưu câu hỏi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== DELETE QUESTION CONFIRM MODAL ==================== */}
      <Dialog open={deleteQuestionOpen} onOpenChange={setDeleteQuestionOpen}>
        <DialogContent className="max-w-sm text-center p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 mx-auto mb-4">
            <Trash2 className="h-6 w-6" />
          </div>
          <DialogTitle className="text-lg font-bold text-center">Xóa câu hỏi?</DialogTitle>
          <p className="text-[12.5px] text-muted-foreground mt-2 leading-relaxed">
            Bạn có chắc chắn muốn xóa câu hỏi này khỏi ngân hàng? Câu hỏi này sẽ không thể khôi phục lại.
          </p>
          <DialogFooter className="flex sm:justify-center gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeleteQuestionOpen(false)} className="rounded-xl h-10 text-xs w-24">
              Hủy
            </Button>
            <Button
              onClick={handleDeleteQuestionConfirm}
              disabled={deletingQuestion}
              className="bg-destructive text-white hover:bg-destructive/90 rounded-xl h-10 text-xs w-24 font-bold"
            >
              {deletingQuestion ? <Loader2 className="h-4 w-4 animate-spin" /> : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== IMPORT MODAL ==================== */}
      <Dialog open={importModalOpen} onOpenChange={setImportModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Import câu hỏi</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Bạn có thể dễ dàng tải lên tệp CSV/Excel chứa danh sách câu hỏi hoặc nhấn nút bên dưới để tự động tạo nhanh 2 câu hỏi mẫu vào ngân hàng hiện tại: <strong className="text-foreground">{selectedBank?.title}</strong>.
            </p>
            <div className="border border-dashed rounded-xl p-8 text-center flex flex-col items-center justify-center bg-muted/20">
              <Upload className="h-8 w-8 text-muted-foreground opacity-60 mb-2" />
              <span className="text-xs font-bold text-muted-foreground">Kéo thả tệp tin hoặc click để chọn</span>
              <span className="text-[10px] text-muted-foreground/80 mt-1">Hỗ trợ các định dạng .xlsx, .csv (Tối đa 5MB)</span>
            </div>

            <DialogFooter className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setImportModalOpen(false)} className="rounded-xl h-10 text-xs">
                Đóng
              </Button>
              <Button onClick={handleImportSample} disabled={importingFile} className="gradient-brand text-white rounded-xl h-10 text-xs font-semibold shadow-md">
                {importingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : "Import câu hỏi mẫu"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <FileImportModal
        open={fileImportModalOpen}
        onOpenChange={setFileImportModalOpen}
        onImport={handleImportFile}
        quizType={selectedBank?.bank_type || "multiple_choice"}
      />
    </div>
  );
}
