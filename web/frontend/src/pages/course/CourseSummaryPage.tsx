import { useState, useEffect } from "react";
import { useOutletContext, useParams, Link, useSearchParams } from "react-router-dom";
import type { CourseDetail } from "@/types";
import { Award, Star, Loader2, Printer, X } from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { useAuth } from "@/context/AuthContext";
import { certificateService, CertificateData } from "@/services/certificate/certificate.service";
import { CertificatePreview, getColorHex, resolveTemplateVariant } from "@/pages/teacher/certificate/CertificateDesignEditor";
import { toast } from "sonner";

export default function CourseSummaryPage() {
    const { user } = useAuth();
    const { course } = useOutletContext<{ course: CourseDetail; reloadCourse?: () => void }>();
    const { courseId } = useParams<{ courseId: string }>();
    const base = `/student/courses/${courseId}`;

    const [reviewRating, setReviewRating] = useState(5);
    const [reviewHover, setReviewHover] = useState(0);
    const [reviewComment, setReviewComment] = useState("");
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewSubmitted, setReviewSubmitted] = useState(false);
    const [savedReview, setSavedReview] = useState<{ rating: number; comment: string; date: string } | null>(null);

    const [searchParams] = useSearchParams();
    const [assignedCertificate, setAssignedCertificate] = useState<CertificateData | null>(null);
    const [isCertModalOpen, setIsCertModalOpen] = useState(false);

    // Auto-open certificate modal if query parameter cert=open is passed
    useEffect(() => {
        if (searchParams.get("cert") === "open" || searchParams.get("autoCert") === "true") {
            setIsCertModalOpen(true);
        }
    }, [searchParams]);

    // Load assigned certificate for this course
    useEffect(() => {
        async function loadAssignedCert() {
            const certId = (course as any)?.certificate_id || (course as any)?.certificateId;
            const certTemplate = (course as any)?.certificate_template;
            const certColor = (course as any)?.certificate_color;
            const certTitle = (course as any)?.certificate_title;

            let certData: CertificateData | null = null;
            if (certId) {
                try {
                    certData = await certificateService.getCertificateById(certId);
                } catch (e) {
                    console.warn("Could not load assigned certificate via API:", e);
                }
            }

            if (!certData && (certTemplate || certColor || certTitle || certId)) {
                certData = {
                    id: certId || `cert-${course.id}`,
                    _id: certId || `cert-${course.id}`,
                    title: certTitle || `Chứng nhận hoàn thành ${course.title}`,
                    template_id: certTemplate || "tpl-02",
                    color_id: certColor || "gold",
                    student_name: user?.name || (user as any)?.full_name || "Nguyễn Trọng Phúc",
                    course_name: course.title,
                    issue_date: new Date().toLocaleDateString("vi-VN"),
                    instructor_name: course.certificate_instructor || (course as any).created_by?.full_name || course.instructor || "Giảng viên",
                    status: "active"
                };
            }

            if (certData) {
                setAssignedCertificate(certData);
                console.log(
                    "%c🎓 [Student Certificate] Chứng nhận đính kèm theo mẫu riêng của khóa học:",
                    "background: #7c3aed; color: #ffffff; font-weight: bold; padding: 4px 8px; border-radius: 4px;",
                    {
                        courseId: course.id,
                        courseTitle: course.title,
                        certificate_id: certData.id || certData._id,
                        certificate_title: certData.title,
                        template_id: certData.template_id,
                        color_id: certData.color_id,
                        custom_color: certData.custom_color,
                        font_family: certData.font_family,
                        instructor_name: certData.instructor_name
                    }
                );
            }
        }
        loadAssignedCert();
    }, [course, user]);


    // Check if user already submitted a review & award badge if passed
    useEffect(() => {
        if (!courseId) return;
        const key = `studyhub_course_review_${courseId}`;
        const existing = localStorage.getItem(key);
        if (existing) {
            try {
                const parsed = JSON.parse(existing);
                setSavedReview(parsed);
                setReviewSubmitted(true);
            } catch {}
        }

        if (course) {
            const userRaw = localStorage.getItem("studyhub_user");
            let userId = "u-student";
            if (userRaw) {
                try {
                    const u = JSON.parse(userRaw);
                    userId = u.id || u._id || u.email || "u-student";
                } catch {}
            }

            const lg = course.letterGrade || "F";
            const grade = course.grade ?? 0;

            const badgeKey = `studyhub_user_badges_${userId}`;
            try {
                const existingBadges = JSON.parse(localStorage.getItem(badgeKey) || "[]");
                const existingIndex = existingBadges.findIndex((b: any) => b.courseId === course.id);

                const isGold = lg === "A+" || lg === "A";
                const isSilver = lg === "B+" || lg === "B";
                const isBronze = lg === "C+" || lg === "C" || lg === "D+" || lg === "D";

                const badgeEmoji = isGold ? "🥇" : isSilver ? "🥈" : isBronze ? "🥉" : "💪";
                const type = isGold ? "Xuất sắc" : lg === "B+" ? "Giỏi" : lg === "B" ? "Khá giỏi" : lg.startsWith("C") ? "Khá" : "Cần cố gắng";
                const badgeBg = isGold
                    ? "border-amber-200 bg-amber-50/60 text-amber-800"
                    : isSilver
                    ? "border-[#0056D2]/20 bg-blue-50/60 text-[#0056D2]"
                    : isBronze
                    ? "border-slate-200 bg-slate-100/60 text-slate-800"
                    : "border-rose-200 bg-rose-50/60 text-rose-800";

                const badgeObj = {
                    id: `badge-${course.id}`,
                    courseId: course.id,
                    courseTitle: course.title,
                    grade,
                    letterGrade: lg,
                    gpa: course.gpa ?? 0.0,
                    type,
                    emoji: badgeEmoji,
                    date: new Date().toLocaleDateString("vi-VN"),
                    badgeBg
                };

                // Preserve initial completion badge permanently - do not overwrite on retakes
                if (existingIndex < 0) {
                    existingBadges.push(badgeObj);
                    localStorage.setItem(badgeKey, JSON.stringify(existingBadges));
                }
            } catch {}
        }
    }, [courseId, course]);

    const handleSubmitReview = async () => {
        if (!reviewRating) return;
        setReviewSubmitting(true);

        const userRaw = localStorage.getItem("studyhub_user");
        let userName = "Học viên";
        if (userRaw) {
            try {
                const u = JSON.parse(userRaw);
                userName = u.name || u.full_name || u.username || "Học viên";
            } catch {}
        }

        const newReview = {
            id: `rev-${Date.now()}`,
            userName,
            rating: reviewRating,
            comment: reviewComment,
            date: new Date().toLocaleDateString("vi-VN"),
            createdAt: new Date().toISOString()
        };

        try {
            await udemyCourseService.submitCourseReview(courseId!, {
                rating: reviewRating,
                comment: reviewComment
            });

            // Save locally so review cannot be submitted twice
            localStorage.setItem(`studyhub_course_review_${courseId}`, JSON.stringify(newReview));

            // Push to public reviews for Course Landing Detail page
            const pubKey = `studyHub_public_reviews_${courseId}`;
            try {
                const existingPub = JSON.parse(localStorage.getItem(pubKey) || "[]");
                existingPub.unshift(newReview);
                localStorage.setItem(pubKey, JSON.stringify(existingPub));
            } catch {}

            setSavedReview(newReview);
            setReviewSubmitted(true);
            toast.success("Cảm ơn bạn đã đánh giá khóa học!");
        } catch {
            toast.error("Lỗi khi gửi đánh giá.");
        } finally {
            setReviewSubmitting(false);
        }
    };

    if (!course) {
        return (
            <div className="p-8 text-center">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                <p className="mt-2 text-xs text-slate-400">Đang tải dữ liệu tổng kết khóa học...</p>
            </div>
        );
    }

    const lg = course.letterGrade || "B+";
    const isHighGrade = lg === "A+" || lg === "A" || lg === "B+";

    const badgeEmoji = isHighGrade ? "🥇" : lg === "B" || lg === "C+" ? "🥈" : lg === "C" || lg === "D" ? "🥉" : "💪";
    const badgeTitle = lg === "A+" || lg === "A" ? "Xuất sắc" : lg === "B+" ? "Giỏi" : lg === "B" ? "Khá giỏi" : lg === "C+" || lg === "C" ? "Khá" : "Cần cố gắng";

    const headingText = isHighGrade ? "Chúc mừng! 🎉" : "Cố gắng hơn nhé! 💪";
    const subText = isHighGrade
        ? `Bạn đã đạt kết quả xuất sắc (Hạng ${lg}) trong khóa học!`
        : `Bạn đã hoàn thành khóa học với xếp loại ${lg}. Hãy nỗ lực luyện tập nhiều hơn ở các khóa sau nhé!`;


    return (
        <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
            {/* ── Page Header Bar ── */}
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Tổng kết & Đánh giá khóa học</h1>
                    <p className="text-xs font-semibold text-slate-500 mt-1">
                        Tổng hợp kết quả học tập và đánh giá trải nghiệm cho khóa học: {course.title}
                    </p>
                </div>
        <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-[7px] border border-blue-100">
          Thành tích: {badgeTitle}
        </span>
      </div>

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">ĐIỂM TỔNG KẾT</span>
          <p className="text-xl font-black text-[#0056D2]">
            {course.grade !== null && course.grade !== undefined ? `${course.grade.toFixed(1)}/10` : "Chưa có"}
          </p>
          <span className="text-[11px] text-slate-500 font-medium">Trung bình điểm bài thi</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">XẾP LOẠI HỌC TẬP</span>
          <p className="text-xl font-black text-slate-900">{course.letterGrade || "Chưa xếp loại"}</p>
          <span className="text-[11px] text-slate-500 font-medium">Hạng thành tích đạt được</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">ĐIỂM GPA (THANG 4)</span>
          <p className="text-xl font-black text-emerald-600">
            {course.gpa !== null && course.gpa !== undefined ? course.gpa.toFixed(1) : "Chưa có"}
          </p>
          <span className="text-[11px] text-slate-500 font-medium">Quy đổi thang điểm 4.0</span>
        </div>
      </div>

      {/* ── COMPLETION HERO BADGE (Basic Minimalist 7px Card) ── */}
      <div className="bg-[#0056D2] rounded-[7px] p-6 sm:p-7 text-white shadow-2xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
          <div className="h-16 w-16 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center shrink-0 text-3xl">
            {badgeEmoji}
          </div>
          <div className="flex-1 text-center sm:text-left space-y-1.5">
            <span className="text-[11px] font-extrabold text-blue-100 uppercase tracking-wider block">
              {badgeTitle} – Kết quả khóa học
            </span>
            <h2 className="text-xl sm:text-2xl font-black">{headingText}</h2>
            <p className="text-xs sm:text-sm text-blue-100 font-medium whitespace-pre-wrap leading-relaxed">
              {(course.congratulationsMessage || (course as any).congratulations_message) || subText}
            </p>

            {(course.grade !== null && course.grade !== undefined) && (
              <div className="flex flex-wrap items-center gap-3 pt-2 justify-center sm:justify-start">
                <div className="bg-white/15 border border-white/25 rounded-[7px] px-3.5 py-1.5 text-center">
                  <p className="text-[9px] text-white/70 font-medium uppercase tracking-wider">Điểm tổng kết</p>
                  <p className="text-lg font-extrabold">{course.grade?.toFixed(1)}<span className="text-xs font-bold text-white/70">/10</span></p>
                </div>
                {course.letterGrade && (
                  <div className="bg-white/15 border border-white/25 rounded-[7px] px-3.5 py-1.5 text-center">
                    <p className="text-[9px] text-white/70 font-medium uppercase tracking-wider">Xếp loại</p>
                    <p className="text-lg font-extrabold">{course.letterGrade}</p>
                  </div>
                )}
                {course.gpa !== null && course.gpa !== undefined && (
                  <div className="bg-white/15 border border-white/25 rounded-[7px] px-3.5 py-1.5 text-center">
                    <p className="text-[9px] text-white/70 font-medium uppercase tracking-wider">GPA (Thang 4)</p>
                    <p className="text-lg font-extrabold">{course.gpa?.toFixed(1)}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── DIGITAL CERTIFICATE CARD ── */}
      {assignedCertificate && (() => {
        const canGet = (course as any).canReceiveCertificate;
        const allQuizDone = (course as any).allQuizzesDone;
        const progressPct = course.progress || 0;

        if (canGet) {
          // Đủ điều kiện - hiển thị nút nhận chứng nhận
          return (
            <div className="bg-white rounded-[7px] p-6 border border-indigo-200 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Chứng nhận hoàn thành khóa học
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      🎉 Bạn đã đủ điều kiện nhận chứng nhận! Xem và tải về ngay.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCertModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-2xs cursor-pointer self-start sm:self-auto"
                >
                  <Award className="h-4 w-4" />
                  Xem &amp; Tải chứng nhận
                </button>
              </div>
            </div>
          );
        } else {
          // Chưa đủ điều kiện - hiển thị hướng dẫn
          return (
            <div className="bg-amber-50 rounded-[7px] p-5 border border-amber-200 shadow-2xs space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-amber-900">
                    Chứng nhận đang chờ hoàn thành
                  </h3>
                  <p className="text-xs text-amber-700 font-medium mt-0.5">
                    Để nhận chứng nhận, bạn cần hoàn thành tất cả bài học VÀ làm hết tất cả bài kiểm tra trong khóa.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className={progressPct >= 100 ? "text-emerald-700" : "text-slate-700"}>
                    {progressPct >= 100 ? "✅" : "⏳"} Xem hết bài học: {progressPct}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className={allQuizDone ? "text-emerald-700" : "text-slate-700"}>
                    {allQuizDone ? "✅" : "⏳"} Hoàn thành tất cả bài kiểm tra
                  </span>
                  {!allQuizDone && (
                    <a
                      href={`/student/courses/${courseId}/quizzes`}
                      className="px-3 py-1 bg-amber-600 text-white text-[10px] font-bold rounded-[7px] hover:bg-amber-700 transition-colors cursor-pointer"
                    >
                      Làm bài ngay →
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        }
      })()}


      {/* ── REVIEW FORM / SUBMITTED REVIEW CARD ── */}
      {!reviewSubmitted ? (
        <div className="bg-white rounded-[7px] p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="pb-3 border-b border-slate-100 space-y-1">
            <h3 className="text-base font-extrabold text-slate-900">Đánh giá khóa học</h3>
            <p className="text-xs text-slate-500 font-medium">Chia sẻ trải nghiệm học tập của bạn để giúp cải thiện chất lượng giảng dạy!</p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700">Mức độ hài lòng của bạn</p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setReviewRating(star)}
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
              <span className="ml-2 text-xs font-extrabold text-amber-600">
                {["", "Rất tệ", "Tệ", "Bình thường", "Tốt", "Xuất sắc"][reviewHover || reviewRating]}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Nhận xét của bạn (tùy chọn)</label>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Khóa học này giúp bạn học được gì? Bạn có gợi ý gì để cải thiện không?..."
              rows={3}
              className="w-full rounded-[7px] border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2] focus:border-[#0056D2] transition-all resize-none shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={handleSubmitReview}
              disabled={reviewSubmitting || !reviewRating}
              className="flex items-center gap-1.5 bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold px-5 py-2.5 rounded-[7px] text-xs transition-all shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {reviewSubmitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Đang gửi...</>
              ) : (
                <span>Gửi đánh giá</span>
              )}
            </button>
            <Link
              to={`${base}/quizzes`}
              className="flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold px-4 py-2.5 rounded-[7px] text-xs transition-all shadow-2xs cursor-pointer"
            >
              <span>Xem lại bài tập</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-[7px] p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Đánh giá của bạn về khóa học này</h3>
              <p className="text-xs text-slate-500 font-medium">Bạn đã gửi đánh giá cho khóa học và không thể gửi lại nhiều lần.</p>
            </div>
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-[7px] border border-emerald-200">
              Đã đánh giá
            </span>
          </div>

          {/* Display submitted review details */}
          <div className="bg-slate-50 rounded-[7px] p-4 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${star <= (savedReview?.rating || 5)
                      ? "text-amber-400 fill-amber-400"
                      : "text-slate-200 fill-slate-200"
                      }`}
                  />
                ))}
                <span className="ml-2 text-xs font-extrabold text-amber-600">
                  {savedReview?.rating || 5}/5 Sao
                </span>
              </div>
              <span className="text-[11px] text-slate-400 font-semibold">{savedReview?.date || "Vừa xong"}</span>
            </div>
            {savedReview?.comment && (
              <p className="text-xs text-slate-700 font-medium leading-relaxed italic">
                "{savedReview.comment}"
              </p>
            )}
          </div>
        </div>
      )}

            {/* ── STUDENT CERTIFICATE VIEW MODAL ── */}
            {isCertModalOpen && assignedCertificate && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
                    onClick={() => setIsCertModalOpen(false)}
                >
                    <div
                        className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 cursor-default"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Chứng nhận hoàn thành: {course.certificate_course_name || course.title}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Cấp cho <strong className="text-slate-700">{user?.name || (user as any)?.full_name || "Học viên"}</strong> ngày {(course as any)?.completedAt ? new Date((course as any).completedAt).toLocaleDateString("vi-VN") : new Date().toLocaleDateString("vi-VN")}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCertModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Certificate Render */}
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-inner">
                            <CertificatePreview
                                variant={resolveTemplateVariant(assignedCertificate.template_id)}
                                color={getColorHex(assignedCertificate.color_id, assignedCertificate.custom_color || assignedCertificate.advanced_settings?.custom_color)}
                                studentName={user?.name || (user as any)?.full_name || "Học viên StudyHub"}
                                courseName={course.title}
                                date={(course as any)?.completedAt ? new Date((course as any).completedAt).toLocaleDateString("vi-VN") : new Date().toLocaleDateString("vi-VN")}
                                instructor={course.certificate_instructor || (course as any).created_by?.full_name || course.instructor || assignedCertificate.instructor_name || "Giảng viên"}
                                aspectRatio={assignedCertificate.aspect_ratio || assignedCertificate.advanced_settings?.aspect_ratio || "16:9"}
                                customFields={assignedCertificate.custom_fields || assignedCertificate.advanced_settings?.custom_fields || []}
                                fontFamily={assignedCertificate.font_family || assignedCertificate.advanced_settings?.font_family || "serif"}
                                sealText={assignedCertificate.seal_text || assignedCertificate.advanced_settings?.seal_text || "STUDYHUB"}
                            />
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                            >
                                <Printer className="h-4 w-4" />
                                In / Tải xuống (PDF)
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsCertModalOpen(false)}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}