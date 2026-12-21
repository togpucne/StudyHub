import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  Send,
  Flag,
  Clock,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  ArrowLeft,
  Save
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { quizQuestions } from "@/data/mock";
import {
  quizService,
  quizDraftService,
  quizCompletionService,
  quizAttemptService
} from "@/services/quiz/quiz.service";
import { studentQuizResultService } from "@/services/quiz/studentQuizResult.service";
import { gradeEssayWithAIRubric, gradeProjectWithAI, type AIRubricGradingResult, type AIProjectGradingResult } from "@/services/ai/ai.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TOTAL_QUIZ_DURATION = 1800; // 30 minutes in seconds

export function getOptionIndexAndText(ans: any, options: string[] = []): { index: number; text: string } {
  if (ans === undefined || ans === null) return { index: -1, text: "" };
  if (typeof ans === "number") {
    return { index: ans, text: (options[ans] || "").trim().toLowerCase() };
  }
  const s = String(ans).trim();
  if (!isNaN(parseInt(s, 10)) && /^\d+$/.test(s)) {
    const idx = parseInt(s, 10);
    return { index: idx, text: (options[idx] || "").trim().toLowerCase() };
  }
  if (/^[A-Z]$/i.test(s)) {
    const idx = s.toUpperCase().charCodeAt(0) - 65;
    return { index: idx, text: (options[idx] || "").trim().toLowerCase() };
  }
  const matchedIdx = options.findIndex((opt) => String(opt).trim().toLowerCase() === s.toLowerCase());
  if (matchedIdx !== -1) {
    return { index: matchedIdx, text: s.toLowerCase() };
  }
  return { index: -1, text: s.toLowerCase() };
}

export function getShortLanguage(lang?: string): string {
  if (!lang) return "JS";
  const l = lang.toLowerCase().trim();
  if (l.includes("javascript") || l.includes("js") || l.includes("node")) return "JS";
  if (l.includes("typescript") || l.includes("ts")) return "TS";
  if (l.includes("c++") || l.includes("cpp")) return "C++";
  if (l.includes("c#") || l.includes("csharp")) return "C#";
  if (l.includes("python") || l.includes("py")) return "Python";
  if (l.includes("java") && !l.includes("script")) return "Java";
  if (l === "c" || l.startsWith("c ") || l.includes("gcc") || l.includes("clang")) return "C";
  return lang.split(" ")[0] || lang;
}

