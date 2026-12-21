import { wishlistService } from "@/services/course/wishlist.service";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useParams, Link, Navigate } from "react-router-dom";
import {
  Star,
  Play,
  FileText,
  Clock,
  Globe,
  Award,
  Smartphone,
  Heart,
  ChevronDown,
  ChevronUp,
  Users,
  X,
  BookOpen,
  CheckCircle2,
  Share2,
  Sparkles,
  Layers,
  GraduationCap,
  Coins,
  MessageSquare
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { parseArticleContent } from "@/lib/articleRenderer";
import { instructorService, Instructor } from "@/services/instructor/instructor.service";
import { chatService } from "@/services/chat/chat.service";
import { cartService } from "@/services/cart/cart.service";
import type { UdemyCourse } from "@/types";
import { toast } from "sonner";
import { getInitials } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { useNavigate } from "react-router-dom";

export default function UdemyCourseLandingPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<UdemyCourse | null>(null);
  const [instructorInfo, setInstructorInfo] = useState<Instructor | null>(null);
  const [loading, setLoading] = useState(true);

  const handleOpenTeacherChat = async () => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để nhắn tin với giảng viên!");
      setAuthModalOpen(true);
      return;
    }
    const teacherId = instructorInfo?.id || (course as any)?.instructorId || (course as any)?.created_by;
    if (!teacherId) {
      toast.error("Không tìm thấy thông tin giảng viên");
      return;
    }
    try {
      const res = await chatService.openConversation(teacherId.toString());
      if (res && res.conversationId) {
        toast.success("Đã mở cuộc trò chuyện với giảng viên!");
        navigate(user.role === "teacher" ? "/teacher/chat" : "/student/chat");
      }
    } catch (err: any) {
      toast.error(err.message || "Bạn chưa đăng ký khóa học nào của giảng viên này");
    }
  };
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [allExpanded, setAllExpanded] = useState(true);
  const [previewVideoOpen, setPreviewVideoOpen] = useState(false);
  const [activePreviewVideoUrl, setActivePreviewVideoUrl] = useState("");
  const [activePreviewTitle, setActivePreviewTitle] = useState("");
  const [activePreviewType, setActivePreviewType] = useState<"video" | "article" | "quiz">("video");
  const [activePreviewArticleContent, setActivePreviewArticleContent] = useState("");
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);



  useEffect(() => {
    async function loadCourse() {
      if (!courseId) return;
      setLoading(true);
      const data = await udemyCourseService.getCourseLandingDetail(courseId);
      setCourse(data);

      const certId = (data as any)?.certificate_id || (data as any)?.certificateId;
      console.log(
        "%c📜 [Course Landing Detail] Đã tải thông tin khóa học & chứng chỉ đính kèm:",
        "background: #10b981; color: #ffffff; font-weight: bold; padding: 4px 8px; border-radius: 4px;",
        {
          courseId: data.id,
          courseTitle: data.title,
          certificate_id: certId || "Chưa gắn chứng nhận",
          certificate_title: (data as any)?.certificate_title || "N/A",
          certificate_template: (data as any)?.certificate_template || "N/A",
          certificate_color: (data as any)?.certificate_color || "N/A",
          instructorName: data.instructorName
        }
      );

      const initialOpen: Record<string, boolean> = {};
      data.sections?.forEach((sec) => {
        initialOpen[sec.id] = true;
      });
      setOpenSections(initialOpen);

      try {
        setIsWishlisted(wishlistService.isWishlisted(data.id, user));

        // Record viewed course history (for guests & logged in users)
        const viewedRaw = localStorage.getItem("studyhub_viewed_course_ids");
        let viewedIds: string[] = viewedRaw ? JSON.parse(viewedRaw) : [];
        if (!viewedIds.includes(data.id)) {
          viewedIds = [data.id, ...viewedIds].slice(0, 20);
          localStorage.setItem("studyhub_viewed_course_ids", JSON.stringify(viewedIds));
        }
      } catch { }

      // Fetch real instructor metrics from backend
      try {
        const instList = await instructorService.getInstructors();
        const createdById = typeof (data as any)?.created_by === 'object' ? (data as any)?.created_by?._id : (data as any)?.created_by;
        const instMatch = instList.find(
          (i) =>
            (createdById && String(i.id) === String(createdById)) ||
            (data.instructorName && i.name.toLowerCase().trim() === data.instructorName.toLowerCase().trim()) ||
            (data.instructorName && data.instructorName.toLowerCase().includes("nguyễn giáo viên") && i.name.toLowerCase().includes("nguyễn giáo viên"))
        );
        if (instMatch) {
          setInstructorInfo(instMatch);
        }
      } catch (err) {
        console.warn("Lỗi nạp thông tin giảng viên cho landing page:", err);
      }

      setLoading(false);
    }
    loadCourse();
  }, [courseId, user?.id, user?.email]);

  useEffect(() => {
    const syncWish = () => {
      if (course?.id) {
        setIsWishlisted(wishlistService.isWishlisted(course.id, user));
      }
    };
    syncWish();
    window.addEventListener("studyhub_wishlist_change", syncWish);
    window.addEventListener("storage", syncWish);
    return () => {
      window.removeEventListener("studyhub_wishlist_change", syncWish);
      window.removeEventListener("storage", syncWish);
    };
  }, [course?.id, user?.id, user?.email]);

  if (loading || !course) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] gap-3">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Đang tải thông tin khóa học...</p>
      </div>
    );
  }

  // Auto redirect purchased courses to the main course layout
  if (course.isEnrolled) {
    return <Navigate to={`/student/courses/${course.id}`} replace />;
  }

  const formatPrice = (p: number) => {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })
      .format(p)
      .replace("₫", "đ");
  };

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandAll = () => {
    const nextState = !allExpanded;
    setAllExpanded(nextState);
    const updated: Record<string, boolean> = {};
    course.sections?.forEach((sec) => {
      updated[sec.id] = nextState;
    });
    setOpenSections(updated);
  };

  const handleOpenPreview = (
    videoUrlOrLecture?: string | { title?: string; videoUrl?: string; type?: string; articleContent?: string },
    titleParam?: string
  ) => {
    let videoUrl = "";
    let title = "";
    let type: "video" | "article" | "quiz" = "video";
    let articleContent = "";

    if (typeof videoUrlOrLecture === "object" && videoUrlOrLecture !== null) {
      videoUrl = videoUrlOrLecture.videoUrl || "";
      title = videoUrlOrLecture.title || course.title;
      type = (videoUrlOrLecture.type as any) || (videoUrlOrLecture.videoUrl ? "video" : "article");
      articleContent = videoUrlOrLecture.articleContent || "";
    } else {
      videoUrl = videoUrlOrLecture || "";
      title = titleParam || course.title;
      type = videoUrl ? "video" : "article";
    }

    const resolvedUrl =
      (videoUrl && videoUrl.trim() !== "")
        ? videoUrl
        : (course.previewVideoUrl && course.previewVideoUrl.trim() !== "")
          ? course.previewVideoUrl
          : "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

    setActivePreviewVideoUrl(resolvedUrl);
    setActivePreviewTitle(title || course.title);
    setActivePreviewType(type);
    setActivePreviewArticleContent(articleContent);
    setPreviewVideoOpen(true);
  };

  const handleAddToCart = () => {
    if (!course) return;
    const added = cartService.addToCart(course, user);
    if (added) {
      toast.success(`Đã thêm "${course.title}" vào giỏ hàng!`);
    } else {
      toast.info(`Khóa học "${course.title}" đã có trong giỏ hàng!`);
    }
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Đã sao chép liên kết khóa học vào bộ nhớ tạm!");
    }
  };

  const totalLecturesCount =
    course.sections?.reduce((acc, sec) => acc + (sec.lectures?.length || 0), 0) || 0;

  const videoLecturesCount =
    course.sections?.reduce(
      (acc, sec) =>
        acc + (sec.lectures?.filter((l) => !l.type || l.type === "video").length || 0),
      0
    ) || 0;

  const articleLecturesCount =
    course.sections?.reduce(
      (acc, sec) => acc + (sec.lectures?.filter((l) => l.type === "article").length || 0),
      0
    ) || 0;

  const quizLecturesCount =
    course.sections?.reduce(
      (acc, sec) => acc + (sec.lectures?.filter((l) => l.type === "quiz").length || 0),
      0
    ) || 0;

  const attachedResourcesCount =
    course.sections?.reduce(
      (acc, sec) =>
        acc +
        (sec.lectures?.reduce((rAcc, l) => rAcc + (l.resources?.length || 0), 0) || 0),
      0
    ) || 0;

  const docsCount = articleLecturesCount + attachedResourcesCount;
  const totalQuizCount = quizLecturesCount + ((course as any).finalQuizId ? 1 : 0);

  const calculatedTotalSeconds =
    course.sections?.reduce(
      (acc, sec) =>
        acc +
        (sec.lectures?.reduce((lAcc, l) => {
          if (l.type === "article" || l.type === "quiz") return lAcc;
          if (l.duration && l.duration.includes(":")) {
            const parts = l.duration.split(":").map(Number);
            if (parts.length === 3) {
              return lAcc + (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
            }
            if (parts.length === 2) {
              return lAcc + (parts[0] || 0) * 60 + (parts[1] || 0);
            }
          }
          if (l.durationSeconds) return lAcc + l.durationSeconds;
          return lAcc;
        }, 0) || 0),
      0
    ) || 0;

  const displayTotalDuration = () => {
    if (calculatedTotalSeconds > 0) {
      const hours = Math.floor(calculatedTotalSeconds / 3600);
      const minutes = Math.floor((calculatedTotalSeconds % 3600) / 60);
      if (hours > 0) {
        return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
      }
      return `${minutes} phút`;
    }
    return course.totalHours || "Bài đọc & thực hành";
  };

  return (
    <div className="font-sans space-y-8 pb-16">
      {/* ── Top Header / Breadcrumb & Overview Card ── */}
      <div className="rounded-[7px] bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 relative overflow-hidden">
        {/* Subtle decorative background gradient */}
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-96 h-96 bg-blue-50/60 rounded-full blur-3xl pointer-events-none -z-0" />

        <div className="relative z-10 space-y-4 max-w-4xl">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 flex-wrap">
            <Link
              to="/student/courses"
              className="text-[#0056D2] hover:underline flex items-center gap-1"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Khóa học
            </Link>
            <span>›</span>
            <Link
              to={`/student/courses?category=${encodeURIComponent(course.category)}`}
              className="hover:text-[#0056D2] transition-colors"
            >
              {course.category}
            </Link>
            {course.subCategory && (
              <>
                <span>›</span>
                <span className="text-slate-700 font-medium">{course.subCategory}</span>
              </>
            )}
          </div>

          {/* Course Title */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {course.title}
          </h1>

          {/* Subtitle / Description */}
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {course.subtitle || course.description}
          </p>

          {/* Metadata Badges & Ratings */}
          <div className="flex items-center gap-4 text-xs flex-wrap pt-2 border-t border-slate-100">
            {/* Badge */}
            {course.badge && (
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200/80 px-2.5 py-1 rounded-[7px] font-bold text-xs">
                <Sparkles className="h-3 w-3 text-amber-500" />
                {course.badge}
              </span>
            )}

            {/* Rating */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-[7px] border border-slate-200/80">
              {course.ratingCount > 0 ? (
                <>
                  <span className="font-extrabold text-amber-600 text-sm">
                    {course.rating.toFixed(1).replace(".", ",")}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${i < Math.floor(course.rating)
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-200 fill-slate-200"
                          }`}
                      />
                    ))}
                  </div>
                  <span className="text-slate-500 text-[11px]">
                    ({course.ratingCount.toLocaleString()} đánh giá)
                  </span>
                </>
              ) : (
                <span className="text-slate-400 text-[11px] font-medium italic">Chưa có đánh giá</span>
              )}
            </div>

            {/* Students count */}
            <span className="text-slate-600 flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {Math.max(course.studentsCount || 0, (course as any).enrolledStudents?.length || 0).toLocaleString()} học viên
            </span>

            {/* Instructor */}
            <span className="text-slate-600 flex items-center gap-1.5">
              <span>Giảng viên:</span>
              <span className="text-[#0056D2] font-bold hover:underline cursor-pointer">
                {course.instructorName}
              </span>
            </span>

            {/* Language */}
            <span className="text-slate-500 flex items-center gap-1">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              {course.language || "Tiếng Việt"}
            </span>
          </div>
        </div>
      </div>

      {/* ── Main 2-Column Content Grid ── */}
      <div className="grid lg:grid-cols-3 gap-8 items-start relative">
        {/* ── Left Column (2/3): Curriculum, What You Learn, Instructor, Reviews ── */}
        <div className="lg:col-span-2 space-y-8">
          {/* Box 1: Bạn sẽ học được gì (What you will learn) */}
          {course.whatYouWillLearn && course.whatYouWillLearn.length > 0 && (
            <div className="bg-white rounded-[7px] p-6 sm:p-7 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  Nội dung bạn sẽ được học 
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5 pt-1">
                {course.whatYouWillLearn.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0056D2] shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-slate-700 leading-snug">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Box 2: Lộ trình học tập theo chặng (Learning Roadmap) */}
          {course.learningRoadmap && course.learningRoadmap.length > 0 && (
            <div className="bg-white rounded-[7px] p-6 border border-slate-200/90 shadow-2xs space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100 flex items-center justify-center">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                      Lộ trình học tập bài bản
                    </h3>
                    <p className="text-xs text-slate-500">
                      Được thiết kế qua {course.learningRoadmap.length} chặng phát triển chuyên sâu
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-[7px] bg-blue-50 text-[#0056D2] text-xs font-bold border border-blue-100">
                  {course.learningRoadmap.length} Chặng
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3.5 pt-2">
                {course.learningRoadmap.map((rm, idx) => (
                  <div
                    key={rm.id || idx}
                    className="bg-slate-50/70 hover:bg-blue-50/40 rounded-[7px] p-4 border border-slate-200/80 hover:border-blue-200 transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-[#0056D2] bg-white px-2 py-0.5 rounded-md border border-blue-100 shadow-xs">
                        {rm.phase}
                      </span>
                      <span className="text-[11px] text-slate-400 font-semibold">{rm.duration}</span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 leading-snug">{rm.title}</h4>
                    <ul className="text-[11px] text-slate-600 space-y-1 pt-1">
                      {rm.objectives.slice(0, 2).map((obj, oIdx) => (
                        <li key={oIdx} className="flex items-start gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                          <span className="line-clamp-2">{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Box 3: Nội dung khóa học (Curriculum Accordion) */}
          <div className="bg-white rounded-[7px] p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Nội dung khóa học</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {course.sections?.length || 0} phần • {totalLecturesCount} bài giảng
                  {calculatedTotalSeconds > 0 && ` • ${displayTotalDuration()} tổng thời lượng`}
                </p>
              </div>
              <button
                onClick={toggleExpandAll}
                className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] transition-colors self-start sm:self-auto cursor-pointer"
              >
                {allExpanded ? "Thu gọn tất cả các phần" : "Mở rộng tất cả các phần"}
              </button>
            </div>

            {/* Sections List */}
            <div className="space-y-3 pt-1">
              {course.sections?.map((section, sIdx) => {
                const isOpen = openSections[section.id];
                const sectionLecturesCount = section.lectures?.length || 0;

                return (
                  <div
                    key={section.id}
                    className="border border-slate-200/90 rounded-[7px] overflow-hidden transition-all"
                  >
                    {/* Section Header */}
                    <button
                      onClick={() => toggleSection(section.id)}
                      className="w-full flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-100/80 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                        )}
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {section.title.toLowerCase().startsWith("phần") || section.title.toLowerCase().startsWith("chương")
                            ? section.title
                            : `Phần ${sIdx + 1}: ${section.title}`}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 font-medium shrink-0">
                        {sectionLecturesCount} bài giảng
                      </span>
                    </button>

                    {/* Lectures List */}
                    {isOpen && (
                      <div className="divide-y divide-slate-100 bg-white">
                        {section.lectures?.map((lecture) => (
                          <div
                            key={lecture.id}
                            className="flex items-center justify-between py-3 px-4 sm:px-6 text-xs sm:text-sm hover:bg-slate-50/60 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 pr-4">
                              {lecture.type === "article" ? (
                                <FileText className="h-4 w-4 text-[#0056D2] shrink-0" />
                              ) : lecture.type === "quiz" ? (
                                <FileText className="h-4 w-4 text-amber-500 shrink-0" />
                              ) : (
                                <Play className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <span className="text-slate-800 truncate font-medium">
                                {lecture.title}
                              </span>
                              {lecture.type === "article" && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#0056D2] border border-blue-100 shrink-0">
                                  Bài viết
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              {lecture.type === "video" && !!lecture.isPreview && (
                                <button
                                  onClick={() => handleOpenPreview(lecture)}
                                  className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] hover:underline cursor-pointer bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100"
                                >
                                  Xem trước
                                </button>
                              )}
                              {lecture.type === "video" && !!lecture.duration && (
                                <span className="text-xs text-slate-400 font-medium">
                                  {lecture.duration}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Box 4: Yêu cầu & Đối tượng */}
          <div className="bg-white rounded-[7px] p-6 border border-slate-200/90 shadow-2xs space-y-6">
            {/* Yêu cầu */}
            {course.requirements && course.requirements.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Yêu cầu đối với khóa học
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                  {course.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 mt-2 shrink-0" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Mô tả chi tiết */}
            {course.description && (
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-base sm:text-lg font-bold text-slate-900">Mô tả khóa học</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {course.description}
                </p>
              </div>
            )}
          </div>

          {/* Box 5: Giảng viên (Instructor Card) */}
          <div className="bg-white rounded-[7px] p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Thông tin giảng viên</h3>

            <div className="flex items-start gap-4">
              <Link to={instructorInfo ? `/student/instructors/${instructorInfo.id}` : "#"}>
                {instructorInfo?.avatar || course.instructorAvatar ? (
                  <img
                    src={instructorInfo?.avatar || course.instructorAvatar}
                    alt={instructorInfo?.name || course.instructorName}
                    className="h-16 w-16 rounded-full object-cover border border-slate-200 shadow-xs shrink-0 hover:opacity-90 transition"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-full bg-blue-50 text-[#0056D2] border border-blue-100 flex items-center justify-center font-bold text-lg shrink-0">
                    {getInitials(instructorInfo?.name || course.instructorName)}
                  </div>
                )}
              </Link>

              <div className="space-y-1 min-w-0 flex-1">
                <h4 className="text-base font-bold text-[#0056D2] hover:underline cursor-pointer">
                  <Link to={instructorInfo ? `/student/instructors/${instructorInfo.id}` : "#"}>
                    {instructorInfo?.name || course.instructorName}
                  </Link>
                </h4>
                <p className="text-xs text-slate-500 font-medium">
                  {instructorInfo?.title || instructorInfo?.degree || course.instructorTitle}
                </p>
                <div className="flex items-center gap-3 text-xs text-slate-500 pt-1 flex-wrap font-semibold">
                  <span className="flex items-center gap-1 text-amber-600 font-bold">
                    <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                    {instructorInfo
                      ? (instructorInfo.ratingCount > 0 ? `${instructorInfo.rating.toFixed(1)} xếp hạng (${instructorInfo.ratingCount} đánh giá)` : "Chưa có xếp hạng")
                      : (course.rating ? `${course.rating.toFixed(1)} xếp hạng` : "Chưa có xếp hạng")}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-600">
                    <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                    {(instructorInfo ? instructorInfo.studentsCount : course.studentsCount).toLocaleString("vi-VN")} học viên
                  </span>
                  {instructorInfo && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-slate-600">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                        {instructorInfo.coursesCount} khóa học
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {(instructorInfo?.bio || course.instructorBio) && (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pt-2 border-t border-slate-100">
                {instructorInfo?.bio || course.instructorBio}
              </p>
            )}
          </div>

          {/* Box 6: Đánh giá từ học viên (Reviews) */}
          {(() => {
            let allReviews = [...(course.reviews || [])];
            try {
              const pubKey = `studyHub_public_reviews_${course.id}`;
              const localPub = JSON.parse(localStorage.getItem(pubKey) || "[]");
              if (Array.isArray(localPub)) {
                localPub.forEach((lr: any) => {
                  if (!allReviews.some((r) => r.id === lr.id || (r.comment === lr.comment && r.userName === lr.userName))) {
                    allReviews.unshift(lr);
                  }
                });
              }
            } catch { }

            return (
              <div className="bg-white rounded-[7px] p-6 border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Đánh giá từ học viên ({allReviews.length})
                  </h3>
                  <span className="text-xs font-semibold text-slate-500">
                    {allReviews.length} nhận xét gần nhất
                  </span>
                </div>

                {allReviews.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2">
                    Chưa có đánh giá nào cho khóa học này. Hãy là người đầu tiên đánh giá sau khi hoàn thành khóa học!
                  </p>
                ) : (
                  <div className="space-y-4 pt-1">
                    {allReviews.map((review, idx) => (
                      <div
                        key={review.id || idx}
                        className="border-b border-slate-100 pb-4 space-y-2 last:border-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-blue-50 text-[#0056D2] flex items-center justify-center font-extrabold text-xs border border-blue-100">
                              {getInitials(review.userName)}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900">{review.userName}</p>
                              <div className="flex items-center gap-1">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`h-3 w-3 ${i < review.rating
                                        ? "text-amber-400 fill-amber-400"
                                        : "text-slate-200 fill-slate-200"
                                      }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-400 font-semibold">{(review as any).date || review.createdAt || "Gần đây"}</span>
                        </div>
                        {review.comment && (
                          <p className="text-xs text-slate-700 leading-relaxed font-medium">{review.comment}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* ── Right Column (1/3): Sticky Purchase Box ── */}
        <div className="lg:col-span-1 lg:sticky lg:top-20 z-20">
          <div className="bg-white border border-slate-200/90 rounded-[7px] shadow-lg overflow-hidden">
            {/* Preview Video / Thumbnail */}
            <div
              onClick={() => handleOpenPreview(course.previewVideoUrl, course.title)}
              className="relative aspect-video w-full bg-slate-900 cursor-pointer group overflow-hidden"
            >
              <img
                src={course.thumbnail}
                alt={course.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    "https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?w=800&auto=format&fit=crop&q=80";
                }}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-slate-950/40 flex flex-col items-center justify-center text-white gap-2 group-hover:bg-slate-950/55 transition-colors">
                <div className="h-12 w-12 rounded-full bg-white/95 text-[#0056D2] flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                  <Play className="h-5 w-5 fill-[#0056D2] ml-0.5" />
                </div>
                <span className="text-xs font-bold tracking-wide drop-shadow">
                  Xem trước khóa học
                </span>
              </div>
            </div>

            {/* Box Content */}
            <div className="p-5 sm:p-6 space-y-5">
              {/* Price Section */}
              <div className="space-y-1.5">
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {formatPrice(course.price)}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[11px] text-[#0056D2] font-semibold flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Mua 1 lần sở hữu trọn đời
                  </p>
                  {(course.coin ?? 50) > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-xs border border-amber-200">
                      <Coins size={13} className="text-amber-500" />
                      Tích +{course.coin ?? 50} Coin đổi Voucher
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5">
                <button
                  onClick={() => {
                    if (!user) {
                      setAuthModalOpen(true);
                    } else {
                      window.location.href = `/student/courses/${course.id}/checkout`;
                    }
                  }}
                  className="w-full bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-3 px-4 rounded-[7px] text-xs sm:text-sm tracking-wide shadow-2xs transition-colors cursor-pointer"
                >
                  Mua ngay
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (!user) {
                        setAuthModalOpen(true);
                      } else {
                        handleAddToCart();
                      }
                    }}
                    className="flex-1 border border-[#0056D2] text-[#0056D2] hover:bg-blue-50 font-bold py-2.5 px-4 rounded-[7px] text-xs transition-colors cursor-pointer"
                  >
                    Thêm vào giỏ hàng
                  </button>
                  <button
                    onClick={() => {
                      const nextState = wishlistService.toggleWishlist(course, user);
                      setIsWishlisted(nextState);
                      toast.success(
                        nextState
                          ? "Đã thêm vào danh sách yêu thích (Thanh toán sau)"
                          : "Đã bỏ yêu thích"
                      );
                    }}
                    className="h-10 w-10 border border-slate-200 rounded-[7px] flex items-center justify-center hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                    title="Yêu thích"
                  >
                    <Heart
                      className={`h-4 w-4 ${isWishlisted ? "text-rose-500 fill-rose-500" : "text-slate-500"
                        }`}
                    />
                  </button>
                </div>
              </div>

              {/* Course Includes Feature List */}
              <div className="space-y-3 pt-3 border-t border-slate-100 text-xs text-slate-700">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Khóa học này bao gồm:
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>
                      {calculatedTotalSeconds > 0
                        ? `${displayTotalDuration()} video (${videoLecturesCount} bài giảng)`
                        : `${totalLecturesCount} bài đọc & bài viết chuyên sâu`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>
                      {docsCount > 0 && totalQuizCount > 0
                        ? `${docsCount} tài liệu bài viết & ${totalQuizCount} bài kiểm tra`
                        : docsCount > 0
                        ? `${docsCount} tài liệu & bài viết`
                        : totalQuizCount > 0
                        ? `${totalQuizCount} bài kiểm tra & thực hành`
                        : `${totalLecturesCount} bài giảng trong khóa học`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>Học trên mọi thiết bị máy tính và điện thoại</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Award className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>Cấp chứng nhận hoàn thành</span>
                  </div>
                </div>
              </div>

              {/* Quick links */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600">
                <button
                  onClick={handleShare}
                  className="flex items-center gap-1 hover:text-[#0056D2] transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" /> Chia sẻ
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Interactive Video Preview Modal ── */}
      {previewVideoOpen &&
        createPortal(
          <div
            onClick={() => setPreviewVideoOpen(false)}
            className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 rounded-[7px] max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-700 animate-in fade-in zoom-in-95 duration-200 cursor-default"
            >
              <div className="flex items-center justify-between p-4 bg-slate-950 text-white border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="bg-[#0056D2] text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                    Xem trước miễn phí
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold truncate max-w-md">
                    {activePreviewTitle}
                  </h3>
                </div>
                <button
                  onClick={() => setPreviewVideoOpen(false)}
                  className="h-8 w-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {activePreviewType === "article" ? (
                <div className="p-6 bg-white text-slate-800 max-h-[480px] overflow-y-auto space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <FileText className="h-5 w-5 text-[#0056D2]" />
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Bài đọc xem trước</span>
                  </div>
                  <div
                    className="prose prose-slate max-w-none text-sm leading-relaxed space-y-3
                      [&_h1]:text-xl [&_h1]:font-black [&_h1]:text-slate-900
                      [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900
                      [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900
                      [&_p]:text-slate-700 [&_p]:leading-relaxed
                      [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-xl [&_pre]:font-mono [&_pre]:text-xs [&_pre]:overflow-x-auto
                      [&_code]:bg-slate-100 [&_code]:text-[#0056D2] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs [&_code]:font-bold"
                    dangerouslySetInnerHTML={{ __html: parseArticleContent(activePreviewArticleContent || "<p>Nội dung bài viết mẫu xem trước...</p>") }}
                  />
                </div>
              ) : (
                <div className="relative aspect-video w-full bg-black">
                  {(() => {
                    const ytMatch = activePreviewVideoUrl?.match(
                      /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
                    );
                    const ytId = ytMatch && ytMatch[2].length === 11 ? ytMatch[2] : null;
                    return ytId ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full"
                      />
                    ) : (
                      <video
                        src={activePreviewVideoUrl}
                        controls
                        autoPlay
                        className="h-full w-full object-contain"
                      />
                    );
                  })()}
                </div>
              )}


              <div className="p-4 bg-slate-950 text-slate-300 flex items-center justify-between text-xs flex-wrap gap-2">
                <span>Đang xem bài học mẫu từ khóa học StudyHub LMS</span>
                <Link to={`/student/courses/${course.id}/checkout`}>
                  <button
                    onClick={() => setPreviewVideoOpen(false)}
                    className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                  >
                    Mua trọn khóa học ({formatPrice(course.price)})
                  </button>
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Auth Modal for guest users */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
