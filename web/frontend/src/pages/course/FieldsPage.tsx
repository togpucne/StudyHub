/**
 * FieldsPage.tsx — Admin Categories / Fields Management Page
 * Giao diện basic, sạch sẽ, định dạng chuẩn 100% giống trang Teacher & User Management (Navy Blue #0056D2, Slate Gray, White, Dark Slate text).
 * Tabs:
 *  - Lĩnh vực chính thức
 *  - Đề xuất giảng viên (với Nút Duyệt, Từ chối, Xóa)
 */

import { useState, useEffect, useCallback, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Trash2,
  X,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Code,
  Cpu,
  Database,
  Layout,
  Shield,
  Terminal,
  Globe,
  Award,
  Sparkles,
  Smartphone,
  Layers,
  Wrench,
  Palette,
  BarChart3,
  Cloud,
  Clock,
  XCircle,
  Check,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

// ── Icon Configurations ───────────────────────────────────────────────────────
interface IconOption {
  name: string;
  label: string;
  Icon: LucideIcon;
}

const ICON_LIST: IconOption[] = [
  { name: "Code", label: "Lập trình", Icon: Code },
  { name: "Globe", label: "Web & Mạng", Icon: Globe },
  { name: "Cpu", label: "AI & Phần cứng", Icon: Cpu },
  { name: "Database", label: "Cơ sở dữ liệu", Icon: Database },
  { name: "Layout", label: "Thiết kế & UI/UX", Icon: Layout },
  { name: "Shield", label: "Bảo mật", Icon: Shield },
  { name: "Terminal", label: "DevOps & Hệ thống", Icon: Terminal },
  { name: "Smartphone", label: "Mobile App", Icon: Smartphone },
  { name: "Layers", label: "Phân tích hệ thống", Icon: Layers },
  { name: "BarChart3", label: "Dữ liệu", Icon: BarChart3 },
  { name: "Cloud", label: "Cloud Computing", Icon: Cloud },
  { name: "Palette", label: "Đồ họa", Icon: Palette },
  { name: "Wrench", label: "Kỹ thuật", Icon: Wrench },
  { name: "Sparkles", label: "Sáng tạo", Icon: Sparkles },
  { name: "Award", label: "Chứng chỉ", Icon: Award },
  { name: "BookOpen", label: "Học tập chung", Icon: BookOpen },
];

// ── Types ─────────────────────────────────────────────────────────────────────
interface TeacherUser {
  _id: string;
  name: string;
  email: string;
  role?: string;
  avatar?: string;
}

interface Field {
  _id: string;
  name: string;
  description: string;
  slug: string;
  icon?: string;
  isActive: boolean;
  status?: "approved" | "pending" | "rejected";
  isTeacherProposed?: boolean;
  created_by?: TeacherUser | string;
  courseCount: number;
  created_at: string;
}

// ── API helpers ───────────────────────────────────────────────────────────────
const API = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";

async function apiFetch(path: string, options?: RequestInit, customToken?: string) {
  const token =
    customToken ||
    localStorage.getItem("studyhub_token") ||
    localStorage.getItem("token") ||
    "";

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? "Lỗi không xác định");
  return data;
}

// ── Icon Display Helper ───────────────────────────────────────────────────────
function FieldIconDisplay({
  iconName,
  className = "h-4 w-4",
}: {
  iconName?: string;
  className?: string;
}) {
  const iconObj = ICON_LIST.find((i) => i.name === iconName) || ICON_LIST[0];
  const IconComponent = iconObj.Icon;
  return (
    <div className="w-8 h-8 rounded-[7px] flex items-center justify-center text-[#0056D2] bg-blue-50/90 border border-blue-100/80 shrink-0 shadow-2xs">
      <IconComponent className={className} />
    </div>
  );
}

// ── Modal component ───────────────────────────────────────────────────────────
interface ModalProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  loading: boolean;
  submitLabel: string;
  children: ReactNode;
}