export default function QuizPage() {
  const { courseId, id } = useParams<{ courseId: string; id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isTeacher = location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";

  // Helper to read initial draft synchronously before first render
  const initialDraft = useMemo(() => {
    if (!id) return null;
    const candidates = [courseId, "default"].filter(Boolean) as string[];
    for (const cid of candidates) {
      const draft = quizDraftService.getDraft(cid, id);
      if (
        draft &&
        (draft.answeredCount > 0 || (draft.timeLeft > 0 && draft.timeLeft < TOTAL_QUIZ_DURATION))
      ) {
        return draft;
      }
    }
    return null;
  }, [courseId, id]);

  const [questions, setQuestions] = useState<any[]>([]);
  const [quizTitle, setQuizTitle] = useState(() => initialDraft?.quizTitle || "Bài kiểm tra");
  const [isLoading, setIsLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<number, number | string>>(() => initialDraft?.answers || {});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<number, boolean>>(
    () => initialDraft?.flaggedQuestions || {}
  );
  const [timeLeft, setTimeLeft] = useState<number>(() =>
    initialDraft && initialDraft.timeLeft > 0 ? initialDraft.timeLeft : TOTAL_QUIZ_DURATION
  );
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Draft readiness guard: Only persist when quiz is fully mounted & loaded
  const isDraftReady = useRef(false);
  const isSubmittedRef = useRef(false);

  // References for keeping state updated in callbacks & cleanup
  const stateRef = useRef({ answers, flaggedQuestions, timeLeft, questions, quizTitle });
  useEffect(() => {
    stateRef.current = { answers, flaggedQuestions, timeLeft, questions, quizTitle };
  }, [answers, flaggedQuestions, timeLeft, questions, quizTitle]);

  // Load quiz questions
  useEffect(() => {
    let isMounted = true;

    async function loadQuizData() {
      if (!id) return;
      setIsLoading(true);

      let loadedQuestions: any[] = [];
      let loadedTitle = initialDraft?.quizTitle || "Bài kiểm tra";
      let loadedDurationSec = TOTAL_QUIZ_DURATION; // default 30 min

      try {
        const data = await quizService.getQuizById(id);
        if (data && data.questions && data.questions.length > 0) {
          loadedTitle = data.title;
          loadedQuestions = data.questions.map((q, idx) => {
            const rawOpts = q.options || [];
            let corrText = "";
            if (typeof q.correct_answer === "number" && rawOpts[q.correct_answer] !== undefined) {
              corrText = rawOpts[q.correct_answer];
            } else if (typeof q.correct_answer === "string" && /^[A-Z]$/i.test(q.correct_answer)) {
              const cIdx = q.correct_answer.toUpperCase().charCodeAt(0) - 65;
              corrText = rawOpts[cIdx] || q.correct_answer;
            } else {
              corrText = String(q.correct_answer ?? q.correctAnswer ?? "");
            }

            let qType = q.question_type || q.type || (q.rubric && q.rubric.length > 0 ? "essay" : q.test_cases && q.test_cases.length > 0 ? "project" : rawOpts.length > 0 ? "multiple_choice" : "fill_blank");
            // Secondary check: If question_type is not explicitly saved per question, check quiz_type/title
            if (!q.question_type && !q.type) {
              const mainType = (data as any).quiz_type || (data as any).type;
              const mainTitle = (data.title || "").toLowerCase();
              if (mainType === "essay" || mainTitle.includes("tự luận") || mainTitle.includes("tu luan")) {
                qType = "essay";
              } else if (mainType === "project" || mainTitle.includes("project")) {
                qType = "project";
              } else if (mainType === "multiple_choice" || mainTitle.includes("trắc nghiệm") || mainTitle.includes("trac nghiem")) {
                qType = "multiple_choice";
              }
            }

            return {
              id: q._id || `${idx}`,
              question: q.content || q.question || "",
              options: [...rawOpts],
              type: qType,
              correctAnswer: corrText || (q.correct_answer ?? q.correctAnswer ?? 0),
              fillBlankAnswer: q.fill_blank_answer || q.fillBlankAnswer || (typeof q.correct_answer === "string" ? q.correct_answer : ""),
              rubric: q.rubric || [],
              grading_guide: q.grading_guide || "",
              project_description: q.project_description || q.content || "",
              project_criteria: q.project_criteria || q.requirements || [],
              requirements: q.requirements || q.project_criteria || [],
              test_cases: q.test_cases || (q as any).testCases || [],
              language: q.language || data.language || "JavaScript (Node.js)",
              maxScore: Number(
                q.max_score ||
                (q as any).maxScore ||
                (data as any).max_score ||
                (data as any).maxScore ||
                (qType === "project" ? 10 : qType === "essay" ? 4 : 1)
              )
            };
          });

          // Shuffle questions AND option order if teacher enabled shuffle_questions
          if (data.shuffle_questions) {
            // 1. Shuffle Question Order
            if (loadedQuestions.length > 1) {
              const shuffledQ = [...loadedQuestions];
              for (let i = shuffledQ.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffledQ[i], shuffledQ[j]] = [shuffledQ[j], shuffledQ[i]];
              }
              loadedQuestions = shuffledQ;
            }

            // 2. Shuffle Option Order for each Multiple Choice Question
            loadedQuestions = loadedQuestions.map((q) => {
              if (q.type === "multiple_choice" && Array.isArray(q.options) && q.options.length > 1) {
                const optsShuffled = [...q.options];
                for (let i = optsShuffled.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [optsShuffled[i], optsShuffled[j]] = [optsShuffled[j], optsShuffled[i]];
                }
                return { ...q, options: optsShuffled };
              }
              return q;
            });
          }
        } else if (data && data.title) {
          loadedTitle = data.title;
          const dAny = data as any;
          const tLower = (data.title || "").toLowerCase();
          // Generate an essay/project question from quiz metadata if question list is empty
          if (dAny.type === "essay" || dAny.quiz_type === "essay" || dAny.quizType === "essay" || tLower.includes("tự luận") || tLower.includes("tu luan")) {
            loadedQuestions = [{
              id: `${id}_essay_1`,
              question: data.description || data.title || "Câu hỏi tự luận: Trình bày chi tiết giải pháp của bạn.",
              options: [],
              type: "essay",
              rubric: dAny.rubric || [],
              grading_guide: dAny.grading_guide || ""
            }];
          } else if (dAny.type === "project" || dAny.quiz_type === "project" || dAny.quizType === "project" || tLower.includes("project")) {
            loadedQuestions = [{
              id: `${id}_proj_1`,
              question: data.description || data.title || "Bài tập Project lập trình",
              options: [],
              type: "project",
              language: data.language || "JavaScript (Node.js)",
              test_cases: dAny.test_cases || []
            }];
          } else {
            loadedQuestions = quizQuestions;
          }
        } else {
          loadedQuestions = quizQuestions;
        }
        // data.duration is in minutes → convert to seconds
        if (data && data.duration && data.duration > 0) {
          loadedDurationSec = data.duration * 60;
        }
      } catch (e) {
        console.warn("Error fetching quiz questions from API, attempting fallback by title:", e);
        // If error occurs, check if title or id implies essay/project
        loadedQuestions = [{
          id: `${id}_essay_1`,
          question: "Câu hỏi tự luận: Trình bày chi tiết giải pháp và nguyên lý thực hiện của bạn.",
          options: [],
          type: "essay",
          rubric: [],
          grading_guide: ""
        }];
      }

      if (!isMounted) return;
      setQuizTitle(loadedTitle);
      setQuestions(loadedQuestions);

      // Restore active draft if available (supports both first attempt & retake in progress)
      const currentCourseId = courseId || "default";
      let draft = quizDraftService.getDraft(currentCourseId, id);

      if (!draft) {
        // Fetch from MongoDB (supports incognito tab or different device sync)
        try {
          const remoteDraft = await quizAttemptService.getDraft(id, currentCourseId);
          if (remoteDraft && remoteDraft.time_left && remoteDraft.time_left > 0) {
            draft = {
              courseId: currentCourseId,
              quizId: id,
              answers: remoteDraft.answers || {},
              flaggedQuestions: remoteDraft.flagged_questions || {},
              timeLeft: remoteDraft.time_left,
              totalQuestions: remoteDraft.total_questions || loadedQuestions.length,
              answeredCount: remoteDraft.answers ? Object.keys(remoteDraft.answers).length : 0,
              lastSavedAt: remoteDraft.updated_at || new Date().toISOString(),
              quizTitle: loadedTitle
            };
          }
        } catch {
          // ignore
        }
      }

      if (
        draft &&
        draft.timeLeft > 0 &&
        (draft.answeredCount > 0 || draft.timeLeft < loadedDurationSec)
      ) {
        setAnswers(draft.answers || {});
        setFlaggedQuestions(draft.flaggedQuestions || {});
        setTimeLeft(draft.timeLeft);
        const answeredNum = draft.answers ? Object.keys(draft.answers).length : 0;
        toast.info(
          `Đã khôi phục bài làm dở: ${answeredNum}/${loadedQuestions.length} câu đã làm • Thời gian còn lại ${Math.floor(draft.timeLeft / 60)}:${(draft.timeLeft % 60).toString().padStart(2, "0")}`,
          { duration: 3500 }
        );
      } else if (!initialDraft) {
        // No in-progress draft → start fresh with full quiz duration
        setTimeLeft(loadedDurationSec);
        setAnswers({});
        setFlaggedQuestions({});
      }

      setIsLoading(false);
      isDraftReady.current = true;
    }

    loadQuizData();

    return () => {
      isMounted = false;
    };
  }, [courseId, id, initialDraft]);

  // Save draft helper: Always save draft to persist timer once quiz is active and NOT submitted
  const persistCurrentDraft = useCallback(() => {
    if (!id || !isDraftReady.current || isSubmittedRef.current) return;
    const current = stateRef.current;

    const currentCourseId = courseId || "default";
    quizDraftService.saveDraft(currentCourseId, id, {
      answers: current.answers,
      flaggedQuestions: current.flaggedQuestions,
      timeLeft: current.timeLeft,
      totalQuestions: current.questions.length || 10,
      quizTitle: current.quizTitle
    });
  }, [courseId, id]);

  // Countdown timer & continuous auto save
  useEffect(() => {
    if (isLoading || questions.length === 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        const updated = prev - 1;
        // Auto-save every 2 seconds to persist remaining time and answers/flags
        if (
          updated % 2 === 0 &&
          id &&
          isDraftReady.current &&
          !isSubmittedRef.current
        ) {
          const currentCourseId = courseId || "default";
          quizDraftService.saveDraft(currentCourseId, id, {
            answers: stateRef.current.answers,
            flaggedQuestions: stateRef.current.flaggedQuestions,
            timeLeft: updated,
            totalQuestions: stateRef.current.questions.length,
            quizTitle: stateRef.current.quizTitle
          });
        }
        return updated;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      if (isDraftReady.current && !isSubmittedRef.current) {
        persistCurrentDraft();
      }
    };
  }, [isLoading, questions, courseId, id, persistCurrentDraft]);

  // Window beforeunload warning (closing tab or refreshing)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDraftReady.current && !isSubmittedRef.current) {
        persistCurrentDraft();
      }
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (isDraftReady.current && !isSubmittedRef.current) {
        persistCurrentDraft();
      }
    };
  }, [persistCurrentDraft]);

  const handleAutoSubmit = async () => {
    toast.warning("Hết thời gian làm bài! Hệ thống đang tự động nộp bài thi...");
    await executeSubmission();
  };

  const handleSelect = (qIdx: number, optIdx: number) => {
    if (isSubmittedRef.current) return;
    const nextAnswers = { ...answers, [qIdx]: optIdx };
    setAnswers(nextAnswers);
    if (id) {
      const currentCourseId = courseId || "default";
      quizDraftService.saveDraft(currentCourseId, id, {
        answers: nextAnswers,
        flaggedQuestions,
        timeLeft,
        totalQuestions: questions.length,
        quizTitle
      });
    }
  };

  const handleTextAnswer = (qIdx: number, val: string) => {
    if (isSubmittedRef.current) return;
    const nextAnswers = { ...answers, [qIdx]: val };
    setAnswers(nextAnswers);
    if (id) {
      const currentCourseId = courseId || "default";
      quizDraftService.saveDraft(currentCourseId, id, {
        answers: nextAnswers,
        flaggedQuestions,
        timeLeft,
        totalQuestions: questions.length,
        quizTitle
      });
    }
  };

  // Auto-sync code from OneCompiler iframe if student edits code inside the editor
  useEffect(() => {
    const handleIframeMessage = (e: MessageEvent) => {
      try {
        let data = e.data;
        if (typeof data === "string") {
          try {
            data = JSON.parse(data);
          } catch { }
        }
        if (data && (data.action === "codeChangeEvent" || data.code !== undefined || data.files)) {
          const codeStr = data.code || (data.files && data.files[0] && data.files[0].content) || "";
          if (codeStr && typeof codeStr === "string") {
            const projectQIdx = questions.findIndex((q) => q.type === "project");
            if (projectQIdx !== -1) {
              handleTextAnswer(projectQIdx, codeStr);
            }
          }
        }
      } catch { }
    };

    window.addEventListener("message", handleIframeMessage);
    return () => window.removeEventListener("message", handleIframeMessage);
  }, [questions, answers, flaggedQuestions, timeLeft, id, courseId, quizTitle]);


  const toggleFlag = (qIdx: number) => {
    if (isSubmittedRef.current) return;
    const nextFlags = { ...flaggedQuestions, [qIdx]: !flaggedQuestions[qIdx] };
    setFlaggedQuestions(nextFlags);
    if (id) {
      const currentCourseId = courseId || "default";
      quizDraftService.saveDraft(currentCourseId, id, {
        answers,
        flaggedQuestions: nextFlags,
        timeLeft,
        totalQuestions: questions.length,
        quizTitle
      });
    }
  };

  const executeSubmission = async () => {
    isSubmittedRef.current = true;
    isDraftReady.current = false;
    setIsSubmitting(true);

    const evaluatedResults: Record<number, AIRubricGradingResult> = {};
    const projectResults: Record<number, AIProjectGradingResult> = {};

    toast.loading("Đang nộp bài thi...", { id: "quiz-submitting" });

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const studentAns = String(answers[i] ?? "");
      const isFillBlank = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");

      if (q.type === "project") {
        const tcList = (q as any).test_cases || (q as any).testCases || [];
        const tcSum = Array.isArray(tcList) && tcList.length > 0
          ? tcList.reduce((acc: number, tc: any) => acc + (Number(tc.score) || 0), 0)
          : 0;
        const projMaxScore = Number((q as any).max_score || (q as any).maxScore || (tcSum > 0 ? tcSum : 10));

        const res = await gradeProjectWithAI(
          String(q.project_description || q.question || ""),
          studentAns,
          (q as any).language || "C (GCC)",
          (q as any).project_criteria || (q as any).requirements || [],
          tcList,
          (q as any).grading_guide || "",
          projMaxScore
        );
        projectResults[i] = res;
      } else if (q.type === "essay" && !isFillBlank) {
        // AI Rubric Grading ONLY for open-ended essay questions
        const result = await gradeEssayWithAIRubric(
          String(q.question || ""),
          studentAns,
          q.rubric || [],
          q.grading_guide || ""
        );
        evaluatedResults[i] = result;
      }
    }

    let correctCount = 0;
    const isMcqOrFillBlankOnly = questions.length > 0 && questions.every((q) => {
      const isFB = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");
      return (q.type === "multiple_choice" || isFB) && q.type !== "essay" && q.type !== "project";
    });

    let earnedPoints = 0;
    let maxPoints = 0;

    if (isMcqOrFillBlankOnly) {
      maxPoints = 10;
      const pointsPerQ = questions.length > 0 ? 10 / questions.length : 1;

      questions.forEach((q, idx) => {
        const isFillBlank = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");

        if (isFillBlank) {
          const studentVal = String(answers[idx] ?? "").trim().toLowerCase();
          const expectedRaw = String(q.fillBlankAnswer || q.correctAnswer || q.fill_blank_answer || "").trim().toLowerCase();

          let isMatch = false;
          if (expectedRaw.startsWith("[") && expectedRaw.endsWith("]")) {
            try {
              const arr = JSON.parse(expectedRaw);
              if (Array.isArray(arr)) {
                isMatch = arr.some((a: any) => String(a).trim().toLowerCase() === studentVal);
              }
            } catch {
              isMatch = studentVal === expectedRaw;
            }
          } else {
            isMatch = studentVal === expectedRaw && studentVal !== "";
          }

          if (isMatch) {
            correctCount++;
            earnedPoints += pointsPerQ;
          }
        } else {
          const userOpt = getOptionIndexAndText(answers[idx], q.options || []);
          const correctOpt = getOptionIndexAndText(q.correctAnswer, q.options || []);
          const isMatch =
            (userOpt.index !== -1 && userOpt.index === correctOpt.index) ||
            (userOpt.text !== "" && userOpt.text === correctOpt.text);
          if (isMatch) {
            correctCount++;
            earnedPoints += pointsPerQ;
          }
        }
      });
    } else {
      questions.forEach((q, idx) => {
        const isFillBlank = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");

        if (q.type === "project") {
          const pRes = projectResults[idx];
          const tcList = (q as any).test_cases || (q as any).testCases || [];
          const tcSum = Array.isArray(tcList) && tcList.length > 0
            ? tcList.reduce((acc: number, tc: any) => acc + (Number(tc.score) || 0), 0)
            : 0;
          const qMax = Number((q as any).max_score || (q as any).maxScore || (tcSum > 0 ? tcSum : 10));
          maxPoints += qMax;

          if (pRes) {
            const pScore = pRes.maxScore > 0 ? (pRes.totalScore / pRes.maxScore) * qMax : (pRes.totalScore || 0);
            earnedPoints += pScore;
            if (pRes.percentage >= 60 || pRes.totalScore >= 60) correctCount++;
          }
        } else if (q.type === "essay" && !isFillBlank) {
          const aiRes = evaluatedResults[idx];
          const qRubricMax = Array.isArray(q.rubric) && q.rubric.length > 0
            ? q.rubric.reduce((acc: number, c: any) => acc + (Number(c.max_score) || 0), 0)
            : 0;
          const qMax = Number((q as any).max_score || (q as any).maxScore || (qRubricMax > 0 ? qRubricMax : 10.0));
          maxPoints += qMax;

          if (aiRes) {
            const eScore = aiRes.maxScore > 0 ? (aiRes.totalScore / aiRes.maxScore) * qMax : (aiRes.totalScore || 0);
            earnedPoints += eScore;
            if (aiRes.percentage >= 60 || (aiRes.totalScore / (aiRes.maxScore || 10)) >= 0.6) correctCount++;
          }
        } else if (isFillBlank) {
          const qMax = Number((q as any).max_score || (q as any).maxScore || 1);
          maxPoints += qMax;
          const studentVal = String(answers[idx] ?? "").trim().toLowerCase();
          const expectedRaw = String(q.fillBlankAnswer || q.correctAnswer || q.fill_blank_answer || "").trim().toLowerCase();

          let isMatch = false;
          if (expectedRaw.startsWith("[") && expectedRaw.endsWith("]")) {
            try {
              const arr = JSON.parse(expectedRaw);
              if (Array.isArray(arr)) {
                isMatch = arr.some((a: any) => String(a).trim().toLowerCase() === studentVal);
              }
            } catch {
              isMatch = studentVal === expectedRaw;
            }
          } else {
            isMatch = studentVal === expectedRaw && studentVal !== "";
          }

          if (isMatch) {
            correctCount++;
            earnedPoints += qMax;
          }
        } else {
          const qMax = Number((q as any).max_score || (q as any).maxScore || 1);
          maxPoints += qMax;
          const userOpt = getOptionIndexAndText(answers[idx], q.options || []);
          const correctOpt = getOptionIndexAndText(q.correctAnswer, q.options || []);
          const isMatch =
            (userOpt.index !== -1 && userOpt.index === correctOpt.index) ||
            (userOpt.text !== "" && userOpt.text === correctOpt.text);
          if (isMatch) {
            correctCount++;
            earnedPoints += qMax;
          }
        }
      });
    }

    const scoreVal = maxPoints > 0 ? parseFloat(((earnedPoints / maxPoints) * 10).toFixed(1)) : 0;

    try {
      const currentCourseId = courseId || "default";
      if (id) {
        // 1. Save completion result & record highest score
        quizCompletionService.saveResult(
          currentCourseId,
          id,
          scoreVal,
          correctCount,
          questions.length,
          answers,
          TOTAL_QUIZ_DURATION - timeLeft // durationTaken
        );

        // 1.5 Record attempt for Teacher Database view
        try {
          studentQuizResultService.recordStudentAttempt({
            courseId: currentCourseId,
            quizId: id,
            quizTitle,
            score: scoreVal,
            correctCount,
            totalQuestions: questions.length,
            durationTakenSec: TOTAL_QUIZ_DURATION - timeLeft,
            questions: questions.map((q, idx) => ({
              id: q.id || `q-${idx}`,
              question: q.question || q.content || "",
              options: q.options || [],
              studentAnswer: typeof answers[idx] === 'number' ? Number(answers[idx]) : 0,
              correctAnswer: typeof q.correctAnswer === 'number' ? Number(q.correctAnswer) : 0,
              explanation: q.explanation || "",
              points: 1
            }))
          });
        } catch {
          /* noop */
        }

        // 2. Clear draft when finished
        quizDraftService.removeDraft(currentCourseId, id);

        // 3. Update backend progress
        await udemyCourseService.updateLectureProgress(
          currentCourseId,
          null,
          null,
          id,
          scoreVal
        );

        // Trigger CourseLayout to refresh progress bar
        try { window.dispatchEvent(new StorageEvent("storage", { key: "studyhub_quiz_progress" })); } catch { /* noop */ }
      }
    } catch (err) {
      console.warn("Progress update failed on quiz submit:", err);
    } finally {
      setIsSubmitting(false);
      setIsSubmitConfirmOpen(false);
      toast.success("Nộp bài thi thành công!", { id: "quiz-submitting", duration: 3000 });
    }

    const targetCourseId = courseId || "default";
    navigate(`${basePath}/courses/${targetCourseId}/quizzes/${id}/result`, {
      replace: true,
      state: {
        score: scoreVal * 10,
        score10: scoreVal,
        earnedScore: parseFloat(earnedPoints.toFixed(1)),
        maxScore: parseFloat(maxPoints.toFixed(1)),
        correct: correctCount,
        total: questions.length,
        questions,
        answers,
        aiRubricResults: evaluatedResults,
        projectResults
      }
    });
  };


  const handleConfirmExit = () => {
    persistCurrentDraft();
    toast.success("Đã lưu bài làm và thời gian còn lại!");
    setIsExitModalOpen(false);
    const targetCourseId = courseId || "default";
    navigate(`${basePath}/courses/${targetCourseId}/quizzes`);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const scrollToQuestion = (qIdx: number) => {
    const el = document.getElementById(`question-card-${qIdx}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const answeredCount = Object.values(answers).filter(
    (a) => a !== undefined && a !== null && String(a).trim() !== ""
  ).length;
  const isTimeRunningLow = timeLeft < 300; // < 5 mins

  if (isLoading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Đang tải đề thi...</p>
      </div>
    );
  }

  const optionLetters = ["A", "B", "C", "D", "E", "F"];

  return (
    <div className="font-sans space-y-6 pb-20 -mt-2">
      {/* ── Top Header Navigation Bar ── */}
      <div className="bg-white rounded-[7px] p-4 sm:p-5 border border-slate-200/90 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsExitModalOpen(true)}
            className="h-9 w-9 rounded-[7px] bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="Quay lại danh sách bài tập"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <span className="text-[#0056D2] font-bold">BÀI THI / ĐÁNH GIÁ</span>
              <span>•</span>
              <span>
                {questions.length} câu hỏi {questions.some((q) => q.type === "project") ? "Project" : questions.some((q) => q.type === "essay") ? "tự luận" : "trắc nghiệm"}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {quizTitle}
            </h1>
          </div>
        </div>

        {/* Action Header Button */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-[7px] border border-slate-200 text-xs font-bold text-slate-800">
            <Clock className="h-3.5 w-3.5 text-[#0056D2]" />
            <span className="hidden sm:inline">Còn lại:</span>
            <span className="font-mono text-sm text-[#0056D2]">{formatTime(timeLeft)}</span>
          </div>

          <button
            type="button"
            onClick={() => setIsExitModalOpen(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-[7px] transition-colors cursor-pointer"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Tạm dừng & Thoát
          </button>

          <button
            type="button"
            onClick={() => setIsSubmitConfirmOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0056D2] hover:bg-[#0043A4] rounded-[7px] transition-colors shadow-xs cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Nộp bài thi
          </button>
        </div>
      </div>

      {/* ── Main Quiz Taking Layout Grid ── */}
      {questions.some((q) => q.type === "project") ? (
        <div className="space-y-6">
          {/* Full Width Project Content */}
          <div className="space-y-6">
            {questions.map((question, qIdx) => {
              const selectedOpt = answers[qIdx];
              return (
                <div key={question.id || qIdx} className="space-y-6">
                  {/* Card 1: Đề bài & Mô tả chi tiết */}
                  <Card className="rounded-[7px] border border-slate-200 bg-white shadow-xs overflow-hidden">
                    <CardContent className="p-6 space-y-4">
                      <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                        <span className="h-7 px-3 rounded-[7px] bg-blue-50 text-[#0056D2] text-xs font-bold flex items-center justify-center border border-blue-100">
                          Đề bài chi tiết
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          Ngôn ngữ: <strong>{getShortLanguage(question.language)}</strong>
                        </span>
                      </div>

                      {(() => {
                        const cleanQ = String(question.question || question.content || "")
                          .replace(/data-start="[^"]*"/g, "")
                          .replace(/data-end="[^"]*"/g, "");

                        if (cleanQ.trim().startsWith("<") || /<[a-z][\s\S]*>/i.test(cleanQ)) {
                          return (
                            <div
                              className="prose prose-sm max-w-none text-slate-800 leading-relaxed text-xs sm:text-sm space-y-2 select-text font-sans whitespace-pre-wrap [&_p]:my-1.5 [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-[7px] [&_pre]:font-mono [&_pre]:my-2"
                              dangerouslySetInnerHTML={{ __html: cleanQ }}
                            />
                          );
                        }

                        return (
                          <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap select-text font-sans font-medium">
                            {cleanQ}
                          </div>
                        );
                      })()}
                    </CardContent>
                  </Card>

                  {/* Card 1.5: Checklist Yêu cầu & Bảng Test Case mẫu */}
                  {(() => {
                    const reqs = (question as any).requirements || (question as any).project_criteria || [];
                    const tcs = (question as any).test_cases || (question as any).testCases || [];

                    if (reqs.length === 0 && tcs.length === 0) return null;

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Checklist Yêu cầu */}
                        {reqs.length > 0 && (
                          <Card className="rounded-[7px] border border-slate-200 bg-white shadow-xs overflow-hidden">
                            <CardContent className="p-5 space-y-3">
                              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-1 h-3.5 bg-[#0056D2] rounded-[7px]" />
                                  <h4 className="font-bold text-slate-900 text-sm">
                                    Yêu cầu chức năng
                                  </h4>
                                </div>
                                <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-[7px]">
                                  {reqs.length} mục
                                </span>
                              </div>
                              <div className="space-y-2">
                                {reqs.map((req: string, idx: number) => (
                                  <div
                                    key={idx}
                                    className="flex items-center gap-3 bg-slate-50/80 px-3.5 py-2.5 rounded-[7px] text-xs text-slate-800 border border-slate-200/80 font-medium"
                                  >
                                    <span className="font-bold text-[#0056D2] text-[11px]">{idx + 1}.</span>
                                    <span>{req}</span>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )}

                        {/* Bảng Test Case mẫu */}
                        {tcs.length > 0 && (
                          <Card className="rounded-[7px] border border-slate-200 bg-white shadow-xs overflow-hidden">
                            <CardContent className="p-5 space-y-3">
                              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-1 h-3.5 bg-[#0056D2] rounded-[7px]" />
                                  <h4 className="font-bold text-slate-900 text-sm">
                                    Bảng Test Case mẫu (Input / Output)
                                  </h4>
                                </div>
                                <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-[7px]">
                                  {tcs.length} mẫu
                                </span>
                              </div>
                              <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
                                <table className="w-full text-xs text-left text-slate-700">
                                  <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                                    <tr>
                                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                                      <th className="py-2.5 px-3">Input</th>
                                      <th className="py-2.5 px-3">Expected Output</th>
                                      <th className="py-2.5 px-3 w-14 text-center">Điểm</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-150 font-mono">
                                    {tcs.map((tc: any, idx: number) => (
                                      <tr key={idx} className="hover:bg-slate-50/80">
                                        <td className="py-2.5 px-3 text-center font-bold text-slate-400 font-sans">{idx + 1}</td>
                                        <td className="py-2.5 px-3 text-[11px] text-slate-800 whitespace-pre-wrap">{tc.input || "-"}</td>
                                        <td className="py-2.5 px-3 text-[11px] text-[#0056D2] font-semibold whitespace-pre-wrap">{tc.expected || "-"}</td>
                                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 font-sans">{tc.score}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    );
                  })()}

                  {/* Card 2: Full Width Embedded Code Editor & Execution Workspace */}
                  <Card className="rounded-[7px] border border-slate-200 bg-white shadow-xs overflow-hidden">
                    <CardContent className="p-6 space-y-4">
                      <div className="bg-slate-900 p-4 rounded-[7px] border border-slate-800 text-white space-y-3 shadow-md">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                            Trình soạn thảo Code ({getShortLanguage(question.language)})
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Hệ thống AI sẽ tự động chấm Testcase khi bấm Nộp bài thi hoặc Hết thời gian
                          </span>
                        </div>
                        <div className="relative w-full rounded-[7px] overflow-hidden border border-slate-800 bg-black min-h-[620px]">
                          <iframe
                            src={`https://onecompiler.com/embed/${(() => {
                              const l = (question.language || "").toLowerCase().trim();
                              if (l === "c" || l.includes("c (") || l.startsWith("c ") || l.includes("gcc") || l.includes("clang")) {
                                if (!l.includes("c++") && !l.includes("cpp") && !l.includes("c#") && !l.includes("csharp")) {
                                  return "c";
                                }
                              }
                              if (l.includes("c++") || l.includes("cpp")) return "cpp";
                              if (l.includes("c#") || l.includes("csharp")) return "csharp";
                              if (l.includes("python")) return "python";
                              if (l.includes("java") && !l.includes("script")) return "java";
                              if (l.includes("php")) return "php";
                              if (l.includes("html")) return "html";
                              if (l.includes("typescript") || l.includes("ts")) return "typescript";
                              return "javascript";
                            })()}?codeChangeEvent=true&theme=dark`}
                            title="OneCompiler Live Editor"
                            width="100%"
                            height="640px"
                            frameBorder="0"
                            className="w-full rounded-[7px]"
                          ></iframe>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2">
                        <label className="text-xs font-bold text-slate-800 block">
                          Nhập / Dán mã nguồn chính thức (hoặc link GitHub repository):
                        </label>
                        <textarea
                          rows={6}
                          value={typeof selectedOpt === "string" ? selectedOpt : (selectedOpt !== undefined ? String(selectedOpt) : "")}
                          onChange={(e) => handleTextAnswer(qIdx, e.target.value)}
                          placeholder="Dán mã nguồn lập trình của bạn tại đây để hệ thống AI kiểm tra và đối chiếu các Test cases..."
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-4 py-3 text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:border-[#0056D2] outline-none font-mono font-medium shadow-2xs resize-y"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-4 gap-6">
          {/* ── Left Column (3/4): Questions List ── */}
          <div className="lg:col-span-3 space-y-5">
            {questions.map((question, qIdx) => {
              const selectedOpt = answers[qIdx];
              const isFlagged = flaggedQuestions[qIdx];
              const isAnswered = typeof selectedOpt === "string" ? selectedOpt.trim() !== "" : selectedOpt !== undefined;

              return (
                <Card
                  key={question.id || qIdx}
                  id={`question-card-${qIdx}`}
                  className={cn(
                    "rounded-[7px] border transition-all overflow-hidden bg-white shadow-xs scroll-mt-24",
                    isAnswered ? "border-slate-200/90" : "border-slate-200"
                  )}
                >
                  <CardContent className="p-5 sm:p-7 space-y-4">
                    {/* Card Header Info */}
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="h-7 px-3 rounded-[7px] bg-blue-50 text-[#0056D2] text-xs font-bold flex items-center justify-center border border-blue-100">
                          Câu {qIdx + 1}
                        </span>
                        {isAnswered && (
                          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đã chọn đáp án
                          </span>
                        )}
                      </div>

                      {/* Bookmark / Flag Button */}
                      <button
                        type="button"
                        onClick={() => toggleFlag(qIdx)}
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer border",
                          isFlagged
                            ? "bg-rose-50 border-rose-200 text-rose-600 font-bold"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                        )}
                        title={isFlagged ? "Bỏ đánh dấu câu hỏi" : "Đánh dấu câu hỏi cần xem lại"}
                      >
                        <Flag className={cn("h-3.5 w-3.5", isFlagged && "fill-rose-500")} />
                        <span className="hidden sm:inline">
                          {isFlagged ? "Đã đánh dấu" : "Đánh dấu"}
                        </span>
                      </button>
                    </div>

                    {/* Question Content */}
                    {(() => {
                      const cleanQ = String(question.question || question.content || "")
                        .replace(/data-start="[^"]*"/g, "")
                        .replace(/data-end="[^"]*"/g, "");

                      if (cleanQ.trim().startsWith("<") || /<[a-z][\s\S]*>/i.test(cleanQ)) {
                        return (
                          <div
                            className="prose prose-sm max-w-none text-slate-900 leading-relaxed text-sm sm:text-base select-text font-sans font-normal border-b border-slate-100 pb-3 whitespace-pre-wrap [&_p]:my-1.5 [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-[7px] [&_pre]:font-mono [&_pre]:my-2"
                            dangerouslySetInnerHTML={{ __html: cleanQ }}
                          />
                        );
                      }

                      return (
                        <div className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed whitespace-pre-wrap select-text font-sans pt-1">
                          {cleanQ}
                        </div>
                      );
                    })()}

                    {/* Question Options or Fill-in-the-Blank / Essay / Project Input */}
                    {question.type === "essay" || question.type === "fill_blank" || !question.options || question.options.length === 0 ? (
                      <div className="pt-2 space-y-3">
                        <label className="text-xs font-bold text-slate-700 block">
                          {question.type === "fill_blank" || String(question.question || question.content || "").includes("[...]")
                            ? "Nhập đáp án điền vào chỗ trống [...]:"
                            : "Nhập bài làm tự luận chi tiết của bạn:"}
                        </label>
                        <textarea
                          rows={question.type === "fill_blank" || String(question.question || question.content || "").includes("[...]") ? 3 : 6}
                          value={typeof selectedOpt === "string" ? selectedOpt : (selectedOpt !== undefined ? String(selectedOpt) : "")}
                          onChange={(e) => handleTextAnswer(qIdx, e.target.value)}
                          placeholder={
                            question.type === "fill_blank" || String(question.question || question.content || "").includes("[...]")
                              ? "Nhập từ / cụm từ điền vào chỗ trống [...] tại đây..."
                              : "Nhập bài làm tự luận chi tiết của bạn tại đây..."
                          }
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-4 py-3 text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:border-[#0056D2] outline-none font-medium shadow-2xs resize-y"
                        />
                      </div>
                    ) : (
                      <div className="space-y-2.5 pt-2">
                        {question.options.map((option: string, optIdx: number) => {
                          const isSelected = selectedOpt === optIdx;
                          const letter = optionLetters[optIdx] || `${optIdx + 1}`;

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() => handleSelect(qIdx, optIdx)}
                              className={cn(
                                "w-full flex items-center gap-3.5 p-3.5 sm:p-4 rounded-[7px] border text-left transition-all duration-150 cursor-pointer text-xs sm:text-sm font-medium select-none",
                                isSelected
                                  ? "border-[#0056D2] bg-blue-50/50 text-[#0056D2] font-semibold ring-1 ring-[#0056D2]/30 shadow-xs"
                                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 text-slate-700 bg-white"
                              )}
                            >
                              {/* Letter Badge */}
                              <span
                                className={cn(
                                  "h-7 w-7 rounded-[7px] border flex items-center justify-center font-bold text-xs shrink-0 transition-all",
                                  isSelected
                                    ? "bg-[#0056D2] border-[#0056D2] text-white shadow-xs"
                                    : "bg-slate-100 border-slate-200 text-slate-600"
                                )}
                              >
                                {letter}
                              </span>

                              <span className="leading-snug flex-1">{option}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* ── Right Column (1/4): Sticky Dashboard ── */}
          <div className="lg:col-span-1">
            <div className="sticky top-4 sm:top-5 z-20 space-y-4">
              <Card className="rounded-[7px] border border-slate-200/90 bg-white shadow-xs overflow-hidden">
                <CardContent className="p-5 space-y-5">
                  {/* Timer Block */}
                  <div
                    className={cn(
                      "rounded-[7px] p-4 text-center space-y-1 border transition-colors",
                      isTimeRunningLow
                        ? "bg-rose-50/70 border-rose-200 text-rose-700 animate-pulse"
                        : "bg-gradient-to-b from-blue-50/50 to-slate-50 border-blue-100 text-slate-800"
                    )}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-[#0056D2]" />
                      <span>THỜI GIAN CÒN LẠI</span>
                    </div>
                    <div className="text-3xl font-black font-mono tracking-tight text-[#0056D2]">
                      {formatTime(timeLeft)}
                    </div>
                  </div>

                  {/* Question Navigation Grid */}
                  <div className="border-t border-slate-100 pt-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>BẢNG CÂU HỎI</span>
                      <span className="text-[11px] text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-[7px] border border-slate-200">
                        {answeredCount}/{questions.length} CÂU
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2 pt-1">
                      {questions.map((_, qIdx) => {
                        const isAnswered = answers[qIdx] !== undefined && answers[qIdx] !== null && String(answers[qIdx]).trim() !== "";
                        const isFlagged = flaggedQuestions[qIdx];
                        return (
                          <button
                            key={qIdx}
                            type="button"
                            onClick={() => scrollToQuestion(qIdx)}
                            className={cn(
                              "h-9 rounded-[7px] font-bold text-xs flex items-center justify-center border transition-all cursor-pointer",
                              isFlagged
                                ? "bg-rose-50 border-rose-300 text-rose-600 ring-1 ring-rose-300"
                                : isAnswered
                                  ? "bg-[#0056D2] border-[#0056D2] text-white shadow-xs"
                                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            )}
                          >
                            {qIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Legend Indicators */}
                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0056D2]" /> Đã làm ({answeredCount})
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Đánh dấu ({Object.values(flaggedQuestions).filter(Boolean).length})
                    </span>
                  </div>

                  {/* ── Action Buttons inside Sticky Sidebar (User requested) ── */}
                  <div className="border-t border-slate-100 pt-4 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setIsSubmitConfirmOpen(true)}
                      className="w-full py-3 px-4 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      Nộp bài thi
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsExitModalOpen(true)}
                      className="w-full py-2.5 px-4 rounded-[7px] bg-slate-100 hover:bg-slate-200/80 border border-slate-200/90 text-slate-700 hover:text-slate-900 font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <PauseCircle className="h-4 w-4 text-slate-500" />
                      Tạm dừng & Thoát
                    </button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* ── Exit & Save Confirmation Modal ── */}
      {isExitModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="h-16 w-16 rounded-2xl bg-blue-50 text-[#0056D2] border border-blue-100 mx-auto flex items-center justify-center shadow-xs">
                <Save className="h-8 w-8 text-[#0056D2]" />
              </div>

              <div className="text-center space-y-1.5">
                <h3 className="text-xl font-extrabold text-slate-900">
                  Tạm dừng & Lưu bài làm?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Bạn đã trả lời{" "}
                  <strong className="text-slate-900 font-bold">
                    {answeredCount}/{questions.length} câu hỏi
                  </strong>
                  . Thời gian còn lại{" "}
                  <strong className="text-[#0056D2] font-bold">{formatTime(timeLeft)}</strong> và toàn
                  bộ câu trả lời sẽ được lưu an toàn.
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold pt-1">
                  ✓ Bạn có thể nhấn "Tiếp tục làm bài" bất cứ lúc nào trong danh sách bài tập.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsExitModalOpen(false)}
                  className="py-3 px-4 rounded-xl bg-blue-50 text-[#0056D2] hover:bg-blue-100 font-bold text-xs transition-colors cursor-pointer"
                >
                  Tiếp tục làm bài
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExit}
                  className="py-3 px-4 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold text-xs transition-colors shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  Lưu & Thoát ra
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── Submit Confirmation Modal ── */}
      {isSubmitConfirmOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
              <div
                className={cn(
                  "h-16 w-16 rounded-2xl mx-auto flex items-center justify-center shadow-xs border",
                  answeredCount < questions.length
                    ? "bg-amber-50 text-amber-600 border-amber-200"
                    : "bg-emerald-50 text-emerald-600 border-emerald-200"
                )}
              >
                {answeredCount < questions.length ? (
                  <AlertCircle className="h-8 w-8" />
                ) : (
                  <CheckCircle2 className="h-8 w-8" />
                )}
              </div>

              <div className="text-center space-y-1.5">
                <h3 className="text-xl font-extrabold text-slate-900">Xác nhận nộp bài thi?</h3>
                {answeredCount < questions.length ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 leading-relaxed">
                    Bạn mới hoàn thành{" "}
                    <strong>
                      {answeredCount}/{questions.length} câu hỏi
                    </strong>
                    . Vẫn còn{" "}
                    <strong>{questions.length - answeredCount} câu chưa trả lời</strong>.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Bạn đã hoàn thành đủ{" "}
                    <strong className="text-slate-900">{questions.length}/{questions.length} câu hỏi</strong>
                    . Bạn có chắc chắn muốn nộp bài để nhận kết quả chấm điểm?
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsSubmitConfirmOpen(false)}
                  className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Kiểm tra lại
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={executeSubmission}
                  className="py-3 px-4 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold text-xs transition-colors shadow-md shadow-blue-500/20 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmitting ? "Đang nộp..." : "Xác nhận nộp bài"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
