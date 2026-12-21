import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ChevronLeft,
  Save,
  Check,
  X,
  FileText,
  Palette,
} from "lucide-react";
import { toast } from "sonner";
import {
  certificateService,
  CertificateData,
} from "@/services/certificate/certificate.service";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

// ---- Design options -------------------------------------------------------
export const TEMPLATES = [
  { id: "tpl-01", name: "Mẫu cổ điển", variant: "ornate" },
  { id: "tpl-02", name: "Mẫu hiện đại Wave", variant: "wave" },
  { id: "tpl-03", name: "Mẫu Khung đôi", variant: "double-border" },
  { id: "tpl-04", name: "Mẫu Minimal Line", variant: "minimal-line" },
  { id: "tpl-05", name: "Mẫu Corner Block", variant: "corner-blocks" },
];

export const COLORS = [
  { id: "navy", hex: "#1e3a5f" },
  { id: "emerald", hex: "#15803d" },
  { id: "violet", hex: "#6d28d9" },
  { id: "rose", hex: "#be123c" },
  { id: "amber", hex: "#b45309" },
  { id: "gold", hex: "#a16207" },
];

export const ASPECT_RATIOS = [
  { id: "16:9", label: "16:9 HD (Ngang)", width: 600, height: 338 },
  { id: "4:3", label: "4:3 Chuẩn (Ngang)", width: 600, height: 450 },
  { id: "A4_landscape", label: "A4 Ngang (297x210)", width: 600, height: 424 },
  { id: "A4_portrait", label: "A4 Dọc (210x297)", width: 420, height: 594 },
];

export const FONT_FAMILIES = [
  { id: "serif", label: "Georgia (Serif cổ điển)" },
  { id: "sans", label: "Inter (Sans-serif hiện đại)" },
  { id: "playfair", label: "Playfair (Sang trọng)" },
  { id: "mono", label: "Courier (Kỹ thuật)" },
];

// ---- Date & Color Helper Functions ---------------------------------------
export function toInputDateValue(str: string): string {
  if (!str) return new Date().toISOString().split("T")[0];
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split("/");
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  return new Date().toISOString().split("T")[0];
}

export function formatDisplayDate(str: string): string {
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-");
    return `${d}/${m}/${y}`;
  }
  return str;
}

export function resolveTemplateVariant(templateId?: string): string {
  if (!templateId) return "ornate";
  const found = TEMPLATES.find((t) => t.id === templateId || t.variant === templateId);
  if (found) return found.variant;
  if (["ornate", "wave", "double-border", "minimal-line", "corner-blocks"].includes(templateId)) {
    return templateId;
  }
  return "ornate";
}

export function getColorHex(colorId?: string, customColor?: string): string {
  if (colorId === "custom") {
    return customColor && customColor.startsWith("#") ? customColor : COLORS[0].hex;
  }
  const found = COLORS.find((c) => c.id === colorId);
  if (found) return found.hex;
  if (colorId && colorId.startsWith("#")) return colorId;
  if (customColor && customColor.startsWith("#")) return customColor;
  return COLORS[0].hex;
}