function Modal({ title, onClose, onSubmit, loading, submitLabel, children }: ModalProps) {
  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md rounded-[7px] bg-white shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 font-sans cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 rounded-t-[7px]">
          <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {/* Body */}
        <div className="p-6 space-y-4">{children}</div>
        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-[7px]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-[7px] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Huỷ
          </button>
          <button
            onClick={onSubmit}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Reusable form fields ───────────────────────────────────────────────────────
interface FieldFormProps {
  name: string;
  desc: string;
  icon: string;
  onNameChange: (v: string) => void;
  onDescChange: (v: string) => void;
  onIconChange: (v: string) => void;
}

function FieldForm({
  name,
  desc,
  icon,
  onNameChange,
  onDescChange,
  onIconChange,
}: FieldFormProps) {
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [iconSearch, setIconSearch] = useState("");

  const selectedIconObj = ICON_LIST.find((i) => i.name === icon) || ICON_LIST[0];
  const SelectedIcon = selectedIconObj.Icon;

  const filteredIcons = ICON_LIST.filter(
    (item) =>
      item.name.toLowerCase().includes(iconSearch.toLowerCase()) ||
      item.label.toLowerCase().includes(iconSearch.toLowerCase())
  );

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* 1. Tên lĩnh vực */}
      <div className="space-y-1">
        <label className="block text-xs font-bold text-slate-700">
          Tên lĩnh vực <span className="text-rose-500">*</span>
        </label>
        <input
          id="field-name-input"
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Lập trình Web..."
          autoFocus
          className="w-full bg-white border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium transition-all"
        />
      </div>

      {/* 2. Icon */}
      <div className="space-y-1">
        <label className="block text-xs font-bold text-slate-700">
          Icon <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowIconPicker(!showIconPicker)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>{showIconPicker ? "Đóng chọn icon" : "chọn icon"}</span>
            </button>

            <span className="text-slate-400 font-bold text-xs">→</span>

            {/* Live preview */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-[7px] border border-slate-200 bg-slate-50">
              <div className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#0056D2] bg-blue-50 border border-blue-100/80 shadow-2xs transition-all">
                <SelectedIcon className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold text-slate-800">{selectedIconObj.label}</span>
            </div>
          </div>

          {/* Inline floating popover */}
          {showIconPicker && (
            <div className="absolute top-full left-0 mt-2.5 z-[60] w-80 rounded-[7px] bg-white border border-slate-200 shadow-2xl p-3 space-y-2.5 animate-in fade-in zoom-in-95 font-sans">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-extrabold text-slate-800 text-xs">Chọn biểu tượng</span>
                <button
                  type="button"
                  onClick={() => setShowIconPicker(false)}
                  className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                <input
                  type="text"
                  value={iconSearch}
                  onChange={(e) => setIconSearch(e.target.value)}
                  placeholder="Tìm icon (Code, Web, AI...)..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-[7px] pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto p-0.5">
                {filteredIcons.map((item) => {
                  const ItemIcon = item.Icon;
                  const isSelected = item.name === icon;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      title={item.label}
                      onClick={() => {
                        onIconChange(item.name);
                        setShowIconPicker(false);
                      }}
                      className={`flex flex-col items-center justify-center gap-1 p-2 rounded-[7px] border transition-all cursor-pointer ${isSelected
                        ? "bg-blue-50 text-[#0056D2] border-[#0056D2] shadow-2xs font-bold ring-1 ring-[#0056D2]"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                    >
                      <ItemIcon className="h-4 w-4" />
                      <span className="text-[9px] truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Mô tả ngắn */}
      <div className="space-y-1">
        <label className="block text-xs font-bold text-slate-700">Mô tả ngắn</label>
        <textarea
          id="field-desc-input"
          value={desc}
          onChange={(e) => onDescChange(e.target.value)}
          placeholder="Mô tả ngắn về lĩnh vực này..."
          rows={3}
          className="w-full bg-white border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium resize-none transition-all"
        />
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminFieldsPage() {
  const { token } = useAuth();
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Tab state
  const [activeTab, setActiveTab] = useState<"official" | "proposals">("official");

  // Modal state
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<Field | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Field | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formIcon, setFormIcon] = useState("Code");

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchFields = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/admin/fields", undefined, token ?? undefined);
      setFields(res.data ?? []);
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Tải danh sách thất bại");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchFields();
  }, [fetchFields]);

  // ── Toast ──────────────────────────────────────────────────────────────────
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  // ── Approve Proposal ───────────────────────────────────────────────────────
  const handleApprove = async (id: string) => {
    try {
      setSubmitting(true);
      await apiFetch(`/admin/fields/${id}/approve`, { method: "PUT" }, token ?? undefined);
      showToast("success", "Đã duyệt lĩnh vực thành công!");
      fetchFields();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Duyệt thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Reject Proposal ────────────────────────────────────────────────────────
  const handleReject = async (id: string) => {
    try {
      setSubmitting(true);
      await apiFetch(`/admin/fields/${id}/reject`, { method: "PUT" }, token ?? undefined);
      showToast("success", "Đã từ chối đề xuất lĩnh vực!");
      fetchFields();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Từ chối thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Create ─────────────────────────────────────────────────────────────────
  const openCreate = () => {
    setFormName("");
    setFormDesc("");
    setFormIcon("Code");
    setShowCreate(true);
  };

  const handleCreate = async () => {
    if (!formName.trim()) return showToast("error", "Vui lòng nhập tên lĩnh vực");
    try {
      setSubmitting(true);
      await apiFetch(
        "/admin/fields",
        {
          method: "POST",
          body: JSON.stringify({
            name: formName,
            description: formDesc,
            icon: formIcon,
          }),
        },
        token ?? undefined
      );
      showToast("success", "Tạo lĩnh vực thành công");
      setShowCreate(false);
      fetchFields();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Tạo thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Edit ───────────────────────────────────────────────────────────────────
  const openEdit = (field: Field) => {
    setEditTarget(field);
    setFormName(field.name);
    setFormDesc(field.description || "");
    setFormIcon(field.icon || "Code");
  };

  const handleEdit = async () => {
    if (!editTarget || !formName.trim()) return showToast("error", "Vui lòng nhập tên lĩnh vực");
    try {
      setSubmitting(true);
      await apiFetch(
        `/admin/fields/${editTarget._id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            name: formName,
            description: formDesc,
            icon: formIcon,
          }),
        },
        token ?? undefined
      );
      showToast("success", "Cập nhật thành công");
      setEditTarget(null);
      fetchFields();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Cập nhật thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSubmitting(true);
      await apiFetch(`/admin/fields/${deleteTarget._id}`, { method: "DELETE" }, token ?? undefined);
      showToast("success", "Đã xoá lĩnh vực");
      setDeleteTarget(null);
      fetchFields();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Xoá thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // ── Tab Filters ────────────────────────────────────────────────────────────
  const officialFields = fields.filter((f) => !f.status || f.status === "approved");
  const proposalFields = fields.filter((f) => f.status === "pending");
  const pendingCount = proposalFields.length;

  const currentTabList = activeTab === "official" ? officialFields : proposalFields;

  // ── Search & Filter ────────────────────────────────────────────────────────
  const filtered = currentTabList.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.description.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedFields = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Toast notification ── */}
      {toast &&
        createPortal(
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-4 duration-200 pointer-events-none font-sans">
            <div
              className={`flex items-center gap-2.5 rounded-[7px] px-5 py-3 text-xs sm:text-sm font-bold shadow-2xl border transition-all ${toast.type === "success"
                ? "bg-slate-900 text-white border-slate-800 shadow-slate-900/20"
                : "bg-rose-600 text-white border-rose-700 shadow-rose-600/20"
                }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="h-4.5 w-4.5 text-rose-200 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </div>
          </div>,
          document.body
        )}

      {/* ── Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Lĩnh vực
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý các ngành, danh mục bài học và xét duyệt đề xuất lĩnh vực từ Giảng viên.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            id="btn-create-field"
            onClick={openCreate}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Thêm lĩnh vực
          </button>
        </div>
      </div>

      {/* ── Tabs Navigation Header ── */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
        <button
          onClick={() => setActiveTab("official")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border ${activeTab === "official"
            ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
        >
          Danh sách ({officialFields.length})
        </button>

        <button
          onClick={() => setActiveTab("proposals")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border flex items-center gap-2 ${activeTab === "proposals"
            ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
        >
          <span>Đề xuất ({proposalFields.length})</span>
        </button>
      </div>

      {/* ── Main Content Card ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* ── Search Bar ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              id="field-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm lĩnh vực..."
              className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
            />
          </div>

          {search && (
            <button
              onClick={() => setSearch("")}
              className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] cursor-pointer transition-colors"
            >
              Xóa tìm kiếm
            </button>
          )}
        </div>

        {/* ── Table ── */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-[#0056D2]" />
              <span className="text-xs font-semibold">Đang tải danh sách lĩnh vực...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-8 space-y-2">
              <p className="text-sm font-bold text-slate-800">
                {search
                  ? "Không tìm thấy lĩnh vực phù hợp"
                  : activeTab === "official"
                    ? "Chưa có lĩnh vực chính thức nào"
                    : "Chưa có đề xuất lĩnh vực nào từ Giảng viên"}
              </p>
              <p className="text-xs text-slate-500">
                {search ? "Hãy thử tìm kiếm với từ khóa khác." : "Dữ liệu sẽ xuất hiện tự động khi có cập nhật."}
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                  <th className="py-3.5 px-4 font-extrabold">TÊN LĨNH VỰC</th>
                  <th className="py-3.5 px-4 font-extrabold hidden md:table-cell">MÔ TẢ</th>
                  {activeTab === "proposals" && (
                    <th className="py-3.5 px-4 font-extrabold">GIẢNG VIÊN ĐỀ XUẤT</th>
                  )}
                  {activeTab === "proposals" && (
                    <th className="py-3.5 px-4 font-extrabold text-center w-28">TRẠNG THÁI</th>
                  )}
                  {activeTab === "official" && (
                    <th className="py-3.5 px-4 font-extrabold text-center w-28">KHÓA HỌC</th>
                  )}
                  <th className="py-3.5 px-4 font-extrabold text-center w-32 hidden sm:table-cell">NGÀY TẠO</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-44">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 font-medium">
                {paginatedFields.map((field, idx) => {
                  const creatorObj = typeof field.created_by === "object" ? field.created_by : null;
                  const status = field.status || "approved";

                  return (
                    <tr key={field._id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">
                      {/* STT */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                        {startIndex + idx + 1}
                      </td>

                      {/* Field Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <FieldIconDisplay iconName={field.icon} />
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{field.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">{field.slug}</div>
                          </div>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="py-3.5 px-4 hidden md:table-cell">
                        <p className="text-slate-600 line-clamp-2 max-w-xs text-xs leading-relaxed font-normal">
                          {field.description || <span className="italic text-slate-400">Chưa có mô tả</span>}
                        </p>
                      </td>

                      {/* Giảng viên đề xuất (Tab Proposals) */}
                      {activeTab === "proposals" && (
                        <td className="py-3.5 px-4">
                          {creatorObj ? (
                            <div>
                              <div className="font-bold text-slate-900">{creatorObj.name}</div>
                              <div className="text-[11px] text-slate-400">{creatorObj.email}</div>
                            </div>
                          ) : (
                            <span className="italic text-slate-400">Giảng viên</span>
                          )}
                        </td>
                      )}

                      {/* Trạng thái (Tab Proposals) */}
                      {activeTab === "proposals" && (
                        <td className="py-3.5 px-4 text-center">
                          {status === "approved" ? (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-[7px] text-[11px] font-bold">
                              Đã duyệt
                            </span>
                          ) : status === "pending" ? (
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-[7px] text-[11px] font-bold">
                              Chờ duyệt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-[7px] text-[11px] font-bold">
                              Từ chối
                            </span>
                          )}
                        </td>
                      )}

                      {/* Course Count (Tab Official) */}
                      {activeTab === "official" && (
                        <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-700">
                          {field.courseCount}
                        </td>
                      )}

                      {/* Created Date */}
                      <td className="py-3.5 px-4 text-center hidden sm:table-cell text-xs text-slate-500 font-medium whitespace-nowrap">
                        {new Date(field.created_at).toLocaleDateString("vi-VN")}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {activeTab === "proposals" && status === "pending" && (
                            <button
                              onClick={() => handleApprove(field._id)}
                              disabled={submitting}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-[7px] px-2.5 py-1 transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                            >
                              <Check className="h-3.5 w-3.5" /> Duyệt
                            </button>
                          )}

                          {activeTab === "official" && (
                            <button
                              onClick={() => openEdit(field)}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] px-3 py-1 transition-colors cursor-pointer"
                            >
                              Sửa
                            </button>
                          )}

                          <button
                            onClick={() => setDeleteTarget(field)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] px-2.5 py-1 transition-colors cursor-pointer"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Table Footer & Pagination ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-500 font-medium">
            Hiển thị{" "}
            <span className="font-bold text-slate-800">
              {filtered.length > 0 ? startIndex + 1 : 0} - {Math.min(startIndex + ITEMS_PER_PAGE, filtered.length)}
            </span>{" "}
            / <span className="font-bold text-slate-800">{filtered.length}</span> lĩnh vực
          </p>
          {filtered.length > 0 && (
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

                return pageNumbers.map((item, idx) => {
                  if (item === "...") {
                    return (
                      <span key={`dots-f-${idx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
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
                      className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${currentPage === pageNum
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

      {/* ── Create Modal ── */}
      {showCreate && (
        <Modal
          title="Tạo lĩnh vực mới"
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
          loading={submitting}
          submitLabel="Tạo lĩnh vực"
        >
          <FieldForm
            name={formName}
            desc={formDesc}
            icon={formIcon}
            onNameChange={setFormName}
            onDescChange={setFormDesc}
            onIconChange={setFormIcon}
          />
        </Modal>
      )}

      {/* ── Edit Modal ── */}
      {editTarget && (
        <Modal
          title="Chỉnh sửa lĩnh vực"
          onClose={() => setEditTarget(null)}
          onSubmit={handleEdit}
          loading={submitting}
          submitLabel="Lưu thay đổi"
        >
          <FieldForm
            name={formName}
            desc={formDesc}
            icon={formIcon}
            onNameChange={setFormName}
            onDescChange={setFormDesc}
            onIconChange={setFormIcon}
          />
        </Modal>
      )}

      {/* ── Delete Confirm Modal ── */}
      {deleteTarget &&
        createPortal(
          <div
            onClick={() => setDeleteTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] shadow-2xl w-full max-w-md p-6 border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 font-sans cursor-default"
            >
              <div className="flex items-center gap-3 text-rose-600">
                <div className="h-10 w-10 rounded-[7px] bg-rose-50 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">Xác nhận xóa lĩnh vực</h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Lĩnh vực <strong className="text-slate-900">"{deleteTarget.name}"</strong> sẽ bị xóa khỏi hệ thống
                và được gỡ khỏi tất cả {deleteTarget.courseCount || 0} khóa học liên quan.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  onClick={handleDelete}
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
