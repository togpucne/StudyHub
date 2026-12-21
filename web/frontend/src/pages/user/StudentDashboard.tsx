import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Star,
  Layers,
  Compass,
  Award,
  CheckCircle2,
  ShieldCheck,
  Code,
  Globe,
  Cpu,
  Database,
  Layout,
  Shield,
  Terminal,
  Smartphone,
  BarChart3,
  Cloud,
  Palette,
  Wrench,
  BookOpen,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { fieldService, FieldData } from "@/services/course/field.service";
import { instructorService, Instructor } from "@/services/instructor/instructor.service";
import type { UdemyCourse } from "@/types";
import { roadmapService } from "@/services/roadmap.service";
import type { Roadmap } from "@/types/roadmap.types";

import OnboardingSurveyModal from "@/components/modals/OnboardingSurveyModal";

const ICON_MAP: Record<string, LucideIcon> = {
  Code,
  Globe,
  Cpu,
  Database,
  Layout,
  Shield,
  Terminal,
  Smartphone,
  Layers,
  BarChart3,
  Cloud,
  Palette,
  Wrench,
  Sparkles,
  Award,
  BookOpen,
};

function renderFieldIcon(iconName?: string) {
  const IconComp = (iconName && ICON_MAP[iconName]) || Layers;
  return <IconComp className="h-5 w-5" />;
}

// ── Partner logos ─────────────────────────────────────────────────────────────
const PARTNER_LOGOS = [
  { name: "Volkswagen", src: "https://cms-images.udemycdn.com/96883mtakkm8/3E0eIh3tWHNWADiHNBmW4j/3444d1a4d029f283aa7d10ccf982421e/volkswagen_logo.svg" },
  { name: "Samsung",    src: "https://cms-images.udemycdn.com/96883mtakkm8/2pNyDO0KV1eHXk51HtaAAz/090fac96127d62e784df31e93735f76a/samsung_logo.svg" },
  { name: "Cisco",      src: "https://cms-images.udemycdn.com/96883mtakkm8/3YzfvEjCAUi3bKHLW2h1h8/ec478fa1ed75f6090a7ecc9a083d80af/cisco_logo.svg" },
  { name: "Vimeo",      src: "https://cms-images.udemycdn.com/96883mtakkm8/23XnhdqwGCYUhfgIJzj3PM/77259d1ac2a7d771c4444e032ee40d9e/vimeo_logo_resized-2.svg" },
  { name: "P&G",        src: "https://cms-images.udemycdn.com/96883mtakkm8/1UUVZtTGuvw23MwEnDPUr3/2683579ac045486a0aff67ce8a5eb240/procter_gamble_logo.svg" },
  { name: "HP Enterprise", src: "https://cms-images.udemycdn.com/96883mtakkm8/1GoAicYDYxxRPGnCpg93gi/a8b6190cc1a24e21d6226200ca488eb8/hewlett_packard_enterprise_logo.svg" },
  { name: "Citi",       src: "https://cms-images.udemycdn.com/96883mtakkm8/2tQm6aYrWQzlKBQ95W00G/c7aaf002814c2cde71d411926eceaefa/citi_logo.svg" },
  { name: "Ericsson",   src: "https://cms-images.udemycdn.com/96883mtakkm8/7guDRVYa2DZD0wD1SyxREP/b704dfe6b0ffb3b26253ec36b4aab505/ericsson_logo.svg" },
];

