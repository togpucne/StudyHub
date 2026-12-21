import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  Code2,
  ExternalLink,
  Sun,
  Moon,
  Upload
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import RichTextEditor from "@/components/ui/RichTextEditor";
import { quizService, QuizData, QuizQuestionData, TestCaseItem } from "@/services/quiz/quiz.service";
import type { UdemyCourse } from "@/types";

interface ProjectQuizModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingQuiz: QuizData | null;
  courses?: UdemyCourse[];
  onSaved: (savedQuiz: QuizData) => void;
}

export const ProjectQuizModal: React.FC<ProjectQuizModalProps> = ({
  open,
  onOpenChange,
  editingQuiz,
  onSaved
}) => {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);

  // Step 1: Thông tin chung
  const [title, setTitle] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("JavaScript (Node.js)");
  const [difficulty, setDifficulty] = useState("Trung bình");
  const [maxScore, setMaxScore] = useState<number>(10);
  const [duration, setDuration] = useState<number>(2);
  const [durationUnit, setDurationUnit] = useState<string>("Giờ");
  const [courseId, setCourseId] = useState("");

  // Step 2: Đề bài, Yêu cầu, Test case & Code Bài Giải
  const [problemContent, setProblemContent] = useState("");
  const [solutionCode, setSolutionCode] = useState("");
  const [requirements, setRequirements] = useState<string[]>([]);
  const [newRequirementText, setNewRequirementText] = useState("");
  const [testCases, setTestCases] = useState<TestCaseItem[]>([]);

  // Step 3: Cài đặt

  const [autoRunTests, setAutoRunTests] = useState(true);
  const [aiGrading, setAiGrading] = useState(true);
  const [aiFeedback, setAiFeedback] = useState(true);
  const [submissionMethods, setSubmissionMethods] = useState<string[]>(["code_editor", "github"]);
  
  // Theme mode
  const [editorTheme, setEditorTheme] = useState<"dark" | "light">("dark");

  const generateProjectCode = () => {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(100 + Math.random() * 900);
    return `PROJ_${dateStr}_${rand}`;
  };

  const handleSolutionFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === "string") {
        setSolutionCode(content);
        toast.success(`Đã tải lên file code bài giải: ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    if (!open) return;

    setActiveStep(1);
    if (editingQuiz) {
      setTitle(editingQuiz.title || "");
      setProjectCode(editingQuiz.project_code || generateProjectCode());
      setDescription(editingQuiz.description || "");
      setLanguage(editingQuiz.language || "JavaScript (Node.js)");
      setDifficulty(editingQuiz.difficulty || "Trung bình");
      setMaxScore(editingQuiz.max_score || 10);
      setDuration(editingQuiz.duration || 2);
      setDurationUnit(editingQuiz.duration_unit || "Giờ");
      setCourseId(
        editingQuiz.course_id
          ? typeof editingQuiz.course_id === "object"
            ? editingQuiz.course_id._id
            : editingQuiz.course_id
          : ""
      );

      const firstQ = editingQuiz.questions && editingQuiz.questions.length > 0 ? editingQuiz.questions[0] : null;
      if (firstQ) {
        setProblemContent(firstQ.content || firstQ.project_description || "");
        setSolutionCode(firstQ.solution_code || firstQ.sampleAnswer || firstQ.correct_answer || "");

        const loadedReqs = (firstQ.requirements && firstQ.requirements.length > 0)
          ? firstQ.requirements
          : (firstQ.project_criteria && firstQ.project_criteria.length > 0)
          ? firstQ.project_criteria
          : [];
        setRequirements(loadedReqs);

        const loadedTCs = (firstQ.test_cases && firstQ.test_cases.length > 0)
          ? firstQ.test_cases
          : (firstQ.testCases && firstQ.testCases.length > 0)
          ? firstQ.testCases
          : [];
        setTestCases(loadedTCs);

        setAutoRunTests(firstQ.auto_run_tests !== false);
        setAiGrading(firstQ.ai_grading !== false);
        setAiFeedback(firstQ.ai_feedback !== false);
        setSubmissionMethods(firstQ.submission_methods && firstQ.submission_methods.length > 0 ? firstQ.submission_methods : ["code_editor", "github"]);
      } else {
        setProblemContent("");
        setSolutionCode("");
        setRequirements([]);
        setTestCases([]);
      }
    } else {
      // Defaults
      setTitle("");
      setProjectCode(generateProjectCode());
      setDescription("");
      setLanguage("JavaScript (Node.js)");
      setDifficulty("Dễ");
      setMaxScore(100);
      setDuration(15);
      setDurationUnit("Giờ");
      setCourseId("");
      setProblemContent("");
      setSolutionCode("");
      setRequirements([]);
      setTestCases([]);
      setAutoRunTests(true);
      setAiGrading(true);
      setAiFeedback(true);
      setSubmissionMethods(["code_editor", "github"]);
    }
  }, [open, editingQuiz]);

  const getEmbedUrl = (lang: string) => {
    let slug = "javascript";
    const l = (lang || "").toLowerCase().trim();
    if (l === "c" || l.includes("c (") || l.startsWith("c ") || l.includes("gcc") || l.includes("clang")) {
      if (!l.includes("c++") && !l.includes("cpp") && !l.includes("c#") && !l.includes("csharp")) {
        slug = "c";
      }
    } else if (l.includes("c++") || l.includes("cpp")) slug = "cpp";
    else if (l.includes("c#") || l.includes("csharp")) slug = "csharp";
    else if (l.includes("python")) slug = "python";
    else if (l.includes("java") && !l.includes("script")) slug = "java";
    else if (l.includes("php")) slug = "php";
    else if (l.includes("html")) slug = "html";
    else if (l.includes("typescript") || l.includes("ts")) slug = "typescript";
    else if (l.includes("go")) slug = "go";
    else if (l.includes("rust")) slug = "rust";
    else if (l.includes("ruby")) slug = "ruby";
    else if (l.includes("kotlin")) slug = "kotlin";
    else if (l.includes("swift")) slug = "swift";
    return `https://onecompiler.com/embed/${slug}?codeChangeEvent=true&theme=${editorTheme}`;
  };

  const handleAddRequirement = () => {
    if (!newRequirementText.trim()) return;
    setRequirements([...requirements, newRequirementText.trim()]);
    setNewRequirementText("");
  };

  const handleRemoveRequirement = (index: number) => {
    setRequirements(requirements.filter((_, i) => i !== index));
  };

  const handleAddTestCase = () => {
    const newId = String(testCases.length + 1);
    setTestCases([...testCases, { id: newId, input: "", expected: "", score: 20 }]);
  };

  const handleUpdateTestCase = (index: number, field: keyof TestCaseItem, value: any) => {
    const updated = [...testCases];
    updated[index] = { ...updated[index], [field]: value };
    setTestCases(updated);
  };

  const handleRemoveTestCase = (index: number) => {
    setTestCases(testCases.filter((_, i) => i !== index));
  };

  const totalTestCasePoints = testCases.reduce((sum, tc) => sum + (Number(tc.score) || 0), 0);

  const handleSubmit = async () => {
    const autoTitle =
      title.trim() ||
      problemContent.replace(/<[^>]*>/g, "").slice(0, 50).trim() ||
      `Bài tập Project ${language}`;

    if (testCases.length === 0) {
      toast.error("Vui lòng tạo ít nhất 1 test case mẫu cho bài tập!");
      return;
    }

    if (totalTestCasePoints !== 10) {
      toast.error(
        `Tổng điểm các test case (${totalTestCasePoints} điểm) phải bằng đúng 10 điểm!`
      );
      return;
    }

    try {
      setSaving(true);

      const projectQuestion: QuizQuestionData = {
        question_type: "project",
        content: problemContent || autoTitle,
        correct_answer: solutionCode,
        solution_code: solutionCode,
        sampleAnswer: solutionCode,
        difficulty: difficulty as any,
        project_description: problemContent,
        project_criteria: requirements,
        language,
        requirements,
        test_cases: testCases,
        testCases,
        auto_run_tests: autoRunTests,
        ai_grading: aiGrading,
        ai_feedback: aiFeedback,
        submission_methods: submissionMethods
      };

      const payload: Partial<QuizData> = {
        title: autoTitle,
        project_code: projectCode || generateProjectCode(),
        description: description.trim() || autoTitle,
        quiz_type: "project",
        course_id: courseId || undefined,
        question_count: 1,
        duration: Number(duration),
        duration_unit: durationUnit,
        max_score: Number(maxScore),
        difficulty,
        language,
        shuffle_questions: false,
        status: "open",
        questions: [projectQuestion]
      };

      let result: QuizData;
      if (editingQuiz?._id) {
        result = await quizService.updateQuiz(editingQuiz._id, payload);
        toast.success("Cập nhật bài tập Project thành công!");
      } else {
        result = await quizService.createQuiz(payload);
        toast.success("Tạo bài tập Project thành công!");
      }

      onSaved(result);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Có lỗi xảy ra khi lưu bài tập");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[94vw] max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden bg-slate-50 rounded-[7px] border border-slate-200 shadow-xl">
        {/* Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {editingQuiz ? "Chỉnh sửa bài tập Project" : "Tạo bài tập Project"}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Thiết lập bài tập lập trình qua 3 bước (Tối đa 1 câu hỏi project)
            </p>
          </div>
        </div>

        {/* 3-Step Wizard Navigation */}
        <div className="bg-white px-6 py-3 border-b border-slate-200 flex items-center justify-center text-xs font-semibold">
          <div className="flex items-center gap-6 md:gap-12">
            {/* Step 1 */}
            <button
              type="button"
              onClick={() => setActiveStep(1)}
              className={`flex items-center gap-2 pb-1 border-b-2 transition-all ${
                activeStep === 1
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-[7px] text-[11px] flex items-center justify-center font-bold ${
                  activeStep === 1
                    ? "bg-blue-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                1
              </span>
              <span>Thông tin chung</span>
            </button>

            <ChevronRight className="w-4 h-4 text-slate-300" />

            {/* Step 2 */}
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className={`flex items-center gap-2 pb-1 border-b-2 transition-all ${
                activeStep === 2
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-[7px] text-[11px] flex items-center justify-center font-bold ${
                  activeStep === 2
                    ? "bg-blue-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                2
              </span>
              <span>Đề bài & Test case</span>
            </button>

            <ChevronRight className="w-4 h-4 text-slate-300" />

            {/* Step 3 */}
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className={`flex items-center gap-2 pb-1 border-b-2 transition-all ${
                activeStep === 3
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-[7px] text-[11px] flex items-center justify-center font-bold ${
                  activeStep === 3
                    ? "bg-blue-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                3
              </span>
              <span>Code Editor & Chấm AI</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 1: THÔNG TIN CHUNG */}
          {activeStep === 1 && (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="bg-white p-6 rounded-[7px] border border-slate-200 shadow-sm space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-slate-700 font-semibold text-xs">Mã bài tập (tự động)</Label>
                    <Input
                      value={projectCode}
                      onChange={(e) => setProjectCode(e.target.value)}
                      className="bg-slate-50 text-slate-600 font-mono text-xs border-slate-300 rounded-[7px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-slate-700 font-semibold text-xs">
                      Ngôn ngữ lập trình <span className="text-rose-500 font-bold ml-0.5">*</span>
                    </Label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-[7px] bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-medium"
                    >
                      <option value="C (GCC)">C (GCC)</option>
                      <option value="C++ (GCC)">C++ (GCC)</option>
                      <option value="JavaScript (Node.js)">JavaScript (Node.js)</option>
                      <option value="Python 3">Python 3</option>
                      <option value="Java">Java</option>
                      <option value="C# (.NET)">C# (.NET)</option>
                      <option value="PHP">PHP</option>
                      <option value="HTML/CSS/JS">HTML/CSS/JS</option>
                      <option value="TypeScript">TypeScript</option>
                      <option value="Go">Go</option>
                      <option value="Rust">Rust</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-slate-700 font-semibold text-xs">
                      Độ khó <span className="text-rose-500 font-bold ml-0.5">*</span>
                    </Label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-[7px] bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-medium"
                    >
                      <option value="Dễ">Dễ</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Khó">Khó</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-slate-700 font-semibold text-xs">
                      Điểm tối đa <span className="text-rose-500 font-bold ml-0.5">*</span>
                    </Label>
                    <Input
                      type="number"
                      value={10}
                      disabled
                      readOnly
                      className="border-slate-300 bg-slate-100 text-slate-500 cursor-not-allowed font-bold rounded-[7px]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: ĐỀ BÀI & YÊU CẦU & TEST CASE & BÀI GIẢI */}
          {activeStep === 2 && (
            <div className="max-w-4xl mx-auto space-y-5">
              {/* Detailed Problem Content */}
              <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-2">
                <Label className="text-slate-800 font-bold text-sm">
                  Đề bài & Hướng dẫn chi tiết <span className="text-rose-500 font-bold ml-0.5">*</span>
                </Label>
                <RichTextEditor
                  value={problemContent}
                  onChange={setProblemContent}
                  placeholder="Nhập nội dung đề bài, các hàm cần thực hiện..."
                />
              </div>

              {/* Solution Code & Upload */}
              <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <Label className="text-slate-800 font-bold text-sm">
                    Mã nguồn bài giải mẫu (Solution Code)
                  </Label>
                  <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1 rounded-[7px] text-xs transition-colors flex items-center gap-1.5 border border-slate-300">
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    Upload file code (.c, .cpp, .py, .js, .java...)
                    <input
                      type="file"
                      accept=".c,.cpp,.cc,.h,.hpp,.py,.js,.ts,.java,.cs,.txt"
                      onChange={handleSolutionFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={12}
                  value={solutionCode}
                  onChange={(e) => setSolutionCode(e.target.value)}
                  placeholder="Dán hoặc tải lên mã nguồn bài giải chuẩn tại đây để hệ thống AI đối chiếu và chấm bài tự động..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono border border-slate-300 rounded-[7px] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-slate-900 text-slate-100 min-h-[260px] resize-y"
                />
              </div>

              {/* Requirement Checklist */}
              <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <Label className="text-slate-800 font-bold text-sm">
                    Yêu cầu chức năng (Checklist)
                  </Label>
                  <span className="text-xs text-slate-500 font-semibold">
                    {requirements.length} yêu cầu
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {requirements.map((req, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-[7px] border border-slate-200 text-xs text-slate-800 font-medium"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{req}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRequirement(idx)}
                        className="text-slate-400 hover:text-red-600 transition-colors p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Input
                    placeholder="Thêm yêu cầu mới..."
                    value={newRequirementText}
                    onChange={(e) => setNewRequirementText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddRequirement())}
                    className="border-slate-300 text-xs rounded-[7px]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddRequirement}
                    className="shrink-0 border-blue-600 text-blue-600 hover:bg-blue-50 text-xs rounded-[7px]"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Thêm yêu cầu
                  </Button>
                </div>
              </div>

              {/* Test Cases Table */}
              <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      Bảng Test Case mẫu (Input / Expected Output)
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      Tổng điểm test case:{" "}
                      <strong className={totalTestCasePoints === 10 ? "text-emerald-600 font-extrabold" : "text-rose-600 font-extrabold"}>
                        {totalTestCasePoints} / 10 điểm
                      </strong>
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleAddTestCase}
                    className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold text-xs rounded-[7px]"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Thêm test case
                  </Button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3">Input (Đầu vào)</th>
                        <th className="py-2.5 px-3">Expected (Output mong đợi)</th>
                        <th className="py-2.5 px-3 w-20">Điểm</th>
                        <th className="py-2.5 px-3 w-14 text-center">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {testCases.map((tc, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="py-2 px-3 text-center font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <textarea
                              rows={2}
                              value={tc.input}
                              onChange={(e) => handleUpdateTestCase(idx, "input", e.target.value)}
                              placeholder="Dữ liệu đầu vào..."
                              className="w-full p-2 text-xs font-mono border border-slate-300 rounded-[7px] focus:outline-none focus:border-blue-600"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <textarea
                              rows={2}
                              value={tc.expected}
                              onChange={(e) => handleUpdateTestCase(idx, "expected", e.target.value)}
                              placeholder="Kết quả kỳ vọng..."
                              className="w-full p-2 text-xs font-mono border border-slate-300 rounded-[7px] focus:outline-none focus:border-blue-600 text-blue-700"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <Input
                              type="number"
                              min={0}
                              value={tc.score}
                              onChange={(e) => handleUpdateTestCase(idx, "score", Number(e.target.value))}
                              className="text-xs font-bold border-slate-300 text-center rounded-[7px]"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveTestCase(idx)}
                              className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: CODE EDITOR & CHẤM AI */}
          {activeStep === 3 && (
            <div className="max-w-5xl mx-auto space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Criteria & Settings */}
                <div className="lg:col-span-5 space-y-5">
                  {/* AI & Auto Options */}
                  <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-2.5 opacity-90">
                    <Label className="text-slate-800 font-bold text-sm border-b border-slate-100 pb-2 block">
                      Cài đặt tự động & AI <span className="text-[11px] font-normal text-slate-400 ml-1">(Mặc định)</span>
                    </Label>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-not-allowed pt-1">
                      <input
                        type="checkbox"
                        checked={autoRunTests}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-not-allowed opacity-70"
                      />
                      <span>Tự động chạy test case</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={aiGrading}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-not-allowed opacity-70"
                      />
                      <span>AI tự động chấm</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={aiFeedback}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-not-allowed opacity-70"
                      />
                      <span>AI sinh nhận xét</span>
                    </label>
                  </div>

                  {/* Submission Formats (Clear distinction for 1-file vs multi-file) */}
                  <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-sm space-y-2.5 opacity-90">
                    <Label className="text-slate-800 font-bold text-sm border-b border-slate-100 pb-2 block">
                      Hình thức nộp bài <span className="text-[11px] font-normal text-slate-400 ml-1">(Mặc định)</span>
                    </Label>

                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={submissionMethods.includes("code_editor")}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5 cursor-not-allowed opacity-70"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">Code Editor trực tiếp</span>
                        <span className="text-[11px] text-slate-500 block">Code trực tiếp 1 file trên web</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={submissionMethods.includes("github")}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5 cursor-not-allowed opacity-70"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">Link GitHub / GitLab</span>
                        <span className="text-[11px] text-slate-500 block">Dành cho bài tập nhiều file / dự án lớn</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-not-allowed">
                      <input
                        type="checkbox"
                        checked={submissionMethods.includes("zip")}
                        disabled
                        className="rounded-[7px] border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5 cursor-not-allowed opacity-70"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">File nén (.ZIP)</span>
                        <span className="text-[11px] text-slate-500 block">Nộp tập tin nén</span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Right Column: Code Editor Preview */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="bg-slate-900 p-4 rounded-[7px] border border-slate-800 shadow-md text-white space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-blue-400" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">
                          Trình soạn thảo Code ({language})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditorTheme(editorTheme === "dark" ? "light" : "dark")}
                          className="px-2.5 py-1 text-[11px] rounded-[7px] bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 font-medium transition-colors"
                        >
                          {editorTheme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-400" />}
                          <span>{editorTheme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                        </button>
                      </div>
                    </div>

                    {/* Embedded Editor Iframe */}
                    <div className="relative w-full rounded-[7px] overflow-hidden border border-slate-800 bg-black min-h-[460px]">
                      <iframe
                        src={getEmbedUrl(language)}
                        title="Code Editor Preview"
                        width="100%"
                        height="480px"
                        frameBorder="0"
                        className="w-full rounded-[7px]"
                      ></iframe>
                    </div>

                    <div className="flex items-center justify-end text-xs text-slate-400 pt-1">
                      <a
                        href={getEmbedUrl(language)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:underline flex items-center gap-1 font-semibold text-[11px]"
                      >
                        Mở trong tab mới <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="bg-white px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <div>
            {activeStep > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveStep((activeStep - 1) as any)}
                className="border-slate-300 text-slate-700 text-xs rounded-[7px]"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Quay lại
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeStep < 3 ? (
              <Button
                type="button"
                onClick={() => setActiveStep((activeStep + 1) as any)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-sm rounded-[7px]"
              >
                Tiếp theo <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={saving}
                onClick={handleSubmit}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-sm rounded-[7px]"
              >
                {saving ? "Đang tạo..." : "Hoàn tất & Lưu bài tập"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProjectQuizModal;
