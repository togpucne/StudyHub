import { useState, useEffect, useRef } from "react";
import { useOutletContext, useParams, Link, useSearchParams, useNavigate, useLocation } from "react-router-dom";
import type { CourseDetail } from "@/types";
import { ArrowRight, Sparkles, X, MessageSquareHeart, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export function CourseOverviewPage() {
  const { course } = useOutletContext<{ course: CourseDetail }>();
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isTeacher = location.pathname.startsWith("/teacher");
  const [searchParams, setSearchParams] = useSearchParams();
  const base = `/student/courses/${courseId}`;

  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(false);
  const paymentHandledRef = useRef(false);

  // ── Xử lý khi MoMo chuyển hướng thẳng vào trang khóa học sau khi thanh toán ──
  useEffect(() => {
    const resultCode = searchParams.get("resultCode");
    const orderId = searchParams.get("orderId");

    if (resultCode === "0" && orderId && !paymentHandledRef.current) {
      paymentHandledRef.current = true;
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      const token = localStorage.getItem("studyhub_token");

      fetch(`${API_URL}/payments/momo/confirm-local`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ orderId, success: true }),
      }).catch(() => {});

      toast.success("Thanh toán khóa học thành công! Chào mừng bạn đến với khóa học.");

      // Xóa các tham số của MoMo trên URL
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        ["partnerCode", "orderId", "requestId", "amount", "orderInfo", "orderType", "transId", "resultCode", "message", "payType", "responseTime", "extraData", "signature"].forEach(k => next.delete(k));
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const welcomeParam = searchParams.get("welcome");
    const welcomeMsg = course?.welcomeMessage || (course as any)?.welcome_message;
    
    if (welcomeMsg && courseId) {
      const storageKey = `studyhub_welcome_seen_${courseId}`;
      const hasSeen = localStorage.getItem(storageKey);

      if (welcomeParam === "show" || welcomeParam === "true" || !hasSeen) {
        setIsWelcomeModalOpen(true);
      }
    }
  }, [searchParams, course, courseId]);

  const handleCloseWelcomeModal = () => {
    setIsWelcomeModalOpen(false);
    if (courseId) {
      localStorage.setItem(`studyhub_welcome_seen_${courseId}`, "true");
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("welcome");
      return next;
    }, { replace: true });
  };

  if (!course) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Đang tải thông tin khóa học...</p>
      </div>
    );
  }

  const totalLessons = course.totalLessons || course.posts?.length || 0;
  const completedLessons = course.completedLessons || Math.round((totalLessons * (course.progress || 0)) / 100);
  const totalChapters = course.chapters?.length || 1;

  const welcomeMessageText = course.welcomeMessage || (course as any).welcome_message;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Welcome Message Popup Modal (Triggers on "Vào phòng học ngay") ── */}
      {isWelcomeModalOpen && welcomeMessageText && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 text-center space-y-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative">
            <button
              onClick={handleCloseWelcomeModal}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="h-16 w-16 rounded-full bg-blue-50 text-[#0056D2] border border-blue-100 mx-auto flex items-center justify-center shadow-xs">
              <MessageSquareHeart className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 bg-blue-50 text-[#0056D2] px-3 py-1 rounded-full text-xs font-bold border border-blue-100">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Lời chào mừng từ Giảng viên</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900 pt-1">
                Chào mừng bạn đến với khóa học!
              </h3>
            </div>

            <div className="bg-slate-50 rounded-2xl p-5 text-xs sm:text-sm text-slate-700 text-left leading-relaxed border border-slate-200/80 font-medium whitespace-pre-wrap">
              {welcomeMessageText}
            </div>

            <button
              onClick={handleCloseWelcomeModal}
              className="w-full bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-3.5 px-6 rounded-xl text-xs tracking-wide shadow-md transition-all cursor-pointer"
            >
              Bắt đầu bài học đầu tiên 🚀
            </button>
          </div>
        </div>
      )}

      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Tổng quan khóa học</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Thông tin chi tiết, tiến độ học tập và mục tiêu môn học: {course.title}
          </p>
        </div>
        <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-[7px] border border-blue-100">
          Môn học chính thức
        </span>
      </div>

      {/* ── Main Hero Card ── */}
      <div className="bg-white border border-slate-200 rounded-[7px] p-6 sm:p-8 space-y-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 bg-slate-100 px-2.5 py-1 rounded-[7px]">
                {course.category || "Công nghệ thông tin"}
              </span>
              <span className="text-xs font-bold text-slate-500">
                Giảng viên: <strong className="text-slate-900">{course.instructor || (course as any).instructorName}</strong>
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              {course.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
              {course.description || "Khóa học cung cấp kiến thức nền tảng vững chắc và hệ thống bài tập thực hành sát với thực tế môn học."}
            </p>
          </div>

          <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-3">
            <Link to={`${base}/posts`}>
              <button className="w-full sm:w-auto px-6 py-3 bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold rounded-[7px] transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer">
                <span>{course.progress > 0 ? "Tiếp tục học bài giảng" : "Bắt đầu học ngay"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </Link>

            {!isTeacher && (
              <button
                onClick={() => {
                  const teacherId = (course as any).created_by || (course as any).instructorId || (course as any).teacherId;
                  navigate(`/student/chat${teacherId ? `?teacherId=${teacherId}` : ""}`);
                }}
                className="w-full sm:w-auto px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-[7px] transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
              >
                <MessageSquare className="h-4 w-4 text-[#0056D2]" />
                <span>Nhắn tin với Giảng viên</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Key Metrics Grid (Basic, Clean Gray/White Cards) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 space-y-1">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">SỐ BÀI HỌC</span>
            <p className="text-lg font-black text-slate-900">{totalLessons} bài giảng</p>
            <span className="text-[11px] text-slate-500 font-medium">Đã học {completedLessons}/{totalLessons} bài</span>
          </div>

          <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 space-y-1">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">THỜI LƯỢNG MÔN HỌC</span>
            <p className="text-lg font-black text-slate-900">{course.duration || "24 giờ học"}</p>
            <span className="text-[11px] text-slate-500 font-medium">{totalChapters} chương kiến thức</span>
          </div>

          <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 space-y-1">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TIẾN ĐỘ HOÀN THÀNH</span>
            <p className="text-lg font-black text-[#0056D2]">{course.progress || 0}%</p>
            <span className="text-[11px] text-slate-500 font-medium">{course.progress === 100 ? "Hoàn thành 100%" : "Đang tiến hành"}</span>
          </div>

          <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 space-y-1">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">HỌC VIÊN ĐÃ ĐĂNG KÝ</span>
            <p className="text-lg font-black text-slate-900">{typeof course.students === "number" ? course.students : (course.members?.length || 0)} học viên</p>
            <span className="text-[11px] text-slate-500 font-medium">Lớp học trực tuyến</span>
          </div>
        </div>

        {/* ── Progress Bar ── */}
        <div className="space-y-2 pt-2">
          <div className="flex justify-between items-center text-xs font-extrabold">
            <span className="text-slate-700">Tiến trình học tập toàn khóa:</span>
            <span className="text-[#0056D2] font-black">{course.progress}% Hoàn thành</span>
          </div>
          <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden border border-slate-200 p-0.5">
            <div
              className="bg-[#0056D2] h-full rounded-full transition-all duration-500"
              style={{ width: `${course.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Detailed Content Grid (2 Columns: Outcomes & Quick Links) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Learning Outcomes & Instructor Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Mục tiêu học tập */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-6 space-y-4 shadow-2xs">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
              Mục tiêu & Chuẩn đầu ra môn học
            </h3>
            {course.whatYouWillLearn && course.whatYouWillLearn.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {course.whatYouWillLearn.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] space-y-1">
                    <span className="font-extrabold text-slate-900 block">{idx + 1}. Chuẩn đầu ra #{idx + 1}</span>
                    <p className="text-slate-600 font-medium leading-relaxed">{item}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] space-y-1">
                  <span className="font-extrabold text-slate-900 block">1. Nắm vững lý thuyết cốt lõi</span>
                  <p className="text-slate-600 font-medium leading-relaxed">
                    Hiểu rõ các khái niệm, quy trình và kiến thức nền tảng trong chương trình môn học.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] space-y-1">
                  <span className="font-extrabold text-slate-900 block">2. Thực hành và bài tập thực tế</span>
                  <p className="text-slate-600 font-medium leading-relaxed">
                    Vận dụng kiến thức vào bài tập trắc nghiệm và các bài thực hành chuyên sâu.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Giới thiệu Giảng viên */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-6 space-y-3 shadow-2xs">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
              Thông tin Giảng viên phụ trách
            </h3>
            <div className="flex items-center gap-4 pt-1">
              {(course as any).instructorAvatar ? (
                <img
                  src={(course as any).instructorAvatar}
                  alt={course.instructor || (course as any).instructorName}
                  className="h-12 w-12 rounded-full object-cover border border-slate-200 shadow-2xs shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-slate-900 text-white font-extrabold text-base flex items-center justify-center border border-slate-800 shrink-0">
                  {course.instructor ? course.instructor.charAt(0).toUpperCase() : (course as any).instructorName ? (course as any).instructorName.charAt(0).toUpperCase() : "G"}
                </div>
              )}
              <div className="space-y-1 text-xs">
                <h4 className="font-bold text-slate-900 text-sm">{course.instructor || (course as any).instructorName}</h4>
                <p className="text-slate-500 font-medium">{course.instructorTitle || (course as any).instructorTitle || "Giảng viên bộ môn • StudyHub"}</p>
                <p className="text-slate-600 font-normal">{course.instructorBio || (course as any).instructorBio || "Chịu trách nhiệm biên soạn bài giảng, ngân hàng câu hỏi và giải đáp thắc mắc chuyên môn."}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Quick Action Links & Tools */}
        <div className="space-y-6">
          {/* Lối tắt truy cập nhanh */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-6 space-y-4 shadow-2xs">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
              Lối tắt quản lý học tập
            </h3>

            <div className="space-y-2">
              <Link to={`${base}/posts`} className="block">
                <div className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-[7px] transition-all flex items-center justify-between group text-xs font-bold text-slate-800 hover:text-[#0056D2]">
                  <span>1. Bài giảng & Nội dung</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0056D2]" />
                </div>
              </Link>

              <Link to={`${base}/quizzes`} className="block">
                <div className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-[7px] transition-all flex items-center justify-between group text-xs font-bold text-slate-800 hover:text-[#0056D2]">
                  <span>2. Đề thi tự luyện</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0056D2]" />
                </div>
              </Link>

              <Link to={`${base}/resources`} className="block">
                <div className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-[7px] transition-all flex items-center justify-between group text-xs font-bold text-slate-800 hover:text-[#0056D2]">
                  <span>3. Tài liệu & Giáo trình</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0056D2]" />
                </div>
              </Link>

              <Link to={`${base}/flashcard`} className="block">
                <div className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-[7px] transition-all flex items-center justify-between group text-xs font-bold text-slate-800 hover:text-[#0056D2]">
                  <span>4. Thẻ ghi</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0056D2]" />
                </div>
              </Link>

              <Link to={`${base}/qa`} className="block">
                <div className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-[7px] transition-all flex items-center justify-between group text-xs font-bold text-slate-800 hover:text-[#0056D2]">
                  <span>5. Hỏi đáp Q&A với Giảng viên</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0056D2]" />
                </div>
              </Link>
            </div>
          </div>

          {/* Lưu ý môn học */}
          <div className="bg-slate-900 text-white rounded-[7px] p-5 space-y-2 border border-slate-800 shadow-md text-xs">
            <h4 className="font-extrabold uppercase tracking-wider text-blue-400">Lưu ý quan trọng</h4>
            <p className="text-slate-300 leading-relaxed font-medium">
              Bạn cần làm đầy đủ bài tập kiểm tra và đạt tiến độ trên 80% để hội đủ điều kiện dự thi đánh giá cuối kỳ môn học này.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
