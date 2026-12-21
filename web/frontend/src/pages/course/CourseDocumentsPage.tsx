import { useState, useEffect, useRef } from "react";
import {
  Download,
  FileText,
  FileSpreadsheet,
  FileCode,
  FileArchive,
  Presentation,
  Search,
  Upload,
  Trash2,
  Loader2,
  Plus,
  ExternalLink,
  AlertCircle,
  FolderOpen,
  Eye,
  X,
} from "lucide-react";
import { useOutletContext } from "react-router-dom";
import type { CourseDetail } from "@/types";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  courseDocumentService,
  type CourseDocument,
} from "@/services/googleDrive/courseDocument.service";

// Helper function to return distinct visual icon, label, and colors for Word, Excel, PDF, PPTX, ZIP
function getFileTypeConfig(fileName: string, mimeType: string = "") {
  const name = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();

  // Word (.doc, .docx) -> Blue Word Style
  if (
    name.endsWith(".doc") ||
    name.endsWith(".docx") ||
    mime.includes("word") ||
    mime.includes("officedocument.wordprocessingml")
  ) {
    return {
      label: "Word",
      ext: "DOCX",
      icon: FileText,
      containerClass: "border-blue-200 bg-blue-50 text-[#0056D2]",
      badgeClass: "bg-[#0056D2] text-white",
    };
  }

  // Excel (.xls, .xlsx, .csv) -> Green Excel Style
  if (
    name.endsWith(".xls") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".csv") ||
    mime.includes("excel") ||
    mime.includes("spreadsheet")
  ) {
    return {
      label: "Excel",
      ext: "XLSX",
      icon: FileSpreadsheet,
      containerClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      badgeClass: "bg-emerald-700 text-white",
    };
  }

  // PDF (.pdf) -> Red/Orange PDF Style
  if (name.endsWith(".pdf") || mime.includes("pdf")) {
    return {
      label: "PDF",
      ext: "PDF",
      icon: FileCode,
      containerClass: "border-rose-200 bg-rose-50 text-rose-600",
      badgeClass: "bg-rose-600 text-white",
    };
  }

  // PowerPoint (.ppt, .pptx) -> Orange Style
  if (
    name.endsWith(".ppt") ||
    name.endsWith(".pptx") ||
    mime.includes("powerpoint") ||
    mime.includes("presentation")
  ) {
    return {
      label: "PowerPoint",
      ext: "PPTX",
      icon: Presentation,
      containerClass: "border-amber-200 bg-amber-50 text-amber-700",
      badgeClass: "bg-amber-600 text-white",
    };
  }

  // Zip / RAR (.zip, .rar, .7z) -> Purple Style
  if (name.endsWith(".zip") || name.endsWith(".rar") || name.endsWith(".7z") || mime.includes("zip")) {
    return {
      label: "Nén Zip",
      ext: "ZIP",
      icon: FileArchive,
      containerClass: "border-purple-200 bg-purple-50 text-purple-700",
      badgeClass: "bg-purple-700 text-white",
    };
  }

  // Fallback
  return {
    label: "Tài liệu",
    ext: "FILE",
    icon: FileText,
    containerClass: "border-slate-200 bg-slate-100 text-slate-700",
    badgeClass: "bg-slate-700 text-white",
  };
}