// ---- Small preview thumbnail for the template list --------------------------
export function TemplateThumb({
  variant,
  color,
  size = 64,
}: {
  variant: string;
  color: string;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 260 160" width="100%" height={size} style={{ background: "#fff" }}>
      {variant === "ornate" && (
        <>
          <rect x="6" y="6" width="248" height="148" fill="none" stroke={color} strokeWidth="2" />
          <rect x="12" y="12" width="236" height="136" fill="none" stroke={color} strokeWidth="0.75" />
          <rect x="65" y="60" width="130" height="10" fill={color} opacity="0.85" />
          <line x1="55" y1="90" x2="205" y2="90" stroke={color} strokeWidth="0.75" />
          <circle cx="130" cy="118" r="10" fill="none" stroke={color} strokeWidth="1.5" />
        </>
      )}
      {variant === "wave" && (
        <>
          <path d="M0,160 C50,120 30,60 100,0 L0,0 Z" fill={color} opacity="0.25" />
          <rect x="90" y="55" width="120" height="9" fill="#1f2937" opacity="0.85" />
          <rect x="90" y="72" width="90" height="10" fill={color} />
        </>
      )}
      {variant === "double-border" && (
        <>
          <rect x="8" y="8" width="244" height="144" fill="none" stroke={color} strokeWidth="3" />
          <rect x="16" y="16" width="228" height="128" fill="none" stroke={color} strokeWidth="1" />
          <rect x="90" y="40" width="80" height="9" fill={color} />
        </>
      )}
      {variant === "minimal-line" && (
        <>
          <line x1="14" y1="14" x2="14" y2="146" stroke={color} strokeWidth="2" />
          <line x1="14" y1="14" x2="60" y2="14" stroke={color} strokeWidth="2" />
          <line x1="14" y1="146" x2="60" y2="146" stroke={color} strokeWidth="2" />
          <line x1="246" y1="14" x2="246" y2="146" stroke={color} strokeWidth="2" />
          <line x1="200" y1="14" x2="246" y2="14" stroke={color} strokeWidth="2" />
          <line x1="200" y1="146" x2="246" y2="146" stroke={color} strokeWidth="2" />
          <rect x="85" y="55" width="90" height="8" fill={color} />
        </>
      )}
      {variant === "corner-blocks" && (
        <>
          <polygon points="0,0 55,0 0,55" fill={color} opacity="0.85" />
          <polygon points="260,160 205,160 260,105" fill={color} opacity="0.5" />
          <rect x="70" y="45" width="120" height="10" fill="#1f2937" />
        </>
      )}
    </svg>
  );
}

