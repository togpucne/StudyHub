import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Calendar,
  Layers,
  Clock,
  CheckCircle2,
  ChevronRight,
  X,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Send,
  Coins,
  Pencil,
  Trash2,
} from "lucide-react";
import { fieldService, FieldData } from "@/services/course/field.service";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { adminUserService, AdminUser } from "@/services/user/user.service";
import { monthlyExamService, MonthlyExamData, MatrixConfig } from "@/services/quiz/monthlyExam.service";
import EventFormModal from "./components/EventFormModal";
import DeleteEventModal from "./components/DeleteEventModal";
import CancelEventModal from "./components/CancelEventModal";
import { toast } from "sonner";

const EVENT_STATUS_MAP: Record<string, { label: string; badgeCls: string }> = {
  ongoing: { label: "Đang diễn ra", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  active: { label: "Đang diễn ra", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  upcoming: { label: "Sắp diễn ra", badgeCls: "bg-blue-50 text-[#0056D2] border-blue-200" },
  completed: { label: "Đã kết thúc", badgeCls: "bg-slate-100 text-slate-700 border-slate-200" },
  cancelled: { label: "Đã hủy", badgeCls: "bg-red-50 text-red-700 border-red-200" },
  draft: { label: "Bản nháp", badgeCls: "bg-amber-50 text-amber-700 border-amber-200" },
};

export default function MonthlyExamsPage() {
  const navigate = useNavigate();

  const [events, setEvents] = useState<ExamEventData[]>([]);
  const [fieldsList, setFieldsList] = useState<FieldData[]>([]);
  const [loading, setLoading] = useState(true);

  // Tabs: all | ongoing | upcoming | completed
  const [activeTab, setActiveTab] = useState<string>("all");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  // Modal: Create & Edit Event
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<ExamEventData | null>(null);

  // Modal: Delete Event
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<ExamEventData | null>(null);

  // Modal: Cancel Event
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [eventToCancel, setEventToCancel] = useState<ExamEventData | null>(null);

  // Modal: Assign Exam to Teacher (Giao đề)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [teachersList, setTeachersList] = useState<AdminUser[]>([]);
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);
  const [assignEventId, setAssignEventId] = useState("");
  const [assignField, setAssignField] = useState("");
  const [assignTeacherName, setAssignTeacherName] = useState("");
  const [assignCourse, setAssignCourse] = useState("");
  const [assignDeadline, setAssignDeadline] = useState("");
  const [assignDuration, setAssignDuration] = useState(60);
  const [assignNote, setAssignNote] = useState("");
  const [assignMatrix, setAssignMatrix] = useState<MatrixConfig>({
    total: 20,
    easy: 8,
    medium: 8,
    hard: 4,
    single: 12,
    multi: 4,
    tf: 2,
    essay: 2,
  });

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const data = await examEventService.getExamEvents();
      setEvents(data);
    } catch {
      toast.error("Không thể tải danh sách sự kiện");
    } finally {
      setLoading(false);
    }
  };

  const fetchFields = async () => {
    try {
      const list = await fieldService.getFields();
      setFieldsList(list);
    } catch {
      // ignore
    }
  };

  const fetchTeachers = async () => {
    try {
      const res = await adminUserService.getUsers({ role: "teacher" });
      const users = res.users || [];
      setTeachersList(users);
      if (users.length > 0 && !assignTeacherName) {
        setAssignTeacherName(users[0].full_name);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchEvents();
    fetchFields();
    fetchTeachers();
  }, []);

  const handleOpenCreateModal = () => {
    setEventToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (ev: ExamEventData) => {
    setEventToEdit(ev);
    setIsFormModalOpen(true);
  };

  // ── Assignment Memos & Handlers (Giao đề) ──
  const selectedAssignEvent = useMemo(() => {
    return events.find((e) => (e._id || e.id) === assignEventId) || events[0] || null;
  }, [events, assignEventId]);

  const availableFieldsForAssign = useMemo(() => {
    if (!selectedAssignEvent?.fields) return [];
    return selectedAssignEvent.fields.map((f) => ({
      name: f.name || (f as any).fieldName || "",
      fieldId: f.fieldId || (f as any).field || f._id,
    }));
  }, [selectedAssignEvent]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignEventId) {
      toast.error("Vui lòng chọn sự kiện");
      return;
    }
    if (!assignField) {
      toast.error("Vui lòng chọn lĩnh vực");
      return;
    }
    if (!assignTeacherName) {
      toast.error("Vui lòng chọn giảng viên");
      return;
    }
    if (!assignCourse.trim()) {
      toast.error("Vui lòng nhập tên khóa học / chuyên đề");
      return;
    }

    setIsSubmittingAssign(true);
    try {
      const payload: Partial<MonthlyExamData> = {
        eventId: assignEventId,
        field: assignField,
        teacherName: assignTeacherName,
        course: assignCourse.trim(),
        month: selectedAssignEvent?.period || selectedAssignEvent?.month || "",
        deadline: assignDeadline,
        duration: assignDuration,
        passScore: 70,
        note: assignNote,
        matrix: assignMatrix,
        status: "assigned",
        questions: [],
      };

      const newExam = await monthlyExamService.createMonthlyExam(payload);
      if (newExam) {
        toast.success(`Đã giao đề cho giảng viên ${assignTeacherName} thành công!`);
        setIsAssignModalOpen(false);
        setAssignCourse("");
        setAssignNote("");
        fetchEvents();
      } else {
        toast.error("Không thể giao đề");
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi giao đề");
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  // Overall Statistics
  const stats = useMemo(() => {
    const total = events.length;
    const ongoing = events.filter((e) => e.status === "ongoing" || e.status === "active").length;
    const upcoming = events.filter((e) => e.status === "upcoming").length;
    const completed = events.filter((e) => e.status === "completed" || e.status === "cancelled").length;
    const totalFieldsCount = events.reduce((acc, e) => acc + (e.fields?.length || 0), 0);
    const totalExams = events.reduce((acc, e) => acc + (e.totalExams || 0), 0);
    const approvedExams = events.reduce((acc, e) => acc + (e.approvedExams || 0), 0);

    return { total, ongoing, upcoming, completed, totalFieldsCount, totalExams, approvedExams };
  }, [events]);

  // Filtered and paginated list
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchSearch =
        searchQuery === "" ||
        ev.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.period?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchType = selectedType === "all" || ev.type === selectedType;

      const evStatus = ev.status || "upcoming";
      const matchTab =
        activeTab === "all"
          ? true
          : activeTab === "ongoing"
            ? evStatus === "ongoing" || evStatus === "active"
            : activeTab === "upcoming"
              ? evStatus === "upcoming"
              : activeTab === "completed"
                ? evStatus === "completed" || evStatus === "cancelled"
                : true;

      return matchSearch && matchType && matchTab;
    });
  }, [events, searchQuery, selectedType, activeTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedType, activeTab]);

  const totalPages = Math.ceil(filteredEvents.length / ITEMS_PER_PAGE) || 1;
  const paginatedEvents = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredEvents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredEvents, currentPage]);

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Sự kiện
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý các kỳ kiểm tra định kỳ (tháng, quý, năm), phân bổ lĩnh vực và thẩm định ngân hàng đề thi.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenCreateModal}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo sự kiện</span>
          </button>
        </div>
      </div>

      {/* ── Stat Cards (Thống kê nhanh) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng sự kiện</span>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{stats.total}</div>
          <div className="text-[11px] text-slate-400 mt-1">Đã khởi tạo trong hệ thống</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Sự kiện đang diễn ra</span>
            <Clock className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">{stats.ongoing}</div>
          <div className="text-[11px] text-emerald-600/80 mt-1">Đang trong thời gian mở thi học viên</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng số lĩnh vực</span>
            <Layers className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{stats.totalFieldsCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Lĩnh vực được phân bổ</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đề thi đã duyệt</span>
            <CheckCircle2 className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {stats.approvedExams} <span className="text-xs font-normal text-slate-400">/ {stats.totalExams} đề</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {stats.totalExams > 0 ? Math.round((stats.approvedExams / stats.totalExams) * 100) : 0}% hoàn tất
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation Header ── */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border whitespace-nowrap ${
            activeTab === "all"
              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Tất cả ({events.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ongoing")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === "ongoing"
              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>Đang diễn ra ({stats.ongoing})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("upcoming")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === "upcoming"
              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>Sắp diễn ra ({stats.upcoming})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("completed")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === "completed"
              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>Đã kết thúc ({stats.completed})</span>
        </button>
      </div>

      {/* ── Main Content Card ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* ── Search Bar & Filter ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên sự kiện, kỳ..."
              className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span>Loại kỳ:</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="h-8 px-2.5 text-xs font-semibold rounded-[7px] border border-slate-200 bg-white text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">Tất cả loại</option>
                <option value="Tháng">Tháng</option>
                <option value="Quý">Quý</option>
                <option value="Năm">Năm</option>
              </select>
            </div>

            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] cursor-pointer transition-colors"
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>
        </div>

        {/* ── Table Container ── */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4 text-center w-12 font-extrabold">STT</th>
                <th className="py-3.5 px-4 font-extrabold">TÊN SỰ KIỆN</th>
                <th className="py-3.5 px-4 font-extrabold text-center">THỜI GIAN ĐỀ</th>
                <th className="py-3.5 px-4 font-extrabold text-center">LĨNH VỰC</th>
                <th className="py-3.5 px-4 font-extrabold text-center">THÁNG</th>
                <th className="py-3.5 px-4 font-extrabold text-center">NGÀY ÁP DỤNG</th>
                <th className="py-3.5 px-4 font-extrabold text-center">TIẾN ĐỘ ĐỀ THI</th>
                <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
                <th className="py-3.5 px-4 font-extrabold text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400 font-normal">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin text-[#0056D2]" />
                      <span className="text-xs font-semibold">Đang tải danh sách sự kiện...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-normal">
                    <div className="py-8 bg-slate-50/50 rounded-[7px] border border-dashed border-slate-200 mx-4 space-y-1.5">
                      <p className="text-sm font-bold text-slate-700">
                        {searchQuery ? "Không tìm thấy sự kiện phù hợp" : "Chưa có sự kiện nào"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {searchQuery
                          ? "Hãy thử tìm kiếm với từ khóa khác."
                          : 'Bấm nút "+ Tạo sự kiện" ở góc trên để khởi tạo sự kiện mới.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedEvents.map((ev, idx) => {
                  const sttIndex = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1;
                  const statusCfg = EVENT_STATUS_MAP[ev.status || "upcoming"] || EVENT_STATUS_MAP.upcoming;
                  const fieldsCount = ev.fields?.length || 0;
                  const totalExams = ev.totalExams || 0;
                  const approvedExams = ev.approvedExams || 0;
                  const progressPct = totalExams > 0 ? Math.round((approvedExams / totalExams) * 100) : 0;

                  // Format ngày áp dụng
                  const formattedApplyDate = (() => {
                    if (!ev.month) return "--";
                    const parts = ev.month.split("-");
                    if (parts.length === 3) {
                      return `${parts[2]}/${parts[1]}/${parts[0]}`;
                    }
                    return ev.month;
                  })();

                  return (
                    <tr
                      key={ev._id || ev.id}
                      onClick={() => navigate(`/admin/monthly-exams/${ev._id || ev.id}`)}
                      className="hover:bg-slate-50/70 transition-colors border-b border-slate-100 cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                        {sttIndex}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 group-hover:text-[#0056D2] transition-colors">
                          {ev.name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap text-slate-800 text-xs font-semibold">
                        {ev.duration ? `${ev.duration} phút` : "--"}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap text-slate-700 text-xs font-medium">
                        {fieldsCount} lĩnh vực
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap text-slate-700 text-xs font-medium">
                        {ev.type || "Tháng"}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap text-slate-700 text-xs font-semibold">
                        {formattedApplyDate}
                      </td>
                      <td className="py-3.5 px-4 min-w-[120px]">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                          <span>Đã duyệt</span>
                          <span className="font-semibold text-slate-800">{approvedExams}/{totalExams} đề</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0056D2] transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-[5px] text-[11px] font-semibold border ${statusCfg.badgeCls}`}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(ev)}
                            className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer shadow-2xs"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEventToDelete(ev);
                              setIsDeleteModalOpen(true);
                            }}
                            className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-red-200 bg-red-50/60 hover:bg-red-100 text-red-600 transition-all cursor-pointer shadow-2xs"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500 font-medium">
            Hiển thị{" "}
            <span className="font-bold text-slate-800">{paginatedEvents.length}</span> /{" "}
            <span className="font-bold text-slate-800">{filteredEvents.length}</span> sự kiện
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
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

              {(() => {
                let pageNumbers: (number | string)[] = [];
                if (totalPages <= 5) {
                  pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);
                } else if (currentPage <= 3) {
                  pageNumbers = [1, 2, 3, 4, "...", totalPages];
                } else if (currentPage >= totalPages - 2) {
                  pageNumbers = [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
                } else {
                  pageNumbers = [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
                }

                return pageNumbers.map((item, pIdx) => {
                  if (item === "...") {
                    return (
                      <span key={`dots-ev-${pIdx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
                        ...
                      </span>
                    );
                  }
                  const pageNum = item as number;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${
                        currentPage === pageNum
                          ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs font-bold"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                });
              })()}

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
          )}
        </div>
      </div>

      {/* ── MODAL: TẠO / SỬA SỰ KIỆN (Dùng chung EventFormModal) ── */}
      <EventFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSuccess={fetchEvents}
        eventToEdit={eventToEdit}
        fieldsList={fieldsList}
      />

      {/* ── MODAL: XÓA SỰ KIỆN ── */}
      <DeleteEventModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setEventToDelete(null);
        }}
        onSuccess={fetchEvents}
        event={eventToDelete}
      />

      {/* ── MODAL: HỦY SỰ KIỆN ── */}
      <CancelEventModal
        isOpen={isCancelModalOpen}
        onClose={() => {
          setIsCancelModalOpen(false);
          setEventToCancel(null);
        }}
        onSuccess={fetchEvents}
        event={eventToCancel}
      />

      {/* ── MODAL: GIAO ĐỀ CHO GIẢNG VIÊN ── */}
      {isAssignModalOpen && createPortal(
        <div
          onClick={() => setIsAssignModalOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 cursor-default"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">Ma trận cho Giảng viên</h3>
                <p className="text-xs text-slate-500 font-normal">
                  Khởi tạo chỉ tiêu và phân công soạn đề thi định kỳ cho giảng viên
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Sự kiện áp dụng *</label>
                  <select
                    value={assignEventId}
                    onChange={(e) => {
                      const newId = e.target.value;
                      setAssignEventId(newId);
                      const ev = events.find((item) => (item._id || item.id) === newId);
                      if (ev?.fields && ev.fields.length > 0) {
                        setAssignField(ev.fields[0].name || (ev.fields[0] as any).fieldName || "");
                      } else {
                        setAssignField("");
                      }
                      if (ev?.teacherDeadline) {
                        setAssignDeadline(ev.teacherDeadline);
                      }
                      if (ev?.duration) {
                        setAssignDuration(ev.duration);
                      }
                    }}
                    className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white outline-none cursor-pointer"
                    required
                  >
                    {events.map((ev) => (
                      <option key={ev._id || ev.id} value={ev._id || ev.id}>
                        {ev.name} ({ev.period})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Lĩnh vực thuộc sự kiện *</label>
                  <select
                    value={assignField}
                    onChange={(e) => setAssignField(e.target.value)}
                    className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white outline-none cursor-pointer"
                    required
                  >
                    {availableFieldsForAssign.length > 0 ? (
                      availableFieldsForAssign.map((f, idx) => (
                        <option key={idx} value={f.name}>
                          {f.name}
                        </option>
                      ))
                    ) : (
                      <option value="">-- Sự kiện này chưa có lĩnh vực --</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Giảng viên đảm nhận *</label>
                  {teachersList.length > 0 ? (
                    <select
                      value={assignTeacherName}
                      onChange={(e) => setAssignTeacherName(e.target.value)}
                      className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white outline-none cursor-pointer"
                      required
                    >
                      {teachersList.map((t) => (
                        <option key={t._id} value={t.full_name}>
                          {t.full_name} ({t.email})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={assignTeacherName}
                      onChange={(e) => setAssignTeacherName(e.target.value)}
                      placeholder="Nhập tên giảng viên..."
                      className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
                      required
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Tên khóa học / Chuyên đề *</label>
                  <input
                    type="text"
                    value={assignCourse}
                    onChange={(e) => setAssignCourse(e.target.value)}
                    placeholder="Ví dụ: ReactJS & TypeScript Chuyên Sâu"
                    className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Hạn giảng viên nộp đề</label>
                  <input
                    type="datetime-local"
                    value={assignDeadline}
                    onChange={(e) => setAssignDeadline(e.target.value)}
                    className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Thời lượng làm bài (phút)</label>
                  <input
                    type="number"
                    value={assignDuration}
                    onChange={(e) => setAssignDuration(Number(e.target.value))}
                    className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-[7px] p-3.5 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold text-slate-800">Cấu hình ma trận đề thi</span>
                  <div className="flex items-center gap-1 text-xs">
                    <span className="text-slate-500 font-medium">Tổng số câu:</span>
                    <input
                      type="number"
                      value={assignMatrix.total}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, total: Number(e.target.value) })}
                      className="w-16 h-7 text-xs font-bold text-center border border-slate-200 rounded-[7px] bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Dễ (câu)</label>
                    <input
                      type="number"
                      value={assignMatrix.easy}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, easy: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Trung bình (câu)</label>
                    <input
                      type="number"
                      value={assignMatrix.medium}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, medium: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Khó (câu)</label>
                    <input
                      type="number"
                      value={assignMatrix.hard}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, hard: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">1 đáp án</label>
                    <input
                      type="number"
                      value={assignMatrix.single}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, single: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Nhiều đáp án</label>
                    <input
                      type="number"
                      value={assignMatrix.multi}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, multi: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Đúng/Sai</label>
                    <input
                      type="number"
                      value={assignMatrix.tf}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, tf: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Tự luận</label>
                    <input
                      type="number"
                      value={assignMatrix.essay}
                      onChange={(e) => setAssignMatrix({ ...assignMatrix, essay: Number(e.target.value) })}
                      className="w-full h-8 text-xs rounded-[7px] mt-1 bg-white border border-slate-200 px-2 font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Yêu cầu / Ghi chú cho Giảng viên</label>
                <textarea
                  rows={2}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Ghi chú về phạm vi kiến thức, các bài học trọng tâm cần ra đề..."
                  className="w-full rounded-[7px] border border-slate-200 p-2.5 text-xs outline-none bg-white focus:ring-2 focus:ring-[#0056D2]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="h-9 px-4 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAssign || availableFieldsForAssign.length === 0}
                  className="h-9 px-5 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold text-xs rounded-[7px] shadow-xs cursor-pointer disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isSubmittingAssign ? "Đang giao..." : "Giao đề ngay"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
