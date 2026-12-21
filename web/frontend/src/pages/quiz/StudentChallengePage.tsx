import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Clock,
  Send,
  AlertCircle,
  Trophy,
  Users,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { examEventService } from "@/services/quiz/examEvent.service";
import { useAuth } from "@/context/AuthContext";
import { initChatSocket } from "@/services/chat/chat.service";
import { toast } from "sonner";

export default function StudentChallengePage() {
  const { id: examId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?._id || user?.id || "";

  const [loading, setLoading] = useState(true);
  const [examData, setExamData] = useState<any>(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [previousAttempt, setPreviousAttempt] = useState<any>(null);

  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number>(3600);
  const [durationTaken, setDurationTaken] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeUsersCount, setActiveUsersCount] = useState<number>(1);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const timerRef = useRef<any>(null);
  const isSubmittedRef = useRef(false);
  const STORAGE_KEY = `studyhub_challenge_${examId}_${userId}`;

  // 1. Fetch Challenge Exam Data & Restore in-progress state
  useEffect(() => {
    async function loadChallengeExam() {
      if (!examId) return;
      if (user && user.role !== "student") {
        toast.error("Chỉ tài khoản Sinh viên mới được phép tham gia làm bài thi.");
        navigate("/student/leaderboard", { replace: true });
        return;
      }
      setLoading(true);
      try {
        const res = await examEventService.getStudentChallengeExam(examId);
        if (res.success) {
          if (res.alreadySubmitted) {
            setAlreadySubmitted(true);
            setPreviousAttempt(res.attempt || (res.data && res.data.attempt));
            setExamData(res.data?.exam || res.data);
            localStorage.removeItem(STORAGE_KEY);
          } else {
            setExamData(res.data);
            const totalSec = (res.data?.duration || 60) * 60;
            
            // Check if there was an in-progress session
            const savedSession = localStorage.getItem(STORAGE_KEY);
            if (savedSession) {
              try {
                const parsed = JSON.parse(savedSession);
                if (parsed.answers) setAnswers(parsed.answers);
                if (parsed.startEpoch) {
                  const elapsed = Math.floor((Date.now() - parsed.startEpoch) / 1000);
                  const remaining = Math.max(0, totalSec - elapsed);
                  setTimeLeft(remaining);
                  setDurationTaken(elapsed);
                } else {
                  setTimeLeft(totalSec);
                }
              } catch {
                setTimeLeft(totalSec);
              }
            } else {
              localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ startEpoch: Date.now(), answers: {} })
              );
              setTimeLeft(totalSec);
            }
          }
        } else {
          toast.error(res.message || "Không thể tải bài thi thử thách");
        }
      } catch (err: any) {
        toast.error(err.message || "Có lỗi xảy ra khi tải bài thi");
      } finally {
        setLoading(false);
      }
    }
    loadChallengeExam();
  }, [examId, userId]);

  // 2. Anti-Exit Guards (beforeunload, popstate, visibilitychange)
  useEffect(() => {
    if (loading || alreadySubmitted || isSubmittedRef.current) return;

    // A. Warn before tab close / page refresh
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isSubmittedRef.current) {
        e.preventDefault();
        e.returnValue = "Cảnh báo: Bạn đang trong phòng thi! Không được phép thoát ra. Mọi kết quả chưa nộp có thể bị mất!";
        return e.returnValue;
      }
    };

    // B. Block browser Back/Forward navigation
    window.history.pushState(null, "", window.location.href);
    const handlePopState = () => {
      if (!isSubmittedRef.current) {
        window.history.pushState(null, "", window.location.href);
        toast.error("⚠️ Quy định: Không được phép thoát hoặc quay lại trong lúc đang làm bài thi!", {
          duration: 4000,
        });
      }
    };

    // C. Warn on tab switch or minimize
    const handleVisibilityChange = () => {
      if (document.hidden && !isSubmittedRef.current) {
        toast.warning("⚠️ Cảnh báo gian lận: Bạn vừa rời khỏi màn hình bài thi. Hệ thống đang ghi nhận hoạt động!", {
          duration: 5000,
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loading, alreadySubmitted]);

  // 3. Real-time Socket Connection for Room & Concurrent Users
  useEffect(() => {
    if (!examId || !userId || alreadySubmitted) return;

    const socket = initChatSocket(userId);
    socket.emit("join_challenge_room", examId);

    const handleActiveUsers = (data: { examId: string; count: number }) => {
      if (data.examId === examId) {
        setActiveUsersCount(data.count || 1);
      }
    };

    socket.on("challenge_active_users", handleActiveUsers);

    return () => {
      socket.emit("leave_challenge_room", examId);
      socket.off("challenge_active_users", handleActiveUsers);
    };
  }, [examId, userId, alreadySubmitted]);

  // 4. Countdown Timer
  useEffect(() => {
    if (loading || alreadySubmitted || isSubmittedRef.current) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
      setDurationTaken((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loading, alreadySubmitted]);

  const handleAutoSubmit = () => {
    if (isSubmittedRef.current) return;
    toast.info("Đã hết thời gian làm bài! Hệ thống đang tự động nộp bài thi của bạn.");
    executeSubmit();
  };

  const handleAnswerChange = (qKey: string, value: any) => {
    setAnswers((prev) => {
      const updated = {
        ...prev,
        [qKey]: value,
      };
      // Persist answers
      try {
        const existing = localStorage.getItem(STORAGE_KEY);
        const parsed = existing ? JSON.parse(existing) : {};
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...parsed, answers: updated })
        );
      } catch {}
      return updated;
    });
  };

  const executeSubmit = async () => {
    if (!examId || isSubmittedRef.current) return;
    isSubmittedRef.current = true;
    setIsSubmitting(true);
    setShowConfirmModal(false);

    try {
      const payload = {
        answers,
        duration_taken: durationTaken,
      };

      const res = await examEventService.submitStudentChallengeAttempt(examId, payload);
      if (res.success) {
        localStorage.removeItem(STORAGE_KEY);
        toast.success(res.message || "Nộp bài thi Challenge thành công!");
        navigate("/student/leaderboard");
      } else {
        toast.error(res.message || "Không thể nộp bài thi");
        isSubmittedRef.current = false;
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi nộp bài");
      isSubmittedRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const questions = examData?.questions || [];
  const currentQuestion = questions[currentIndex] || null;
  const currentKey = currentQuestion ? (currentQuestion._id || `${currentIndex}`) : "";

  const answeredCount = Object.keys(answers).filter((k) => {
    const val = answers[k];
    if (val === undefined || val === null || val === "") return false;
    if (Array.isArray(val) && val.length === 0) return false;
    return true;
  }).length;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 font-sans">
        <div className="w-8 h-8 border-3 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-500">Đang chuẩn bị đề thi thử thách...</p>
      </div>
    );
  }

  // ── Case: Student Already Submitted (Single Attempt Guard) ──
  if (alreadySubmitted) {
    const score = previousAttempt?.score ?? 0;
    const durationSec = previousAttempt?.duration_taken ?? 0;
    const m = Math.floor(durationSec / 60);
    const s = durationSec % 60;

    return (
      <div className="max-w-2xl mx-auto py-12 px-4 font-sans space-y-6 text-slate-900">
        <div className="bg-white border border-slate-200 rounded-[7px] p-8 text-center shadow-xs space-y-4">
          <div className="w-16 h-16 rounded-full bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto border border-blue-100">
            <Trophy className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <span className="bg-blue-50 text-[#0056D2] text-[11px] font-bold px-2.5 py-0.5 rounded-[5px] border border-blue-200">
              Quy định thi Challenge: 1 lần duy nhất
            </span>
            <h2 className="text-xl font-extrabold text-slate-900">
              Bạn đã hoàn thành bài thi này
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Lĩnh vực <strong>{examData?.field || "Thử thách"}</strong>. Kết quả và thứ hạng của bạn đã được ghi nhận trên Bảng vinh danh.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto pt-2">
            <div className="bg-slate-50 border border-slate-200/80 rounded-[7px] p-3 text-center">
              <span className="text-[11px] text-slate-500 block">Điểm số đạt được</span>
              <span className="text-2xl font-black text-[#0056D2] mt-0.5 block">{score}</span>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-[7px] p-3 text-center">
              <span className="text-[11px] text-slate-500 block">Thời gian làm bài</span>
              <span className="text-2xl font-black text-slate-800 mt-0.5 block">{m}p {s}s</span>
            </div>
          </div>

          <div className="pt-3">
            <button
              onClick={() => navigate("/student/leaderboard")}
              className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold text-xs py-2.5 px-6 rounded-[7px] shadow-xs cursor-pointer transition-all"
            >
              Xem Bảng vinh danh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!examData || questions.length === 0) {
    return (
      <div className="max-w-md mx-auto py-16 px-4 font-sans text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Không tìm thấy nội dung đề thi</h3>
        <p className="text-xs text-slate-500">Đề thi có thể chưa được cấu hình hoặc đã đóng.</p>
        <button
          onClick={() => navigate("/student/leaderboard")}
          className="bg-[#0056D2] text-white font-bold text-xs py-2 px-4 rounded-[7px] cursor-pointer"
        >
          Quay lại Bảng vinh danh
        </button>
      </div>
    );
  }

  return (
    <div className="font-sans text-slate-900 pb-20 max-w-5xl mx-auto space-y-5">
      {/* ── Top Header ── */}
      <div className="bg-white border border-slate-200 rounded-[7px] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-blue-50 text-[#0056D2] text-[10px] font-bold px-2 py-0.5 rounded-[4px] border border-blue-200">
              Kỳ thi Challenge • {examData.examType || "Trắc nghiệm / Tự luận"}
            </span>
            <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
              <Users className="w-3.5 h-3.5" />
              <span>{activeUsersCount} thí sinh đang trực tuyến</span>
            </div>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight mt-1">
            {examData.course || examData.field || "Bài thi Thử thách"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Giảng viên ra đề: <strong className="text-slate-700 font-semibold">{examData.teacherName || "Hệ thống"}</strong> • Quy định: Mỗi thí sinh chỉ được thi 1 lần duy nhất.
          </p>
        </div>

        {/* Timer Box */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <div className={`flex items-center gap-2 px-3.5 py-2 rounded-[7px] border font-mono font-bold text-sm sm:text-base ${
            timeLeft < 300
              ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
              : "bg-blue-50 text-[#0056D2] border-blue-200"
          }`}>
            <Clock className="w-4 h-4" />
            <span>{formatTimer(timeLeft)}</span>
          </div>

          <button
            onClick={() => setShowConfirmModal(true)}
            disabled={isSubmitting}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white text-xs font-bold py-2.5 px-4 rounded-[7px] shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Nộp bài ({answeredCount}/{questions.length})</span>
          </button>
        </div>
      </div>

      {/* ── Main Exam Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        {/* Left / Main: Current Question Content */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-xs font-bold text-[#0056D2]">
              Câu hỏi {currentIndex + 1} / {questions.length}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                {currentQuestion.d === "easy" ? "Dễ" : currentQuestion.d === "hard" ? "Khó" : "Trung bình"}
              </span>
              <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                {currentQuestion.t === "essay" ? "Tự luận" : currentQuestion.t === "multi" ? "Nhiều đáp án" : "1 đáp án"}
              </span>
            </div>
          </div>

          {/* Question Text */}
          <div className="text-sm font-bold text-slate-900 leading-relaxed whitespace-pre-wrap">
            {currentQuestion.q}
          </div>

          {/* Question Options or Essay Answer Area */}
          {currentQuestion.t === "essay" ? (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#0056D2]" />
                <span>Trình bày câu trả lời tự luận của bạn *</span>
              </label>
              <textarea
                rows={8}
                value={answers[currentKey] || ""}
                onChange={(e) => handleAnswerChange(currentKey, e.target.value)}
                placeholder="Nhập chi tiết phần giải thích, ví dụ code hoặc lập luận của bạn tại đây..."
                className="w-full rounded-[7px] border border-slate-200 p-3.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#0056D2] font-medium leading-relaxed resize-y"
              />
              <span className="text-[11px] text-slate-400 block">
                {(answers[currentKey] || "").length} ký tự đã nhập.
              </span>
            </div>
          ) : currentQuestion.t === "multi" ? (
            <div className="space-y-2.5">
              {(currentQuestion.o || []).map((opt: string, optIdx: number) => {
                const currentSelected = Array.isArray(answers[currentKey]) ? answers[currentKey] : [];
                const isSelected = currentSelected.includes(optIdx);

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => {
                      const next = isSelected
                        ? currentSelected.filter((idx: number) => idx !== optIdx)
                        : [...currentSelected, optIdx];
                      handleAnswerChange(currentKey, next);
                    }}
                    className={`w-full text-left p-3.5 rounded-[7px] border text-xs font-medium transition-all flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-blue-50/70 border-[#0056D2] text-[#0056D2] font-bold"
                        : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`w-5 h-5 rounded flex items-center justify-center text-[11px] font-bold shrink-0 border ${
                      isSelected ? "bg-[#0056D2] text-white border-[#0056D2]" : "border-slate-300 text-slate-600"
                    }`}>
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="flex-1 leading-normal">{opt}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {(currentQuestion.o || []).map((opt: string, optIdx: number) => {
                const isSelected = answers[currentKey] === optIdx;

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleAnswerChange(currentKey, optIdx)}
                    className={`w-full text-left p-3.5 rounded-[7px] border text-xs font-medium transition-all flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-blue-50/70 border-[#0056D2] text-[#0056D2] font-bold"
                        : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 border ${
                      isSelected ? "bg-[#0056D2] text-white border-[#0056D2]" : "border-slate-300 text-slate-600"
                    }`}>
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="flex-1 leading-normal">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="px-4 py-2 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                className="px-5 py-2 text-xs font-bold rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] text-white shadow-xs flex items-center gap-1 cursor-pointer"
              >
                <span>Câu tiếp theo</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="px-5 py-2 text-xs font-bold rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Hoàn thành & Nộp bài</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Sidebar: Questions Grid */}
        <div className="bg-white border border-slate-200 rounded-[7px] p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-bold text-slate-800">Danh sách câu hỏi</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {answeredCount}/{questions.length} đã làm
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q: any, idx: number) => {
              const qId = q._id || `${idx}`;
              const hasAns = answers[qId] !== undefined && answers[qId] !== "" && (Array.isArray(answers[qId]) ? answers[qId].length > 0 : true);
              const isCurrent = currentIndex === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-8 rounded-[6px] text-xs font-bold border transition-all cursor-pointer flex items-center justify-center ${
                    isCurrent
                      ? "border-[#0056D2] bg-blue-50 text-[#0056D2] ring-2 ring-[#0056D2]/30"
                      : hasAns
                        ? "bg-[#0056D2] text-white border-[#0056D2]"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-[#0056D2] inline-block" />
              <span>Đã trả lời</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-white border border-slate-200 inline-block" />
              <span>Chưa trả lời</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Submit Confirmation Modal ── */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans">
          <div className="w-full max-w-md bg-white rounded-[7px] shadow-2xl p-6 space-y-4 border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto border border-blue-100">
              <Send className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Xác nhận nộp bài thi</h3>
              <p className="text-xs text-slate-600 font-medium">
                Bạn đã trả lời <strong className="text-slate-900">{answeredCount}/{questions.length}</strong> câu hỏi.
              </p>
            </div>

            <div className="bg-amber-50/80 border border-amber-200 rounded-[7px] p-3 text-left text-xs text-amber-900">
              <p className="text-[11px] text-amber-800 leading-normal">
                <strong>Lưu ý:</strong> Mỗi thí sinh chỉ được nộp bài 1 lần duy nhất. Sau khi nộp, kết quả sẽ được chốt và tự động xếp hạng trên Bảng vinh danh.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={executeSubmit}
                disabled={isSubmitting}
                className="h-9 px-5 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold text-xs rounded-[7px] shadow-xs cursor-pointer disabled:opacity-50 transition-all flex items-center gap-1.5"
              >
                <span>{isSubmitting ? "Đang nộp..." : "Xác nhận nộp bài"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