export default function CourseDocumentsPage() {
  const { course } = useOutletContext<{ course: CourseDetail }>();
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || user?.role === "admin";

  const [docs, setDocs] = useState<CourseDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDriveConnected, setIsDriveConnected] = useState<boolean>(true);
  const [driveEmail, setDriveEmail] = useState<string>("");
  const [driveError, setDriveError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<CourseDocument | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getPreviewEmbedUrl = (doc: CourseDocument): string => {
    if (doc.googleFileId) {
      return `https://drive.google.com/file/d/${doc.googleFileId}/preview`;
    }
    if (doc.fileUrl) {
      if (doc.fileUrl.includes("drive.google.com/file/d/")) {
        return doc.fileUrl.replace(/\/view.*$/, "/preview");
      }
      return `https://docs.google.com/gview?url=${encodeURIComponent(doc.fileUrl)}&embedded=true`;
    }
    if (doc.downloadUrl) {
      return `https://docs.google.com/gview?url=${encodeURIComponent(doc.downloadUrl)}&embedded=true`;
    }
    return "";
  };

  // ── Fetch documents ──────────────────────────────────────────────────────
  const fetchDocs = async () => {
    try {
      setLoading(true);
      setDriveError(null);

      // Check Drive status first
      try {
        const driveStatus = await courseDocumentService.checkDriveStatus();
        setIsDriveConnected(!!driveStatus.connected);
        if (driveStatus.email) setDriveEmail(driveStatus.email);

        if (!driveStatus.connected) {
          setDriveError("Admin chưa cấu hình hoặc kết nối tài khoản Google Drive để lưu trữ. Vui lòng liên hệ Admin.");
        }
      } catch {
        setIsDriveConnected(false);
        setDriveError("Không thể kiểm tra trạng thái kết nối Google Drive.");
      }

      // Only attempt to load documents if drive is connected
      const files = await courseDocumentService.getDocuments(course.id);
      setDocs(files);
    } catch (err: any) {
      if (isDriveConnected) {
        setDriveError(err.message ?? "Lỗi tải tài liệu.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // ── Upload ───────────────────────────────────────────────────────────────
  const handleUploadButtonClick = () => {
    if (!isDriveConnected) {
      toast.error("Hệ thống chưa được Admin kết nối Google Drive! Vui lòng liên hệ Quản trị viên để kích hoạt bộ nhớ Google Drive trước khi tải tài liệu.");
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isDriveConnected) {
      toast.error("Hệ thống chưa kết nối Google Drive! Không thể tải tài liệu lên lúc này.");
      return;
    }

    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const { uploaded, errors } = await courseDocumentService.uploadDocuments(
        course.id,
        files
      );
      if (uploaded.length > 0) {
        toast.success(`Đã tải lên ${uploaded.length} tài liệu thành công!`);
        await fetchDocs();
      }
      if (errors.length > 0) {
        toast.error(`Có ${errors.length} tệp lỗi: ${errors.join(", ")}`);
      }
    } catch (err: any) {
      toast.error(err.message ?? "Upload thất bại.");
    } finally {
      setUploading(false);
      // Reset so user can re-select same file if needed
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // ── Delete ───────────────────────────────────────────────────────────────
  const handleDelete = async (doc: CourseDocument) => {
    if (!confirm(`Xóa tài liệu "${doc.fileName}"?`)) return;
    setDeletingId(doc._id);
    try {
      await courseDocumentService.deleteDocument(course.id, doc._id);
      toast.success("Đã xóa tài liệu.");
      setDocs((prev) => prev.filter((d) => d._id !== doc._id));
    } catch (err: any) {
      toast.error(err.message ?? "Xóa thất bại.");
    } finally {
      setDeletingId(null);
    }
  };

  const [typeFilter, setTypeFilter] = useState<"all" | "word" | "excel" | "pdf">("all");

  // ── Filtered list ────────────────────────────────────────────────────────
  const filtered = docs.filter((d) => {
    const matchesSearch = d.fileName.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;

    const cfg = getFileTypeConfig(d.fileName, d.mimeType || undefined);
    if (typeFilter === "word") return cfg.ext === "DOCX";
    if (typeFilter === "excel") return cfg.ext === "XLSX";
    if (typeFilter === "pdf") return cfg.ext === "PDF";
    return true;
  });

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Kho tài liệu khóa học</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Tổng hợp toàn bộ các file PDF, Word, Excel dành cho khóa học: {course.title}
          </p>
        </div>

        {/* Teacher-only: Upload button */}
        {isTeacher ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx"
              multiple
              className="hidden"
              onChange={handleFileChange}
              disabled={uploading}
            />
            <button
              onClick={handleUploadButtonClick}
              disabled={uploading}
              className={`inline-flex items-center gap-2 rounded-xl px-4.5 py-2.5 text-xs font-bold text-white shadow-2xs transition-all cursor-pointer ${
                !isDriveConnected
                  ? "bg-slate-400 hover:bg-slate-500"
                  : "bg-[#0056D2] hover:bg-[#0043A4]"
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              title={!isDriveConnected ? "Cần kết nối Google Drive để tải lên tài liệu" : undefined}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang tải lên...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Thêm tài liệu mới</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-lg border border-blue-100">
            Tài liệu học tập ({docs.length})
          </span>
        )}
      </div>



      {/* ── Upload hint for teacher ── */}
      {isTeacher && isDriveConnected && !driveError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/80 px-4 py-3 text-xs text-[#0056D2] font-semibold">
          <Upload className="h-4 w-4 shrink-0 mt-0.5 text-[#0056D2]" />
          <span>
            Tài liệu sẽ được lưu tự động vào Google Drive hệ thống (Tài khoản: {driveEmail || "StudyHub Cloud"}). Hỗ trợ định dạng PDF, Word, Excel — tối đa 20 MB/file.
          </span>
        </div>
      )}

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TỔNG SỐ TÀI LIỆU</span>
          <p className="text-lg font-black text-slate-900">{docs.length} tệp tin</p>
          <span className="text-[11px] text-slate-500 font-medium">Sẵn sàng tải xuống</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">ĐỊNH DẠNG HỖ TRỢ</span>
          <p className="text-lg font-black text-[#0056D2]">PDF, Word, Excel</p>
          <span className="text-[11px] text-slate-500 font-medium">Tự động phân loại định dạng</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">LƯU TRỮ ĐÁM MÂY</span>
          <p className="text-lg font-black text-emerald-600">Google Drive Cloud</p>
          <span className="text-[11px] text-slate-500 font-medium">Đồng bộ an toàn 24/7</span>
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      {!loading && docs.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-[7px] border border-slate-200 text-xs shrink-0 overflow-x-auto">
            <button
              onClick={() => setTypeFilter("all")}
              className={`px-3.5 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${
                typeFilter === "all"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tất cả ({docs.length})
            </button>

            <button
              onClick={() => setTypeFilter("word")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${
                typeFilter === "word"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Word (.docx)
            </button>

            <button
              onClick={() => setTypeFilter("excel")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${
                typeFilter === "excel"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Excel (.xlsx)
            </button>

            <button
              onClick={() => setTypeFilter("pdf")}
              className={`px-3 py-1.5 rounded-[7px] font-extrabold transition-all cursor-pointer ${
                typeFilter === "pdf"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              PDF (.pdf)
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm kiếm tên tài liệu..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 rounded-[7px] border border-slate-200 bg-white pl-9 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2] focus:border-[#0056D2] transition-all font-medium shadow-2xs"
            />
          </div>
        </div>
      )}

      {/* ── Main Documents List Card ── */}
      <div className="border border-slate-200 rounded-[7px] overflow-hidden bg-white shadow-2xs">
        {/* Table Header */}
        {!loading && (
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
            <span className="text-slate-700 font-extrabold">TÊN TÀI LIỆU KHÓA HỌC ({filtered.length})</span>
            <span className="text-slate-500">THAO TÁC</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 p-5 animate-pulse">
                <div className="h-12 w-12 rounded-[7px] bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 rounded bg-slate-200" />
                  <div className="h-2.5 w-1/3 rounded bg-slate-100" />
                </div>
                <div className="h-9 w-24 rounded-[7px] bg-slate-200" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="h-14 w-14 rounded-[7px] bg-slate-100 flex items-center justify-center border border-slate-200">
              <FolderOpen className="h-7 w-7 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-800">
                {search ? "Không tìm thấy tài liệu phù hợp" : "Chưa có tài liệu nào"}
              </p>
              {!search && isTeacher && (
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Nhấn <span className="font-extrabold text-[#0056D2]">+ Thêm tài liệu mới</span> để tải lên tài liệu đầu tiên.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Document List with Distinct File Icons for Word, Excel, PDF */}
        {!loading && filtered.length > 0 && (
          <div className="divide-y divide-slate-100">
            {filtered.map((doc) => {
              const fileConfig = getFileTypeConfig(doc.fileName, doc.mimeType || undefined);
              const IconComp = fileConfig.icon;
              const sizeLabel = courseDocumentService.formatSize(doc.fileSize);
              const isDeleting = deletingId === doc._id;

              return (
                <div
                  key={doc._id}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50/80 transition-colors group"
                >
                  {/* Distinct File type icon box */}
                  <div
                    className={`h-12 w-12 rounded-xl border-2 flex items-center justify-center shrink-0 shadow-2xs relative ${fileConfig.containerClass}`}
                    title={fileConfig.label}
                  >
                    <IconComp className="h-6 w-6" />
                    <span className={`absolute -bottom-1 -right-1 text-[8px] font-black px-1 py-0.2 rounded ${fileConfig.badgeClass}`}>
                      {fileConfig.ext}
                    </span>
                  </div>

                  {/* File info */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${fileConfig.containerClass}`}>
                        {fileConfig.label}
                      </span>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate leading-snug">
                        {doc.fileName}
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-400 font-semibold">
                      Dung lượng: {sizeLabel}
                      {doc.createdAt
                        ? ` · Ngày tải lên: ${new Date(doc.createdAt).toLocaleDateString("vi-VN")}`
                        : ""}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* Preview Modal Button ("Xem tệp") */}
                    <button
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0056D2] text-xs font-extrabold transition-all shadow-2xs cursor-pointer"
                      title="Xem tệp ngay trên hệ thống"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Xem tệp</span>
                    </button>

                    {/* Open External Drive Link */}
                    {doc.fileUrl && (
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all shadow-2xs"
                        title="Mở trên Google Drive"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                        <span className="hidden md:inline">Drive</span>
                      </a>
                    )}

                    {/* Download */}
                    {(doc.downloadUrl || doc.fileUrl) && (
                      <a
                        href={doc.downloadUrl ?? doc.fileUrl ?? "#"}
                        download
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-extrabold transition-all shadow-2xs cursor-pointer"
                        title="Tải xuống"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Tải về</span>
                      </a>
                    )}

                    {/* Delete — teacher only */}
                    {isTeacher && (
                      <button
                        onClick={() => handleDelete(doc)}
                        disabled={isDeleting}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-100 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-400 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                        title="Xóa tài liệu"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Xem tệp Popup Preview Modal ── */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl flex flex-col overflow-hidden max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0056D2] font-bold shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-slate-900 leading-tight">Xem tệp</h2>
                  <p className="text-xs font-semibold text-slate-500 truncate mt-0.5">
                    {previewDoc.fileName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {previewDoc.fileUrl && (
                  <a
                    href={previewDoc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Mở tab mới</span>
                  </a>
                )}
                {(previewDoc.downloadUrl || previewDoc.fileUrl) && (
                  <a
                    href={previewDoc.downloadUrl ?? previewDoc.fileUrl ?? "#"}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold transition-all"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tải về</span>
                  </a>
                )}
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors ml-2 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 bg-slate-100 p-2 sm:p-4 min-h-[500px] flex items-center justify-center overflow-hidden relative">
              {getPreviewEmbedUrl(previewDoc) ? (
                <iframe
                  src={getPreviewEmbedUrl(previewDoc)}
                  className="w-full h-full min-h-[520px] rounded-xl border border-slate-200 bg-white shadow-inner"
                  title={previewDoc.fileName}
                  allow="autoplay"
                />
              ) : (
                <div className="text-center p-8 bg-white rounded-xl border border-slate-200 space-y-3">
                  <AlertCircle className="h-10 w-10 text-amber-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">Không thể xem trước tệp này trực tiếp</p>
                  <p className="text-xs text-slate-500">Vui lòng bấm Tải về hoặc Mở tab mới để xem chi tiết.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
