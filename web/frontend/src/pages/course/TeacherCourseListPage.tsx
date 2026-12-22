import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { UdemyCourse } from "@/types";
import { toast } from "sonner";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import { cn } from "@/lib/utils";

import {
  teacherCoursesMemoryCache,
  setTeacherCoursesMemoryCache,
} from "@/services/course/courseCache";

const ITEMS_PER_PAGE = 10;

export default function TeacherCourseListPage() {
  const navigate = useNavigate();
  const { canAccess, canAdd, canEdit, canDelete } = usePermission("t_courses");

  // ── Courses List State ──
  const [courses, setCourses] = useState<UdemyCourse[]>(() => teacherCoursesMemoryCache || []);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [deletingCourse, setDeletingCourse] = useState<UdemyCourse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(() => teacherCoursesMemoryCache === null);

  const loadCourses = async (silent = false) => {
    const isSilent = silent || teacherCoursesMemoryCache !== null;
    if (!isSilent) setIsLoading(true);
    try {
      const data = await udemyCourseService.getTeacherCourses();
      setTeacherCoursesMemoryCache(data);
      setCourses(data);
    } catch (err) {
      console.error("Failed to load courses via AJAX:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setTeacherCoursesMemoryCache(null);
    loadCourses();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategory, filterStatus]);

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  // Unique categories from courses
  const categoryOptions = [
    "all",
    ...Array.from(new Set(courses.map((c) => c.category).filter(Boolean))),
  ];

  const filtered = courses.filter((c) => {
    const descText = (c.description || c.subtitle || "").replace(/<[^>]*>/g, "");
    const matchSearch =
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      descText.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCategory = filterCategory === "all" || c.category === filterCategory;
    const matchStatus = filterStatus === "all" || (c as any).status === filterStatus;
    return matchSearch && matchCategory && matchStatus;
  });

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCourses = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleDeleteCourse = async (targetCourse: UdemyCourse) => {
    const courseId = targetCourse.id || (targetCourse as any)._id;
    if (!courseId) return;
    try {
      setIsDeleting(true);
      const res = await udemyCourseService.deleteCourse(courseId);
      const updatedList = courses.filter((c) => c.id !== courseId && (c as any)._id !== courseId);
      setTeacherCoursesMemoryCache(updatedList);
      setCourses(updatedList);
      setDeletingCourse(null);
      toast.success(res.message || `Đã xóa khóa học "${targetCourse.title}" thành công!`);
      await loadCourses(true);
    } catch (err: any) {
      setDeletingCourse(null);
      toast.error(err.message || "Lỗi khi xóa khóa học!", { duration: 6000 });
    } finally {
      setIsDeleting(false);
    }
  };

  const statusLabel = (status?: string) => {
    switch (status) {
      case "published":
        return { text: "Đã xuất bản", cls: "bg-blue-50 text-[#0056D2] border-blue-100" };
      case "active":
        return { text: "Hoạt động", cls: "bg-slate-100 text-slate-700 border-slate-200" };
      case "draft":
        return { text: "Bản nháp", cls: "bg-slate-50 text-slate-400 border-slate-200" };
      case "completed":
        return { text: "Hoàn thành", cls: "bg-slate-800 text-white border-slate-700" };
      default:
        return { text: "Hoạt động", cls: "bg-slate-100 text-slate-700 border-slate-200" };
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* Delete Course Confirmation Modal */}
      {deletingCourse &&
        createPortal(
          <div
            onClick={() => setDeletingCourse(null)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 cursor-default"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Xác nhận xóa khóa học</h3>
                <button
                  type="button"
                  onClick={() => setDeletingCourse(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa khóa học <strong className="text-slate-900 font-bold">"{deletingCourse.title}"</strong>? Thao tác này sẽ loại bỏ khóa học khỏi danh sách và không thể hoàn tác.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingCourse(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => deletingCourse && handleDeleteCourse(deletingCourse)}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── 1. Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Quản lý khóa học
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Bấm vào một dòng khóa học để xem chi tiết số bài học và quản lý nội dung giảng dạy.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {canAdd && (
            <Link to="/teacher/courses/new">
              <button className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer">
                <Plus className="h-4 w-4" /> Thêm khóa học
              </button>
            </Link>
          )}
        </div>
      </div>

      {/* ── 2. DANH SÁCH KHÓA HỌC CHÍNH THỨC ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* ── Search & Filter Bar ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm khóa học..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Category Filter */}
            <div className="relative">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="appearance-none bg-white border border-slate-200 rounded-[7px] px-3.5 py-2 pr-8 text-xs text-slate-700 font-medium focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all cursor-pointer min-w-[150px]"
              >
                <option value="all">Tất cả danh mục</option>
                {categoryOptions
                  .filter((c) => c !== "all")
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {(searchQuery || filterCategory !== "all" || filterStatus !== "all") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setFilterCategory("all");
                setFilterStatus("all");
              }}
              className="text-xs text-slate-500 hover:text-slate-800 font-semibold underline cursor-pointer self-start sm:self-auto"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>

        {/* ── Table or Empty State ── */}
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Đang tải danh sách khóa học...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[7px] border border-dashed border-slate-200 p-12 text-center">
            <h4 className="font-bold text-slate-800 text-sm">Chưa có khóa học nào</h4>
            <p className="text-xs text-slate-400 mt-1">
              Bạn chưa tạo khóa học nào hoặc không tìm thấy kết quả phù hợp với bộ lọc.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                  <th className="py-3.5 px-4 font-extrabold">TÊN KHÓA HỌC</th>
                  <th className="py-3.5 px-4 font-extrabold">MÔ TẢ</th>
                  <th className="py-3.5 px-4 font-extrabold text-right whitespace-nowrap">GIÁ BÁN</th>
                  <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-28">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedCourses.map((course, idx) => {
                  const courseId = course.id || (course as any)._id;
                  const isFreeCourse = Boolean(course.isFree) || Number(course.price || 0) === 0;
                  const priceText = isFreeCourse
                    ? "Miễn phí"
                    : `${Number(course.price || 0).toLocaleString("vi-VN")} ₫`;
                  const studentCount =
                    Number((course as any).studentsCount ?? 0) ||
                    (Array.isArray((course as any).enrolledStudents)
                      ? (course as any).enrolledStudents.length
                      : 0);
                  const hasStudents = studentCount > 0;

                  return (
                    <tr
                      key={courseId || idx}
                      onClick={() => navigate(`/teacher/courses/${courseId}/edit`)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-4 text-center font-bold text-slate-500">
                        {startIndex + idx + 1}
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-1">
                          {course.title}
                        </div>
                      </td>

                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                          {course.description?.trim() || "Chưa có mô tả"}
                        </p>
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap font-bold text-slate-800">
                        {isFreeCourse ? (
                          <span className="text-emerald-600 font-bold">Miễn phí</span>
                        ) : (
                          priceText
                        )}
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <span
                          title={hasStudents ? `${studentCount} học viên` : "Chưa có học viên"}
                          className={cn(
                            "px-2.5 py-1 rounded-[5px] text-[11px] font-bold border inline-block",
                            hasStudents
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          )}
                        >
                          {hasStudents ? "Có học viên" : "Chưa có học viên"}
                        </span>
                      </td>

                      <td
                        className="py-4 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => navigate(`/teacher/courses/${courseId}/edit`)}
                              className="px-2.5 py-1 text-[11px] font-bold text-[#0056D2] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-[5px] cursor-pointer transition-colors"
                            >
                              Sửa
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeletingCourse(course)}
                              className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-[5px] cursor-pointer transition-colors"
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ── */}
        {filtered.length > ITEMS_PER_PAGE && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-500 font-medium">
              Hiển thị <strong>{startIndex + 1}</strong> -{" "}
              <strong>{Math.min(startIndex + ITEMS_PER_PAGE, filtered.length)}</strong> trên{" "}
              <strong>{filtered.length}</strong> khóa học
            </span>

            <div className="flex items-center gap-1.5 self-center sm:self-auto">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                title="Trang đầu"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronsLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                title="Trang trước"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              <span className="text-xs font-bold text-slate-800 px-2">
                Trang {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                title="Trang sau"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                title="Trang cuối"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronsRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
