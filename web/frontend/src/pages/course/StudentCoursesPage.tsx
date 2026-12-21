import { wishlistService } from "@/services/course/wishlist.service";
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  Star,
  Sparkles,
  CheckCircle2,
  Play,
  Coins,
  Heart
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { fieldService, FieldData } from "@/services/course/field.service";
import type { UdemyCourse } from "@/types";
import { toast } from "sonner";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

import FilterSidebarSimple, { FilterState } from "@/components/course/FilterSidebarSimple";
import { instructorService } from "@/services/instructor/instructor.service";
import { useMemo } from "react";

export default function StudentCourses() {
  const { user } = useAuth();
  const { canAccess } = usePermission("s_courses");

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get("category") || "Tất cả";
  const urlSubCategory = searchParams.get("subCategory") || "";
  const urlSearch = searchParams.get("search") || "";

  const [courses, setCourses] = useState<UdemyCourse[]>([]);
  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [selectedSubCategory, setSelectedSubCategory] = useState(urlSubCategory);
  const [studyFields, setStudyFields] = useState<FieldData[]>([]);

  // Filter sidebar state
  const [instructorsList, setInstructorsList] = useState<string[]>([]);
  const [sidebarFilters, setSidebarFilters] = useState<FilterState | null>(null);

  const categoryTabs = ["Tất cả", ...studyFields.map((f) => f.name)];

  useEffect(() => {
    if (searchParams.get("category")) {
      setSelectedCategory(searchParams.get("category") || "Tất cả");
    }
    if (searchParams.get("subCategory")) {
      setSelectedSubCategory(searchParams.get("subCategory") || "");
    }
    if (searchParams.get("search")) {
      const s = searchParams.get("search") || "";
      setSearchQuery(s);
      if (s.trim()) {
        try {
          const raw = localStorage.getItem("studyhub_recent_searches");
          let searches: string[] = raw ? JSON.parse(raw) : [];
          if (!searches.includes(s.trim())) {
            searches = [s.trim(), ...searches].slice(0, 10);
            localStorage.setItem("studyhub_recent_searches", JSON.stringify(searches));
          }
        } catch {}
      }
    }
  }, [searchParams]);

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

  // Fetch teachers with role teacher from backend API
  useEffect(() => {
    async function loadInstructors() {
      try {
        const teachers = await instructorService.getInstructors();
        if (Array.isArray(teachers) && teachers.length > 0) {
          const names = teachers.map((t) => t.name).filter(Boolean);
          setInstructorsList((prev) => Array.from(new Set([...names, ...prev])));
        }
      } catch (err) {
        console.warn("Error fetching instructors:", err);
      }
    }
    loadInstructors();
  }, []);

  useEffect(() => {
    async function loadData() {
      const data = await udemyCourseService.getExploreCourses({
        category: selectedCategory !== "Tất cả" ? selectedCategory : undefined,
        search: searchQuery || undefined
      });
      
      let filtered = data;
      if (selectedSubCategory) {
        filtered = filtered.filter(
          (c) =>
            c.subCategory?.toLowerCase().includes(selectedSubCategory.toLowerCase()) ||
            c.title.toLowerCase().includes(selectedSubCategory.toLowerCase()) ||
            c.description.toLowerCase().includes(selectedSubCategory.toLowerCase())
        );
      }
      setCourses(filtered);

      // Collect instructor names from loaded courses
      const namesFromCourses = filtered.map((c) => c.instructorName).filter(Boolean);
      setInstructorsList((prev) => Array.from(new Set([...prev, ...namesFromCourses])));
    }
    loadData();
  }, [selectedCategory, selectedSubCategory, searchQuery]);

  const maxCoursePrice = useMemo(() => {
    const allLocal = udemyCourseService.getAllLocalCourses();
    const allPrices = [...courses, ...allLocal].map((c) => c.price || 0);
    const highest = allPrices.length > 0 ? Math.max(...allPrices) : 0;
    const roundedHighest = Math.ceil(highest / 500000) * 500000;
    return Math.max(roundedHighest, 2000000);
  }, [courses]);

  const displayCourses = useMemo(() => {
    if (!sidebarFilters) return courses;
    return courses.filter((c) => {
      // 1. Khoảng giá
      if (sidebarFilters.priceMax !== undefined && c.price > sidebarFilters.priceMax) {
        return false;
      }
      // 2. Đánh giá
      if (sidebarFilters.minRating !== null && (c.rating || 0) < sidebarFilters.minRating) {
        return false;
      }
      // 3. Ngôn ngữ
      if (sidebarFilters.languages && sidebarFilters.languages.length > 0) {
        const cLang = (c.language || "Tiếng Việt").toLowerCase();
        const matchLang = sidebarFilters.languages.some((lang) => {
          const l = lang.toLowerCase();
          return cLang.includes(l) || (l.includes("việt") && (cLang.includes("việt") || !c.language));
        });
        if (!matchLang) return false;
      }
      // 4. Giảng viên
      if (sidebarFilters.instructor && c.instructorName !== sidebarFilters.instructor) {
        return false;
      }
      // 5. Chứng nhận
      const certOpt = sidebarFilters.certifiedOption || (sidebarFilters.certifiedOnly ? "certified" : "all");
      if (certOpt !== "all") {
        const certId = c.certificateId || c.certificate_id;
        const certTemplate = c.certificate_template;
        const hasCert = Boolean(
          (certId && certId !== "none" && certId !== "null" && certId !== "0" && certId !== "undefined") ||
          (certTemplate && certTemplate !== "none" && certTemplate !== "null" && certTemplate !== "undefined") ||
          (c.certificate_title && c.certificate_title.trim() !== "")
        );
        if (certOpt === "certified" && !hasCert) return false;
        if (certOpt === "uncertified" && hasCert) return false;
      }
      return true;
    });
  }, [courses, sidebarFilters]);

  const formatPrice = (p: number) => {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })
      .format(p)
      .replace("₫", "đ");
  };

  return (
    <div className="space-y-8 font-sans pb-20">
      {/* ── Sub Navigation Categories (Udemy Style) ── */}
      <div className="bg-white border-b border-slate-200/80 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none sticky top-0 z-10">
        <div className="flex items-center gap-6 text-xs font-semibold text-slate-600 whitespace-nowrap min-w-max">
          {categoryTabs.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedSubCategory("");
                setSearchParams(cat !== "Tất cả" ? { category: cat } : {});
              }}
              className={`border-b-2 py-3 transition-colors hover:text-slate-950 cursor-pointer ${
                selectedCategory === cat ? "border-slate-950 text-slate-950 font-bold" : "border-transparent"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Main Layout with Left Filter Sidebar & Right Content ── */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column: Filter Sidebar */}
        <div className="w-full lg:w-64 xl:w-72 shrink-0 lg:sticky lg:top-16 z-10">
          <FilterSidebarSimple
            instructors={instructorsList}
            maxPrice={maxCoursePrice}
            onChange={(filters) => setSidebarFilters(filters)}
          />
        </div>

        {/* Right Column: Main Content Area */}
        <div className="flex-1 min-w-0 space-y-6 w-full">
          {/* Welcome Banner Header */}
          <div className="bg-white rounded-[7px] p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xl tracking-wider shrink-0 shadow-md">
                {user?.name
                  ? user.name
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()
                  : "NP"}
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Chào mừng {user?.name || "Nguyen Trong"} trở lại!
                </h1>
              </div>
            </div>

            {/* Search Input Bar */}
            <div className="w-full md:w-80 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm nội dung bất kỳ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-[7px] pl-10 pr-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-semibold"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {displayCourses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[7px] border border-slate-200/80 shadow-xs">
              <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <Search className="h-10 w-10 text-slate-300" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Không tìm thấy khóa học nào</h3>
              <p className="text-sm text-slate-500 mt-2 text-center max-w-sm">
                Hiện tại không có khóa học nào khớp với bộ lọc đã chọn. Vui lòng thử thay đổi hoặc xóa bộ lọc!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Danh sách khóa học ({displayCourses.length})
                </h2>
                <p className="text-xs font-semibold text-slate-600 mt-1">Khám phá các khóa học chất lượng cao trên hệ thống StudyHub</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {displayCourses.map((course) => (
                  <CourseCard key={course.id} course={course} formatPrice={formatPrice} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Course Card Component with Hover Popover (Matching Screenshot 3) ──
function CourseCard({
  course,
  formatPrice
}: {
  course: UdemyCourse;
  formatPrice: (p: number) => string;
}) {
  const { user } = useAuth();
  const isEnrolled = course.isEnrolled;
  const [isHovered, setIsHovered] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState<boolean>(() => {
    return wishlistService.isWishlisted(course.id, user);
  });

  useEffect(() => {
    const syncWishlist = () => {
      setIsWishlisted(wishlistService.isWishlisted(course.id, user));
    };

    syncWishlist();
    window.addEventListener("storage", syncWishlist);
    window.addEventListener("studyhub_wishlist_change", syncWishlist);
    return () => {
      window.removeEventListener("storage", syncWishlist);
      window.removeEventListener("studyhub_wishlist_change", syncWishlist);
    };
  }, [course.id, user?.id, user?.email]);

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const willWishlist = wishlistService.toggleWishlist(course, user);
    setIsWishlisted(willWishlist);
    toast.success(willWishlist ? "Đã thêm vào danh sách yêu thích" : "Đã bỏ yêu thích");
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link
        to={isEnrolled ? `/student/courses/${course.id}/learn` : `/student/courses/${course.id}/detail`}
        className="group flex flex-col bg-white rounded-[7px] border border-slate-200/90 hover:border-slate-300 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 h-full"
      >
        {/* Thumbnail Container */}
        <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
          <img
            src={course.thumbnail}
            alt={course.title}
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80";
            }}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {/* Play Icon on hover */}
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
            <div className="h-10 w-10 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
              <Play className="h-4 w-4 fill-slate-900 ml-0.5" />
            </div>
          </div>

          {/* Quick Wishlist Button on card top-right */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            className={`absolute top-2.5 right-2.5 z-10 h-8 w-8 rounded-full flex items-center justify-center transition-all backdrop-blur-md cursor-pointer ${
              isWishlisted
                ? "bg-white/95 text-rose-500 shadow-sm"
                : "bg-black/35 text-white/90 hover:bg-black/60 opacity-0 group-hover:opacity-100"
            }`}
            title={isWishlisted ? "Bỏ yêu thích" : "Lưu vào yêu thích"}
          >
            <Heart
              className={`h-4 w-4 transition-transform ${
                isWishlisted ? "fill-rose-500 text-rose-500 scale-110" : ""
              }`}
            />
          </button>
        </div>

        {/* Card Body */}
        <div className="p-3.5 flex flex-col flex-1 justify-between space-y-2">
          <div className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-slate-950 transition-colors">
              {course.title}
            </h3>
            <p className="text-[11px] text-slate-500 line-clamp-1 font-medium">{course.instructorName}</p>

            {/* Rating */}
            <div className="flex items-center gap-1.5 text-xs">
              {course.ratingCount && course.ratingCount > 0 ? (
                <>
                  <span className="font-bold text-amber-700">{course.rating.toFixed(1).replace(".", ",")}</span>
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${
                          i < Math.floor(course.rating)
                            ? "text-amber-500 fill-amber-500"
                            : "text-slate-200 fill-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-slate-400">({course.ratingCount.toLocaleString()})</span>
                </>
              ) : (
                <div className="flex items-center gap-1 text-slate-400 font-medium">
                  <Star className="h-3 w-3 text-slate-300 fill-slate-100" />
                  <span>Chưa có đánh giá</span>
                </div>
              )}
            </div>

            {/* Price & Coin */}
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{formatPrice(course.price)}</span>
                {course.originalPrice > course.price && (
                  <span className="text-xs text-slate-400 line-through">
                    {formatPrice(course.originalPrice)}
                  </span>
                )}
              </div>
              {(course.coin ?? 50) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px] border border-amber-200/80">
                  <Coins size={11} className="text-amber-500" />
                  +{course.coin ?? 50} Coin
                </span>
              )}
            </div>
          </div>

          {/* Badges */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {course.badge && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                <Sparkles className="h-2.5 w-2.5" />
                {course.badge}
              </span>
            )}
            {isEnrolled && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="h-2.5 w-2.5" /> Đã ghi danh
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* ── Hover Popover Card (Matching Screenshot 3) ── */}
      {isHovered && !isEnrolled && (
        <div className="hidden lg:block absolute left-full top-0 ml-1 z-50 w-80 bg-white rounded-[7px] p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200 text-left before:content-[''] before:absolute before:-left-2 before:top-0 before:w-2 before:h-full">
          <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
            {course.title}
          </h4>

          <div className="flex items-center gap-2 mt-2 flex-wrap text-[10px]">
            <span className="bg-slate-950 text-white px-2 py-0.5 rounded-full font-bold">
              ✓ Cao cấp
            </span>
            <span className="text-emerald-700 font-semibold">
              Đã cập nhật mới nhất
            </span>
          </div>

          <p className="text-[11px] text-slate-500 mt-1">
            Tổng số {course.totalHours || "2.5 giờ"} • {course.level || "Tất cả cấp độ"}
          </p>

          <p className="text-xs text-slate-700 mt-2 line-clamp-3 leading-relaxed">
            {course.subtitle || course.description || "Khóa học thực chiến giúp bạn nắm vững kiến thức từ cơ bản đến nâng cao."}
          </p>

          {/* Checklist */}
          <div className="space-y-1.5 mt-3 pt-3 border-t border-slate-100 text-xs text-slate-700">
            {(course.whatYouWillLearn?.slice(0, 3) || [
              "Nắm vững nền tảng và đưa vào ứng dụng thực tế",
              "Thực hành qua các bài tập và đồ án chuẩn",
              "Tối ưu 50-60% thời gian và công sức"
            ]).map((item, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-slate-700 shrink-0 mt-0.5" />
                <span className="text-[11px] line-clamp-2">{item}</span>
              </div>
            ))}
          </div>

          {/* Popover Action Buttons */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
            <Link to={`/student/courses/${course.id}/checkout`} className="flex-1">
              <button className="w-full bg-slate-950 hover:bg-slate-800 text-white font-extrabold py-2.5 px-3 rounded-[7px] text-xs transition-colors cursor-pointer text-center">
                Mua ngay • {formatPrice(course.price)}
              </button>
            </Link>
            <button
              onClick={handleToggleWishlist}
              className={`h-10 w-10 rounded-[7px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isWishlisted
                  ? "border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100"
                  : "border-slate-200 hover:bg-slate-50 text-slate-400"
              }`}
              title={isWishlisted ? "Bỏ yêu thích" : "Lưu vào danh sách yêu thích"}
            >
              <Heart
                className={`h-4 w-4 transition-transform ${
                  isWishlisted ? "text-rose-500 fill-rose-500 scale-110" : "text-slate-400 hover:text-slate-600"
                }`}
              />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
