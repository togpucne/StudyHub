import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Star,
  Users,
  BookOpen,
  CheckCircle2,
  SlidersHorizontal,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { instructorService, Instructor } from "@/services/instructor/instructor.service";

export default function InstructorsPage() {
  const navigate = useNavigate();
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("rating");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await instructorService.getInstructors({
          search: searchQuery,
          sort: sortBy,
        });
        setInstructors(data);
      } catch (err) {
        console.warn("Lỗi nạp danh sách giảng viên:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [searchQuery, sortBy]);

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

      {/* ── Search Bar & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3 rounded-[7px] border border-slate-200 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm giảng viên theo tên hoặc kỹ năng..."
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-[7px] border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-hidden focus:border-[#0056D2] transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-[7px] border border-slate-200 bg-white font-bold text-slate-700 cursor-pointer focus:outline-hidden focus:border-[#0056D2]"
          >
            <option value="rating">Đánh giá cao nhất</option>
            <option value="students">Nhiều học viên nhất</option>
            <option value="courses">Nhiều khóa học nhất</option>
          </select>
        </div>
      </div>

      {/* ── Instructor Cards Grid ── */}
      {loading ? (
        <div className="py-16 text-center space-y-2">
          <div className="inline-block h-7 w-7 animate-spin rounded-full border-3 border-[#0056D2] border-t-transparent" />
          <p className="text-xs font-semibold text-slate-400">Đang tải danh sách giảng viên...</p>
        </div>
      ) : instructors.length === 0 ? (
        <div className="bg-white rounded-[7px] border border-slate-200 p-10 text-center space-y-2 shadow-2xs">
          <div className="h-10 w-10 rounded-[7px] bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto text-lg">
            👨‍🏫
          </div>
          <h3 className="text-sm font-bold text-slate-900">Không tìm thấy giảng viên nào</h3>
          <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto">
            Thử thay đổi từ khóa tìm kiếm hoặc lọc theo lĩnh vực khác.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {instructors.map((inst) => (
            <div
              key={inst.id}
              onClick={() => navigate(`/student/instructors/${inst.id}`)}
              className="bg-white rounded-[7px] p-4 border border-slate-200 shadow-2xs hover:shadow-md hover:border-blue-300 transition-all cursor-pointer flex flex-col justify-between space-y-3.5 group"
            >
              <div className="space-y-2.5">
                {/* Header Profile */}
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    {inst.avatar ? (
                      <img
                        src={inst.avatar}
                        alt={inst.name}
                        className="h-12 w-12 rounded-full object-cover border border-slate-100 shadow-2xs group-hover:scale-105 transition-transform"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                          const fb = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                          if (fb) fb.style.display = "flex";
                        }}
                      />
                    ) : null}
                    <div
                      className={`h-12 w-12 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold text-base flex items-center justify-center shadow-2xs border border-slate-100 ${
                        inst.avatar ? "hidden" : "flex"
                      }`}
                    >
                      {inst.name ? inst.name.charAt(0).toUpperCase() : "G"}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-1">
                        {inst.name}
                      </h3>
                      {inst.verified && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0056D2] fill-blue-50 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-medium line-clamp-1 leading-snug">
                      {(() => {
                        const deg = inst.degree && inst.degree.trim() !== "---" ? inst.degree : "";
                        const maj = inst.major && inst.major.trim() !== "---" ? inst.major : "";
                        const ttl = inst.title && inst.title.trim() !== "---" ? inst.title : "";
                        return deg || maj || ttl || "Giảng viên";
                      })()}
                    </p>
                  </div>
                </div>

                {/* Rating Bar */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  {inst.ratingCount && inst.ratingCount > 0 ? (
                    <>
                      <div className="flex items-center gap-1 text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-xs font-bold text-slate-900">{inst.rating.toFixed(1)}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-medium">({inst.ratingCount.toLocaleString("vi-VN")})</span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium italic">Chưa có đánh giá</span>
                  )}
                  {inst.rating >= 4.8 && inst.ratingCount > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-[7px] bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500" /> Top Giảng viên
                    </span>
                  )}
                </div>
              </div>

              {/* Footer Stats */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  {inst.studentsCount.toLocaleString("vi-VN")} học viên
                </span>
                <span className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                  {inst.coursesCount} khóa học
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