// ── Certificate Track Themes (Pure UI/CSS credential card styling) ────────────
const CERT_TRACK_THEMES = [
  {
    tag: ".NET & Enterprise",
    badgeBg: "bg-blue-500/10 text-blue-300 border-blue-500/25",
    iconBg: "bg-blue-500/15",
    iconBorder: "border-blue-400/30",
    iconText: "text-blue-400",
    borderHover: "hover:border-blue-500/40",
    glow: "from-blue-500/15 via-transparent to-transparent",
  },
  {
    tag: "Khoa học Dữ liệu",
    badgeBg: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
    iconBg: "bg-emerald-500/15",
    iconBorder: "border-emerald-400/30",
    iconText: "text-emerald-400",
    borderHover: "hover:border-emerald-500/40",
    glow: "from-emerald-500/15 via-transparent to-transparent",
  },
  {
    tag: "Fullstack Web",
    badgeBg: "bg-amber-500/10 text-amber-300 border-amber-500/25",
    iconBg: "bg-amber-500/15",
    iconBorder: "border-amber-400/30",
    iconText: "text-amber-400",
    borderHover: "hover:border-amber-500/40",
    glow: "from-amber-500/15 via-transparent to-transparent",
  },
  {
    tag: "Frontend Dev",
    badgeBg: "bg-sky-500/10 text-sky-300 border-sky-500/25",
    iconBg: "bg-sky-500/15",
    iconBorder: "border-sky-400/30",
    iconText: "text-sky-400",
    borderHover: "hover:border-sky-500/40",
    glow: "from-sky-500/15 via-transparent to-transparent",
  },
  {
    tag: "Backend & Systems",
    badgeBg: "bg-purple-500/10 text-purple-300 border-purple-500/25",
    iconBg: "bg-purple-500/15",
    iconBorder: "border-purple-400/30",
    iconText: "text-purple-400",
    borderHover: "hover:border-purple-500/40",
    glow: "from-purple-500/15 via-transparent to-transparent",
  },
];

// ── Cert Roadmap fallback cards ────────────────────────────────────────────────
const DEFAULT_CERT_ROADMAPS = [
  {
    id: "6ab39701c1e75ddd431fbe15",
    title: ".NET Web Developer",
    targetRole: ".NET Web Developer",
    steps: [{}, {}, {}],
    certificateId: "6ab9493e38732ca7fa2608da",
    template_id: "theme-mono",
  },
  {
    id: "6ad24c2aac72288dcf6e0ea3",
    title: "Chuyên viên Phân tích Dữ liệu (Data Analyst)",
    targetRole: "Data Analyst",
    steps: [{}, {}, {}, {}],
    certificateId: "6ab9493e38732ca7fa2608d8",
    template_id: "theme-modern",
  },
  {
    id: "6ab396c2c1e75ddd431fbdea",
    title: "Fullstack JavaScript Developer",
    targetRole: "Fullstack Web Developer",
    steps: [{}, {}, {}],
    certificateId: "6ab9493e38732ca7fa2608d8",
    template_id: "theme-modern",
  },
  {
    id: "6ab396a5c1e75ddd431fbdc9",
    title: "Frontend Web Developer",
    targetRole: "Frontend Developer",
    steps: [{}, {}, {}],
    certificateId: "6ab9493e38732ca7fa2608d9",
    template_id: "theme-premium",
  },
  {
    id: "6ab396e3c1e75ddd431fbdfe",
    title: "PHP Web Developer",
    targetRole: "PHP Web Developer",
    steps: [{}, {}, {}],
    certificateId: "6ab9493e38732ca7fa2608d7",
    template_id: "theme-classic",
  },
];

// ── Helper ──────────────────────────────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Chào buổi sáng";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

