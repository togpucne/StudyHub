import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Eye,
  X,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { certificateService, CertificateData } from "@/services/certificate/certificate.service";
import { IssuedCertificate as BlockchainIssuedCert } from "@/services/certificate/certificate.service";
import { CertificateFullRender, getThemeDetails } from "@/components/certificate/CertificateFullRender";
import { useAuth } from "@/context/AuthContext";
export { CertificateFullRender, getThemeDetails };

export default function AdminCertificateListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "active" | "inactive">("all");

  // Modal preview
  const [previewCert, setPreviewCert] = useState<CertificateData | null>(null);
  // Modal delete
  const [deleteCert, setDeleteCert] = useState<CertificateData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Blockchain Web3 State
  const [mainTab, setMainTab] = useState<"templates" | "blockchain">("templates");
  const [blockchainCerts, setBlockchainCerts] = useState<BlockchainIssuedCert[]>([]);
  const [loadingBc, setLoadingBc] = useState(false);
  const [bcFilterType, setBcFilterType] = useState<"all" | "active" | "revoked">("all");
  const [bcSearch, setBcSearch] = useState("");

  // Revoke Modal
  const [revokeCert, setRevokeCert] = useState<BlockchainIssuedCert | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);

  // Re-issue state
  const [reissueCert, setReissueCert] = useState<BlockchainIssuedCert | null>(null);
  const [reissueStudentName, setReissueStudentName] = useState("");
  const [reissueTemplateId, setReissueTemplateId] = useState("");
  const [reissueNote, setReissueNote] = useState("");
  const [isReissuing, setIsReissuing] = useState(false);

  const fetchBlockchainData = async () => {
    setLoadingBc(true);
    try {
      const myId = user?.id || (user as any)?._id;
      const certs = await certificateService.getAllIssuedCertificates({
        cert_type: "roadmap",
        is_revoked: bcFilterType === "revoked" ? true : undefined,
        search: bcSearch || undefined,
        issuer_id: myId ? String(myId) : undefined,
      });
      setBlockchainCerts(certs);
    } catch {
      toast.error("Không thể tải danh sách chứng chỉ đã cấp");
    } finally {
      setLoadingBc(false);
    }
  };

  useEffect(() => {
    if (mainTab === "blockchain") {
      fetchBlockchainData();
    }
  }, [mainTab, bcFilterType, bcSearch]);

  const handleConfirmRevoke = async () => {
    if (!revokeCert) return;
    if (!revokeReason.trim()) {
      toast.error("Vui lòng nhập lý do thu hồi chứng chỉ");
      return;
    }
    setIsRevoking(true);
    try {
      await certificateService.revokeCertificate(revokeCert._id, revokeReason.trim());
      toast.success(`Đã thu hồi chứng chỉ #${revokeCert._id.slice(-6).toUpperCase()} thành công!`);
      setRevokeCert(null);
      setRevokeReason("");
      fetchBlockchainData();
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi thu hồi chứng chỉ");
    } finally {
      setIsRevoking(false);
    }
  };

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
      toast.success(`Đã tạo lệnh cấp lại chứng chỉ mới cho ${reissueCert.student_name}! thành công.`);
      setReissueCert(null);
      fetchBlockchainData();
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi cấp lại chứng chỉ");
    } finally {
      setIsReissuing(false);
    }
  };

  const fetchCertificates = async () => {
    setLoading(true);
    try {
      const data = await certificateService.getCertificates({ type: "roadmap" });
      // Filter to only show certs created by this admin
      const myId = user?.id || (user as any)?._id;
      const myData = myId
        ? data.filter((c: any) => {
            const creatorId = typeof c.teacher_id === "object" ? c.teacher_id?._id : c.teacher_id;
            return !creatorId || String(creatorId) === String(myId);
          })
        : data;
      setCertificates(myData);
    } catch (e: any) {
      toast.error("Không thể nạp danh sách chứng chỉ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCertificates();
  }, []);

  const handleDelete = async () => {
    if (!deleteCert) return;
    setIsDeleting(true);
    try {
      const id = deleteCert._id || deleteCert.id || "";
      await certificateService.deleteCertificate(id);
      toast.success("Đã chuyển mẫu chứng chỉ sang trạng thái không hoạt động!");
      setDeleteCert(null);
      fetchCertificates();
    } catch (e: any) {
      toast.error(e.message || "Không thể xóa mẫu chứng chỉ");
    } finally {
      setIsDeleting(false);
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
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      (c.course_name && c.course_name.toLowerCase().includes(search.toLowerCase()));
    return matchesTab && matchesSearch;
  });

  const activeCount = certificates.filter((c) => c.status === "active").length;
  const inactiveCount = certificates.filter((c) => c.status === "inactive").length;

  const handleReactivate = async (cert: CertificateData) => {
    try {
      const id = cert._id || cert.id || "";
      await certificateService.updateCertificate(id, { status: "active" });
      toast.success("Đã kích hoạt lại mẫu chứng chỉ!");
      fetchCertificates();
    } catch (e: any) {
      toast.error(e.message || "Không thể kích hoạt mẫu chứng chỉ");
    }
  };

  const filteredBcCerts = blockchainCerts.filter((c) => {
    const isRevoked = c.is_revoked;
    if (bcFilterType === "active" && isRevoked) return false;
    if (bcFilterType === "revoked" && !isRevoked) return false;
    if (bcSearch) {
      const q = bcSearch.toLowerCase();
      const matchName = c.student_name?.toLowerCase().includes(q);
      const matchTitle = c.reference_title?.toLowerCase().includes(q);
      const matchToken = String(c.token_id || "").includes(q);
      return matchName || matchTitle || matchToken;
    }
    return true;
  });

  const bcActiveCount = blockchainCerts.filter((c) => !c.is_revoked).length;
  const bcRevokedCount = blockchainCerts.filter((c) => c.is_revoked).length;

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── Top Page Header (Format chuẩn 100% giống Quản lý Người Dùng & Phân Quyền) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Chứng chỉ Lộ trình
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo, tùy chỉnh giao diện và quản lý các mẫu chứng chỉ sẽ tự động cấp cho sinh viên khi hoàn thành toàn bộ lộ trình học tập.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/admin/certificates/create")}
          className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo mẫu chứng chỉ</span>
        </button>
      </div>

      {/* ── Top Level Mode Tabs ── */}
      <div className="flex items-center gap-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setMainTab("templates")}
          className={`pb-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer ${
            mainTab === "templates"
              ? "border-[#0056D2] text-[#0056D2]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Mẫu phôi chứng chỉ ({certificates.length})
        </button>

        <button
          type="button"
          onClick={() => setMainTab("blockchain")}
          className={`pb-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer ${
            mainTab === "blockchain"
              ? "border-[#0056D2] text-[#0056D2]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Chứng chỉ đã cấp ({blockchainCerts.length})
        </button>
      </div>

      {/* ── Main Content Outer Card (Templates Mode) ── */}
      {mainTab === "templates" && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Search & Tabs Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Tabs */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold transition cursor-pointer border ${
                  activeTab === "all"
                    ? "bg-blue-50 text-[#0056D2] border-[#0056D2]"
                    : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Tất cả ({certificates.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("active")}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold transition cursor-pointer border ${
                  activeTab === "active"
                    ? "bg-blue-50 text-[#0056D2] border-[#0056D2]"
                    : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Hoạt động ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("inactive")}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold transition cursor-pointer border ${
                  activeTab === "inactive"
                    ? "bg-slate-100 text-slate-700 border-slate-400 font-bold"
                    : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Ngừng hoạt động ({inactiveCount})
              </button>
            </div>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm mẫu chứng nhận..."
              className="w-full rounded-[7px] border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Certificate Cards Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="inline-block h-7 w-7 animate-spin text-[#0056D2]" />
            <p className="mt-2 text-xs font-semibold text-slate-400">Đang tải danh sách mẫu chứng nhận...</p>
          </div>
        ) : filteredCerts.length === 0 ? (
          <div className="rounded-[7px] border border-slate-200/80 p-12 text-center shadow-2xs space-y-4 bg-slate-50/50">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100">
              <Plus className="h-7 w-7" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-extrabold text-slate-900">Không tìm thấy mẫu chứng nhận nào</h3>
              <p className="mt-1 text-xs text-slate-500 font-medium">
                {search
                  ? "Không có kết quả phù hợp với từ khóa tìm kiếm của bạn."
                  : "Bạn chưa có mẫu chứng nhận nào. Hãy tạo mẫu thiết kế chứng nhận đầu tiên!"}
              </p>
            </div>
            {!search && (
              <button
                type="button"
                onClick={() => navigate("/admin/certificates/create")}
                className="inline-flex items-center gap-2 rounded-[7px] bg-[#0056D2] px-4.5 py-2.5 text-xs font-bold text-white hover:bg-[#0043A4] transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Tạo mẫu chứng chỉ mới
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredCerts.map((cert) => {
              const certId = cert._id || cert.id || "";
              const themeInfo = getThemeDetails(cert.template_id);

              return (
                <div
                  key={certId}
                  className="bg-white rounded-[7px] border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  {/* Top Certificate Thumbnail Preview Box (Render mẫu thực tế 100%) */}
                  <div
                    className="relative bg-slate-100 p-3 cursor-pointer group"
                    onClick={() => setPreviewCert(cert)}
                  >
                    <div className="overflow-hidden rounded-[7px] border border-slate-200 bg-white shadow-2xs transition-transform group-hover:scale-[1.01]">
                      <CertificateFullRender cert={cert} thumbnailMode={true} />
                    </div>

                    {/* Hover Overlay Button */}
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center backdrop-blur-2xs rounded-t-[7px]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewCert(cert);
                        }}
                        className="rounded-[7px] bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="h-4 w-4 text-indigo-600" />
                        Xem trước
                      </button>
                    </div>
                  </div>

                  {/* Card Body Content */}
                  <div className="p-4 space-y-3 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Chứng chỉ Lộ trình
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2" title={cert.title}>
                          {cert.title}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-[7px] text-[10px] font-bold shrink-0 ${
                          cert.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : cert.status === "inactive"
                            ? "bg-slate-100 text-slate-600 border border-slate-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {cert.status === "active"
                          ? "Hoạt động"
                          : cert.status === "inactive"
                          ? "Không hoạt động"
                          : "Bản nháp"}
                      </span>
                    </div>

                    {/* Tags row */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-[7px] text-slate-700 font-semibold">
                        {themeInfo.name}
                      </span>
                      {cert.course_name && (
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium truncate max-w-[170px]">
                          <span className="truncate">{cert.course_name}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar Footer */}
                  <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/certificates/edit/${certId}`)}
                      className="bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] px-3 py-1 transition-colors cursor-pointer"
                    >
                      Sửa
                    </button>

                    {cert.status === "inactive" ? (
                      <button
                        type="button"
                        onClick={() => handleReactivate(cert)}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-[7px] px-3 py-1 transition-colors cursor-pointer"
                      >
                        Kích hoạt lại
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteCert(cert)}
                        title="Xóa mẫu chứng chỉ"
                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] px-3 py-1 transition-colors cursor-pointer"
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
        </div>
      )}

      {/* ── Main Content (Blockchain SBT Mode) ── */}
      {mainTab === "blockchain" && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Chứng chỉ lộ trình đã cấp
              </h2>
              <p className="text-xs text-slate-500">
                Danh sách văn bằng, chứng chỉ lộ trình bạn đã cấp được lưu trữ trên hệ thống đào tạo StudyHub
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <div className="text-xs font-semibold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-[5px] border border-slate-200">
                Tổng số đã cấp: <b className="text-slate-900">{blockchainCerts.length}</b>
              </div>
              <button
                type="button"
                onClick={fetchBlockchainData}
                disabled={loadingBc}
                className="px-3 py-1.5 rounded-[5px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingBc ? "animate-spin text-[#0056D2]" : "text-slate-500"}`} />
                Làm mới
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-5 shadow-2xs space-y-4">
            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setBcFilterType("all")}
                  className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition cursor-pointer border ${
                    bcFilterType === "all"
                      ? "bg-blue-50/80 text-[#0056D2] border-[#0056D2]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Tất cả ({blockchainCerts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBcFilterType("active")}
                  className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition cursor-pointer border ${
                    bcFilterType === "active"
                      ? "bg-blue-50/80 text-[#0056D2] border-[#0056D2]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Hợp lệ ({bcActiveCount})
                </button>
                <button
                  type="button"
                  onClick={() => setBcFilterType("revoked")}
                  className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition cursor-pointer border ${
                    bcFilterType === "revoked"
                      ? "bg-rose-50 text-rose-700 border-rose-300 font-bold"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Đã thu hồi ({bcRevokedCount})
                </button>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={bcSearch}
                  onChange={(e) => setBcSearch(e.target.value)}
                  placeholder="Tìm theo học viên, lộ trình, mã chứng nhận..."
                  className="w-full rounded-[7px] border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white transition"
                />
              </div>
            </div>

            {/* Table */}
            {loadingBc ? (
              <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0056D2]" />
                <p>Đang tải danh sách chứng chỉ...</p>
              </div>
            ) : filteredBcCerts.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                Không tìm thấy chứng chỉ lộ trình nào phù hợp với bộ lọc.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                      <th className="py-2.5 px-3">Mã chứng nhận</th>
                      <th className="py-2.5 px-3">Học viên</th>
                      <th className="py-2.5 px-3">Lộ trình học</th>
                      <th className="py-2.5 px-3">Ngày cấp</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-normal text-slate-700 bg-white">
                    {filteredBcCerts.map((cert) => {
                      const isRevoked = cert.is_revoked;
                      const studentObj = typeof cert.student_id === "object" ? cert.student_id : null;

                      return (
                        <tr key={cert._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">
                            #{cert._id.slice(-6).toUpperCase()}
                          </td>
                          <td className="py-3 px-3">
                            <div>
                              <div className="font-bold text-slate-900">{cert.student_name}</div>
                              <div className="text-[11px] text-slate-400 font-mono truncate max-w-[150px]">
                                {studentObj?.email || "—"}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-800 max-w-[240px] truncate" title={cert.reference_title}>
                            {cert.reference_title}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString("vi-VN") : (cert.created_at ? new Date(cert.created_at).toLocaleDateString("vi-VN") : "-")}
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
                                  blockchainCerts.some((c) => {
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
                                        className="px-2 py-0.5 rounded-[5px] bg-slate-100 text-slate-500 border border-slate-200 font-medium text-[11px]"
                                        title={cert.superseded_by_token_id ? `Đã cấp lại sang chứng chỉ mới` : "Đã cấp lại chứng chỉ mới"}
                                      >
                                        Đã cấp lại
                                      </span>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenReissue(cert)}
                                      className="px-2.5 py-1 rounded-[5px] bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 font-semibold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                                      title="Cấp lại chứng chỉ mới kế thừa kết quả học tập"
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
                                    title="Thu hồi chứng chỉ"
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

      {/* Revoke On-Chain Modal */}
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
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Thu hồi chứng chỉ</h2>
                  <p className="text-xs text-slate-500">Thao tác này sẽ ghi nhận trạng thái Thu hồi trực tiếp vào hệ thống</p>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-[5px] border border-slate-100 text-xs space-y-1">
                <div><strong>Học viên:</strong> {revokeCert.student_name}</div>
                <div><strong>Chứng chỉ:</strong> {revokeCert.reference_title}</div>
                <div><strong>Mã chứng chỉ:</strong> #{revokeCert._id.slice(-6).toUpperCase()}</div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Lý do thu hồi (Bắt buộc):</label>
                <textarea
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="Ví dụ: Phát hiện gian lận trong bài thi, hoặc cấp sai thông tin..."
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

      {/* Reissue On-Chain Modal */}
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
                  <h2 className="text-base font-extrabold text-slate-900">Cấp lại chứng chỉ mới</h2>
                  <p className="text-xs text-slate-500">Cấp chứng chỉ mới thay thế cho chứng chỉ đã thu hồi</p>
                </div>
              </div>

              {/* Explanatory callout */}
              <div className="bg-amber-50 p-3 rounded-[5px] border border-amber-200 text-xs text-amber-800 space-y-1">
                <p className="font-semibold">Lưu ý về cấp lại chứng chỉ:</p>
                <p>
                  Chứng chỉ cũ vẫn giữ trạng thái ĐÃ THU HỒI trong hệ thống. Hệ thống sẽ tạo chứng chỉ mới, kế thừa điểm thi và tự động liên kết thay thế chứng chỉ cũ.
                </p>
              </div>

              {/* Preserved academic details */}
              <div className="bg-slate-50 p-3 rounded-[5px] border border-slate-100 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Lộ trình học tập:</span>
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

      {/* Preview Modal (Render mẫu thực tế 100%, vừa vặn màn hình & phủ toàn bộ màn hình kể cả Navbar) */}
      {previewCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setPreviewCert(null)}
          >
            <div
              className="w-full max-w-xl rounded-[7px] bg-white p-4 sm:p-5 shadow-2xl space-y-3 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">{previewCert.title}</h2>
                  <p className="text-[11px] text-slate-500 font-medium">Mẫu xem trước chứng nhận thực tế</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="rounded-[7px] p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
              <div className="bg-slate-100 p-3 sm:p-4 rounded-[7px] border border-slate-200 flex items-center justify-center">
                <div className="w-full max-w-md">
                  <CertificateFullRender cert={previewCert} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const id = previewCert._id || previewCert.id;
                    setPreviewCert(null);
                    navigate(`/admin/certificates/edit/${id}`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[7px] border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                  Chỉnh sửa mẫu này
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="rounded-[7px] bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal (Bấm ra ngoài đóng, phủ toàn màn hình) */}
      {deleteCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setDeleteCert(null)}
          >
            <div
              className="w-full max-w-md rounded-[7px] bg-white p-5 shadow-2xl space-y-4 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 text-red-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-[7px] bg-red-100 border border-red-200">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-base font-extrabold text-slate-900">Xác nhận xóa mẫu chứng nhận</h2>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Bạn có chắc chắn muốn xóa mẫu chứng chỉ <strong className="text-slate-900">"{deleteCert.title}"</strong>? Mẫu chứng chỉ này sẽ được chuyển sang trạng thái không hoạt động.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteCert(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  className="rounded-[7px] bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-50"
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
