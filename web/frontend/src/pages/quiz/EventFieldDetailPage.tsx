import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Search, Layers, Clock, CheckCircle2, Trash2, X, RefreshCw, AlertCircle, ShieldCheck, Check, CheckCheck, Loader2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { monthlyExamService, MonthlyExamData, MatrixConfig, QuestionItem } from "@/services/quiz/monthlyExam.service";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { adminUserService, AdminUser } from "@/services/user/user.service";
import { fieldService } from "@/services/course/field.service";
import { quizService } from "@/services/quiz/quiz.service";
import { questionBankService } from "@/services/questionBank/questionBank.service";
import { toast } from "sonner";

const DIFFICULTY_LABELS: Record<string, { label: string; cls: string }> = {
  easy: { label: "Dễ", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  medium: { label: "Trung bình", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  hard: { label: "Khó", cls: "bg-slate-100 text-slate-700 border-slate-200" },
};

const TYPE_LABELS: Record<string, string> = {
  single: "1 đáp án",
  multi: "Nhiều đáp án",
  tf: "Đúng/Sai",
  essay: "Tự luận",
};

const STATUS_MAP: Record<string, { label: string; cls: string; badgeCls: string }> = {
  assigned: { label: "Đã giao", cls: "bg-slate-100 text-slate-700 border-slate-200", badgeCls: "bg-slate-50 text-slate-700 border-slate-200" },
  drafting: { label: "Đang soạn", cls: "bg-slate-100 text-slate-700 border-slate-200", badgeCls: "bg-slate-50 text-slate-700 border-slate-200" },
  pending: { label: "Chờ duyệt", cls: "bg-blue-50 text-[#0056D2] border-blue-200", badgeCls: "bg-blue-50 text-[#0056D2] border-blue-200" },
  revise: { label: "Cần chỉnh sửa", cls: "bg-slate-100 text-slate-700 border-slate-200", badgeCls: "bg-slate-100 text-slate-700 border-slate-200" },
  approved: { label: "Đã duyệt", cls: "bg-slate-100 text-slate-800 border-slate-200", badgeCls: "bg-slate-100 text-slate-800 border-slate-200" },
  rejected: { label: "Từ chối", cls: "bg-slate-100 text-slate-700 border-slate-200", badgeCls: "bg-slate-100 text-slate-700 border-slate-200" },
  overdue: { label: "Quá hạn", cls: "bg-slate-100 text-slate-700 border-slate-200", badgeCls: "bg-slate-100 text-slate-700 border-slate-200" },
};

function formatDateForInput(dateStr?: string): string {
  if (!dateStr) return "";
  if (dateStr.includes("/")) {
    const parts = dateStr.trim().split(" ");
    const dateParts = parts[0].split("/");
    if (dateParts.length === 3) {
      const day = dateParts[0].padStart(2, "0");
      const month = dateParts[1].padStart(2, "0");
      const year = dateParts[2];
      const timePart = parts[1] || "00:00";
      return `${year}-${month}-${day}T${timePart}`;
    }
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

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

export default function EventFieldDetailPage() {
  const { eventId, fieldId } = useParams<{ eventId: string; fieldId: string }>();
  const navigate = useNavigate();

  const [eventData, setEventData] = useState<ExamEventData | null>(null);
  const [currentFieldName, setCurrentFieldName] = useState<string>("");
  const [examRequests, setExamRequests] = useState<MonthlyExamData[]>([]);
  const [teachersList, setTeachersList] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Tabs
  const [selectedTab, setSelectedTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Modal: Assign Exam to Teacher
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);
  const [assignTeacherName, setAssignTeacherName] = useState("");
  const [assignDeadline, setAssignDeadline] = useState("");
  const [assignExamType, setAssignExamType] = useState<"trắc nghiệm" | "tự luận" | "project">("trắc nghiệm");
  const [assignPassScore] = useState(70);
  const [assignNote, setAssignNote] = useState("");
  const [assignMatrix, setAssignMatrix] = useState<MatrixConfig>({
    total: 20,
    easy: 8,
    medium: 8,
    hard: 4,
    single: 12,
    multi: 4,
    tf: 4,
    essay: 0,
  });

  // Modal: Review Exam
  const [selectedReviewExam, setSelectedReviewExam] = useState<MonthlyExamData | null>(null);
  const activeReviewExamIdRef = useRef<string | null>(null);
  const [reviewTab, setReviewTab] = useState<"questions" | "matrix">("questions");
  const [reviseNote, setReviseNote] = useState("");
  const [flags, setFlags] = useState<Record<number, boolean>>({});
  const [comments, setComments] = useState<Record<number, Array<{ text: string; author: string; createdAt: string }>>>({});
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [confirmReplaceTarget, setConfirmReplaceTarget] = useState<MonthlyExamData | null>(null);

  const enrichExamQuestionsWithRubric = async (examList: MonthlyExamData[]): Promise<MonthlyExamData[]> => {
    try {
      const quizzes = await quizService.getQuizzes().catch(() => []);
      let allQuizQuestions: any[] = [];
      quizzes.forEach((qz: any) => {
        if (Array.isArray(qz.questions)) {
          allQuizQuestions.push(...qz.questions);
        }
      });

      const banks = await questionBankService.getQuestionBanks().catch(() => []);
      const bankQuestionsPromises = banks.map((b: any) => questionBankService.getQuestions(b._id).catch(() => []));
      const bankQuestionsArrays = await Promise.all(bankQuestionsPromises);
      const allBankQuestions = bankQuestionsArrays.flat();

      const normalizeText = (t: string) =>
        (t || "")
          .replace(/data-start="[^"]*"/g, "")
          .replace(/data-end="[^"]*"/g, "")
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();

      return examList.map((exam) => {
        if (!exam.questions || exam.questions.length === 0) return exam;

        const updatedQuestions = exam.questions.map((q) => {
          const qNorm = normalizeText(q.q);
          if (!qNorm) return q;

          // Find in quizzes first
          const foundInQuiz = allQuizQuestions.find((qzQ) => {
            const qzNorm = normalizeText(qzQ.content || qzQ.question || "");
            return qzNorm && (qzNorm === qNorm || qzNorm.includes(qNorm) || qNorm.includes(qzNorm));
          });

          // Find in banks
          const foundInBank = allBankQuestions.find((bQ) => {
            const bNorm = normalizeText(bQ.content || "");
            return bNorm && (bNorm === qNorm || bNorm.includes(qNorm) || qNorm.includes(bNorm));
          });

          const matched = foundInQuiz || foundInBank;

          if (matched) {
            const guide = q.grading_guide || q.ex || matched.grading_guide || matched.explanation || matched.sampleAnswer || "";
            const rubricList = (q.rubric && q.rubric.length > 0) ? q.rubric : (matched.rubric || []);
            const ansText = (q as any).answerText || matched.fill_blank_answer || matched.correct_answer || (typeof matched.correctAnswer === "string" ? matched.correctAnswer : "");
            const maxScore = q.max_score || matched.max_score || (rubricList.length > 0 ? rubricList.reduce((acc: number, c: any) => acc + (c.max_score || 0), 0) : 10);

            return {
              ...q,
              grading_guide: guide,
              ex: guide,
              rubric: rubricList,
              max_score: maxScore,
              answerText: ansText,
            };
          }

          return q;
        });

        return {
          ...exam,
          questions: updatedQuestions,
        };
      });
    } catch (err) {
      console.warn("Failed to enrich exam questions:", err);
      return examList;
    }
  };

  const fetchDetails = async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      // 1. Fetch Event Detail
      const ev = await examEventService.getExamEventById(eventId);
      if (ev) {
        setEventData(ev);
        // Find field name
        const foundField = (ev.fields || []).find(
          (f) => f.fieldId === fieldId || f._id === fieldId || f.name === decodeURIComponent(fieldId || "")
        );
        const name = foundField?.name || decodeURIComponent(fieldId || "");
        setCurrentFieldName(name);

        // 2. Fetch Exams for this event & field
        const exams = await monthlyExamService.getMonthlyExams({
          eventId,
          field: name,
        });
        const enrichedExams = await enrichExamQuestionsWithRubric(exams);
        setExamRequests(enrichedExams);
      }
    } catch {
      toast.error("Có lỗi khi tải dữ liệu lĩnh vực");
    } finally {
      setLoading(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const res = await adminUserService.getUsers({ role: "teacher" });
      const users = res.users || [];
      const fieldsList = await fieldService.getFields().catch(() => []);

      const enhancedUsers = users.map((u: any) => {
        const uId = u._id || u.id;
        let savedProfile: any = null;
        try {
          const raw = localStorage.getItem(`studyhub_teacher_profile_${uId}`) || localStorage.getItem("studyhub_teacher_profile_global");
          if (raw) savedProfile = JSON.parse(raw);
        } catch { }

        const fId = u.fieldId || u.field_id || savedProfile?.fieldId || "";
        const foundField = fieldsList.find((f: any) => f._id === fId || f.name === fId);
        const fieldName = foundField?.name || (typeof fId === "string" && !fId.match(/^[0-9a-fA-F]{24}$/) ? fId : "");

        const specs = u.specialties || savedProfile?.specialties || [];
        const specsStr = Array.isArray(specs) ? specs.join(", ") : String(specs);

        return {
          ...u,
          fieldId: fId,
          fieldName,
          specialties: specsStr,
        };
      });

      setTeachersList(enhancedUsers);
    } catch {
      // ignore
    }
  };

  // Filter teachers belonging to current field
  const fieldTeachers = useMemo(() => {
    if (!currentFieldName) return teachersList;
    const qName = currentFieldName.toLowerCase().trim();

    const filtered = teachersList.filter((t: any) => {
      const fName = (t.fieldName || t.field || t.fieldId || "").toLowerCase();
      const dept = (t.department || t.major || t.specialize || t.specialization || "").toLowerCase();
      const specs = (t.specialties || "").toLowerCase();

      return fName.includes(qName) || dept.includes(qName) || specs.includes(qName);
    });

    return filtered;
  }, [teachersList, currentFieldName]);

  const handleOpenAssignModal = () => {
    const existingExam = examRequests[0];
    if (existingExam) {
      if (examRequests.length > 1) {
        setAssignTeacherName("ALL");
      } else {
        const found = fieldTeachers.find(
          (t) => t.full_name === existingExam.teacherName || t.email === existingExam.teacherName
        );
        if (found) {
          setAssignTeacherName(found.full_name);
        } else if (existingExam.teacherName && !existingExam.teacherName.includes(",")) {
          setAssignTeacherName(existingExam.teacherName);
        } else {
          setAssignTeacherName(fieldTeachers[0]?.full_name || "ALL");
        }
      }
      if (existingExam.deadline) {
        setAssignDeadline(formatDateForInput(existingExam.deadline) || existingExam.deadline);
      } else if (eventData?.teacherDeadline) {
        setAssignDeadline(formatDateForInput(eventData.teacherDeadline));
      }
      const rawExamType = (existingExam.examType || "").toLowerCase().trim();
      if (rawExamType.includes("tự luận") || rawExamType === "essay") {
        setAssignExamType("tự luận");
      } else if (rawExamType.includes("project")) {
        setAssignExamType("project");
      } else if (rawExamType.includes("trắc nghiệm") || rawExamType === "single" || rawExamType === "multi") {
        setAssignExamType("trắc nghiệm");
      } else if (existingExam.matrix?.essay && existingExam.matrix.essay > 0) {
        setAssignExamType("tự luận");
      } else {
        setAssignExamType("trắc nghiệm");
      }
      if (existingExam.note) {
        setAssignNote(existingExam.note);
      }
      if (existingExam.matrix) {
        setAssignMatrix(existingExam.matrix);
      }
    } else {
      if (eventData?.teacherDeadline) {
        setAssignDeadline(formatDateForInput(eventData.teacherDeadline));
      } else {
        const defaultDate = new Date(Date.now() + 14 * 86400000);
        setAssignDeadline(formatDateForInput(defaultDate.toISOString()));
      }
      if (fieldTeachers.length > 0) {
        setAssignTeacherName("ALL");
      } else {
        setAssignTeacherName("");
      }
      setAssignNote("");
      setAssignExamType("trắc nghiệm");
      setAssignMatrix({
        total: 20,
        easy: 8,
        medium: 8,
        hard: 4,
        single: 12,
        multi: 4,
        tf: 4,
        essay: 0,
      });
    }
    setIsAssignModalOpen(true);
  };

  useEffect(() => {
    fetchDetails();
    fetchTeachers();
  }, [eventId, fieldId]);

  // Matrix check helper
  const calculateMatrixComparison = (exam: MonthlyExamData) => {
    const questions = exam.questions || [];
    const actual = {
      total: questions.length,
      easy: questions.filter((q) => q.d === "easy").length,
      medium: questions.filter((q) => q.d === "medium").length,
      hard: questions.filter((q) => q.d === "hard").length,
      single: questions.filter((q) => q.t === "single").length,
      multi: questions.filter((q) => q.t === "multi").length,
      tf: questions.filter((q) => q.t === "tf").length,
      essay: questions.filter((q) => q.t === "essay").length,
    };
    const target = exam.matrix || {
      total: 20,
      easy: 8,
      medium: 8,
      hard: 4,
      single: 12,
      multi: 4,
      tf: 4,
      essay: 0,
    };

    let badCount = 0;
    if (actual.total !== target.total) badCount++;
    if (actual.easy !== target.easy) badCount++;
    if (actual.medium !== target.medium) badCount++;
    if (actual.hard !== target.hard) badCount++;

    return {
      actual,
      target,
      isMatch: badCount === 0,
      badCount,
    };
  };

  // Handler when exam type changes
  const handleExamTypeChange = (type: "trắc nghiệm" | "tự luận" | "project") => {
    setAssignExamType(type);
    if (type === "project") {
      setAssignMatrix((prev) => ({
        ...prev,
        total: 1,
        easy: 0,
        medium: 1,
        hard: 0,
        single: 0,
        multi: 0,
        tf: 0,
        essay: 1,
      }));
    } else {
      setAssignMatrix((prev) => {
        const e = prev.easy || 8;
        const m = prev.medium || 8;
        const h = prev.hard || 4;
        const newTotal = e + m + h;
        return {
          ...prev,
          total: newTotal > 1 ? newTotal : 20,
          easy: newTotal > 1 ? e : 8,
          medium: newTotal > 1 ? m : 8,
          hard: newTotal > 1 ? h : 4,
          essay: type === "tự luận" ? (newTotal > 1 ? newTotal : 20) : 0,
        };
      });
    }
  };

  const handleEasyCountChange = (val: number) => {
    const easy = Math.max(0, val);
    setAssignMatrix((prev) => {
      const m = prev.medium || 0;
      const h = prev.hard || 0;
      return {
        ...prev,
        easy,
        total: easy + m + h,
      };
    });
  };

  const handleMediumCountChange = (val: number) => {
    const medium = Math.max(0, val);
    setAssignMatrix((prev) => {
      const e = prev.easy || 0;
      const h = prev.hard || 0;
      return {
        ...prev,
        medium,
        total: e + medium + h,
      };
    });
  };

  const handleHardCountChange = (val: number) => {
    const hard = Math.max(0, val);
    setAssignMatrix((prev) => {
      const e = prev.easy || 0;
      const m = prev.medium || 0;
      return {
        ...prev,
        hard,
        total: e + m + hard,
      };
    });
  };

  // Assign form submission
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (fieldTeachers.length === 0 && (!assignTeacherName || assignTeacherName === "ALL")) {
      toast.error("Lĩnh vực này hiện chưa có giảng viên phụ trách để phân công đề thi.");
      return;
    }

    setIsSubmittingAssign(true);
    try {
      let formattedDeadline = assignDeadline;
      if (assignDeadline) {
        const d = new Date(assignDeadline);
        if (!isNaN(d.getTime())) {
          formattedDeadline = d.toISOString();
        }
      }

      const calculatedTotal = assignExamType === "project" ? 1 : ((assignMatrix.easy || 0) + (assignMatrix.medium || 0) + (assignMatrix.hard || 0));
      const finalMatrix: MatrixConfig = {
        ...assignMatrix,
        total: calculatedTotal,
      };

      const nowTimestamp = `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;

      if (assignTeacherName === "ALL") {
        // Giao cho TẤT CẢ giảng viên trong lĩnh vực -> Mỗi giảng viên 1 dòng riêng biệt
        const teachersToAssign = fieldTeachers.length > 0 ? fieldTeachers : [{ full_name: "Giảng viên", _id: undefined }];
        
        for (let i = 0; i < teachersToAssign.length; i++) {
          const t = teachersToAssign[i];
          const existingForTeacher = examRequests.find((r) => r.teacherName === t.full_name || String(r.teacher) === String(t._id)) || (i === 0 ? examRequests[0] : null);

          const payload: Partial<MonthlyExamData> = {
            eventId,
            fieldId,
            field: currentFieldName,
            teacher: (t as any)._id || (t as any).id,
            teacherName: t.full_name,
            course: currentFieldName,
            examType: assignExamType,
            month: eventData?.period || eventData?.month || "",
            deadline: formattedDeadline,
            passScore: assignPassScore,
            note: assignNote,
            matrix: finalMatrix,
            status: existingForTeacher?.status || "assigned",
            questions: existingForTeacher?.questions || [],
            history: [
              ...(existingForTeacher?.history || []),
              {
                t: nowTimestamp,
                who: "Quản trị viên",
                ev: `Giao ma trận đề thi ${assignExamType.toUpperCase()} (${calculatedTotal} câu)`,
                tone: "blue" as const,
              },
            ],
          };

          if (existingForTeacher && (existingForTeacher._id || existingForTeacher.id)) {
            await monthlyExamService.updateMonthlyExam(existingForTeacher._id || existingForTeacher.id!, payload);
          } else {
            await monthlyExamService.createMonthlyExam(payload);
          }
        }
        toast.success(`Đã giao đề cho tất cả ${teachersToAssign.length} giảng viên thuộc lĩnh vực!`);
      } else {
        // Giao cho ĐÚNG 1 giảng viên cụ thể
        const targetTeacher = fieldTeachers.find((t) => t.full_name === assignTeacherName) || { full_name: assignTeacherName, _id: undefined };

        // Kiểm tra xem giảng viên này đã có bản ghi đề thi trong danh sách chưa
        const existingForTeacher = examRequests.find(
          (r) => r.teacherName === targetTeacher.full_name || (targetTeacher._id && String(r.teacher) === String(targetTeacher._id))
        );

        const payload: Partial<MonthlyExamData> = {
          eventId,
          fieldId,
          field: currentFieldName,
          teacher: (targetTeacher as any)._id || (targetTeacher as any).id,
          teacherName: targetTeacher.full_name,
          course: currentFieldName,
          examType: assignExamType,
          month: eventData?.period || eventData?.month || "",
          deadline: formattedDeadline,
          passScore: assignPassScore,
          note: assignNote,
          matrix: finalMatrix,
          status: existingForTeacher?.status || "assigned",
          questions: existingForTeacher?.questions || [],
          history: [
            ...(existingForTeacher?.history || []),
            {
              t: nowTimestamp,
              who: "Quản trị viên",
              ev: `Giao ma trận đề thi ${assignExamType.toUpperCase()} (${calculatedTotal} câu)`,
              tone: "blue" as const,
            },
          ],
        };

        if (existingForTeacher && (existingForTeacher._id || existingForTeacher.id)) {
          // Nếu giảng viên đã có đề thi, cập nhật ma trận của người đó
          const mainId = existingForTeacher._id || existingForTeacher.id!;
          await monthlyExamService.updateMonthlyExam(mainId, payload);
        } else {
          // Nếu giảng viên chưa có đề thi (ví dụ thêm lại 1 giảng viên), tạo mới để xuất hiện thêm 1 dòng cho người đó
          await monthlyExamService.createMonthlyExam(payload);
        }

        toast.success(`Đã giao đề cho giảng viên ${targetTeacher.full_name}!`);
      }

      setIsAssignModalOpen(false);
      await fetchDetails();
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi giao đề");
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  // Delete exam
  const handleDeleteExam = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Bạn có chắc chắn muốn xóa yêu cầu ra đề này?")) return;
    try {
      const ok = await monthlyExamService.deleteMonthlyExam(id);
      if (ok) {
        toast.success("Đã xóa yêu cầu đề thi");
        fetchDetails();
      } else {
        toast.error("Không thể xóa yêu cầu");
      }
    } catch {
      toast.error("Có lỗi khi xóa đề thi");
    }
  };

  // Close Review modal
  const closeReviewModal = () => {
    activeReviewExamIdRef.current = null;
    setSelectedReviewExam(null);
    setConfirmReplaceTarget(null);
  };

  // Open Review modal
  const openReviewModal = async (exam: MonthlyExamData) => {
    const examId = exam._id || exam.id || "";
    activeReviewExamIdRef.current = examId;
    setSelectedReviewExam(exam);
    setReviseNote(exam.reviseNote || "");
    setFlags(exam.flags || {});
    setComments(exam.comments || {});
    setReviewTab("questions");
    setConfirmReplaceTarget(null);

    try {
      const [enriched] = await enrichExamQuestionsWithRubric([exam]);
      if (enriched && activeReviewExamIdRef.current === examId) {
        setSelectedReviewExam(enriched);
      }
    } catch (err) {
      console.warn("Error enriching questions:", err);
    }
  };

  const executeReviewAction = async (action: "approve" | "revise" | "reject") => {
    if (!selectedReviewExam) return;
    const examId = selectedReviewExam._id || selectedReviewExam.id || "";
    if (!examId) return;

    if ((action === "revise" || action === "reject") && !reviseNote.trim()) {
      toast.error("Vui lòng nhập lý do/ghi chú thẩm định");
      return;
    }

    setIsSubmittingReview(true);
    try {
      const updated = await monthlyExamService.reviewMonthlyExam(examId, action, reviseNote, flags, comments);
      if (updated) {
        const actionLabels = {
          approve: "Duyệt đề thi thành công!",
          revise: "Đã gửi yêu cầu chỉnh sửa cho giảng viên!",
          reject: "Đã từ chối đề thi!",
        };
        toast.success(actionLabels[action]);
        closeReviewModal();
        await fetchDetails();
      }
    } catch {
      toast.error("Có lỗi khi thẩm định đề thi");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Review submission
  const handleReviewAction = async (action: "approve" | "revise" | "reject") => {
    if (!selectedReviewExam) return;

    if (action === "approve") {
      // 1. Kiểm tra ma trận câu hỏi trước khi duyệt
      const cmp = calculateMatrixComparison(selectedReviewExam);
      if (!cmp.isMatch) {
        toast.error(
          `Không thể duyệt: Đề thi chưa đủ điều kiện ma trận! (${cmp.actual.total}/${cmp.target.total} câu, ${cmp.badCount} tiêu chí chưa khớp)`,
          {
            description: "Vui lòng chuyển sang tab 'Kiểm tra ma trận đề thi' để xem chi tiết.",
          }
        );
        setReviewTab("matrix");
        return;
      }

      // 2. Kiểm tra nếu đã có đề thi khác được duyệt trong lĩnh vực
      const existingApproved = examRequests.find(
        (r) => r.status === "approved" && (r._id || r.id) !== (selectedReviewExam._id || selectedReviewExam.id)
      );

      const targetId = existingApproved?._id || existingApproved?.id;
      const currentConfirmId = confirmReplaceTarget?._id || confirmReplaceTarget?.id;

      if (existingApproved && (!confirmReplaceTarget || targetId !== currentConfirmId)) {
        setConfirmReplaceTarget(existingApproved);
        toast.warning(
          `Lĩnh vực này đã có đề thi được duyệt của giảng viên "${existingApproved.teacherName}".`,
          {
            description: "Mỗi lĩnh vực chỉ duyệt 1 bộ đề thi. Bấm 'Xác nhận duyệt & thay thế' bên dưới để xác nhận.",
            duration: 6000,
          }
        );
        return;
      }
    }

    await executeReviewAction(action);
  };

  const toggleFlag = (qIdx: number) => {
    setFlags((prev) => ({
      ...prev,
      [qIdx]: !prev[qIdx],
    }));
  };

  // Stats calculation for this field
  const counts = useMemo(() => {
    const total = examRequests.length;
    const pending = examRequests.filter((r) => r.status === "pending").length;
    const assigned = examRequests.filter((r) => ["assigned", "drafting"].includes(r.status)).length;
    const overdue = examRequests.filter((r) => r.status === "overdue").length;
    const approved = examRequests.filter((r) => r.status === "approved").length;
    const revise = examRequests.filter((r) => r.status === "revise").length;
    const rejected = examRequests.filter((r) => r.status === "rejected").length;

    return { total, pending, assigned, overdue, approved, revise, rejected };
  }, [examRequests]);

  // Tab filtered requests
  const filteredRequests = useMemo(() => {
    return examRequests.filter((r) => {
      const matchSearch =
        searchQuery === "" ||
        r.teacherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.course.toLowerCase().includes(searchQuery.toLowerCase());

      const matchTab =
        selectedTab === "all" ||
        (selectedTab === "pending" && r.status === "pending") ||
        (selectedTab === "assigned" && ["assigned", "drafting", "overdue"].includes(r.status)) ||
        (selectedTab === "approved" && r.status === "approved") ||
        (selectedTab === "revise" && r.status === "revise") ||
        (selectedTab === "rejected" && r.status === "rejected");

      return matchSearch && matchTab;
    });
  }, [examRequests, searchQuery, selectedTab]);

  const totalPages = Math.ceil(filteredRequests.length / ITEMS_PER_PAGE) || 1;
  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredRequests.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredRequests, currentPage]);

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── Navigation Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {currentFieldName || "Lĩnh vực"}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý phân công đề thi cho giảng viên, theo dõi tiến độ câu hỏi và duyệt ngân hàng đề thi.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenAssignModal}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span>{examRequests.length > 0 ? "Ma trận" : "Ma trận"}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="h-10 px-3.5 flex items-center gap-1.5 rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-bold transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <ArrowLeft className="h-4 w-4 text-slate-600" />
            <span>Quay lại</span>
          </button>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đang chờ duyệt</span>
            <Clock className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0056D2] mt-2">{counts.pending}</div>
          <div className="text-[11px] text-slate-400 mt-1">Cần thẩm định nội dung</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đang soạn / Chưa nộp</span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{counts.assigned}</div>
          <div className="text-[11px] text-slate-400 mt-1">Giảng viên đang soạn</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Quá hạn nộp</span>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </div>
          <div className="text-2xl font-extrabold text-red-600 mt-2">{counts.overdue}</div>
          <div className="text-[11px] text-red-500/80 mt-1">Cần nhắc nhở giảng viên</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đã duyệt hoàn tất</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {counts.approved} <span className="text-xs font-normal text-slate-400">/ {counts.total} đề</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Sẵn sàng xuất đề thi</div>
        </div>
      </div>

      {/* ── Filter Tabs & Search Bar ── */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-[7px] shadow-2xs overflow-x-auto">
            {[
              { id: "all", label: "Tất cả", count: counts.total },
              { id: "pending", label: "Chờ duyệt", count: counts.pending },
              { id: "assigned", label: "Đã giao / Soạn", count: counts.assigned },
              { id: "revise", label: "Cần chỉnh sửa", count: counts.revise },
              { id: "approved", label: "Đã duyệt", count: counts.approved },
              { id: "rejected", label: "Từ chối", count: counts.rejected },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setSelectedTab(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-[6px] transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${selectedTab === tab.id
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${selectedTab === tab.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Tìm theo GV, khóa học..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs rounded-[7px] border-slate-200 bg-white"
            />
          </div>
        </div>
      </div>

      {/* ── Table Container: Danh sách Đề thi theo Lĩnh vực ── */}
      <div className="overflow-x-auto border border-slate-200/80 rounded-[7px] bg-white shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider text-[11px]">
              <th className="py-3.5 px-4 text-center w-12 font-extrabold">STT</th>
              <th className="py-3.5 px-4 font-extrabold">GIẢNG VIÊN</th>
              <th className="py-3.5 px-4 font-extrabold">KHÓA HỌC</th>
              <th className="py-3.5 px-4 font-extrabold text-center">HẠN NỘP</th>
              <th className="py-3.5 px-4 font-extrabold text-center">TIẾN ĐỘ CÂU HỎI</th>
              <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
              <th className="py-3.5 px-4 font-extrabold text-center">THAO TÁC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-normal">
                  <div className="flex items-center justify-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin text-[#0056D2]" />
                    Đang tải danh sách đề thi...
                  </div>
                </td>
              </tr>
            ) : paginatedRequests.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-normal">
                  Không có yêu cầu đề thi nào trong mục này. Bấm "+ Giao đề cho GV" để phân công.
                </td>
              </tr>
            ) : (
              paginatedRequests.map((r, idx) => {
                const doneCount = r.questions?.length || 0;
                const targetTotal = r.matrix?.total || 20;
                const isOverdue = r.status === "overdue";
                const statusConfig = STATUS_MAP[r.status] || STATUS_MAP.assigned;
                const sttIndex = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1;

                return (
                  <tr key={r._id || r.id} className="hover:bg-slate-50/70 transition-colors border-b border-slate-100">
                    <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                      {sttIndex}
                    </td>
                    <td className="py-3.5 px-4">
                      <div>
                        <div className="font-bold text-slate-900">{r.teacherName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">Giảng viên đảm nhận</div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900 max-w-[240px] truncate">
                      {r.course}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="font-bold text-slate-700">{formatDateTimeDisplay(r.deadline)}</div>
                      {isOverdue && <div className="text-[10px] text-red-600 font-bold">Trễ hạn</div>}
                    </td>
                    <td className="py-3.5 px-4 min-w-[130px]">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span>Số câu</span>
                        <span className="text-slate-900">{doneCount}/{targetTotal}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-[7px] bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-[7px] bg-[#0056D2] transition-all"
                          style={{ width: `${Math.min(100, (doneCount / targetTotal) * 100)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-[7px] text-[11px] font-bold border ${statusConfig.badgeCls}`}>
                        {statusConfig.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openReviewModal(r)}
                          className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer shadow-2xs"
                        >
                          Chi tiết
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteExam(r._id || r.id || "", e)}
                          className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-red-200 bg-red-50/60 hover:bg-red-100 text-red-600 transition-all cursor-pointer shadow-2xs"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-500 font-medium">
            Hiển thị {paginatedRequests.length} trên tổng {filteredRequests.length} đề thi
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-8 px-3 text-xs rounded-[7px]"
            >
              Trước
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={currentPage === page ? "default" : "outline"}
                size="sm"
                onClick={() => setCurrentPage(page)}
                className={`h-8 w-8 p-0 text-xs rounded-[7px] ${currentPage === page ? "bg-[#0056D2] text-white" : ""
                  }`}
              >
                {page}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-3 text-xs rounded-[7px]"
            >
              Sau
            </Button>
          </div>
        </div>
      )}

      {/* ── MODAL: GIAO ĐỀ CHO GIẢNG VIÊN ── */}
      {isAssignModalOpen && createPortal(
        <div
          onClick={() => setIsAssignModalOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-sans cursor-pointer animate-in fade-in duration-150"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 cursor-default flex flex-col max-h-[90vh]"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Ma trận Giao đề thi
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Lĩnh vực: <strong className="text-slate-800 font-bold">{currentFieldName}</strong> ({eventData?.name})
                </p>
              </div>
              <button
                onClick={() => setIsAssignModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Giảng viên: *</label>
                    {currentFieldName && (
                      <span className="text-[11px] text-[#0056D2] font-bold bg-blue-50 px-2 py-0.5 rounded-[7px] border border-blue-100">
                        Lĩnh vực {currentFieldName}
                      </span>
                    )}
                  </div>
                  <select
                    value={assignTeacherName}
                    onChange={(e) => setAssignTeacherName(e.target.value)}
                    className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white text-slate-800 outline-none cursor-pointer focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] transition-all"
                  >
                    {fieldTeachers.length > 0 ? (
                      <>
                        <option value="ALL">Tất cả ({fieldTeachers.length} giảng viên)</option>
                        {fieldTeachers.map((t) => (
                          <option key={t._id} value={t.full_name}>
                            {t.full_name} ({t.email})
                          </option>
                        ))}
                      </>
                    ) : (
                      <option value="">-- Không có giảng viên --</option>
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Hạn nộp: *</label>
                  </div>
                  <input
                    type="datetime-local"
                    value={assignDeadline}
                    readOnly
                    disabled
                    title="Hạn nộp được cố định theo thời hạn của sự kiện"
                    className="w-full h-9 bg-slate-100 border border-slate-200 rounded-[7px] px-3 text-xs text-slate-500 font-semibold cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Loại đề: *</label>
                  <select
                    value={assignExamType}
                    onChange={(e) => handleExamTypeChange(e.target.value as any)}
                    className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white text-slate-800 outline-none cursor-pointer focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] transition-all"
                  >
                    <option value="trắc nghiệm">Trắc nghiệm</option>
                    <option value="tự luận">Tự luận</option>
                  </select>
                </div>
              </div>

              {/* ── Matrix Configuration ── */}
              {assignExamType === "project" ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-[7px] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Cấu hình Đồ án / Project
                    </span>
                    <span className="text-xs font-bold text-[#0056D2] bg-blue-50 px-2.5 py-0.5 rounded-[7px] border border-blue-100">
                      Tổng: 1 đồ án
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Độ khó của Đồ án *</label>
                      <select
                        value={assignMatrix.easy === 1 ? "easy" : assignMatrix.hard === 1 ? "hard" : "medium"}
                        onChange={(e) => {
                          const diff = e.target.value;
                          setAssignMatrix((prev) => ({
                            ...prev,
                            total: 1,
                            easy: diff === "easy" ? 1 : 0,
                            medium: diff === "medium" ? 1 : 0,
                            hard: diff === "hard" ? 1 : 0,
                            essay: 1,
                          }));
                        }}
                        className="w-full h-8 text-xs font-semibold rounded-[7px] mt-1 bg-white border border-slate-200 px-3 outline-none cursor-pointer focus:border-[#0056D2]"
                      >
                        <option value="easy">Dễ (1 đồ án)</option>
                        <option value="medium">Trung bình (1 đồ án)</option>
                        <option value="hard">Khó (1 đồ án)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Tổng số đề Project</label>
                      <Input
                        type="number"
                        value={1}
                        readOnly
                        disabled
                        className="h-8 text-xs font-semibold rounded-[7px] mt-1 bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed font-bold"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-[7px] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Ma trận câu hỏi
                    </span>
                    <span className="text-xs font-bold text-[#0056D2] bg-blue-50 px-2.5 py-0.5 rounded-[7px] border border-blue-100">
                      Tổng: {(assignMatrix.easy || 0) + (assignMatrix.medium || 0) + (assignMatrix.hard || 0)} câu
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Tổng câu</label>
                      <Input
                        type="number"
                        value={(assignMatrix.easy || 0) + (assignMatrix.medium || 0) + (assignMatrix.hard || 0)}
                        readOnly
                        disabled
                        className="h-8 text-xs font-semibold rounded-[7px] mt-1 bg-slate-100 text-slate-700 border-slate-200 cursor-not-allowed font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Câu dễ</label>
                      <Input
                        type="number"
                        min={0}
                        value={assignMatrix.easy}
                        onChange={(e) => handleEasyCountChange(Number(e.target.value))}
                        className="h-8 text-xs font-semibold rounded-[7px] mt-1 bg-white border-slate-200 focus:border-[#0056D2]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Trung bình</label>
                      <Input
                        type="number"
                        min={0}
                        value={assignMatrix.medium}
                        onChange={(e) => handleMediumCountChange(Number(e.target.value))}
                        className="h-8 text-xs font-semibold rounded-[7px] mt-1 bg-white border-slate-200 focus:border-[#0056D2]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Khó</label>
                      <Input
                        type="number"
                        min={0}
                        value={assignMatrix.hard}
                        onChange={(e) => handleHardCountChange(Number(e.target.value))}
                        className="h-8 text-xs font-semibold rounded-[7px] mt-1 bg-white border-slate-200 focus:border-[#0056D2]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Ghi chú:</label>
                <textarea
                  rows={2}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Ghi chú về phạm vi kiến thức, các bài học trọng tâm..."
                  className="w-full rounded-[7px] border border-slate-200 p-2.5 text-xs font-semibold text-slate-800 outline-none bg-white focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] transition-all"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                {examRequests.length > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      const confirmText = assignTeacherName === "ALL"
                        ? "Bạn có chắc chắn muốn xóa toàn bộ giao đề của các giảng viên trong lĩnh vực này?"
                        : `Bạn có chắc chắn muốn xóa giao đề của giảng viên ${assignTeacherName}?`;
                      if (!confirm(confirmText)) return;
                      try {
                        if (assignTeacherName === "ALL") {
                          for (const ex of examRequests) {
                            const id = ex._id || ex.id;
                            if (id) await monthlyExamService.deleteMonthlyExam(id);
                          }
                          toast.success("Đã xóa toàn bộ giao đề trong lĩnh vực");
                        } else {
                          const foundExam = examRequests.find((r) => r.teacherName === assignTeacherName) || examRequests[0];
                          const targetId = foundExam._id || foundExam.id || "";
                          if (targetId) {
                            await monthlyExamService.deleteMonthlyExam(targetId);
                            toast.success(`Đã xóa giao đề của ${foundExam.teacherName}`);
                          }
                        }
                        setIsAssignModalOpen(false);
                        await fetchDetails();
                      } catch {
                        toast.error("Không thể xóa yêu cầu giao đề");
                      }
                    }}
                    className="h-9 px-3.5 text-xs font-bold rounded-[7px] border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 cursor-pointer flex items-center gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa giao đề</span>
                  </Button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAssignModalOpen(false)}
                    className="h-9 px-4 text-xs font-bold rounded-[7px] border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmittingAssign}
                    className="h-9 px-5 bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs rounded-[7px] shadow-2xs cursor-pointer transition-all disabled:opacity-50"
                  >
                    {isSubmittingAssign ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Đang lưu...
                      </>
                    ) : (
                      <span>{examRequests.length > 0 ? "Lưu thay đổi" : "Giao đề ngay"}</span>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        </div>,
        document.body
      )}

      {/* ── MODAL: THẨM ĐỊNH & DUYỆT ĐỀ THI ── */}
      {selectedReviewExam && createPortal(
        <div
          onClick={closeReviewModal}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-sans cursor-pointer animate-in fade-in duration-150"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh] cursor-default"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Thẩm định đề thi: {selectedReviewExam.course}
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-200">
                    {selectedReviewExam.teacherName}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-normal mt-0.5">
                  Lĩnh vực: {selectedReviewExam.field} • Hạn nộp: {formatDateTimeDisplay(selectedReviewExam.deadline)}
                </p>
              </div>
              <button
                onClick={closeReviewModal}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sub-tabs */}
            <div className="px-6 pt-3 pb-2 border-b border-slate-200 bg-slate-50/50">
              <div className="grid grid-cols-2 gap-2 bg-slate-200/60 p-1 rounded-[7px]">
                <button
                  onClick={() => setReviewTab("questions")}
                  className={`py-2 text-xs font-bold rounded-[7px] transition-all cursor-pointer ${reviewTab === "questions"
                      ? "bg-white text-[#0056D2] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  Danh sách câu hỏi ({selectedReviewExam.questions?.length || 0})
                </button>
                <button
                  onClick={() => setReviewTab("matrix")}
                  className={`py-2 text-xs font-bold rounded-[7px] transition-all cursor-pointer ${reviewTab === "matrix"
                      ? "bg-white text-[#0056D2] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  Kiểm tra ma trận đề thi
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {selectedReviewExam.status !== "approved" && (() => {
                const existingApproved = examRequests.find(
                  (r) => r.status === "approved" && (r._id || r.id) !== (selectedReviewExam._id || selectedReviewExam.id)
                );
                if (existingApproved) {
                  return (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-[7px] text-xs text-amber-800 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        <strong>Lưu ý:</strong> Lĩnh vực này hiện đã có đề thi được duyệt của giảng viên{" "}
                        <strong>{existingApproved.teacherName}</strong>. Mỗi lĩnh vực chỉ được duyệt 1 bộ đề thi chính thức. Khi duyệt đề này, đề thi trước đó sẽ tự động chuyển về trạng thái "Cần chỉnh sửa".
                      </span>
                    </div>
                  );
                }
                return null;
              })()}

              {reviewTab === "matrix" ? (
                <div className="space-y-4">
                  {(() => {
                    const cmp = calculateMatrixComparison(selectedReviewExam);
                    return (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px]">
                            <span className="text-slate-500 block text-[11px]">Tổng số câu</span>
                            <span className="text-base font-extrabold text-slate-900">
                              {cmp.actual.total} / {cmp.target.total}
                            </span>
                          </div>
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px]">
                            <span className="text-slate-500 block text-[11px]">Dễ</span>
                            <span className="text-base font-extrabold text-slate-900">
                              {cmp.actual.easy} / {cmp.target.easy}
                            </span>
                          </div>
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px]">
                            <span className="text-slate-500 block text-[11px]">Trung bình</span>
                            <span className="text-base font-extrabold text-slate-900">
                              {cmp.actual.medium} / {cmp.target.medium}
                            </span>
                          </div>
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px]">
                            <span className="text-slate-500 block text-[11px]">Khó</span>
                            <span className="text-base font-extrabold text-slate-900">
                              {cmp.actual.hard} / {cmp.target.hard}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="space-y-4">
                  {(!selectedReviewExam.questions || selectedReviewExam.questions.length === 0) ? (
                    <div className="p-8 text-center text-slate-400 text-xs">
                      Giảng viên chưa soạn hoặc chưa gửi danh sách câu hỏi nào.
                    </div>
                  ) : (
                    selectedReviewExam.questions.map((q: QuestionItem, qIdx: number) => {
                      const isFlagged = flags[qIdx];
                      const qComments = comments[qIdx] || [];

                      return (
                        <div
                          key={qIdx}
                          className={`p-4 rounded-[7px] border transition-colors ${isFlagged
                            ? "border-amber-300 bg-amber-50/40"
                            : "border-slate-200 bg-white"
                            }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-xs text-slate-900">
                                  Câu {qIdx + 1}.
                                </span>
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-[6px] bg-slate-100 text-slate-700 border border-slate-200">
                                  {DIFFICULTY_LABELS[q.d]?.label || q.d}
                                </span>
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-[6px] bg-blue-50 text-[#0056D2] border border-blue-200">
                                  {TYPE_LABELS[q.t] || q.t}
                                </span>
                                {q.topic && (
                                  <span className="text-[11px] text-slate-400 italic">
                                    • {q.topic}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-800 pt-1">
                                {q.q}
                              </div>
                            </div>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleFlag(qIdx)}
                              className={`h-7 px-2 text-[11px] font-bold rounded-[6px] ${isFlagged
                                ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                                : "text-slate-400 hover:text-amber-600 hover:bg-slate-100"
                                }`}
                            >
                              <AlertCircle className="h-3.5 w-3.5 mr-1" />
                              {isFlagged ? "Cần sửa" : "Đánh dấu"}
                            </Button>
                          </div>

                          {/* Multiple Choice Options */}
                          {q.o && q.o.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-2 border-t border-slate-100 text-xs">
                              {q.o.map((opt, oIdx) => {
                                const isCorrect = q.a?.includes(oIdx);
                                return (
                                  <div
                                    key={oIdx}
                                    className={`p-2 rounded-[6px] border flex items-center gap-2 ${isCorrect
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-bold"
                                      : "bg-slate-50 border-slate-200 text-slate-700"
                                      }`}
                                  >
                                    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-[10px] font-bold border shrink-0">
                                      {String.fromCharCode(65 + oIdx)}
                                    </span>
                                    <span className="truncate">{opt}</span>
                                    {isCorrect && <Check className="h-3.5 w-3.5 text-emerald-600 ml-auto" />}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Đáp án tham khảo / Hướng dẫn chấm (Tự luận) */}
                          {(q.grading_guide || q.ex || (q as any).answerText) && (
                            <div className="mt-3 p-3 bg-slate-50/90 border border-slate-200/90 rounded-[7px] text-xs space-y-1">
                              <div className="font-extrabold text-slate-700 flex items-center gap-1.5 text-[11px]">
                                <FileText className="w-3.5 h-3.5 text-[#0056D2]" />
                                <span>Đáp án tham khảo / Hướng dẫn chấm:</span>
                              </div>
                              <div className="text-slate-800 font-medium whitespace-pre-line pl-5 leading-relaxed text-xs">
                                {q.grading_guide || q.ex || (q as any).answerText}
                              </div>
                            </div>
                          )}

                          {/* Bảng Rubric chấm điểm chi tiết (Tự luận) */}
                          {q.rubric && q.rubric.length > 0 && (
                            <div className="mt-3 border border-slate-200 rounded-[7px] overflow-hidden bg-white shadow-2xs">
                              <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-extrabold text-xs text-slate-800">
                                    Rubric chấm điểm cho Câu {qIdx + 1}
                                  </span>
                                  <span className="text-[10px] font-bold text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                    Tổng {q.rubric.reduce((acc, c) => acc + (c.max_score || 0), 0)} điểm
                                  </span>
                                </div>
                              </div>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                                      <th className="py-2.5 px-3 w-40">Tiêu chí đánh giá</th>
                                      <th className="py-2.5 px-3 w-28 text-center">Trọng số (điểm)</th>
                                      <th className="py-2.5 px-3">Mức độ & mô tả</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-150">
                                    {q.rubric.map((c, cIdx) => (
                                      <tr key={cIdx} className="hover:bg-slate-50/30">
                                        <td className="py-3 px-3 font-bold text-slate-900 align-top">
                                          <div>{c.title}</div>
                                          {c.description && (
                                            <div className="text-[11px] text-slate-400 font-normal mt-0.5">{c.description}</div>
                                          )}
                                        </td>
                                        <td className="py-3 px-3 text-center font-extrabold text-[#0056D2] align-top text-xs">
                                          {c.max_score} điểm
                                        </td>
                                        <td className="py-3 px-3 align-top">
                                          {c.levels && c.levels.length > 0 ? (
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                              {c.levels.map((lvl, lIdx) => (
                                                <div key={lIdx} className="p-2 rounded bg-slate-50/80 border border-slate-200 space-y-1">
                                                  <div className="flex items-center justify-between">
                                                    <span className="font-bold text-[11px] text-slate-800">{lvl.label}</span>
                                                    <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-1 rounded border border-emerald-100">
                                                      {lvl.score}đ
                                                    </span>
                                                  </div>
                                                  <p className="text-[11px] text-slate-600 line-clamp-3 leading-relaxed">
                                                    {lvl.description || "Chưa có mô tả"}
                                                  </p>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <span className="text-slate-400 italic text-[11px]">Chưa thiết lập các mức độ</span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* Comments for this question */}
                          {qComments.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-slate-100 space-y-1.5">
                              {qComments.map((c, cIdx) => (
                                <div key={cIdx} className="text-[11px] bg-slate-50 p-2 rounded-[6px] border border-slate-200">
                                  <span className="font-bold text-slate-800">{c.author}: </span>
                                  <span className="text-slate-600">{c.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Reviewer Note */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <label className="text-xs font-bold text-slate-700">
                  Nhận xét & Hướng dẫn chỉnh sửa chung cho Giảng viên:
                </label>
                <textarea
                  rows={3}
                  value={reviseNote}
                  onChange={(e) => setReviseNote(e.target.value)}
                  placeholder="Ghi nhận xét chung về chất lượng câu hỏi, tính cân đối của đề thi..."
                  className="w-full rounded-[7px] border border-slate-200 p-2.5 text-xs outline-none bg-white focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2]"
                />
              </div>
            </div>

            {/* Replacement Confirmation Banner */}
            {confirmReplaceTarget && (
              <div className="mx-6 my-2 p-3 bg-amber-50 border border-amber-300 rounded-[7px] text-xs text-amber-900 flex items-center justify-between gap-3 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>
                    Lĩnh vực đã duyệt đề của GV <strong>{confirmReplaceTarget.teacherName}</strong>. Bạn có chắc muốn <strong>thay thế</strong> bằng bộ đề này?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmReplaceTarget(null)}
                    className="h-7 text-xs font-bold border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => executeReviewAction("approve")}
                    disabled={isSubmittingReview}
                    className="h-7 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs cursor-pointer"
                  >
                    Xác nhận duyệt & Thay thế
                  </Button>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <Button
                variant="outline"
                onClick={closeReviewModal}
                className="h-9 px-4 text-xs font-medium rounded-[7px]"
              >
                Đóng
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleReviewAction("reject")}
                  disabled={isSubmittingReview}
                  className="h-9 px-3.5 text-xs font-bold text-red-600 hover:bg-red-50 border-red-200 rounded-[7px] cursor-pointer"
                >
                  Từ chối đề
                </Button>

                <Button
                  variant="outline"
                  onClick={() => handleReviewAction("revise")}
                  disabled={isSubmittingReview}
                  className="h-9 px-4 text-xs font-bold text-amber-700 hover:bg-amber-50 border-amber-300 rounded-[7px] cursor-pointer"
                >
                  Yêu cầu chỉnh sửa
                </Button>

                <Button
                  onClick={() => handleReviewAction("approve")}
                  disabled={isSubmittingReview}
                  className="h-9 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-[7px] cursor-pointer shadow-2xs"
                >
                  {isSubmittingReview ? "Đang xử lý..." : "Duyệt đề thi"}
                </Button>
              </div>
            </div>
          </Card>
        </div>,
        document.body
      )}
    </div>
  );
}
