/**
 * TeacherFieldsPage.tsx — Teacher Field Configuration & Proposal Page
 * Giảng viên có thể đề xuất lĩnh vực mới (với Tên *, Icon *, Mô tả) và xem / xóa các đề xuất của mình.
 */

import { useState, useEffect, useCallback, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Trash2,
  X,
  BookOpen,
  Loader2,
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
  FolderTree,
  Clock,
  CheckCircle2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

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

interface FieldItem {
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

  const filteredIcons = ICON_LIST.filter(
    (item) =>
      item.name.toLowerCase().includes(iconSearch.toLowerCase()) ||
      item.label.toLowerCase().includes(iconSearch.toLowerCase())
  );

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Tên lĩnh vực */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5">
          Tên lĩnh vực <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Lập trình Web, AI, Thiết kế..."
          className="w-full h-10 px-3.5 rounded-[7px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/30 focus:border-[#0056D2] transition-all bg-white"
        />
      </div>

      {/* Select Icon */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5">
          Icon đại diện <span className="text-rose-500">*</span>
        </label>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowIconPicker(!showIconPicker)}
            className="px-3.5 h-10 rounded-[7px] border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            {showIconPicker ? "Đóng chọn icon" : "Chọn biểu tượng"}
          </button>

          <span className="text-slate-400 font-bold">→</span>

          {/* Live Preview */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-[7px] border border-blue-100 bg-blue-50/70">
            <FieldIconDisplay iconName={icon} className="h-4 w-4" />
            <span className="font-bold text-slate-800 text-xs">
              {selectedIconObj.label}
            </span>
          </div>
        </div>

        {/* Popover Picker */}
        {showIconPicker && (
          <div className="mt-2.5 p-3 rounded-[7px] border border-slate-200 bg-white shadow-xl space-y-2.5 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Chọn biểu tượng
              </span>
              <button
                type="button"
                onClick={() => setShowIconPicker(false)}
                className="text-slate-400 hover:text-slate-600 text-xs cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              placeholder="Tìm icon (Code, Web, AI...)..."
              value={iconSearch}
              onChange={(e) => setIconSearch(e.target.value)}
              className="w-full h-8 px-2.5 rounded-[7px] border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#0056D2]"
            />

            <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
              {filteredIcons.map((item) => {
                const ItemIcon = item.Icon;
                const isSelected = item.name === icon;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      onIconChange(item.name);
                      setShowIconPicker(false);
                    }}
                    className={`p-2 rounded-[7px] border text-center flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#0056D2] bg-blue-50 text-[#0056D2] font-bold"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <ItemIcon className="h-4 w-4" />
                    <span className="text-[10px] truncate w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mô tả ngắn */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5">
          Mô tả chi tiết
        </label>
        <textarea
          rows={3}
          value={desc}
          onChange={(e) => onDescChange(e.target.value)}
          placeholder="Mô tả tóm tắt nội dung thuộc lĩnh vực này..."
          className="w-full p-3 rounded-[7px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/30 focus:border-[#0056D2] transition-all bg-white"
        />
      </div>
    </div>
  );
}

// ── MAIN TEACHER FIELDS PAGE COMPONENT ─────────────────────────────────────────
export default function TeacherFieldsPage() {
  const { user, token: authContextToken } = useAuth();
  const token =
    authContextToken ||
    localStorage.getItem("studyhub_token") ||
    localStorage.getItem("token") ||
    "";

  const [fields, setFields] = useState<FieldItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modal states
  const [showProposeModal, setShowProposeModal] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  // Form states
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formIcon, setFormIcon] = useState("Code");

  // Fetch Teacher fields
  const fetchFields = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/teacher/fields", {}, token);
      if (res.success) {
        setFields(res.data || []);
      }
    } catch (err: any) {
      toast.error(err.message || "Không thể tải danh sách lĩnh vực");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchFields();
  }, [fetchFields]);

  // Open modal
  const handleOpenPropose = () => {
    setFormName("");
    setFormDesc("");
    setFormIcon("Code");
    setShowProposeModal(true);
  };

  // Submit Proposal
  const handleSubmitProposal = async () => {
    if (!formName.trim()) {
      toast.error("Vui lòng nhập Tên lĩnh vực bắt buộc");
      return;
    }

    try {
      setModalLoading(true);
      const res = await apiFetch(
        "/teacher/fields",
        {
          method: "POST",
          body: JSON.stringify({
            name: formName.trim(),
            description: formDesc.trim(),
            icon: formIcon,
          }),
        },
        token
      );

      if (res.success) {
        toast.success(res.message || "Gửi đề xuất lĩnh vực mới thành công!");
        setShowProposeModal(false);
        fetchFields();
      }
    } catch (err: any) {
      toast.error(err.message || "Không thể gửi đề xuất lĩnh vực");
    } finally {
      setModalLoading(false);
    }
  };

  // Delete proposed field
  const handleDeleteProposal = async (id: string, name: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa đề xuất lĩnh vực "${name}"?`)) return;

    try {
      const res = await apiFetch(
        `/teacher/fields/${id}`,
        { method: "DELETE" },
        token
      );
      if (res.success) {
        toast.success("Đã xóa đề xuất lĩnh vực thành công");
        fetchFields();
      }
    } catch (err: any) {
      toast.error(err.message || "Không thể xóa đề xuất lĩnh vực");
    }
  };

  // Filter fields
  const filteredFields = fields.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full space-y-6 font-sans text-slate-800 pb-20">
      {/* ── TOP HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            Cấu hình lĩnh vực
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý và đề xuất thêm lĩnh vực chuyên môn mới cho hệ thống đào tạo.
          </p>
        </div>

        <button
          onClick={handleOpenPropose}
          className="bg-[#0056D2] hover:bg-[#0044a8] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs shadow-xs transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Đề xuất lĩnh vực mới
        </button>
      </div>

      {/* ── MAIN TABLE CONTAINER ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs space-y-4">
        {/* Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm lĩnh vực..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 hover:bg-slate-100/70 border border-slate-200 rounded-[7px] pl-10 pr-4 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all"
            />
          </div>

          <span className="text-xs text-slate-400 font-medium">
            Tổng số: <strong className="text-slate-700 font-bold">{filteredFields.length}</strong> lĩnh vực
          </span>
        </div>

        {/* Table View */}
        {loading ? (
          <div className="flex flex-col items-center justify-center min-h-[250px] gap-2 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-[#0056D2]" />
            <p className="text-xs font-medium">Đang tải thông tin lĩnh vực...</p>
          </div>
        ) : filteredFields.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-[7px] border border-dashed border-slate-200 p-8 space-y-3">
            <div className="h-12 w-12 rounded-full bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto">
              <FolderTree className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              {search ? "Không tìm thấy lĩnh vực khớp với từ khóa" : "Chưa có đề xuất lĩnh vực nào"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {search ? "Thử tìm kiếm với từ khóa khác." : "Bạn có thể tự do đề xuất thêm lĩnh vực chuyên môn mới cho hệ thống."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[7px] border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">STT</th>
                  <th className="py-3 px-4">TÊN LĨNH VỰC</th>
                  <th className="py-3 px-4">MÔ TẢ</th>
                  <th className="py-3 px-4 text-center">TRẠNG THÁI</th>
                  <th className="py-3 px-4">NGÀY TẠO</th>
                  <th className="py-3 px-4 text-right">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 bg-white">
                {filteredFields.map((field, idx) => {
                  const isCreator =
                    (typeof field.created_by === "object"
                      ? field.created_by?._id
                      : field.created_by) === user?.id;

                  const status = field.status || "approved";

                  return (
                    <tr key={field._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* STT */}
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-400">
                        {idx + 1}
                      </td>

                      {/* Tên lĩnh vực */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <FieldIconDisplay iconName={field.icon} />
                          <div>
                            <h4 className="font-bold text-sm text-slate-900">
                              {field.name}
                            </h4>
                            <span className="text-[11px] text-slate-400 font-mono">
                              /{field.slug}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Mô tả */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {field.description || "—"}
                        </p>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-3.5 px-4 text-center">
                        {status === "approved" ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-[7px] text-[11px] font-bold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Chính thức
                          </span>
                        ) : status === "pending" ? (
                          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-[7px] text-[11px] font-bold">
                            <Clock className="h-3.5 w-3.5" /> Chờ duyệt
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-[7px] text-[11px] font-bold">
                            <XCircle className="h-3.5 w-3.5" /> Từ chối
                          </span>
                        )}
                      </td>

                      {/* Ngày tạo */}
                      <td className="py-3.5 px-4 text-slate-500 text-xs">
                        {new Date(field.created_at).toLocaleDateString("vi-VN")}
                      </td>

                      {/* Thao tác */}
                      <td className="py-3.5 px-4 text-right">
                        {status !== "approved" ? (
                          <button
                            onClick={() => handleDeleteProposal(field._id, field.name)}
                            className="px-2.5 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-[7px] transition-colors cursor-pointer border border-rose-200 inline-flex items-center gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Xóa
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Đã duyệt (Chính thức)</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── PROPOSE FIELD MODAL ── */}
      {showProposeModal && (
        <Modal
          title="Đề xuất Lĩnh vực mới"
          onClose={() => setShowProposeModal(false)}
          onSubmit={handleSubmitProposal}
          loading={modalLoading}
          submitLabel="Gửi đề xuất"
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
    </div>
  );
}