// ---- Full live preview ----------------------------------------------------
export function CertificatePreview({
  variant,
  color,
  studentName,
  courseName,
  date,
  instructor,
  aspectRatio = "16:9",
  customFields = [],
  fontFamily = "serif",
  sealText = "STUDYHUB",
  tokenId,
  certId,
  qrUrl,
  showQr = false,
}: {
  variant: string;
  color: string;
  studentName: string;
  courseName: string;
  date: string;
  instructor: string;
  aspectRatio?: string;
  customFields?: any[];
  fontFamily?: string;
  sealText?: string;
  tokenId?: number | string;
  certId?: string;
  qrUrl?: string;
  showQr?: boolean;
}) {
  const aspectConfig = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];
  const W = aspectConfig.width;
  const H = aspectConfig.height;

  const effectiveTokenId = tokenId || 1;
  const targetId = effectiveTokenId || certId || 1;
  const qrCodeUrl = qrUrl || `${typeof window !== "undefined" ? window.location.origin : ""}/verify/${targetId}`;

  const fontStyle =
    fontFamily === "sans"
      ? "'Segoe UI', Roboto, -apple-system, sans-serif"
      : fontFamily === "mono"
      ? "'Courier New', Consolas, monospace"
      : fontFamily === "playfair"
      ? "'Times New Roman', 'Playfair Display', Georgia, serif"
      : "'Times New Roman', 'Segoe UI', Georgia, serif";

  const displayDate = formatDisplayDate(date);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full">
      <rect x="0" y="0" width={W} height={H} fill="#ffffff" />

      {variant === "ornate" && (
        <>
          <rect x="14" y="14" width={W - 28} height={H - 28} fill="none" stroke={color} strokeWidth="4" />
          <rect x="24" y="24" width={W - 48} height={H - 48} fill="none" stroke={color} strokeWidth="1" />
          {Array.from({ length: Math.floor(W / 32) }).map((_, i) => (
            <circle key={`t-${i}`} cx={24 + i * 32} cy={18} r="2.5" fill={color} opacity="0.5" />
          ))}
          {Array.from({ length: Math.floor(W / 32) }).map((_, i) => (
            <circle key={`b-${i}`} cx={24 + i * 32} cy={H - 18} r="2.5" fill={color} opacity="0.5" />
          ))}
        </>
      )}
      {variant === "wave" && (
        <>
          <path d={`M0,${H} C${W * 0.25},${H * 0.7} ${W * 0.15},${H * 0.3} ${W * 0.55},0 L0,0 Z`} fill={color} opacity="0.10" />
          <path d={`M0,${H} C${W * 0.18},${H * 0.75} ${W * 0.1},${H * 0.38} ${W * 0.38},0 L0,0 Z`} fill={color} opacity="0.22" />
        </>
      )}
      {variant === "double-border" && (
        <>
          <rect x="16" y="16" width={W - 32} height={H - 32} fill="none" stroke={color} strokeWidth="6" />
          <rect x="28" y="28" width={W - 56} height={H - 56} fill="none" stroke={color} strokeWidth="1.5" />
        </>
      )}
      {variant === "minimal-line" && (
        <>
          <line x1="28" y1="28" x2="28" y2={H - 28} stroke={color} strokeWidth="3" />
          <line x1="28" y1="28" x2="120" y2="28" stroke={color} strokeWidth="3" />
          <line x1="28" y1={H - 28} x2="120" y2={H - 28} stroke={color} strokeWidth="3" />
          <line x1={W - 28} y1="28" x2={W - 28} y2={H - 28} stroke={color} strokeWidth="3" />
          <line x1={W - 120} y1="28" x2={W - 28} y2="28" stroke={color} strokeWidth="3" />
          <line x1={W - 120} y1={H - 28} x2={W - 28} y2={H - 28} stroke={color} strokeWidth="3" />
        </>
      )}
      {variant === "corner-blocks" && (
        <>
          <polygon points={`0,0 120,0 0,120`} fill={color} opacity="0.85" />
          <polygon points={`${W},${H} ${W - 120},${H} ${W},${H - 120}`} fill={color} opacity="0.45" />
        </>
      )}

      {/* Content */}
      <text
        x={W / 2}
        y={H * 0.22}
        textAnchor="middle"
        fontSize={H < 400 ? "26" : "32"}
        fontWeight="700"
        fill="#1f2937"
        fontFamily={fontStyle}
      >
        CERTIFICATE
      </text>
      <text
        x={W / 2}
        y={H * 0.28}
        textAnchor="middle"
        fontSize="11"
        letterSpacing="3"
        fill="#64748b"
        fontFamily={fontStyle}
      >
        OF COMPLETION
      </text>

      <text x={W / 2} y={H * 0.36} textAnchor="middle" fontSize="12" fill="#94a3b8">
        This is to certify that
      </text>
      <text
        x={W / 2}
        y={H * 0.46}
        textAnchor="middle"
        fontSize={H < 400 ? "26" : "30"}
        fontFamily={fontStyle}
        fontStyle="italic"
        fill={color}
        fontWeight="600"
      >
        {studentName || "Tên học viên"}
      </text>
      <text x={W / 2} y={H * 0.54} textAnchor="middle" fontSize="12" fill="#94a3b8">
        has successfully completed the course
      </text>
      <text
        x={W / 2}
        y={H * 0.62}
        textAnchor="middle"
        fontSize={H < 400 ? "16" : "18"}
        fontWeight="600"
        fill="#1f2937"
        fontFamily={fontStyle}
      >
        {courseName || "Tên khóa học"}
      </text>

      {/* Dynamic Custom Fields */}
      {customFields && customFields.length > 0 && (
        <g transform={`translate(${W / 2}, ${H * 0.71})`}>
          {customFields.map((field, idx) => {
            const total = customFields.length;
            const itemWidth = 110;
            const startX = -((total - 1) * itemWidth) / 2;
            const posX = startX + idx * itemWidth;

            return (
              <g key={field.id || idx} transform={`translate(${posX}, 0)`}>
                <rect x="-48" y="-12" width="96" height="24" rx="6" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
                <text x="0" y="-1" textAnchor="middle" fontSize="7" fill="#64748b" fontWeight="500">
                  {field.label}
                </text>
                <text x="0" y="8" textAnchor="middle" fontSize="9" fill="#1e293b" fontWeight="700">
                  {field.value}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* Date */}
      <g transform={`translate(${W * 0.2}, ${H * 0.84})`}>
        <line x1="-36" y1="-15" x2="36" y2="-15" stroke="#cbd5e1" strokeWidth="1" />
        <text x="0" y="0" textAnchor="middle" fontSize="11" fill="#334155">
          {displayDate || "dd/mm/yyyy"}
        </text>
        <text x="0" y="14" textAnchor="middle" fontSize="9" fill="#94a3b8">
          Ngày cấp
        </text>
      </g>

      {/* Seal */}
      <g transform={`translate(${W * 0.5}, ${H * 0.83})`}>
        <circle cx="0" cy="0" r="20" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="0" cy="0" r="13" fill={color} opacity="0.15" />
        <text x="0" y="3" textAnchor="middle" fontSize="7" fill={color} fontWeight="700">
          {sealText || "STUDYHUB"}
        </text>
      </g>

      {/* Instructor */}
      <g transform={`translate(${W * 0.8}, ${H * 0.84})`}>
        <line x1="-36" y1="-15" x2="36" y2="-15" stroke="#cbd5e1" strokeWidth="1" />
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fontSize="11"
          fontFamily={fontStyle}
          fontStyle="italic"
          fill="#334155"
        >
          {instructor || "Tên giảng viên"}
        </text>
        <text x="0" y="14" textAnchor="middle" fontSize="9" fill="#94a3b8">
          Giảng viên
        </text>
      </g>
    </svg>
  );
}

// ---- Main editor component --------------------------------------------------
export default function CertificateDesignEditor() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const { canAccess, canAdd, canEdit } = usePermission("t_cert");

  const [title, setTitle] = useState(isEditMode ? "Mẫu chứng nhận" : "Mẫu 1");
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [colorId, setColorId] = useState(COLORS[0].id);
  const [customColorHex, setCustomColorHex] = useState("#1e3a5f");
  const [aspectRatio, setAspectRatio] = useState("16:9");

  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Nội dung mẫu để xem trước (Preview)
  const [studentName, setStudentName] = useState("Nguyễn Văn B");
  const [courseName, setCourseName] = useState("Khóa học Lập trình Web Fullstack");
  const [date, setDate] = useState("2026-08-20");
  const [instructor, setInstructor] = useState("Nguyễn Văn A");

  useEffect(() => {
    if (id) {
      loadCertificate(id);
    }
  }, [id]);

  const loadCertificate = async (certId: string) => {
    try {
      const data = await certificateService.getCertificateById(certId);
      if (data) {
        setTitle(data.title || "Mẫu 1");
        setTemplateId(data.template_id || TEMPLATES[0].id);
        setColorId(data.color_id || COLORS[0].id);
        if (data.custom_color) {
          setCustomColorHex(data.custom_color);
        }
        if (data.aspect_ratio) {
          setAspectRatio(data.aspect_ratio);
        }
        setStudentName(data.student_name || "Nguyễn Văn B");
        setCourseName(data.course_name || "Khóa học Lập trình Web Fullstack");
        setDate(toInputDateValue(data.issue_date || "2026-08-20"));
        setInstructor(data.instructor_name || "Nguyễn Văn A");
        setStatus(data.status === "inactive" ? "inactive" : "active");
      }
    } catch {
      toast.error("Không thể tải thông tin chứng nhận");
    }
  };

  const template = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const activeColorHex = getColorHex(colorId, customColorHex);

  const handleSave = async (andUse = false) => {
    if (!title.trim()) {
      toast.error("Vui lòng nhập tên mẫu chứng nhận (ví dụ: Mẫu 1, Mẫu 2...)");
      return;
    }

    setIsSaving(true);
    const payload: Partial<CertificateData> = {
      title: title.trim(),
      template_id: templateId,
      color_id: colorId,
      custom_color: customColorHex,
      aspect_ratio: aspectRatio,
      student_name: studentName,
      course_name: courseName,
      issue_date: formatDisplayDate(date),
      instructor_name: instructor,
      status: andUse ? "active" : status,
    };

    try {
      if (isEditMode && id) {
        await certificateService.updateCertificate(id, payload);
        toast.success(andUse ? "Đã lưu & áp dụng mẫu chứng nhận!" : "Đã cập nhật mẫu chứng nhận!");
      } else {
        await certificateService.createCertificate(payload);
        toast.success(andUse ? "Đã lưu & sử dụng mẫu chứng nhận mới!" : "Đã tạo mẫu chứng nhận mới!");
      }
      navigate("/teacher/certificates");
    } catch {
      toast.error("Không thể lưu chứng nhận. Vui lòng thử lại.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!canAccess || (isEditMode && !canEdit) || (!isEditMode && !canAdd)) {
    return <PermissionDeniedPage />;
  }

  return (
    <div className="w-full space-y-6 font-sans text-slate-900">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/teacher/certificates")}
            className="p-2 rounded-[7px] text-slate-500 hover:bg-slate-100 transition-colors border border-slate-200 cursor-pointer shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
                {isEditMode ? "Chỉnh sửa mẫu chứng nhận" : "Tạo mẫu chứng nhận mới"}
              </h1>
              <Select
                value={status}
                onValueChange={(val: "active" | "inactive") => setStatus(val)}
              >
                <SelectTrigger
                  className={cn(
                    "h-7 w-auto shrink-0 text-xs font-bold px-2.5 rounded-[7px] border cursor-pointer outline-none transition shadow-2xs gap-1.5",
                    status === "active"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/50"
                      : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/50"
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-[7px] border border-slate-200 shadow-md p-1 min-w-[145px]">
                  <SelectItem
                    value="active"
                    className="text-xs font-semibold text-slate-700 rounded-[5px] cursor-pointer hover:bg-emerald-50 hover:text-emerald-700 focus:bg-emerald-50 focus:text-emerald-700"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Hoạt động</span>
                    </div>
                  </SelectItem>
                  <SelectItem
                    value="inactive"
                    className="text-xs font-semibold text-slate-700 rounded-[5px] cursor-pointer hover:bg-slate-100 hover:text-slate-800 focus:bg-slate-100 focus:text-slate-800"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>Ngừng hoạt động</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Thiết kế mẫu phôi chứng nhận (chọn giao diện, màu sắc, nội dung mẫu xem trước).
            </p>
          </div>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsPreviewModalOpen(true)}
            className="rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs h-10 px-4 transition-all cursor-pointer shadow-2xs"
          >
            Xem trước
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(false)}
            className="rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs h-10 px-4 transition-all disabled:opacity-50 cursor-pointer shadow-2xs flex items-center gap-1.5"
          >
            <Save className="h-4 w-4 text-slate-500" />
            Lưu mẫu
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(true)}
            className="rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs h-10 px-5 shadow-xs transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            <Check className="h-4 w-4" />
            Lưu & Sử dụng
          </button>
        </div>
      </div>

      {/* Title Input Row */}
      <div className="bg-white p-4 rounded-[7px] border border-slate-200">
        <label className="block text-xs font-semibold uppercase text-slate-500 mb-2">
          Tên mẫu chứng nhận (Ví dụ: Mẫu 1, Mẫu 2, Mẫu Cổ Điển...)
        </label>
        <div className="relative">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tên mẫu (ví dụ: Mẫu 1, Mẫu 2, Mẫu 3...)"
            className="w-full rounded-[7px] border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white font-medium transition"
          />
          <FileText className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
        </div>
      </div>

      {/* Two-column body */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        {/* Left: customize panel */}
        <div className="space-y-4 rounded-[7px] border border-slate-200 bg-white p-4">
          {/* 1. Templates */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-700">
              1. Mẫu giao diện cơ bản
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {TEMPLATES.map((t) => {
                const isSelected = t.id === templateId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplateId(t.id)}
                    className={`overflow-hidden rounded-[7px] transition cursor-pointer ${
                      isSelected
                        ? "ring-2 ring-[#0056D2] border-[#0056D2]"
                        : "ring-1 ring-slate-200 hover:ring-slate-300"
                    }`}
                    title={t.name}
                  >
                    <TemplateThumb variant={t.variant} color={activeColorHex} />
                    <div className="bg-slate-50 py-1 text-xs text-center font-medium text-slate-600 truncate px-1">
                      {t.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* 2. Color Selection (Preset + Custom Color Picker) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                2. Màu sắc chủ đạo
              </h3>
              <span className="text-xs text-slate-500 font-mono">
                {activeColorHex}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COLORS.map((c) => {
                const isSelected = colorId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColorId(c.id)}
                    className="relative flex h-7 w-7 items-center justify-center rounded-full ring-1 ring-black/10 transition hover:scale-105 cursor-pointer"
                    style={{ background: c.hex }}
                    title={c.id}
                  >
                    {isSelected && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}

              {/* Custom Color Selector button */}
              <label
                title="Chọn màu khác (Tùy chỉnh)"
                className={`relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full ring-1 ring-black/10 transition hover:scale-105 ${
                  colorId === "custom" ? "ring-2 ring-indigo-600" : ""
                }`}
                style={{
                  background:
                    colorId === "custom"
                      ? customColorHex
                      : "conic-gradient(from 180deg, #f43f5e, #8b5cf6, #3b82f6, #10b981, #eab308, #f43f5e)",
                }}
              >
                <input
                  type="color"
                  value={customColorHex}
                  onChange={(e) => {
                    setCustomColorHex(e.target.value);
                    setColorId("custom");
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                {colorId === "custom" ? (
                  <Check className="h-4 w-4 text-white" />
                ) : (
                  <Palette className="h-4 w-4 text-white" />
                )}
              </label>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* 3. Sample Preview Content */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              3. Nội dung xem trước mẫu
            </h3>
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên học viên (Mẫu)
                </label>
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn B"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên khóa học (Mẫu)
                </label>
                <input
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Ví dụ: Khóa học Lập trình Web Fullstack"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
                />
              </div>

              <div className="flex gap-2">
                <div className="w-1/2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Ngày cấp (Mẫu)
                  </label>
                  <input
                    type="date"
                    value={toInputDateValue(date)}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white cursor-pointer"
                  />
                </div>
                <div className="w-1/2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Giảng viên (Mẫu)
                  </label>
                  <input
                    value={instructor}
                    onChange={(e) => setInstructor(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: live preview */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Xem trước trực tiếp
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Tỷ lệ:</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-indigo-600 outline-none focus:border-indigo-600 cursor-pointer"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-2 sm:p-4 flex items-center justify-center">
              <CertificatePreview
                variant={template.variant}
                color={activeColorHex}
                studentName={studentName}
                courseName={courseName}
                date={date}
                instructor={instructor}
                aspectRatio={aspectRatio}
              />
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-slate-500">
            💡 Mẫu chứng nhận này là phôi chung. Khi gán vào từng khóa học tại <strong>Khóa học → Tạo khóa học</strong>, bạn sẽ tùy chỉnh tên khóa học, ngày cấp và giảng viên riêng.
          </p>
        </div>
      </div>

      {/* Full Preview Modal */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">{title}</h2>
                <p className="text-xs text-slate-500">Bản xem trước kích thước đầy đủ</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-center">
              <CertificatePreview
                variant={template.variant}
                color={activeColorHex}
                studentName={studentName}
                courseName={courseName}
                date={date}
                instructor={instructor}
                aspectRatio={aspectRatio}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
