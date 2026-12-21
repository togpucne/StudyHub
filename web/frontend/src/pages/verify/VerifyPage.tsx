import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Loader2,
  ShieldCheck,
  XCircle,
  Copy,
  Printer,
  Search,
  CheckCircle,
} from "lucide-react";
import { certificateService, VerifyResult } from "@/services/certificate/certificate.service";
import { toast } from "sonner";

export default function VerifyPage() {
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchId, setSearchId] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (id) {
      fetchVerify(id);
    } else {
      setLoading(false);
    }
  }, [id]);

  async function fetchVerify(certId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await certificateService.verifyCertificate(certId);
      setResult(res);
    } catch (e: any) {
      setError(e.message || "Không tìm thấy hồ sơ chứng nhận này.");
    } finally {
      setLoading(false);
    }
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    toast.success("Đã sao chép liên kết xác thực!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const db = result?.dbRecord;
  const isRevoked = Boolean(db?.is_revoked || result?.status === "revoked");
  const isValid = Boolean(result?.isValid && !isRevoked);

  const isCourse = db?.cert_type === "course";
  const studentName = db?.student_name || "Học viên";
  const referenceTitle = db?.reference_title || "Chứng nhận StudyHub";
  const issuerName =
    (typeof db?.issuer_id === "object" ? (db?.issuer_id as any)?.full_name : db?.issuer_name) ||
    "Hội đồng đào tạo StudyHub";

  const formattedDate = db?.issue_date
    ? new Date(db.issue_date).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "Đã cấp";

  // ── Màn hình tra cứu khi chưa có ID trên URL ──────────────────────────────
  if (!id) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-7 shadow-sm space-y-6">
          <div className="space-y-2">
            <Link to="/" className="inline-block">
              <img src="/StudyHubLogo.svg" alt="StudyHub" className="h-8 w-auto object-contain" />
            </Link>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              Tra cứu &amp; Xác thực văn bằng
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Nhập mã định danh chứng nhận để kiểm tra tính hợp lệ trên hệ thống StudyHub.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Mã chứng nhận (Certificate ID)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchId && fetchVerify(searchId)}
                placeholder="Nhập mã ID chứng nhận..."
                className="flex-1 bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] transition"
              />
              <button
                type="button"
                onClick={() => searchId && fetchVerify(searchId)}
                disabled={!searchId}
                className="px-4 py-2 bg-[#0056D2] hover:bg-[#0041a3] disabled:opacity-50 text-white font-medium text-xs rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                Tra cứu
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 pt-3 border-t border-slate-100 text-center">
            Hệ thống quản lý và cấp chứng nhận số StudyHub LMS
          </div>
        </div>
      </div>
    );
  }

  // ── Màn hình đang tải ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm text-center max-w-sm w-full space-y-3">
          <Loader2 className="h-6 w-6 text-[#0056D2] animate-spin mx-auto" />
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-800">Đang kiểm tra hồ sơ chứng nhận...</p>
            <p className="text-[11px] text-slate-500">Đang đối soát dữ liệu trên hệ thống</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Màn hình không tìm thấy ───────────────────────────────────────────────
  if (error || !result) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
          <Link to="/" className="inline-block">
            <img src="/StudyHubLogo.svg" alt="StudyHub" className="h-8 w-auto object-contain" />
          </Link>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900">Không tìm thấy chứng nhận</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              {error || "Mã chứng nhận không tồn tại hoặc chưa được phát hành trên hệ thống."}
            </p>
          </div>
          <div className="pt-2">
            <Link
              to="/verify"
              className="inline-block px-4 py-2 bg-[#0056D2] hover:bg-[#0041a3] text-white font-medium text-xs rounded-lg transition"
            >
              Tra cứu mã khác
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Màn hình hiển thị kết quả xác thực ───────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4 font-sans text-slate-800">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Thanh tiêu đề & điều hướng */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center">
              <img src="/StudyHubLogo.svg" alt="StudyHub" className="h-7 w-auto object-contain" />
            </Link>
            <span className="hidden sm:inline text-xs text-slate-400">|</span>
            <span className="hidden sm:inline text-xs font-medium text-slate-500">
              Cổng xác thực chứng chỉ số
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              {copiedLink ? "Đã chép" : "Chia sẻ"}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" />
              In
            </button>
          </div>
        </div>

        {/* Trạng thái xác minh */}
        <div
          className={`border rounded-xl p-4 flex items-start gap-3.5 ${
            isRevoked
              ? "bg-slate-50 border-slate-300 text-slate-700"
              : isValid
              ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {isRevoked ? (
            <XCircle className="h-6 w-6 text-slate-500 shrink-0 mt-0.5" />
          ) : isValid ? (
            <CheckCircle className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
          )}

          <div className="space-y-1">
            <div className="font-bold text-sm">
              {isRevoked
                ? "Chứng chỉ đã bị thu hồi"
                : isValid
                ? "Chứng nhận Hợp lệ & Đã được xác thực chính thức"
                : "Chứng nhận không hợp lệ"}
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              {isRevoked
                ? `Văn bằng này đã được thu hồi bởi đơn vị cấp bằng. Lý do: ${db?.revoked_reason || "Bị thu hồi bởi quản trị viên."}`
                : isValid
                ? "Hồ sơ văn bằng số này hoàn toàn hợp lệ và được lưu trữ chính thức trong hệ thống đào tạo của StudyHub."
                : "Không thể chứng thực tính hợp lệ của văn bằng này."}
            </p>
          </div>
        </div>

        {/* Thẻ thông tin văn bằng chính */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-6 sm:p-7 space-y-6">
            {/* Header: Loại văn bằng & ID */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="inline-flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-blue-50 text-[#0056D2] border border-blue-100">
                  {isCourse ? "Chứng nhận Khóa học" : "Chứng chỉ Lộ trình"}
                </span>
              </div>
              <div className="font-mono text-xs text-slate-500">
                Mã số: <span className="font-bold text-slate-700">{db?._id}</span>
              </div>
            </div>

            {/* Tên học viên & Khóa học */}
            <div className="space-y-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Người được cấp chứng nhận
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  {studentName}
                </h1>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Đã hoàn thành xuất sắc
                </span>
                <p className="text-base font-bold text-slate-800">
                  {referenceTitle}
                </p>
              </div>
            </div>

            {/* Bảng điểm & Kết quả học tập */}
            {(db?.grade !== undefined || db?.gpa !== undefined) && (
              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50/80 border border-slate-100 rounded-lg">
                <div className="bg-white border border-slate-200/60 rounded-md p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 font-medium block">Điểm số</span>
                  <span className="text-sm font-bold text-slate-800">
                    {db?.grade !== null && db?.grade !== undefined ? `${db.grade}/10` : "Đạt"}
                  </span>
                </div>
                <div className="bg-white border border-slate-200/60 rounded-md p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 font-medium block">Xếp loại</span>
                  <span className="text-sm font-bold text-slate-800">
                    {db?.letter_grade || "A"}
                  </span>
                </div>
                <div className="bg-white border border-slate-200/60 rounded-md p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 font-medium block">Điểm GPA</span>
                  <span className="text-sm font-bold text-slate-800">
                    {db?.gpa ?? "4.0"}
                  </span>
                </div>
              </div>
            )}

            {/* Chi tiết phụ: Đơn vị cấp, Ngày cấp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 pt-2 border-t border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Đơn vị / Người cấp:</span>
                <span className="font-medium text-slate-800">{issuerName}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Ngày cấp văn bằng:</span>
                <span className="font-medium text-slate-800">{formattedDate}</span>
              </div>
            </div>

            {/* Khối bảo chứng ở chân thẻ */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Bảo chứng và cấp bởi Hệ thống đào tạo StudyHub</span>
              </div>
            </div>
          </div>
        </div>

        {/* Chân trang */}
        <div className="text-center text-[11px] text-slate-400 pt-2">
          © {new Date().getFullYear()} StudyHub · <Link to="/" className="text-slate-500 hover:underline">Trang chủ</Link>
        </div>
      </div>
    </div>
  );
}
