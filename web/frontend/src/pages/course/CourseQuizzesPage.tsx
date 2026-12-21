import { useMemo, useState, useEffect } from "react";
import { useOutletContext, useParams, Link } from "react-router-dom";
import type { CourseDetail } from "@/types";
import {
  Lock,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Award,
  X
} from "lucide-react";
import {
  quizDraftService,
  quizCompletionService,
  quizAttemptService,
  quizService,
  type QuizAttemptApiData
} from "@/services/quiz/quiz.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { toast } from "sonner";

export default function CourseQuizzesPage() {
  const { course, reloadCourse } = useOutletContext<{ course: CourseDetail; reloadCourse?: () => void }>();
  console.log(course)
  const { courseId } = useParams<{ courseId: string }>();
  const base = `/student/courses/${courseId}`;

  // Reactive state
  const [draftTick, setDraftTick] = useState(0);
  const [dbAttempts, setDbAttempts] = useState<QuizAttemptApiData[]>([]);
  const [dbQuizzesMap, setDbQuizzesMap] = useState<Record<string, any>>({});
  const [showCompletionModal, setShowCompletionModal] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // Reload course on mount to keep progress bar up-to-date
  useEffect(() => {
    if (reloadCourse) {
      reloadCourse();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  useEffect(() => {
    // Fetch student attempts from MongoDB
    quizAttemptService
      .getMyAttempts(courseId)
      .then((attempts) => {
        if (attempts) {
          setDbAttempts(attempts);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch student attempts from DB:", err);
      });

    // Fetch quiz list to get exact question counts from MongoDB
    quizService
      .getQuizzes()
      .then((quizList) => {
        if (quizList && Array.isArray(quizList)) {
          const map: Record<string, any> = {};
          quizList.forEach((q) => {
            if (q._id) map[q._id] = q;
          });
          setDbQuizzesMap(map);
        }
      })
      .catch(() => { });
  }, [courseId, draftTick]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "studyhub_quiz_progress") {
        setDraftTick((t) => t + 1);
        if (reloadCourse) reloadCourse();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const formatDraftTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const formatDuration = (duration: string | number | undefined): string => {
    if (duration === undefined || duration === null || duration === "") return "15:00";
    if (typeof duration === "number") {
      return `${duration.toString().padStart(2, "0")}:00`;
    }
    const str = String(duration).trim();
    if (/^\d+$/.test(str)) {
      return `${str.padStart(2, "0")}:00`;
    }
    const match = str.match(/^(\d+)\s*(phút|mins?|m)?$/i);
    if (match) {
      return `${match[1].padStart(2, "0")}:00`;
    }
    return str;
  };

  const getDraftForQuiz = (quizId: string) => {
    if (!quizId) return null;
    const candidates = [courseId, course?.id, "default"].filter(Boolean) as string[];
    for (const cid of candidates) {
      const draft = quizDraftService.getDraft(cid, quizId);
      if (draft && draft.timeLeft > 0) {
        return draft;
      }
    }
    return null;
  };

  const getCompletionForQuiz = (quizId: string) => {
    if (!quizId) return null;
    const candidates = [courseId, course?.id, "default"].filter(Boolean) as string[];
    for (const cid of candidates) {
      const completion = quizCompletionService.getResult(cid, quizId);
      if (completion) return completion;
    }
    return null;
  };

  const findDbQuiz = (quizId?: string, title?: string): any => {
    if (quizId && dbQuizzesMap[quizId]) return dbQuizzesMap[quizId];
    if (title) {
      return Object.values(dbQuizzesMap).find(
        (q) => q.title?.trim().toLowerCase() === title.trim().toLowerCase()
      );
    }
    return null;
  };

  // All lecture-level quiz IDs (not final quiz)
  const lectureQuizIds = useMemo(() => {
    return course.posts
      .filter((post) => (post.lectureType === "quiz" || post.quizId || post.quizTitle) && post.quizId !== course.finalQuizId)
      .map((post) => {
        return post.quizId || post.id || "";
      })
      .filter(Boolean);
  }, [course.posts, course.finalQuizId]);

  // Are all lecture quizzes completed?
  const allLectureQuizzesCompleted = useMemo(() => {
    if (lectureQuizIds.length === 0) return true;
    return lectureQuizIds.every((qId) => {
      const dbCompleted = dbAttempts.some((a) => {
        const aQId = typeof a.quiz_id === "string" ? a.quiz_id : a.quiz_id?._id;
        return (aQId === qId) && a.status === "submitted";
      });
      if (dbCompleted) return true;
      const dbRecord = course.completedQuizzes?.some((q) => q.quizId === qId);
      if (dbRecord) return true;
      return !!getCompletionForQuiz(qId);
    });
  }, [lectureQuizIds, dbAttempts, course.completedQuizzes, draftTick]);

  const getQuizMaxScore = (_dbQuiz: any): number => {
    return 10;
  };

  // Build quiz entry helper
  const buildQuizEntry = (
    qId: string,
    title: string,
    chapterTitle: string,
    isFinal: boolean,
    index: number
  ) => {
    const dbQuiz = findDbQuiz(qId, title);
    const resolvedId = dbQuiz?._id || qId;

    const attemptsForQuiz = dbAttempts.filter((a) => {
      const aQId = typeof a.quiz_id === "string" ? a.quiz_id : a.quiz_id?._id;
      return aQId === resolvedId || aQId === qId;
    });
    const submittedAttempts = attemptsForQuiz.filter((a) => a.status === "submitted");
    const dbHighestScore =
      submittedAttempts.length > 0
        ? Math.max(...submittedAttempts.map((a) => a.score ?? 0))
        : null;
    const dbDraft = attemptsForQuiz.find((a) => a.status === "in_progress");

    const completedRecord = course.completedQuizzes?.find((q) => q.quizId === resolvedId || q.quizId === qId);
    const localCompletion = getCompletionForQuiz(resolvedId) || getCompletionForQuiz(qId);
    const isCompleted = submittedAttempts.length > 0 || !!completedRecord || !!localCompletion;
    const highestScore =
      dbHighestScore !== null
        ? dbHighestScore
        : localCompletion
          ? localCompletion.highestScore
          : completedRecord
            ? completedRecord.score
            : null;

    const localDraft = getDraftForQuiz(resolvedId) || getDraftForQuiz(qId);
    const draftTimeLeft =
      dbDraft?.time_left !== undefined
        ? dbDraft.time_left
        : localDraft?.timeLeft ?? (dbQuiz?.duration ? dbQuiz.duration * 60 : 900);
    const draftAnswered =
      dbDraft?.answers !== undefined
        ? Object.keys(dbDraft.answers).length
        : localDraft?.answeredCount ?? 0;
    const hasDraft = !!(dbDraft || localDraft) && draftTimeLeft > 0;

    const realQuestionsCount =
      dbQuiz?.questions?.length ||
      dbQuiz?.question_count ||
      localCompletion?.totalQuestions ||
      (dbDraft as any)?.total_questions ||
      3;

    let realDuration = "15:00";
    if (dbQuiz?.duration) {
      realDuration = formatDuration(dbQuiz.duration);
    }

    const isLocked = isFinal && !allLectureQuizzesCompleted;
    const quizMaxScore = getQuizMaxScore(dbQuiz);

    return {
      id: resolvedId,
      title: dbQuiz?.title || title,
      questions: realQuestionsCount,
      duration: realDuration,
      status: isLocked ? ("locked" as const) : ("available" as const),
      completed: isCompleted,
      score: highestScore,
      maxScore: quizMaxScore,
      isFinalQuiz: isFinal,
      chapter: chapterTitle,
      hasDraft,
      draftAnswered,
      draftTimeLeft,
      displayIndex: index
    };
  };

  // Unified list of all quizzes: lecture quizzes first, then final quiz at end
  const courseQuizzes = useMemo(() => {
    const list: ReturnType<typeof buildQuizEntry>[] = [];
    let idx = 1;

    // 1. Lecture-level quizzes from posts
    course.posts
      .filter((post) => (post.lectureType === "quiz" || post.quizId || post.quizTitle) && post.quizId !== course.finalQuizId)
      .forEach((post) => {
        const rawId = post.quizId || post.id || "";
        const dbQuiz = findDbQuiz(rawId, post.quizTitle || post.title);
        const resolvedQuizId = dbQuiz?._id || rawId;
        if (!resolvedQuizId) return;

        const chapterTitle = course.chapters?.find((ch) => ch.id === post.chapterId)?.title || "Chương trình học";
        list.push(buildQuizEntry(resolvedQuizId, dbQuiz?.title || post.quizTitle || post.title, chapterTitle, false, idx++));
      });

    // 2. Add final quiz at bottom if it exists and is not already in the list
    if (course.finalQuizId) {
      const alreadyInList = list.some((q) => q.id === course.finalQuizId || q.id === course.finalQuizTitle);
      if (!alreadyInList) {
        const finalTitle = course.finalQuizTitle || "Bài thi Cuối kỳ";
        list.push(buildQuizEntry(course.finalQuizId, finalTitle, "Thi Cuối Kỳ", true, idx++));
      }
    }

    return list;
  }, [course.posts, course.chapters, course.completedQuizzes, courseId, course.id, course.finalQuizId, course.finalQuizTitle, dbAttempts, dbQuizzesMap, draftTick, allLectureQuizzesCompleted]);

  const [quizFilter, setQuizFilter] = useState<"all" | "completed" | "pending" | "final">("all");

  const filteredQuizzes = useMemo(() => {
    return courseQuizzes.filter((q) => {
      if (quizFilter === "completed") return q.completed;
      if (quizFilter === "pending") return !q.completed;
      if (quizFilter === "final") return q.isFinalQuiz;
      return true;
    });
  }, [courseQuizzes, quizFilter]);

  // Is course 100% complete?
  const totalQuizCount = courseQuizzes.length;
  const completedQuizCount = courseQuizzes.filter((q) => q.completed).length;
  const isFullyCompleted = totalQuizCount > 0 && completedQuizCount === totalQuizCount;

  // Show completion modal when all done for first time
  useEffect(() => {
    if (isFullyCompleted) {
      const userRaw = localStorage.getItem("studyhub_user");
      let uid = "";
      if (userRaw) {
        try {
          const u = JSON.parse(userRaw);
          uid = u._id || u.id || "";
        } catch { }
      }
      const shownKey = `course_completed_shown_${uid}_${courseId}`;
      if (!localStorage.getItem(shownKey)) {
        localStorage.setItem(shownKey, "true");
        // Small delay to let the page render first
        setTimeout(() => setShowCompletionModal(true), 600);
      }
    }
  }, [isFullyCompleted, courseId]);

  const handleSubmitReview = async () => {
    if (!reviewRating) return;
    try {
      const result = await udemyCourseService.submitCourseReview(courseId!, {
        rating: reviewRating,
        comment: reviewComment
      });
      if (result.success) {
        toast.success("Cảm ơn bạn đã đánh giá khóa học!");
        setReviewSubmitted(true);
      } else {
        toast.error("Gửi đánh giá thất bại. Vui lòng thử lại!");
      }
    } catch {
      toast.error("Lỗi khi gửi đánh giá.");
    }
  };

  // Grade info for completion modal
  const lg = course.letterGrade;
  const isGold = lg === "A+" || lg === "A";
  const isSilver = lg === "B+" || lg === "B";
  const isBronze = lg === "C+" || lg === "C" || lg === "D";
  const isFail = lg === "F";
  const badgeEmoji = isGold ? "🥇" : isSilver ? "🥈" : isBronze ? "🥉" : isFail ? "❌" : "🏆";
  const badgeTitle = isGold ? "Xuất sắc" : isSilver ? "Giỏi" : isBronze ? "Khá" : isFail ? "Chưa đạt" : "Hoàn thành";

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── COMPLETION MODAL ── */}
      {showCompletionModal && (
        <div
          onClick={() => setShowCompletionModal(false)}
          className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-300 cursor-default relative"
          >
            {/* Header gradient */}
            <div className="bg-gradient-to-br from-[#0056D2] via-[#0043A4] to-[#002d7a] p-8 text-white text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -mr-16 -mt-16 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full -ml-10 -mb-10 pointer-events-none" />
              <div className="relative z-10 space-y-4">
                <div className="mx-auto h-24 w-24 rounded-full bg-white/15 border-4 border-white/30 flex items-center justify-center text-5xl shadow-2xl">
                  {badgeEmoji}
                </div>
                <div>
                  <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-1">
                    {isFail ? "Hoàn thành khóa học" : `${badgeTitle} – Hoàn thành khóa học`}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">Chúc mừng! 🎉</h2>
                  <p className="text-sm text-white/90 mt-2 font-medium whitespace-pre-wrap leading-relaxed">
                    {(course.congratulationsMessage || (course as any).congratulations_message) || (
                      <>Bạn đã hoàn thành tất cả bài kiểm tra của khóa học <strong>{course.title}</strong></>
                    )}
                  </p>
                </div>
                {/* Grade pills */}
                {(course.grade !== null && course.grade !== undefined) && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <div className="bg-white/15 border border-white/30 rounded-xl px-4 py-2 text-center">
                      <p className="text-[10px] text-white/60 font-medium uppercase tracking-wider">Điểm tổng kết</p>
                      <p className="text-xl font-extrabold">{course.grade?.toFixed(1)}<span className="text-sm font-bold text-white/70">/10</span></p>
                    </div>
                    {course.letterGrade && (
                      <div className="bg-white/15 border border-white/30 rounded-xl px-4 py-2 text-center">
                        <p className="text-[10px] text-white/60 font-medium uppercase tracking-wider">Xếp loại</p>
                        <p className="text-xl font-extrabold">{course.letterGrade}</p>
                      </div>
                    )}
                    {course.gpa !== null && course.gpa !== undefined && (
                      <div className="bg-white/15 border border-white/30 rounded-xl px-4 py-2 text-center">
                        <p className="text-[10px] text-white/60 font-medium uppercase tracking-wider">GPA (Thang 4)</p>
                        <p className="text-xl font-extrabold">{course.gpa?.toFixed(1)}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 text-center leading-relaxed">
                Chứng nhận hoàn thành khóa học của bạn đã được ghi nhận! Hãy chia sẻ cảm nhận về khóa học để giúp cải thiện chất lượng giảng dạy nhé.
              </p>
              {/* Review quick stars */}
              {!reviewSubmitted && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700 text-center">Đánh giá khóa học của bạn</p>
                  <div className="flex items-center justify-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={async () => {
                          setReviewRating(star);
                          if (!reviewSubmitted) {
                            try {
                              const result = await udemyCourseService.submitCourseReview(courseId!, {
                                rating: star,
                                comment: reviewComment
                              });
                              if (result.success) {
                                toast.success("Cảm ơn bạn đã đánh giá khóa học!");
                                setReviewSubmitted(true);
                              }
                            } catch { }
                          }
                        }}
                        onMouseEnter={() => setReviewHover(star)}
                        onMouseLeave={() => setReviewHover(0)}
                        className="cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-7 w-7 transition-colors ${star <= (reviewHover || reviewRating)
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-200 fill-slate-200"
                            }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="pt-2">
                <Link
                  to={`${base}/summary`}
                  onClick={() => setShowCompletionModal(false)}
                  className="w-full py-3 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer text-center flex items-center justify-center shadow-md"
                >
                  Trang tổng kết
                </Link>
              </div>
            </div>

            {/* Close button */}
            <button
              onClick={() => setShowCompletionModal(false)}
              className="absolute top-4 right-4 h-8 w-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Đề thi tự luyện</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Thực hiện đầy đủ các bài thi và bài kiểm tra để tích lũy điểm số cho khóa học: {course.title}
          </p>
        </div>
        <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-[7px] border border-blue-100">
          Đã làm {completedQuizCount}/{totalQuizCount || 1} bài
        </span>
      </div>

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TỔNG BÀI KIỂM TRA</span>
          <p className="text-lg font-black text-slate-900">{totalQuizCount} đề thi</p>
          <span className="text-[11px] text-slate-500 font-medium">Bao gồm bài đọc & bài thi cuối kỳ</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">BÀI ĐÃ HOÀN THÀNH</span>
          <p className="text-lg font-black text-[#0056D2]">{completedQuizCount} bài</p>
          <span className="text-[11px] text-slate-500 font-medium">Đã đạt chuẩn hoàn thành</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TRẠNG THÁI BÀI THI CUỐI KỲ</span>
          <p className="text-lg font-black text-slate-900">
            {allLectureQuizzesCompleted ? "Đã mở khóa" : "Đang khóa"}
          </p>
          <span className="text-[11px] text-slate-500 font-medium">
            {allLectureQuizzesCompleted ? "Sẵn sàng dự thi" : "Yêu cầu xong tất cả quiz trước"}
          </span>
        </div>
      </div>

      {/* ── QUIZ LIST CARD ── */}
      <div className="space-y-3">
        {/* Filter Tabs - Clean 7px Border */}
        {totalQuizCount > 0 && (
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-[7px] border border-slate-200 text-xs w-fit overflow-x-auto">
            <button
              onClick={() => setQuizFilter("all")}
              className={`px-3.5 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${quizFilter === "all"
                ? "bg-[#0056D2] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              Tất cả ({totalQuizCount})
            </button>

            <button
              onClick={() => setQuizFilter("pending")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${quizFilter === "pending"
                ? "bg-[#0056D2] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              Chưa làm ({totalQuizCount - completedQuizCount})
            </button>

            <button
              onClick={() => setQuizFilter("completed")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${quizFilter === "completed"
                ? "bg-[#0056D2] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              Đã làm ({completedQuizCount})
            </button>

            <button
              onClick={() => setQuizFilter("final")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${quizFilter === "final"
                ? "bg-[#0056D2] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              Thi Cuối kỳ
            </button>
          </div>
        )}

        {filteredQuizzes.length === 0 ? (
          <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-[7px] text-xs text-slate-400 font-medium">
            Không có bài tập nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-[7px] overflow-hidden bg-white shadow-2xs divide-y divide-slate-100">
            {filteredQuizzes.map((quiz) => (
              <div
                key={quiz.id}
                className={`p-4 sm:p-6 flex items-center justify-between gap-4 transition-colors ${quiz.status === "locked"
                  ? "opacity-60 bg-slate-50/50"
                  : "hover:bg-slate-50/80"
                  }`}
              >
                {/* Number Circle */}
                <div
                  className={`shrink-0 h-10 w-10 rounded-full flex items-center justify-center text-xs font-extrabold border-2 ${quiz.completed
                    ? "bg-[#0056D2] border-[#0056D2] text-white"
                    : quiz.status === "locked"
                      ? "bg-slate-100 border-slate-200 text-slate-400"
                      : quiz.isFinalQuiz
                        ? "bg-blue-50 border-blue-300 text-[#0056D2]"
                        : "bg-white border-slate-300 text-slate-600"
                    }`}
                >
                  {quiz.completed ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : quiz.status === "locked" ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    quiz.displayIndex
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-extrabold border border-slate-200 px-2 py-0.5 rounded-md text-slate-500 bg-slate-50">
                      {quiz.chapter}
                    </span>
                    {quiz.isFinalQuiz && (
                      <span className="text-[10px] font-extrabold bg-[#0056D2] text-white px-2.5 py-0.5 rounded-md flex items-center gap-1">
                        Cuối kỳ
                      </span>
                    )}
                    {quiz.hasDraft && (
                      <span className="text-[10px] font-extrabold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                        <Clock className="h-3 w-3 text-amber-600" />
                        Đang làm dở ({quiz.draftAnswered}/{quiz.questions} câu • Còn {formatDraftTime(quiz.draftTimeLeft)})
                      </span>
                    )}
                    {quiz.completed && (
                      <span className="text-[10px] font-extrabold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-md flex items-center gap-1 border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Đã hoàn thành
                      </span>
                    )}
                  </div>
                  <h3 className={`text-sm font-black leading-snug ${quiz.isFinalQuiz ? "text-[#0056D2]" : "text-slate-900"}`}>
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    {quiz.questions} câu hỏi • Thời lượng {quiz.duration}
                    {quiz.completed && quiz.score !== null && (() => {
                      const qMax = 10;
                      const rawScore = Number(quiz.score ?? 0);
                      const earnedScore = parseFloat((rawScore > 10 ? rawScore / 10 : rawScore).toFixed(1));
                      const formatNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
                      return (
                        <span className="ml-3 text-emerald-600 font-extrabold">
                          Điểm cao nhất: {formatNum(earnedScore)}/{formatNum(qMax)}
                        </span>
                      );
                    })()}
                  </p>
                </div>

                {/* Actions */}
                <div className="shrink-0 pl-2">
                  {quiz.status === "locked" ? (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-100 px-3.5 py-2 rounded-[7px] border border-slate-200 select-none whitespace-nowrap">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Bị khóa</span>
                    </div>
                  ) : (
                    <Link to={`${base}/quizzes/${quiz.id}`} className="block shrink-0">
                      <button
                        className={`px-4 py-2 sm:px-5 sm:py-2.5 font-black text-xs rounded-xl transition-all shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${quiz.hasDraft
                          ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                          : quiz.completed
                            ? "bg-white hover:bg-slate-50 border border-slate-200 text-slate-800"
                            : "bg-[#0056D2] hover:bg-[#0043A4] text-white"
                          }`}
                      >
                        {quiz.hasDraft ? (
                          <><RotateCcw className="h-3.5 w-3.5" /> Tiếp tục</>
                        ) : quiz.completed ? (
                          <><RotateCcw className="h-3.5 w-3.5 text-slate-500" /> Làm lại</>
                        ) : (
                          <><Play className="h-3.5 w-3.5 fill-white" /> Bắt đầu</>
                        )}
                      </button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
