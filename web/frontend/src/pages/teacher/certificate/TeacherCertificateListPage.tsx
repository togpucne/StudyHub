import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Eye,
  X,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  certificateService,
  CertificateData,
} from "@/services/certificate/certificate.service";
import { IssuedCertificate as BlockchainIssuedCert } from "@/services/certificate/certificate.service";
import {
  CertificatePreview,
  TEMPLATES,
  COLORS,
  getColorHex,
  resolveTemplateVariant,
} from "./CertificateDesignEditor";

import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import { useAuth } from "@/context/AuthContext";

export default function TeacherCertificateListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canAccess, canAdd, canEdit } = usePermission("t_cert");

  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "active" | "inactive">("all");
  const [isLoading, setIsLoading] = useState(true);

  // Blockchain Web3 State
  const [mainMode, setMainMode] = useState<"templates" | "issued">("templates");
  const [issuedCerts, setIssuedCerts] = useState<BlockchainIssuedCert[]>([]);
  const [loadingIssued, setLoadingIssued] = useState(false);
  const [issuedSearch, setIssuedSearch] = useState("");

  const fetchIssuedCerts = async () => {
    setLoadingIssued(true);
    try {
      const data = await certificateService.getTeacherIssuedCertificates();
      const myId = user?.id || (user as any)?._id;
      const myIssued = myId
        ? data.filter((c: any) => {
            const issuerId = typeof c.issuer_id === "object" ? c.issuer_id?._id : c.issuer_id;
            return !issuerId || String(issuerId) === String(myId);
          })
        : data;
      setIssuedCerts(myIssued);
    } catch {
      toast.error("Không thể tải danh sách chứng nhận đã cấp");
    } finally {
      setLoadingIssued(false);
    }
  };

  useEffect(() => {
    fetchIssuedCerts();
  }, []);

  useEffect(() => {
    if (mainMode === "issued") {
      fetchIssuedCerts();
    }
  }, [mainMode]);

  // Revoke state
  const [revokeCert, setRevokeCert] = useState<BlockchainIssuedCert | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);

  const handleConfirmRevoke = async () => {
    if (!revokeCert) return;
    if (!revokeReason.trim()) {
      toast.error("Vui lòng nhập lý do thu hồi chứng nhận");
      return;
    }
    setIsRevoking(true);
    try {
      await certificateService.revokeCertificate(revokeCert._id, revokeReason.trim());
      toast.success(`Đã thu hồi chứng nhận #${revokeCert._id.slice(-6).toUpperCase()} thành công!`);
      setRevokeCert(null);
      setRevokeReason("");
      fetchIssuedCerts();
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi thu hồi chứng nhận");
    } finally {
      setIsRevoking(false);
    }
  };

  // Re-issue state
  const [reissueCert, setReissueCert] = useState<BlockchainIssuedCert | null>(null);
  const [reissueStudentName, setReissueStudentName] = useState("");
  const [reissueTemplateId, setReissueTemplateId] = useState("");
  const [reissueNote, setReissueNote] = useState("");
  const [isReissuing, setIsReissuing] = useState(false);

  const handleOpenReissue = (cert: BlockchainIssuedCert) => {
    setReissueCert(cert);
    setReissueStudentName(cert.student_name);
    setReissueTemplateId((cert.certificate_template_id as any)?._id || cert.certificate_template_id || "");
    setReissueNote("Cấp lại sau khi đính chính thông tin");
  };

  const handleConfirmReissue = async () => {
    if (!reissueCert) return;
    setIsReissuing(true);
    try {
      await certificateService.reissueCertificate(reissueCert._id, {
        student_name: reissueStudentName.trim(),
        certificate_template_id: reissueTemplateId || undefined,
        reissue_note: reissueNote.trim() || undefined,
      });
      toast.success(`Đã tạo lệnh cấp lại chứng nhận mới cho ${reissueCert.student_name}! thành công.`);
      setReissueCert(null);
      fetchIssuedCerts();
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi cấp lại chứng nhận");
    } finally {
      setIsReissuing(false);
    }
  };

  // Preview Modal
  const [previewCert, setPreviewCert] = useState<CertificateData | null>(null);

  // Delete Modal
  const [deleteCert, setDeleteCert] = useState<CertificateData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchCertificates();
  }, [user]);

  const fetchCertificates = async () => {
    setIsLoading(true);
    try {
      const data = await certificateService.getCertificates({
        type: "course",
      });
      const myId = user?.id || (user as any)?._id;
      const myData = myId
        ? data.filter((c: any) => {
            const creatorId = typeof c.teacher_id === "object" ? c.teacher_id?._id : c.teacher_id;
            return !creatorId || String(creatorId) === String(myId);
          })
        : data;
      setCertificates(myData);
    } catch {
      toast.error("Không thể tải danh sách chứng nhận");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteCert) return;
    setIsDeleting(true);
    try {
      const id = deleteCert._id || deleteCert.id || "";
      await certificateService.deleteCertificate(id);
      toast.success("Đã chuyển mẫu chứng nhận sang trạng thái ngừng hoạt động!");
      setDeleteCert(null);
      fetchCertificates();
    } catch {
      toast.error("Không thể xóa chứng nhận. Vui lòng thử lại.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReactivate = async (cert: CertificateData) => {
    try {
      const id = cert._id || cert.id || "";
      await certificateService.updateCertificate(id, { status: "active" });
      toast.success("Đã kích hoạt lại mẫu chứng nhận!");
      fetchCertificates();
    } catch {
      toast.error("Không thể kích hoạt lại chứng nhận.");
    }
  };

  const filteredCerts = certificates.filter((c) => {
    const matchesTab =
      activeTab === "all"
        ? true
        : activeTab === "active"
        ? c.status === "active"
        : c.status === "inactive";
    const matchesSearch =
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.course_name && c.course_name.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesTab && matchesSearch;
  });

  const activeCount = certificates.filter((c) => c.status === "active").length;
  const inactiveCount = certificates.filter((c) => c.status === "inactive").length;

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  return (
    <div className="w-full space-y-6 font-sans text-slate-900">
      {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Chứng nhận
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Tạo, tùy chỉnh giao diện và quản lý các mẫu chứng nhận sẽ tự động cấp cho sinh viên hoàn thành khóa học.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {canAdd && (
              <button
                type="button"
                onClick={() => navigate("/teacher/certificates/new")}
                className="bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-2.5 px-4 rounded-[7px] text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Tạo mẫu mới
              </button>
            )}
          </div>
        </div>

        {/* Main Mode Tabs */}
        <div className="flex items-center gap-4 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setMainMode("templates")}
            className={`pb-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer ${
              mainMode === "templates"
                ? "border-[#0056D2] text-[#0056D2]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            Mẫu phôi chứng nhận ({certificates.length})
          </button>

          <button
            type="button"
            onClick={() => setMainMode("issued")}
            className={`pb-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer ${
              mainMode === "issued"
                ? "border-[#0056D2] text-[#0056D2]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            Chứng nhận đã cấp ({issuedCerts.length})
          </button>
        </div>

        {mainMode === "templates" && (
          <>
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-[7px] border border-slate-200 shadow-2xs">
          {/* Tabs */}
          <div className="flex gap-1.5 border-b sm:border-b-0 border-slate-100 pb-2 sm:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-bold transition cursor-pointer border ${
                activeTab === "all"
                  ? "bg-blue-50/80 text-[#0056D2] border-[#0056D2]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Tất cả ({certificates.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-bold transition cursor-pointer border ${
                activeTab === "active"
                  ? "bg-blue-50/80 text-[#0056D2] border-[#0056D2]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Hoạt động ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("inactive")}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-bold transition cursor-pointer border ${
                activeTab === "inactive"
                  ? "bg-slate-100 text-slate-800 border-slate-400"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Ngừng hoạt động ({inactiveCount})
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm mẫu chứng nhận..."
              className="w-full rounded-[7px] border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white font-medium transition"
            />
          </div>
        </div>

        {/* Certificate Cards Grid */}
        {isLoading ? (
          <div className="py-16 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            <p className="mt-2 text-xs text-slate-400">Đang tải danh sách mẫu chứng nhận...</p>
          </div>
        ) : filteredCerts.length === 0 ? (
          <div className="border border-slate-200/80 rounded-[7px] bg-slate-50/50 py-16 text-center text-xs font-semibold text-slate-500">
            {searchTerm
              ? "Không tìm thấy mẫu chứng nhận nào phù hợp với từ khóa."
              : "Không tìm thấy mẫu chứng nhận nào. Bấm nút Tạo mẫu mới để bắt đầu!"}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredCerts.map((cert) => {
              const certId = cert._id || cert.id || "";
              const template = TEMPLATES.find((t) => t.id === cert.template_id) || TEMPLATES[0];
              const color = COLORS.find((c) => c.id === cert.color_id) || COLORS[0];

              return (
                <div
                  key={certId}
                  className="bg-white rounded-[7px] border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition flex flex-col justify-between"
                >
                  {/* Top Thumbnail Preview */}
                  <div
                    className="relative bg-slate-100 p-3 cursor-pointer group"
                    onClick={() => setPreviewCert(cert)}
                  >
                    <div className="overflow-hidden rounded-[7px] border border-slate-200 bg-white">
                      <CertificatePreview
                        variant={template.variant}
                        color={getColorHex(cert.color_id, cert.custom_color || cert.advanced_settings?.custom_color)}
                        studentName={cert.student_name}
                        courseName={cert.course_name}
                        date={cert.issue_date}
                        instructor={cert.instructor_name}
                        aspectRatio={cert.aspect_ratio || cert.advanced_settings?.aspect_ratio || "16:9"}
                        customFields={cert.custom_fields || cert.advanced_settings?.custom_fields || []}
                        fontFamily={cert.font_family || cert.advanced_settings?.font_family || "serif"}
                        sealText={cert.seal_text || cert.advanced_settings?.seal_text || "STUDYHUB"}
                      />
                    </div>
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 backdrop-blur-2xs">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewCert(cert);
                        }}
                        className="rounded-[7px] bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="h-4 w-4 text-slate-500" />
                        Xem trước
                      </button>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-3 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2" title={cert.title}>
                        {cert.title}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[7px] text-[10px] font-bold shrink-0 ${
                          cert.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {cert.status === "active" ? "Hoạt động" : "Ngừng hoạt động"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="bg-slate-100 px-2 py-0.5 rounded-[7px] text-slate-600 font-medium">
                        {template.name}
                      </span>
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-black/10"
                        style={{ backgroundColor: color.hex }}
                        title={color.id}
                      />
                      {cert.course_name && (
                        <span className="truncate max-w-[150px] text-slate-400">
                          • Mẫu: {cert.course_name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => navigate(`/teacher/certificates/edit/${certId}`)}
                      className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer"
                    >
                      Sửa
                    </button>

                    {cert.status === "inactive" ? (
                      <button
                        type="button"
                        onClick={() => handleReactivate(cert)}
                        className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer ml-auto"
                      >
                        Kích hoạt lại
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteCert(cert)}
                        className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] transition-colors cursor-pointer ml-auto"
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    )}

    {/* ── Main Content (Issued SBTs Mode) ── */}
    {mainMode === "issued" && (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-[7px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Chứng nhận đã cấp
            </h2>
            <p className="text-xs text-slate-500">
              Danh sách học viên đã được cấp chứng nhận số sau khi hoàn thành khóa học
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="text-xs font-semibold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-[5px] border border-slate-200">
              Tổng số đã cấp: <b className="text-slate-900">{issuedCerts.length}</b>
            </div>
            <button
              type="button"
              onClick={fetchIssuedCerts}
              disabled={loadingIssued}
              className="px-3 py-1.5 rounded-[5px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingIssued ? "animate-spin text-[#0056D2]" : "text-slate-500"}`} />
              Làm mới
            </button>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white border border-slate-200 rounded-[7px] p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="text-xs font-semibold text-slate-700">
              Danh sách học viên được cấp văn bằng
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={issuedSearch}
                onChange={(e) => setIssuedSearch(e.target.value)}
                placeholder="Tìm theo học viên, khóa học..."
                className="w-full rounded-[7px] border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white transition"
              />
            </div>
          </div>

          {loadingIssued ? (
            <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0056D2]" />
              <p>Đang tải danh sách chứng nhận...</p>
            </div>
          ) : issuedCerts.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs font-medium">
              Chưa có chứng nhận nào được cấp cho học viên.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                    <th className="py-2.5 px-3">Mã chứng nhận</th>
                    <th className="py-2.5 px-3">Học viên</th>
                    <th className="py-2.5 px-3">Khóa học</th>
                    <th className="py-2.5 px-3">Điểm số</th>
                    <th className="py-2.5 px-3">Ngày cấp</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-normal text-slate-700 bg-white">
                  {issuedCerts
                    .filter((c) =>
                      issuedSearch
                        ? c.student_name.toLowerCase().includes(issuedSearch.toLowerCase()) ||
                          c.reference_title.toLowerCase().includes(issuedSearch.toLowerCase())
                        : true
                    )
                    .map((cert) => {
                      const isRevoked = cert.is_revoked;
                      const studentObj = typeof cert.student_id === "object" ? cert.student_id : null;

                      return (
                        <tr key={cert._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">
                            #{cert._id.slice(-6).toUpperCase()}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{cert.student_name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {studentObj?.email || "—"}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-800 max-w-[200px] truncate" title={cert.reference_title}>
                            {cert.reference_title}
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{cert.grade ?? "9.0"}/10</span>
                            <span className="text-[11px] text-slate-500 block">GPA {cert.gpa ?? "3.6"} (Hạng {cert.letter_grade || "A"})</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString("vi-VN") : "Hôm nay"}
                          </td>
                          <td className="py-3 px-3">
                            {isRevoked ? (
                              <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Đã thu hồi
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ✓ Hợp lệ
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">

                              {(() => {
                                const isSuperseded = Boolean(
                                  cert.superseded_by_token_id ||
                                  cert.superseded_by_cert_id ||
                                  issuedCerts.some((c) => {
                                    const studentIdA = typeof c.student_id === "object" ? c.student_id?._id : c.student_id;
                                    const studentIdB = typeof cert.student_id === "object" ? cert.student_id?._id : cert.student_id;
                                    return (
                                      String(c.reference_id) === String(cert.reference_id) &&
                                      String(studentIdA) === String(studentIdB) &&
                                      !c.is_revoked &&
                                      String(c._id) !== String(cert._id)
                                    );
                                  })
                                );

                                if (isRevoked) {
                                  if (isSuperseded) {
                                    return (
                                      <span
                                        className="px-2 py-1 rounded-[5px] text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200"
                                        title={cert.superseded_by_token_id ? `Đã cấp lại sang mã chứng nhận mới` : "Đã cấp lại chứng nhận mới"}
                                      >
                                        Đã cấp lại
                                      </span>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenReissue(cert)}
                                      className="px-2.5 py-1 rounded-[5px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                                      title="Cấp lại chứng nhận mới cho học viên"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      Cấp lại
                                    </button>
                                  );
                                }

                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRevokeCert(cert);
                                      setRevokeReason("");
                                    }}
                                    className="px-2.5 py-1 rounded-[5px] bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-semibold text-xs transition cursor-pointer"
                                    title="Thu hồi chứng nhận"
                                  >
                                    Thu hồi
                                  </button>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    )}

    {/* Revoke Modal for Teacher */}
    {revokeCert &&
      createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
          onClick={() => setRevokeCert(null)}
        >
          <div
            className="w-full max-w-md rounded-[7px] bg-white p-5 shadow-2xl space-y-4 cursor-default border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-[7px] bg-rose-100 border border-rose-200 shrink-0">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Thu hồi chứng nhận</h2>
                <p className="text-xs text-slate-500">Ghi nhận trạng thái thu hồi vào hệ thống</p>
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-[5px] border border-slate-100 text-xs space-y-1">
              <div><strong>Học viên:</strong> {revokeCert.student_name}</div>
              <div><strong>Khóa học:</strong> {revokeCert.reference_title}</div>
              <div><strong>Mã chứng chỉ:</strong> #{revokeCert._id.slice(-6).toUpperCase()}</div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Lý do thu hồi (Bắt buộc):</label>
              <textarea
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Ví dụ: Phát hiện gian lận kiểm tra cuối khóa..."
                rows={3}
                className="w-full rounded-[5px] border border-slate-200 p-2.5 text-xs text-slate-900 outline-none focus:border-rose-500 transition-all resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1 border-t border-slate-100">
              <button
                type="button"
                disabled={isRevoking}
                onClick={() => setRevokeCert(null)}
                className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isRevoking}
                onClick={handleConfirmRevoke}
                className="rounded-[7px] bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {isRevoking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isRevoking ? "Đang thu hồi..." : "Xác nhận thu hồi"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Reissue Modal */}
      {reissueCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setReissueCert(null)}
          >
            <div
              className="w-full max-w-lg rounded-[7px] bg-white p-5 shadow-2xl space-y-4 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 text-emerald-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-[7px] bg-emerald-100 border border-emerald-200 shrink-0">
                  <RefreshCw className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Cấp lại chứng nhận mới</h2>
                  <p className="text-xs text-slate-500">Cấp lại mã chứng nhận mới thay thế cho chứng nhận đã thu hồi</p>
                </div>
              </div>

              {/* Explanatory callout */}
              <div className="bg-amber-50 p-3 rounded-[5px] border border-amber-200 text-xs text-amber-800 space-y-1">
                <p className="font-semibold">Lưu ý về cấp lại chứng chỉ:</p>
                <p>
                  Văn bằng cũ <strong>(Mã #{reissueCert._id ? reissueCert._id.slice(-6).toUpperCase() : (reissueCert.token_id || reissueCert._id)})</strong> vẫn giữ cờ <span className="text-rose-600 font-bold">ĐÃ THU HỒI</span> trên hệ thống. Hệ thống sẽ cấp mã chứng nhận mới, kế thừa điểm thi và tự động liên kết thay thế văn bằng cũ.
                </p>
              </div>

              {/* Preserved academic details */}
              <div className="bg-slate-50 p-3 rounded-[5px] border border-slate-100 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Khóa học / Lộ trình:</span>
                  <span className="font-bold text-slate-800 text-right">{reissueCert.reference_title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kết quả học tập đã lưu:</span>
                  <span className="font-bold text-emerald-700">
                    {reissueCert.metadata?.grade ? `Xếp loại: ${reissueCert.metadata.grade}` : "Đã hoàn thành"}
                    {reissueCert.metadata?.gpa ? ` (GPA: ${reissueCert.metadata.gpa})` : ""}
                  </span>
                </div>
              </div>

              {/* Form fields */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Tên học viên (Có thể chỉnh sửa nếu sai chính tả):</label>
                  <input
                    type="text"
                    value={reissueStudentName}
                    onChange={(e) => setReissueStudentName(e.target.value)}
                    placeholder="Họ và tên học viên..."
                    className="w-full rounded-[5px] border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 transition-all font-medium"
                  />
                </div>

                <div className="bg-slate-50 p-2.5 rounded-[5px] border border-slate-200 text-xs flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Mẫu chứng chỉ áp dụng:</span>
                  <span className="font-bold text-slate-800">
                    Kế thừa đúng mẫu thiết kế của văn bằng cũ
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Lý do / Ghi chú cấp lại:</label>
                  <input
                    type="text"
                    value={reissueNote}
                    onChange={(e) => setReissueNote(e.target.value)}
                    placeholder="Ví dụ: Đính chính họ tên học viên, cấp lại sau phúc khảo..."
                    className="w-full rounded-[5px] border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isReissuing}
                  onClick={() => setReissueCert(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isReissuing || !reissueStudentName.trim()}
                  onClick={handleConfirmReissue}
                  className="rounded-[7px] bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isReissuing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isReissuing ? "Đang xử lý & Mint..." : "Xác nhận cấp lại"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Preview Modal */}
      {previewCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setPreviewCert(null)}
          >
            <div
              className="w-full max-w-4xl rounded-[7px] bg-white p-6 shadow-2xl space-y-4 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{previewCert.title}</h2>
                  <p className="text-xs text-slate-500">Mẫu xem trước chứng nhận</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="rounded-[7px] p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200">
                <CertificatePreview
                  variant={resolveTemplateVariant(previewCert.template_id)}
                  color={getColorHex(previewCert.color_id, previewCert.custom_color || previewCert.advanced_settings?.custom_color)}
                  studentName={previewCert.student_name}
                  courseName={previewCert.course_name}
                  date={previewCert.issue_date}
                  instructor={previewCert.instructor_name}
                  aspectRatio={previewCert.aspect_ratio || previewCert.advanced_settings?.aspect_ratio || "16:9"}
                  customFields={previewCert.custom_fields || previewCert.advanced_settings?.custom_fields || []}
                  fontFamily={previewCert.font_family || previewCert.advanced_settings?.font_family || "serif"}
                  sealText={previewCert.seal_text || previewCert.advanced_settings?.seal_text || "STUDYHUB"}
                />
              </div>
              <div className="flex justify-between items-center pt-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = previewCert._id || previewCert.id;
                      setPreviewCert(null);
                      navigate(`/teacher/certificates/edit/${id}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4 text-slate-500" />
                    Chỉnh sửa mẫu này
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="rounded-[7px] bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer ml-auto"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {deleteCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setDeleteCert(null)}
          >
            <div
              className="w-full max-w-md rounded-[7px] bg-white p-6 shadow-2xl space-y-4 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 text-red-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Xác nhận xóa mẫu chứng nhận</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa mẫu chứng nhận <strong className="text-slate-900">"{deleteCert.title}"</strong>? Mẫu chứng nhận này sẽ được chuyển sang trạng thái ngừng hoạt động.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteCert(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  className="rounded-[7px] bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? "Đang xử lý..." : "Xóa mẫu"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
