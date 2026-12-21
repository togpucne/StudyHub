import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import {
  Star,
  Users,
  BookOpen,
  CheckCircle2,
  Share2,
  Globe,
  Facebook,
  Github,
  Linkedin,
  Youtube,
  Clock,
  Briefcase,
  Code2,
  MapPin,
  ThumbsUp,
  Play,
  ArrowRight,
  X,
  Loader2,
  Maximize2,
  Camera,
  Plus,
  Trash2,
  MessageSquare,
} from "lucide-react";
import { instructorService, Instructor, InstructorReview } from "@/services/instructor/instructor.service";
import { chatService } from "@/services/chat/chat.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function InstructorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [instructor, setInstructor] = useState<Instructor | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewFilter, setReviewFilter] = useState<number | "all">("all");
  const [showAllCourses, setShowAllCourses] = useState(false);

  // ── Review Form State ──
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newRating, setNewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [newComment, setNewComment] = useState<string>("");
  const [selectedCourseTitle] = useState<string>("");
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);

  // Student course enrollment check (Only enrolled students can review)
  const [enrolledCourses, setEnrolledCourses] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    udemyCourseService.getMyEnrolledCourses().then((courses) => {
      setEnrolledCourses(courses || []);
    }).catch(() => {});
  }, [user]);

  const isEnrolledWithInstructor = useMemo(() => {
    if (!user || !instructor) return false;
    if (!enrolledCourses || enrolledCourses.length === 0) return false;

    const instructorCourseIds = new Set(
      (instructor.courses || []).map((c: any) => String(c.id || c._id || ""))
    );

    const matchedById = enrolledCourses.some((ec: any) => {
      const ecId = String(ec.id || ec._id || "");
      return ecId && instructorCourseIds.has(ecId);
    });
    if (matchedById) return true;

    const instName = (instructor.name || "").trim().toLowerCase();
    const instId = String(instructor.id || (instructor as any)._id || "").toLowerCase();

    return enrolledCourses.some((ec: any) => {
      const tId = String(ec.teacher_id || ec.instructor_id || "").toLowerCase();
      const tName = String(ec.instructor || ec.instructor_name || "").trim().toLowerCase();
      return (tId && tId === instId) || (tName && tName === instName);
    });
  }, [user, instructor, enrolledCourses]);

  // Lightbox preview modal state
  const [previewModalImage, setPreviewModalImage] = useState<string | null>(null);

  useEffect(() => {
    async function loadInstructor() {
      if (!id) return;
      setLoading(true);
      try {
        const data = await instructorService.getInstructorById(id);
        setInstructor(data);
      } catch (err) {
        console.warn("Lỗi nạp thông tin giảng viên:", err);
      } finally {
        setLoading(false);
      }
    }
    loadInstructor();

    // Listen for storage events from other windows/tabs to auto-sync reviews
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key && (e.key.includes("instructor_reviews") || e.key === "studyhub_global_instructor_reviews")) {
        if (id) {
          instructorService.getInstructorById(id).then((updated) => {
            if (updated) setInstructor(updated);
          });
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto p-12 text-center space-y-3">
        <div className="inline-block h-7 w-7 animate-spin rounded-full border-3 border-[#0056D2] border-t-transparent" />
        <p className="text-xs font-semibold text-slate-400">Đang nạp hồ sơ giảng viên...</p>
      </div>
    );
  }

  if (!instructor) {
    return (
      <div className="max-w-[1200px] mx-auto p-12 text-center space-y-4">
        <h2 className="text-base font-bold text-slate-900">Không tìm thấy thông tin giảng viên</h2>
        <button
          onClick={() => navigate("/student/instructors")}
          className="px-4 py-2 bg-[#0056D2] text-white font-bold text-xs rounded-xl hover:bg-blue-700 cursor-pointer"
        >
          Quay lại danh sách giảng viên
        </button>
      </div>
    );
  }

  const totalReviewsCount = instructor ? instructor.reviews.length : 0;
  const totalRatingSum = totalReviewsCount > 0 ? instructor.reviews.reduce((sum, r) => sum + (r.rating || 0), 0) : 0;
  const displayRating = totalReviewsCount > 0 ? Number((totalRatingSum / totalReviewsCount).toFixed(1)) : 0;

  const filteredReviews = instructor.reviews.filter((r) => {
    if (reviewFilter === "all") return true;
    return r.rating === reviewFilter;
  });

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Đã sao chép liên kết trang giảng viên!");
    }
  };

  

  const handleOpenChat = async () => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để nhắn tin với giảng viên!");
      navigate("/login");
      return;
    }
    if (!instructor) return;

    

    try {
      const res = await chatService.openConversation(instructor.id);
      if (res && res.conversationId) {
        toast.success(`Đã mở cuộc trò chuyện với giảng viên ${instructor.name}`);
        navigate(user.role === "teacher" ? "/teacher/chat" : "/student/chat");
      }
    } catch (err: any) {
      toast.error(err.message || "Bạn chưa đăng ký khóa học nào của giảng viên này");
    }
  };


  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImage(true);
    const newUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const url = await cloudinaryService.uploadImage(file);
        newUrls.push(url);
      } catch (err) {
        console.warn("Cloudinary upload fallback to Data URL:", err);
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
        newUrls.push(dataUrl);
      }
    }

    setReviewImages((prev) => [...prev, ...newUrls]);
    setUploadingImage(false);
    e.target.value = "";
  };

  const handleRemoveImage = (index: number) => {
    setReviewImages((prev) => prev.filter((_, i) => i !== index));
  };

  const currentUserId = user?.id || (user as any)?._id;
  const currentUserName = (user?.name || "").toLowerCase().trim();

  const hasAlreadyReviewed = Boolean(
    instructor &&
    instructor.reviews &&
    instructor.reviews.some((r: any) => {
      const rUserId = (r.userId || r._id || "").toString();
      const rUserName = (r.userName || "").toLowerCase().trim();
      return (
        (currentUserId && rUserId && rUserId === currentUserId.toString()) ||
        (currentUserName && rUserName && rUserName === currentUserName)
      );
    })
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) {
      toast.error("Vui lòng nhập nội dung đánh giá của bạn!");
      return;
    }
    if (!instructor) return;

    if (!isEnrolledWithInstructor) {
      toast.warning("Bạn chưa đăng ký khóa học nào của giảng viên này. Chỉ học viên đã đăng ký khóa học mới có thể đánh giá!");
      return;
    }

    if (hasAlreadyReviewed) {
      toast.error("Bạn đã đánh giá giảng viên này rồi! Mỗi học viên chỉ được đánh giá 1 lần.");
      return;
    }

    setIsSubmittingReview(true);

    const defaultCourseTitle =
      instructor.courses && instructor.courses.length > 0
        ? instructor.courses[0].title
        : "Khóa học trực tuyến";

    const courseTitleToSave = selectedCourseTitle || defaultCourseTitle;

    const todayStr = new Date().toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    let newRev: InstructorReview & { instructorId?: string } = {
      id: `rev-${Date.now()}`,
      instructorId: instructor.id,
      userId: user?.id || (user as any)?._id,
      userName: user?.name || "Nguyễn Trọng Phúc",
      userAvatar: user?.avatar || "/account_first.svg",
      courseTitle: courseTitleToSave,
      rating: newRating,
      date: todayStr,
      comment: newComment.trim(),
      helpfulCount: 0,
      images: reviewImages.length > 0 ? [...reviewImages] : undefined,
    };

    // Save to MongoDB database API
    try {
      const dbSaved = await instructorService.createReviewInDb(instructor.id, {
        userName: newRev.userName,
        userAvatar: newRev.userAvatar,
        rating: newRev.rating,
        comment: newRev.comment,
        images: newRev.images,
      });
      if (dbSaved && dbSaved.id) {
        newRev = { ...newRev, ...dbSaved, id: dbSaved.id };
      }
    } catch (e: any) {
      toast.error(e.message || "Bạn đã đánh giá giảng viên này rồi!");
      setIsSubmittingReview(false);
      return;
    }

    // Save to multi-keys and global localStorage for cross-window sync
    const keysToSave = [
      "studyhub_global_instructor_reviews",
      `studyhub_instructor_reviews_${instructor.id}`,
      `studyhub_instructor_reviews_${id}`,
      `studyhub_instructor_reviews_inst-1`,
      `studyhub_instructor_reviews_${instructor.name}`,
    ];

    keysToSave.forEach((k) => {
      if (!k) return;
      try {
        const raw = localStorage.getItem(k);
        let list: any[] = [];
        if (raw) {
          try { list = JSON.parse(raw); } catch { }
        }
        // Deduplicate by rev.id
        const filtered = list.filter((r: any) => r.id !== newRev.id);
        const updated = [newRev, ...filtered];
        localStorage.setItem(k, JSON.stringify(updated));
      } catch (err) {
        console.warn("Error saving instructor review:", err);
      }
    });

    // Update instructor state
    const updatedReviews = [newRev, ...instructor.reviews];
    const totalRatingSum = updatedReviews.reduce((sum, r) => sum + r.rating, 0);
    const newRatingAvg = Number((totalRatingSum / updatedReviews.length).toFixed(1));

    setInstructor({
      ...instructor,
      reviews: updatedReviews,
      rating: newRatingAvg,
      ratingCount: instructor.ratingCount + 1,
    });

    toast.success("Đã gửi đánh giá & lưu vào Database thành công!");

    // Reset form
    setNewComment("");
    setNewRating(5);
    setReviewImages([]);
    setShowReviewForm(false);
    setIsSubmittingReview(false);
  };

  const handleHelpful = (reviewId: string) => {
    if (!instructor) return;
    const updatedReviews = instructor.reviews.map((r) => {
      if (r.id === reviewId) {
        return { ...r, helpfulCount: r.helpfulCount + 1 };
      }
      return r;
    });
    setInstructor({ ...instructor, reviews: updatedReviews });
    toast.success("Cảm ơn phản hồi của bạn!");
  };

  const handleDeleteReview = async (review: InstructorReview) => {
    if (!instructor) return;

    if (!window.confirm("Bạn có chắc chắn muốn xóa đánh giá này và toàn bộ hình ảnh đính kèm trên Cloudinary?")) {
      return;
    }

    try {
      // 1. Delete from MongoDB database
      if (review.id && !review.id.startsWith("rev-")) {
        await instructorService.deleteReviewInDb(review.id);
      }

      // 2. Delete images from Cloudinary if review has attached images
      if (review.images && review.images.length > 0) {
        toast.info("Đang xóa ảnh đính kèm trên Cloudinary...");
        await cloudinaryService.deleteImage(review.images);
      }

      // 3. Remove review from local state
      const updatedReviews = instructor.reviews.filter((r) => r.id !== review.id);

      // 4. Remove review from all localStorage keys
      const keysToUpdate = [
        "studyhub_global_instructor_reviews",
        `studyhub_instructor_reviews_${instructor.id}`,
        `studyhub_instructor_reviews_${id}`,
        `studyhub_instructor_reviews_inst-1`,
        `studyhub_instructor_reviews_${instructor.name}`,
      ];

      keysToUpdate.forEach((k) => {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((r: any) => r.id !== review.id);
              localStorage.setItem(k, JSON.stringify(filtered));
            }
          }
        } catch { }
      });

      // 5. Update instructor state
      setInstructor({ ...instructor, reviews: updatedReviews });
      toast.success("Đã xóa đánh giá khỏi Database và Cloudinary thành công!");
    } catch (err) {
      console.error("Lỗi xóa đánh giá:", err);
      toast.error("Không thể xóa đánh giá!");
    }
  };

  return (
    <div className="space-y-6 font-sans text-slate-900">
      {/* ── Header ── */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Giảng viên trên StudyHub
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Xem hồ sơ, đánh giá và các khóa học đã tạo trước khi quyết định đăng ký.
        </p>
      </div>

      {/* ── Instructor Header Banner ── */}
      <div className="bg-white rounded-[7px] p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center sm:items-start md:items-center gap-4 text-center sm:text-left">
            {/* Avatar image */}
            <div className="relative shrink-0">
              {instructor.avatar ? (
                <img
                  src={instructor.avatar}
                  alt={instructor.name}
                  className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover border-2 border-slate-100 shadow-xs"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                    const fb = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                    if (fb) fb.style.display = "flex";
                  }}
                />
              ) : null}
              <div
                className={`h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-2xl flex items-center justify-center border-2 border-slate-100 shadow-xs ${instructor.avatar ? "hidden" : "flex"
                  }`}
              >
                {instructor.name ? instructor.name.charAt(0).toUpperCase() : "G"}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  {instructor.name}
                </h1>
                {instructor.verified && (
                  <CheckCircle2 className="h-4 w-4 text-[#0056D2] fill-blue-50 shrink-0" />
                )}
               
              </div>

              {/* Chuyên ngành học & Học vị dưới tên */}
              <div className="space-y-1 text-xs font-semibold text-slate-700 pt-0.5">
                <p className="flex items-center gap-1.5 text-slate-600">
                  <span className="text-slate-400">Chuyên ngành:</span>
                  <strong className="font-extrabold text-slate-900">
                    {instructor.major || (instructor.title !== "Giảng viên" ? instructor.title : "") || "Chưa cập nhật"}
                  </strong>
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <span className="text-slate-400">Học vị:</span>
                    <strong className="font-extrabold text-slate-900">
                      {instructor.degree || (instructor.title && instructor.title !== "Giảng viên" && !instructor.title.startsWith("Giảng viên -") ? instructor.title : "") || "Chưa cập nhật"}
                    </strong>
                  </p>

                  {/* Social Icons Inline */}
                  <div className="flex items-center gap-1.5 ml-1">
                    {instructor.socials?.website && (
                      <a
                        href={instructor.socials.website}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-[7px] bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#0056D2] transition inline-flex items-center"
                        title={instructor.socials.website}
                      >
                        <Globe className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {instructor.socials?.facebook && (
                      <a
                        href={instructor.socials.facebook}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-[7px] bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition inline-flex items-center"
                      >
                        <Facebook className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {instructor.socials?.github && (
                      <a
                        href={instructor.socials.github}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-[7px] bg-slate-100 text-slate-600 hover:bg-slate-900 hover:text-white transition inline-flex items-center"
                      >
                        <Github className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {instructor.socials?.linkedin && (
                      <a
                        href={instructor.socials.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-[7px] bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700 transition inline-flex items-center"
                      >
                        <Linkedin className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {instructor.socials?.youtube && (
                      <a
                        href={instructor.socials.youtube}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-[7px] bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition inline-flex items-center"
                      >
                        <Youtube className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-center">
            <button
              onClick={handleOpenChat}
              className="px-3.5 py-2 rounded-[7px] border border-blue-200 bg-blue-50 text-[#0056D2] font-bold text-xs hover:bg-[#0056D2] hover:text-white transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <MessageSquare className="h-4 w-4" /> Nhắn tin
            </button>

            <button
              onClick={handleShare}
              className="px-3.5 py-2 rounded-[7px] border border-slate-200 bg-white text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Share2 className="h-4 w-4" /> Chia sẻ
            </button>

            
          </div>
        </div>

        {/* Header Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3.5 border-t border-slate-100">
          <div className="bg-slate-50/70 p-3 rounded-[7px] border border-slate-200/60 text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1 text-amber-500 font-black text-base">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span>{totalReviewsCount > 0 ? displayRating.toFixed(1) : "Chưa có"}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              {totalReviewsCount > 0
                ? `Instructor Rating (${totalReviewsCount.toLocaleString("vi-VN")})`
                : "Chưa có đánh giá"}
            </p>
          </div>

          <div className="bg-slate-50/70 p-3 rounded-[7px] border border-slate-200/60 text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1 text-[#0056D2] font-black text-base">
              <Users className="h-4 w-4 text-[#0056D2]" />
              <span>
                {instructor.studentsCount >= 1000
                  ? `${(instructor.studentsCount / 1000).toFixed(1)}K`
                  : instructor.studentsCount.toLocaleString("vi-VN")}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Học viên đã học</p>
          </div>

          <div className="bg-slate-50/70 p-3 rounded-[7px] border border-slate-200/60 text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1 text-emerald-600 font-black text-base">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <span>{instructor.coursesCount}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Khóa học đã tạo</p>
          </div>

          <div className="bg-slate-50/70 p-3 rounded-[7px] border border-slate-200/60 text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1 text-purple-600 font-black text-base">
              <Clock className="h-4 w-4 text-purple-600" />
              <span>{instructor.totalHours}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Nội dung Giảng dạy</p>
          </div>
        </div>
      </div>

      {/* ── 1. Full Width Bio Section ── */}
      <div className="bg-white rounded-[7px] p-5 border border-slate-200 shadow-2xs space-y-3">
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
          Giới thiệu về giảng viên
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed font-medium">
          {instructor.fullBio || instructor.bio || "Chưa có thông tin giới thiệu."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200/60 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Briefcase className="h-4 w-4 text-[#0056D2]" /> Kinh nghiệm
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {instructor.experience || "Chưa cập nhật"}
            </p>
          </div>

          <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200/60 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Code2 className="h-4 w-4 text-[#0056D2]" /> Chuyên môn
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {(() => {
                const s = instructor.specialties;
                if (!s || (Array.isArray(s) && s.length === 0)) {
                  return "Chưa cập nhật";
                }
                return Array.isArray(s) ? s.join(", ") : s;
              })()}
            </p>
          </div>

          <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200/60 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MapPin className="h-4 w-4 text-[#0056D2]" /> Địa điểm
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {instructor.location || "Chưa cập nhật"}
            </p>
          </div>
        </div>
      </div>
      {/* ── 2. Full Width Courses Section ── */}
      {(() => {
        const allCourses = instructor.courses || [];
        const displayedCourses = showAllCourses ? allCourses : allCourses.slice(0, 8);

        return (
          <div className="bg-white rounded-[7px] p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Các khóa học của giảng viên này
              </h3>
              <span className="px-2.5 py-0.5 rounded-[7px] bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold">
                {allCourses.length} khóa học
              </span>
            </div>

            {allCourses.length === 0 ? (
              <div className="bg-slate-50/70 p-8 rounded-[7px] border border-slate-200/70 text-center text-xs text-slate-400 font-medium">
                Giảng viên này chưa tạo khóa học nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {displayedCourses.map((c: any) => (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/student/courses/${c.id}/detail`)}
                    className="bg-white rounded-[7px] border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-blue-300 transition-all cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="space-y-2.5 p-3">
                      <div className="relative aspect-[16/10] rounded-[7px] overflow-hidden bg-slate-100">
                        {c.thumbnail ? (
                          <img
                            src={c.thumbnail}
                            alt={c.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-tr from-blue-600 to-indigo-700 flex items-center justify-center text-white">
                            <Play className="h-6 w-6" />
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[7px] bg-slate-900/80 text-white text-[10px] font-bold">
                          {c.level || "Cơ bản"}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#0056D2] transition-colors min-h-[32px]">
                        {c.title}
                      </h4>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        {c.ratingCount && c.ratingCount > 0 ? (
                          <>
                            <div className="flex items-center gap-0.5 text-amber-400 font-bold">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>{c.rating ? c.rating.toFixed(1) : "0.0"}</span>
                            </div>
                            <span>({c.ratingCount.toLocaleString("vi-VN")})</span>
                          </>
                        ) : (
                          <div className="flex items-center gap-0.5 text-slate-400">
                            <Star className="h-3 w-3 text-slate-300 fill-slate-100" />
                            <span>Chưa có đánh giá</span>
                          </div>
                        )}
                        <span className="text-slate-300">•</span>
                        <span>{(c.studentsCount ?? 0).toLocaleString("vi-VN")} học viên</span>
                      </div>
                    </div>

                    <div className="p-3 pt-0 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                      <span className="text-[#0056D2]">
                        {c.price ? `${c.price.toLocaleString("vi-VN")}đ` : "Miễn phí"}
                      </span>
                      <span className="text-slate-400 group-hover:text-[#0056D2] flex items-center gap-0.5 text-[11px]">
                        Chi tiết <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {allCourses.length > 8 && (
              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  onClick={() => setShowAllCourses((prev) => !prev)}
                  className="px-5 py-2 rounded-[7px] border border-blue-200 bg-blue-50 text-[#0056D2] text-xs font-extrabold hover:bg-[#0056D2] hover:text-white transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                >
                  {showAllCourses ? (
                    "Thu gọn danh sách"
                  ) : (
                    <>
                      Khám phá thêm ({allCourses.length - 8} khóa học) <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        );
      })()}



      {/* ── 3. Full Width Instructor Rating & Reviews Section ── */}
      <div className="bg-white rounded-[7px] p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-6">
        {/* Header line with Title, Subtitle and "Viết đánh giá" button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              Đánh giá giảng viên
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Tất cả nhận xét và đánh giá từ học viên đối với giảng viên <strong className="text-slate-700">{instructor.name}</strong>.
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0 self-start sm:self-auto">
            <button
              onClick={() => {
                if (!user) {
                  toast.error("Vui lòng đăng nhập để đánh giá giảng viên!");
                  return;
                }
                if (!isEnrolledWithInstructor) {
                  toast.warning("Bạn chưa đăng ký khóa học nào của giảng viên này. Chỉ học viên đã đăng ký khóa học mới có thể đánh giá!");
                  return;
                }
                if (hasAlreadyReviewed) {
                  toast.warning("Bạn đã đánh giá giảng viên này rồi! Mỗi học viên chỉ được đánh giá 1 lần.");
                  return;
                }
                setShowReviewForm(true);
              }}
              className={`px-4 py-2 rounded-[7px] text-xs font-bold transition flex items-center gap-2 shadow-2xs ${
                hasAlreadyReviewed
                  ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                  : !isEnrolledWithInstructor
                  ? "bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200 cursor-pointer"
                  : "bg-[#0056D2] text-white hover:bg-blue-700 cursor-pointer"
              }`}
            >
              {hasAlreadyReviewed ? "Đã gửi đánh giá" : "Viết đánh giá"}
            </button>
            {!isEnrolledWithInstructor && user && (
              <span className="text-[10px] text-slate-400 font-medium">
                * Cần đăng ký khóa học của giảng viên để đánh giá
              </span>
            )}
          </div>
        </div>

        {(() => {
          return (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-slate-50/60 p-4 sm:p-5 rounded-xl border border-slate-200/70">
              {/* Big Score */}
              <div className="md:col-span-4 flex flex-col items-center justify-center text-center space-y-1.5 md:border-r md:border-slate-200/80 pr-0 md:pr-4">
                <span className="text-5xl font-black text-slate-900 tracking-tight">
                  {totalReviewsCount > 0 ? displayRating.toFixed(1) : "0.0"}
                </span>
                <div className="flex text-amber-400 gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${totalReviewsCount > 0 && i < Math.round(displayRating)
                        ? "fill-amber-400 text-amber-400"
                        : "fill-slate-200 text-slate-200"
                        }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  {totalReviewsCount > 0
                    ? `(${totalReviewsCount.toLocaleString("vi-VN")} đánh giá)`
                    : "(Chưa có đánh giá)"}
                </p>
              </div>

              {/* Star Percentages Bars */}
              <div className="md:col-span-8 space-y-1.5">
                {[5, 4, 3, 2, 1].map((s) => {
                  const count = instructor.reviews.filter((r) => r.rating === s).length;
                  const pct = totalReviewsCount > 0 ? Math.round((count / totalReviewsCount) * 100) : 0;

                  return (
                    <div key={s} className="flex items-center gap-3 text-xs">
                      <span className="w-10 font-bold text-slate-600 shrink-0 text-right">{s} sao</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-[#0056D2] rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 font-semibold text-slate-400 text-right shrink-0">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Rating Filter Buttons Row */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          {(["all", 5, 4, 3, 2, 1] as const).map((r) => (
            <button
              key={r.toString()}
              onClick={() => setReviewFilter(r)}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-bold cursor-pointer transition ${reviewFilter === r
                ? "bg-[#0056D2] text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200/60"
                }`}
            >
              {r === "all" ? "Tất cả" : `${r} sao`}
            </button>
          ))}
        </div>

        {/* Review Cards List */}
        <div className="space-y-3 pt-2">
          {filteredReviews.length === 0 ? (
            <div className="bg-slate-50/70 p-8 rounded-xl border border-slate-200/70 text-center text-xs text-slate-400 font-medium">
              Chưa có đánh giá nào cho mức lọc này.
            </div>
          ) : (
            filteredReviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-white space-y-3 hover:border-slate-300 transition shadow-2xs"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {rev.userAvatar ? (
                      <img
                        src={rev.userAvatar}
                        alt={rev.userName}
                        className="h-10 w-10 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                          const fb = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                          if (fb) fb.style.display = "flex";
                        }}
                      />
                    ) : null}
                    <div
                      className={`h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 ${rev.userAvatar ? "hidden" : "flex"
                        }`}
                    >
                      {rev.userName ? rev.userName.charAt(0).toUpperCase() : "H"}
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">{rev.userName}</h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${i < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "fill-slate-200 text-slate-200"
                            }`}
                        />
                      ))}
                    </div>
                    {(rev.userName === user?.name || rev.userId === user?.id || !user) && (
                      <button
                        onClick={() => handleDeleteReview(rev)}
                        title="Xóa đánh giá này"
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md p-1 transition cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                  {rev.comment}
                </p>

                {/* Review Attached Images Gallery */}
                {rev.images && rev.images.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {rev.images.map((imgUrl, imgIdx) => (
                      <div
                        key={imgIdx}
                        onClick={() => setPreviewModalImage(imgUrl)}
                        className="relative group h-20 w-20 sm:h-24 sm:w-24 rounded-lg overflow-hidden border border-slate-200 cursor-pointer bg-slate-100 shrink-0 shadow-2xs"
                      >
                        <img
                          src={imgUrl}
                          alt={`Ảnh đánh giá ${imgIdx + 1}`}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Maximize2 className="h-4 w-4" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                  <span>{rev.date}</span>
                  <button
                    onClick={() => handleHelpful(rev.id)}
                    className="flex items-center gap-1.5 text-slate-500 hover:text-[#0056D2] transition cursor-pointer bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" /> Hữu ích ({rev.helpfulCount})
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Modal Dialog: Viết đánh giá giảng viên ── */}
      {showReviewForm && createPortal(
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onClick={() => setShowReviewForm(false)}>
          <div
            className="bg-white w-full max-w-[540px] rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 my-auto max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Đánh giá giảng viên</h3>
              <button
                onClick={() => setShowReviewForm(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Instructor Info Card */}
            <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl flex items-center gap-3">
              {instructor.avatar ? (
                <img
                  src={instructor.avatar}
                  alt={instructor.name}
                  className="h-11 w-11 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-11 w-11 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                  {instructor.name ? instructor.name.charAt(0).toUpperCase() : "G"}
                </div>
              )}
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">{instructor.name}</h4>
                <p className="text-[11px] text-slate-500 font-medium">Giảng viên StudyHub</p>
              </div>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              {/* Step 1: Star Rating */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 block">
                  1. Bạn đánh giá giảng viên như thế nào?
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const isFilled = starVal <= (hoverRating || newRating);
                      return (
                        <button
                          type="button"
                          key={starVal}
                          onMouseEnter={() => setHoverRating(starVal)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setNewRating(starVal)}
                          className="p-1 text-amber-400 hover:scale-115 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`h-7 w-7 ${isFilled
                              ? "fill-amber-400 text-amber-400"
                              : "fill-slate-200 text-slate-300"
                              }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-bold text-slate-700">
                    {newRating === 5 && "Rất tuyệt vời"}
                    {newRating === 4 && "Hài lòng"}
                    {newRating === 3 && "Bình thường"}
                    {newRating === 2 && "Tạm được"}
                    {newRating === 1 && "Cần cải thiện"}
                  </span>
                </div>
              </div>

              {/* Step 2: Comment Textarea */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  2. Nhận xét của bạn
                </label>
                <div className="relative">
                  <textarea
                    rows={4}
                    maxLength={500}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Giảng viên giảng rất dễ hiểu, nhiệt tình và hỗ trợ học viên tốt. Nội dung khóa học được trình bày rõ ràng, có nhiều ví dụ thực tế giúp mình nắm vững kiến thức hơn."
                    className="w-full text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-[#0056D2] outline-none placeholder:text-slate-400 leading-relaxed"
                  />
                  <div className="text-right text-[10px] text-slate-400 font-semibold pt-1">
                    {newComment.length}/500
                  </div>
                </div>
              </div>

              {/* Step 3: Image Attachments */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 block">
                  3. Hình ảnh <span className="text-slate-400 font-normal">(không bắt buộc)</span>
                </label>

                {/* Upload Trigger Box */}
                <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50/60 hover:bg-blue-50/30 rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1.5">
                  <div className="h-9 w-9 rounded-full bg-[#0056D2] text-white flex items-center justify-center shadow-xs">
                    <Camera className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800">Thêm hình ảnh</span>
                  <span className="text-[10px] text-slate-400 font-medium">Tối đa 5 ảnh</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={reviewImages.length >= 5}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>

                {uploadingImage && (
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#0056D2] bg-blue-50 p-2.5 rounded-xl">
                    <Loader2 className="h-4 w-4 animate-spin" /> Đang tải ảnh lên...
                  </div>
                )}

                {/* Thumbnails preview strip */}
                {reviewImages.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {reviewImages.map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-xl border border-slate-300 overflow-hidden group bg-slate-100 shrink-0 shadow-2xs"
                      >
                        <img src={imgUrl} alt={`Ảnh ${idx + 1}`} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-1 right-1 h-5 w-5 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition cursor-pointer flex items-center justify-center"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {reviewImages.length < 5 && (
                      <label className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-400 bg-slate-50 flex items-center justify-center cursor-pointer text-slate-400 hover:text-[#0056D2] transition shrink-0">
                        <Plus className="h-6 w-6" />
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-5 py-2 rounded-xl bg-[#0056D2] text-white text-xs font-bold hover:bg-blue-700 transition cursor-pointer flex items-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {isSubmittingReview ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  Gửi đánh giá
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── Image Lightbox Modal ── */}
      {previewModalImage && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setPreviewModalImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setPreviewModalImage(null)}
              className="absolute -top-10 right-0 text-white hover:text-slate-300 p-2 cursor-pointer font-bold flex items-center gap-1 text-xs"
            >
              <X className="h-5 w-5" /> Đóng
            </button>
            <img
              src={previewModalImage}
              alt="Hình ảnh chi tiết đánh giá"
              className="max-h-[85vh] max-w-full rounded-[7px] object-contain shadow-2xl"
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