// ── Banner Carousel Slides ──────────────────────────────────────────────────
const BANNER_SLIDES = [
  {
    id: "banner-1",
    image: "/banner.png",
    title: "Học tập không giới hạn cùng STUDYHUB",
    subtitle: "Khám phá hàng trăm khóa học thực chiến từ Lập trình, Trí tuệ nhân tạo (AI) đến Thiết kế & Kinh doanh cùng chuyên gia.",
    badge: "NỀN TẢNG HỌC TẬP 2026",
    primaryButtonText: "Khám phá khóa học",
    primaryButtonLink: "/student/courses",
    secondaryButtonText: "Khóa học của tôi",
    secondaryButtonLink: "/student/my-courses",
  },
  {
    id: "banner-2",
    image: "/banner1.jpg",
    title: "Luyện thi trắc nghiệm & Thẻ ghi AI",
    subtitle: "Tăng tốc hiệu quả ghi nhớ và làm chủ mọi kỳ thi với hệ thống ngân hàng đề thi chuẩn hóa kết hợp AI thông minh.",
    badge: "TÍNH NĂNG ĐỘT PHÁ",
    primaryButtonText: "Luyện thi trắc nghiệm",
    primaryButtonLink: "/student/quizzes",
    secondaryButtonText: "Bộ thẻ ghi",
    secondaryButtonLink: "/student/flashcards",
  },
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [exploreCourses, setExploreCourses] = useState<UdemyCourse[]>([]);
  const [studyFields, setStudyFields] = useState<FieldData[]>([]);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);

  const [, setLoading] = useState(true);

  // Banner carousel state
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isSurveyModalOpen, setIsSurveyModalOpen] = useState(false);

  // Course pagination state (8 per page: 2 rows of 4)
  const COURSES_PER_PAGE = 8;
  const [coursePageIndex, setCoursePageIndex] = useState(0);

  // Field carousel pagination state (6 per page: 1 single row)
  const FIELDS_PER_PAGE = 6;
  const [fieldPageIndex, setFieldPageIndex] = useState(0);

  const [featuredInstructors, setFeaturedInstructors] = useState<Instructor[]>([]);

  // Active User Survey State
  const [userSurvey, setUserSurvey] = useState<{
    selectedRoadmap?: string;
    goal?: string;
    weekly_time?: string;
    interests?: string[];
  } | null>(null);

  useEffect(() => {
    try {
      const userId = user?.id || (user as any)?._id;
      let foundSurvey = null;

      if (userId) {
        const raw = localStorage.getItem(`user_onboarding_survey_${userId}`);
        if (raw) {
          foundSurvey = JSON.parse(raw);
        }
      }

      if (!foundSurvey && (user as any)?.onboarding_survey && Object.keys((user as any).onboarding_survey).length > 0) {
        foundSurvey = (user as any).onboarding_survey;
      }

      setUserSurvey(foundSurvey);
    } catch {
      setUserSurvey(null);
    }
  }, [user, isSurveyModalOpen]);

  useEffect(() => {
    async function loadInstructors() {
      try {
        const list = await instructorService.getInstructors();
        setFeaturedInstructors(list.slice(0, 3));
      } catch (err) {
        console.warn("Lỗi nạp danh sách giảng viên nổi bật từ DB:", err);
      }
    }
    loadInstructors();
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const explore = await udemyCourseService.getExploreCourses();
        setExploreCourses(explore);
      } catch (err) {
        console.warn("Error loading student dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    async function loadFields() {
      try {
        const fields = await fieldService.getFields();
        setStudyFields(fields);
      } catch (err) {
        console.warn("Error loading fields from DB:", err);
      }
    }
    loadFields();
  }, []);

  useEffect(() => {
    async function loadRoadmaps() {
      try {
        const rms = await roadmapService.getRoadmapsAsync();
        if (rms && rms.length > 0) {
          setRoadmaps(rms);
        }
      } catch (err) {
        console.warn("Error loading roadmaps in StudentDashboard:", err);
      }
    }
    loadRoadmaps();
  }, []);


  // Auto slide carousel
  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % BANNER_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isHovered]);

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + BANNER_SLIDES.length) % BANNER_SLIDES.length);
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % BANNER_SLIDES.length);
  };

  return (
    <div className="space-y-10 pb-16 font-sans">

      {/* ── Greeting ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">{getGreeting()},</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5 tracking-tight">
            {user?.name || "Nguyễn Văn A"} 👋
          </h1>
        </div>
        <p className="text-xs text-slate-500">
          Chúc bạn có một buổi học tập hiệu quả và tràn đầy cảm hứng!
        </p>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          HERO BANNER CAROUSEL
         ══════════════════════════════════════════════════════════════════ */}
      <div
        className="relative w-full rounded-[7px] overflow-hidden shadow-lg border border-slate-200/80 bg-slate-950 group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Slides Track */}
        <div className="relative aspect-[21/9] sm:aspect-[24/9] md:aspect-[3/1] min-h-[220px] max-h-[360px] w-full overflow-hidden">
          {BANNER_SLIDES.map((slide, index) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                index === currentSlide ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              {/* Image */}
              <img
                src={slide.image}
                alt={slide.title}
                className="w-full h-full object-cover object-center"
              />
              {/* Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-transparent flex items-center">
                <div className="px-6 sm:px-10 lg:px-12 py-6 max-w-2xl space-y-3">
                  <span className="inline-block px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-extrabold uppercase tracking-widest border border-blue-400/30">
                    {slide.badge}
                  </span>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white leading-tight tracking-tight drop-shadow">
                    {slide.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 max-w-xl leading-relaxed">
                    {slide.subtitle}
                  </p>
                  <div className="pt-2 flex items-center gap-3">
                    <Link to={slide.primaryButtonLink}>
                      <button className="px-4 sm:px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" />
                        {slide.primaryButtonText}
                      </button>
                    </Link>
                    <Link to={slide.secondaryButtonLink}>
                      <button className="px-4 py-2.5 rounded-[7px] bg-white/15 hover:bg-white/25 text-white backdrop-blur-sm text-xs font-bold transition-all border border-white/20 cursor-pointer">
                        {slide.secondaryButtonText}
                      </button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Carousel Navigation Arrows */}
        <button
          onClick={handlePrevSlide}
          aria-label="Previous Slide"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-xs flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer border border-white/20"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={handleNextSlide}
          aria-label="Next Slide"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-xs flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer border border-white/20"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Carousel Dots Indicator */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
          {BANNER_SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentSlide(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                i === currentSlide ? "w-6 bg-[#0056D2]" : "w-2 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          LĨNH VỰC NỔI BẬT (QUICK CATEGORY TAGS CAROUSEL SLIDER)
         ══════════════════════════════════════════════════════════════════ */}
      <section className="space-y-4 font-sans">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#0056D2]" />
            <h2 className="text-base font-bold text-slate-900">Lĩnh vực đào tạo phổ biến</h2>
          </div>
          <div className="flex items-center gap-4">
            {Math.ceil(studyFields.length / FIELDS_PER_PAGE) > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  {fieldPageIndex + 1} / {Math.ceil(studyFields.length / FIELDS_PER_PAGE)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFieldPageIndex((prev) => Math.max(0, prev - 1))}
                    disabled={fieldPageIndex === 0}
                    title="Trang trước"
                    className="h-7 w-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFieldPageIndex((prev) =>
                        Math.min(Math.ceil(studyFields.length / FIELDS_PER_PAGE) - 1, prev + 1)
                      )
                    }
                    disabled={
                      fieldPageIndex >= Math.ceil(studyFields.length / FIELDS_PER_PAGE) - 1
                    }
                    title="Trang sau"
                    className="h-7 w-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            <Link
              to="/student/courses"
              className="text-xs font-bold text-[#0056D2] hover:underline flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Fields Grid / Cards */}
        {studyFields.length > 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 transition-all duration-300">
              {studyFields
                .slice(fieldPageIndex * FIELDS_PER_PAGE, (fieldPageIndex + 1) * FIELDS_PER_PAGE)
                .map((field) => (
                  <Link
                    key={field._id || field.slug || field.name}
                    to={`/student/courses?category=${encodeURIComponent(field.name)}`}
                    className="w-full bg-white hover:bg-blue-50/50 border border-slate-200/80 hover:border-blue-300 rounded-[7px] p-3.5 flex flex-col items-center justify-center text-center transition-all duration-200 shadow-xs hover:shadow-sm group"
                  >
                    <div className="h-10 w-10 rounded-[7px] bg-blue-50 text-[#0056D2] group-hover:bg-[#0056D2] group-hover:text-white flex items-center justify-center transition-colors mb-2">
                      {renderFieldIcon(field.icon)}
                    </div>
                    <span className="text-xs font-bold text-slate-800 group-hover:text-[#0056D2] transition-colors line-clamp-1">
                      {field.name}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      {field.courseCount != null
                        ? `${field.courseCount} khóa học`
                        : field.description || "Lĩnh vực"}
                    </span>
                  </Link>
                ))}
            </div>

            {/* Carousel Dots Indicator ([ ━━  •  • ]) */}
            {Math.ceil(studyFields.length / FIELDS_PER_PAGE) > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-1">
                {Array.from({ length: Math.ceil(studyFields.length / FIELDS_PER_PAGE) }).map(
                  (_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setFieldPageIndex(i)}
                      aria-label={`Trang lĩnh vực ${i + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        i === fieldPageIndex
                          ? "w-6 bg-[#0056D2]"
                          : "w-2 bg-slate-200 hover:bg-slate-300"
                      }`}
                    />
                  )
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full rounded-[7px] bg-white border border-slate-200/80 p-6 text-slate-500 text-sm text-center">
            Đang tải lĩnh vực... hoặc không có lĩnh vực nào trong cơ sở dữ liệu.
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          BANNER KHÁM PHÁ LỘ TRÌNH CÁ NHÂN HÓA (BANNER 2)
         ══════════════════════════════════════════════════════════════════ */}
      <section className="bg-gradient-to-r from-blue-50/90 via-sky-50/50 to-slate-50 border border-blue-100/80 rounded-[7px] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 overflow-hidden relative shadow-2xs">
        <div className="space-y-3 text-center sm:text-left z-10 max-w-xl">
          {userSurvey ? (
            <>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-[#0056D2] text-[11px] font-bold">
                🎯 Lộ trình đã kích hoạt
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight tracking-tight">
                {userSurvey.selectedRoadmap || userSurvey.interests?.[0] || "Lộ trình Data Analyst"}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
                Mục tiêu: <strong className="text-slate-700">{userSurvey.goal || "Tìm việc trong ngành IT"}</strong> • Thời gian: <strong className="text-slate-700">{userSurvey.weekly_time || "3 - 5 giờ / tuần"}</strong>
              </p>
            </>
          ) : (
            <>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight tracking-tight">
                Bạn chưa có lộ trình học tập cá nhân hóa
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
                Trả lời 6 câu hỏi ngắn để StudyHub gợi ý lộ trình IT phù hợp với mục tiêu và sở thích của bạn.
              </p>
            </>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsSurveyModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm transition-all shadow-xs group cursor-pointer"
            >
              <span>{userSurvey ? "Khảo sát / Đổi lộ trình ngay" : "Khám phá lộ trình ngay"}</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        <div className="shrink-0 relative z-10 flex items-center justify-center">
          <img
            src="/banner2.png"
            alt="Khám phá lộ trình học tập cá nhân hóa"
            className="h-44 sm:h-52 md:h-60 object-contain drop-shadow-sm transition-transform duration-300 hover:scale-105"
          />
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          KHÓA HỌC ĐỀ XUẤT (EXPLORE COURSES) — 4 per page with pagination
         ══════════════════════════════════════════════════════════════════ */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#0056D2]" />
            <h2 className="text-base font-bold text-slate-900">Đề xuất dành cho bạn</h2>
          </div>
          <div className="flex items-center gap-3">
            {/* Pagination counter */}
            {exploreCourses.length > 0 && (
              <span className="text-[11px] text-slate-400 hidden sm:block">
                {coursePageIndex * COURSES_PER_PAGE + 1}–{Math.min((coursePageIndex + 1) * COURSES_PER_PAGE, exploreCourses.length)} / {exploreCourses.length}
              </span>
            )}
            {/* Prev / Next buttons */}
            <div className="flex items-center gap-1.5">
              <button
                id="course-prev-btn"
                onClick={() => setCoursePageIndex((p) => Math.max(0, p - 1))}
                disabled={coursePageIndex === 0}
                aria-label="Trang trước"
                className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                id="course-next-btn"
                onClick={() => setCoursePageIndex((p) => Math.min(Math.ceil(exploreCourses.length / COURSES_PER_PAGE) - 1, p + 1))}
                disabled={exploreCourses.length === 0 || (coursePageIndex + 1) * COURSES_PER_PAGE >= exploreCourses.length}
                aria-label="Trang sau"
                className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <Link to="/student/courses" className="text-xs font-bold text-[#0056D2] hover:underline flex items-center gap-1">
              Khám phá thêm <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 4 Course Cards Grid or Fallback Box */}
          <div className="lg:col-span-8 xl:col-span-9">
            {exploreCourses.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center py-10 bg-white rounded-[7px] border border-slate-200/80 p-6 text-xs text-slate-400 shadow-xs">
                Đang cập nhật danh sách khóa học đề xuất mới nhất.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                  {exploreCourses
                    .slice(coursePageIndex * COURSES_PER_PAGE, (coursePageIndex + 1) * COURSES_PER_PAGE)
                    .map((c) => (
                      <Link
                        key={c.id}
                        to={`/student/courses/${c.id}/detail`}
                        className="bg-white border border-slate-200/80 rounded-[7px] overflow-hidden flex flex-col justify-between group hover:shadow-md transition-all duration-200 shadow-xs"
                      >
                        <div className="space-y-2">
                          <div className="relative aspect-video overflow-hidden bg-slate-900">
                            <img
                              src={c.thumbnail}
                              alt={c.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute top-2 left-2">
                              {c.badge && (
                                <span className="rounded-md bg-[#0056D2] text-white px-2 py-0.5 text-[10px] font-bold shadow-xs">
                                  {c.badge}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="px-3 space-y-1">
                            <h3 className="text-xs font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors leading-snug line-clamp-2 min-h-[32px]">
                              {c.title}
                            </h3>
                          </div>
                        </div>

                        <div className="p-3 pt-2 space-y-2 border-t border-slate-100 mt-2">
                          <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                            {c.ratingCount && c.ratingCount > 0 ? (
                              <>
                                <div className="flex items-center gap-0.5 text-amber-500 font-bold">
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
                            <span>
                              {(c.studentsCount || 0) >= 1000
                                ? `${((c.studentsCount || 0) / 1000).toFixed(1)}K học viên`
                                : `${c.studentsCount || 0} học viên`}
                            </span>
                          </div>

                          <div className="text-xs font-black text-slate-900">
                            {c.price > 0
                              ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(c.price).replace("₫", "đ")
                              : "Miễn phí"}
                          </div>
                        </div>
                      </Link>
                    ))}
                </div>

                {/* Carousel Dots Indicator for Courses ([ ━━  •  • ]) */}
                {Math.ceil(exploreCourses.length / COURSES_PER_PAGE) > 1 && (
                  <div className="flex items-center justify-center gap-1.5 pt-2">
                    {Array.from({ length: Math.ceil(exploreCourses.length / COURSES_PER_PAGE) }).map(
                      (_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setCoursePageIndex(i)}
                          aria-label={`Trang khóa học ${i + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            i === coursePageIndex
                              ? "w-6 bg-[#0056D2]"
                              : "w-2 bg-slate-200 hover:bg-slate-300"
                          }`}
                        />
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Featured Instructors Widget Card */}
          <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-[7px] border border-slate-200/80 p-4 shadow-xs flex flex-col justify-start space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Giảng viên nổi bật</h3>
              <Link
                to="/student/instructors"
                className="text-xs font-bold text-[#0056D2] hover:underline flex items-center gap-1"
              >
                Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-2">
                {featuredInstructors.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 font-medium">
                    Đang nạp danh sách giảng viên...
                  </div>
                ) : (
                  featuredInstructors.map((inst) => (
                    <Link
                      key={inst.id}
                      to={`/student/instructors/${inst.id}`}
                      className="flex items-center gap-3 p-2.5 rounded-[7px] border border-slate-100 hover:border-blue-200 bg-slate-50/40 hover:bg-blue-50/30 transition group cursor-pointer"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={inst.avatar && !inst.avatar.includes("dicebear") ? inst.avatar : "/account_first.svg"}
                          alt={inst.name}
                          className="h-10 w-10 rounded-full object-cover border border-slate-100 shadow-2xs group-hover:scale-105 transition-transform"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = "/account_first.svg";
                          }}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-1">
                          {inst.name}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium mt-0.5">
                          {inst.ratingCount && inst.ratingCount > 0 ? (
                            <div className="flex items-center gap-0.5 text-amber-500 font-bold">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>{inst.rating.toFixed(1)}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-normal italic">Chưa có đánh giá</span>
                          )}
                          <span className="text-slate-300">•</span>
                          <span>{inst.coursesCount} khóa học</span>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
            </div>
          </div>
        </div>

      </section>

      {/* ══════════════════════════════════════════════════════════════════
          PARTNERS BANNER
         ══════════════════════════════════════════════════════════════════ */}
      <section className="rounded-[7px] border border-slate-200/80 bg-slate-50 py-5 px-6 shadow-xs">
        <p className="text-center text-xs text-slate-500 font-medium mb-4">
          StudyHub được hơn 17.000 công ty và hàng triệu học viên trên toàn thế giới tin dùng
        </p>
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10">
          {PARTNER_LOGOS.map((logo) => (
            <img
              key={logo.name}
              src={logo.src}
              alt={`${logo.name} logo`}
              className="h-7 object-contain grayscale opacity-60 hover:opacity-100 hover:grayscale-0 transition-all duration-300"
              loading="lazy"
            />
          ))}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          LẤY CHỨNG CHỈ & THĂNG TIẾN SỰ NGHIỆP
         ══════════════════════════════════════════════════════════════════ */}
      <section className="rounded-[7px] bg-[#1c1d1f] overflow-hidden flex flex-col md:flex-row items-center md:items-stretch gap-0 shadow-lg">
        {/* Left text */}
        <div className="flex-shrink-0 p-8 md:p-10 flex flex-col justify-center gap-4 md:max-w-xs lg:max-w-sm">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#7fcbea]" />
            <span className="text-[11px] font-bold text-[#7fcbea] uppercase tracking-widest">Chứng chỉ Nghề nghiệp</span>
          </div>
          <h2 className="text-2xl font-extrabold text-white leading-tight">
            Lấy chứng chỉ và thăng tiến trong sự nghiệp
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Hoàn thành các khóa học theo lộ trình định hướng nghề nghiệp tại StudyHub để tự động nhận Chứng chỉ Lộ trình và khẳng định năng lực chuyên môn.
          </p>
          <Link
            to="/student/roadmap"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:text-[#7fcbea] transition-colors"
          >
            Khám phá tất cả lộ trình <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Right cert cards: Pure sleek UI design, no images */}
        <div className="flex-1 overflow-x-auto">
          <div className="flex gap-4 p-6 md:p-8 min-w-max md:min-w-0">
            {(roadmaps.length > 0 ? roadmaps : DEFAULT_CERT_ROADMAPS).map((item: any, idx: number) => {
              const rId = item.id || item._id;
              const rTitle = item.title || item.name;
              const rRole = item.targetRole || "Chuyên gia";
              const rStepsCount = item.steps?.length || 3;
              const rHref = `/student/roadmap?id=${rId}`;
              const themeCfg = CERT_TRACK_THEMES[idx % CERT_TRACK_THEMES.length];

              return (
                <Link
                  key={rId}
                  to={rHref}
                  className={`group relative w-72 flex-shrink-0 rounded-[10px] bg-gradient-to-b from-[#282a2e] to-[#1e1f23] hover:from-[#2e3035] hover:to-[#222429] p-5 border border-white/10 ${themeCfg.borderHover} transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 flex flex-col justify-between overflow-hidden cursor-pointer`}
                >
                  {/* Ambient subtle glow & watermark */}
                  <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${themeCfg.glow} blur-2xl pointer-events-none group-hover:scale-125 transition-transform duration-500`} />
                  <Award className="absolute -bottom-6 -right-6 h-32 w-32 text-white/[0.03] pointer-events-none transform -rotate-12 group-hover:scale-110 transition-transform duration-500" />

                  <div>
                    {/* Top row: Track Tag Pill & Shiny Medal Badge */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide border ${themeCfg.badgeBg}`}>
                        <Sparkles className="h-3 w-3" />
                        {item.targetRole || themeCfg.tag}
                      </span>
                      <div className={`w-9 h-9 rounded-xl border ${themeCfg.iconBg} ${themeCfg.iconBorder} flex items-center justify-center ${themeCfg.iconText} shadow-md group-hover:scale-110 transition-transform duration-300`}>
                        <Award className="h-5 w-5" />
                      </div>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-base font-bold text-white group-hover:text-[#7fcbea] leading-snug line-clamp-1 transition-colors">
                      {rTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {item.description || `Lộ trình đào tạo toàn diện định hướng ${rRole}, hoàn thành để nhận Chứng chỉ Nghề nghiệp chính thức.`}
                    </p>

                    {/* Key Milestone Highlights (Pure CSS/Icon Badges) */}
                    <div className="mt-4 pt-3.5 border-t border-white/5 space-y-2">
                      <div className="flex items-center gap-2 text-[11px] text-slate-300">
                        <CheckCircle2 className={`h-3.5 w-3.5 ${themeCfg.iconText} shrink-0`} />
                        <span>Gồm <b>${rStepsCount} khóa học</b> theo trình tự</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-300">
                        <ShieldCheck className={`h-3.5 w-3.5 ${themeCfg.iconText} shrink-0`} />
                        <span>Cấp chứng chỉ số có mã định danh</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-300">
                        <Sparkles className={`h-3.5 w-3.5 ${themeCfg.iconText} shrink-0`} />
                        <span>Xác thực mộc điện tử StudyHub</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Row */}
                  <div className="mt-5 pt-3.5 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#7fcbea] group-hover:text-white transition-colors">
                      Khám phá lộ trình
                    </span>
                    <div className="h-7 w-7 rounded-full bg-white/5 group-hover:bg-[#7fcbea] group-hover:text-slate-900 flex items-center justify-center text-slate-300 transition-all duration-200">
                      <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Onboarding Survey Modal ── */}
      <OnboardingSurveyModal
        isOpen={isSurveyModalOpen}
        onClose={() => setIsSurveyModalOpen(false)}
      />
    </div>
  );
}
