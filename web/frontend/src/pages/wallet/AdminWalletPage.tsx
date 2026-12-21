import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  QrCode,
  Check,
  X,
  Maximize2,
} from "lucide-react";
import { walletService, getVietQrUrl, VIETQR_BANKS } from "@/services/wallet.service";
import type { AdminWalletData } from "@/types/wallet.types";
import { toast } from "sonner";

export default function AdminWalletPage() {
  const [adminData, setAdminData] = useState<AdminWalletData | null>(null);

  // System Receiving Bank Form State (Tài khoản nhận thanh toán từ Học viên)
  const [sysBankName, setSysBankName] = useState("(970422) MBBank");
  const [sysAccountNumber, setSysAccountNumber] = useState("0343635667");
  const [sysAccountName, setSysAccountName] = useState("CTY TNHH STUDYHUB");
  const [isSaved, setIsSaved] = useState(false);
  const [showSysQrPreview, setShowSysQrPreview] = useState(true);

  // Zoom QR Modal State
  const [zoomQrModal, setZoomQrModal] = useState<{
    qrUrl: string;
    title: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
    amount?: number;
  } | null>(null);

  const fetchAdminData = async () => {
    const data = walletService.getAdminWallet();
    setAdminData(data);
    if (data.systemReceivingBank) {
      setSysBankName(data.systemReceivingBank.bankName);
      setSysAccountNumber(data.systemReceivingBank.accountNumber);
      setSysAccountName(data.systemReceivingBank.accountName);
    }
    const apiBank = await walletService.getSystemReceivingBankApi();
    if (apiBank) {
      setSysBankName(apiBank.bankName);
      setSysAccountNumber(apiBank.accountNumber);
      setSysAccountName(apiBank.accountName);
      setAdminData((prev) => (prev ? { ...prev, systemReceivingBank: apiBank } : prev));
    }
  };

  useEffect(() => {
    fetchAdminData();

    const handleSync = () => {
      fetchAdminData();
    };

    window.addEventListener("studyhub_teacher_bank_updated", handleSync);
    window.addEventListener("studyhub_admin_bank_updated", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      window.removeEventListener("studyhub_teacher_bank_updated", handleSync);
      window.removeEventListener("studyhub_admin_bank_updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const handleSaveSystemBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sysBankName || !sysAccountNumber || !sysAccountName) {
      toast.error("Vui lòng điền đầy đủ thông tin ngân hàng");
      return;
    }
    await walletService.updateAdminSystemReceivingBankApi({
      bankName: sysBankName,
      accountNumber: sysAccountNumber,
      accountName: sysAccountName,
    });
    setIsSaved(true);
    setShowSysQrPreview(true);
    toast.success("Đã cập nhật & áp dụng tài khoản nhận thanh toán cho Học viên!");
    setTimeout(() => setIsSaved(false), 3000);
    fetchAdminData();
  };

  if (!adminData) return null;

  // System VietQR URL for student payments
  const systemQrUrl = getVietQrUrl(
    sysBankName,
    sysAccountNumber,
    499000, // sample course amount for preview
    "STUDYHUB ORD48213",
    sysAccountName
  );

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* Zoomed QR Modal for Admin */}
      {zoomQrModal && (
        <div
          onClick={() => setZoomQrModal(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[12px] p-6 max-w-sm w-full space-y-4 shadow-xl border border-slate-200 relative"
          >
            <button
              onClick={() => setZoomQrModal(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base text-slate-900">{zoomQrModal.title}</h3>
              <p className="text-xs text-slate-500">Quét mã VietQR này bằng ứng dụng ngân hàng</p>
            </div>

            <div className="bg-white p-3 rounded-[10px] border border-slate-200 shadow-inner flex items-center justify-center">
              <img
                src={zoomQrModal.qrUrl}
                alt="Mã VietQR Phóng To"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
              />
            </div>

            <div className="bg-slate-50 p-3 rounded-[7px] text-xs space-y-1 text-slate-800 border border-slate-200">
              <p>Ngân hàng: <strong className="font-semibold text-slate-900">{zoomQrModal.bankName}</strong></p>
              <p>Số tài khoản: <strong className="font-mono font-bold text-[#0056D2]">{zoomQrModal.accountNumber}</strong></p>
              <p>Chủ tài khoản: <strong className="font-bold uppercase text-slate-900">{zoomQrModal.accountName}</strong></p>
            </div>

            <button
              onClick={() => setZoomQrModal(null)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-[7px] text-xs font-bold cursor-pointer transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* ── Top Header ── */}
      <div className="border-b border-slate-200/80 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Liên kết ví
        </h1>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Cấu hình tài khoản nhận tiền học viên.
        </p>
      </div>

      {/* System Receiving Bank Config */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm sm:text-base text-slate-900">
            Tài khoản nhận thanh toán từ học viên
          </h2>
          {isSaved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-[7px] border border-emerald-200">
              <Check className="h-3.5 w-3.5" /> Đã cập nhật ✓
            </span>
          )}
        </div>

        <form onSubmit={handleSaveSystemBank} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Ngân hàng</label>
              <select
                value={sysBankName}
                onChange={(e) => setSysBankName(e.target.value)}
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-semibold text-xs outline-none focus:bg-white focus:border-[#0056D2]"
              >
                {VIETQR_BANKS.map((b) => (
                  <option key={b.bin} value={b.label}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Chủ tài khoản</label>
              <input
                type="text"
                required
                value={sysAccountName}
                onChange={(e) => setSysAccountName(e.target.value.toUpperCase())}
                placeholder="VD: CTY TNHH STUDYHUB"
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-bold text-xs outline-none focus:bg-white focus:border-[#0056D2]"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Số tài khoản</label>
              <input
                type="text"
                required
                value={sysAccountNumber}
                onChange={(e) => setSysAccountNumber(e.target.value)}
                placeholder="VD: 0071000123456"
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#0056D2]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
            >
              Lưu & áp dụng cho học viên
            </button>

            <button
              type="button"
              onClick={() => setShowSysQrPreview(!showSysQrPreview)}
              className="text-xs text-[#0056D2] font-semibold hover:underline cursor-pointer flex items-center gap-1"
            >
              <QrCode className="h-3.5 w-3.5" />
              {showSysQrPreview ? "Ẩn mã VietQR hệ thống" : "Xem mã VietQR nhận tiền"}
            </button>
          </div>
        </form>

        {/* Immediate QR Code Display Panel upon Saving System Bank */}
        {showSysQrPreview && (
          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center gap-4 bg-slate-50 p-3.5 rounded-[7px] border border-slate-200/80">
            <div
              onClick={() =>
                setZoomQrModal({
                  qrUrl: systemQrUrl,
                  title: "Mã VietQR Nhận Tiền Học Viên",
                  bankName: sysBankName,
                  accountNumber: sysAccountNumber,
                  accountName: sysAccountName,
                })
              }
              className="w-28 h-28 bg-white p-1.5 rounded-[7px] border border-slate-200 shadow-2xs shrink-0 flex items-center justify-center cursor-pointer group/qr relative hover:border-[#0056D2] transition-all"
              title="Bấm vào để xem mã QR to"
            >
              <img
                src={systemQrUrl}
                alt="Mã VietQR hệ thống"
                className="w-full h-full object-contain group-hover/qr:scale-105 transition-transform"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/qr:opacity-100 rounded-[7px] transition-opacity flex flex-col items-center justify-center text-white">
                <Maximize2 className="h-5 w-5" />
                <span className="text-[10px] font-bold mt-1">Phóng to</span>
              </div>
            </div>
            <div className="text-xs space-y-1 text-center sm:text-left">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-[20px] text-[11px]">
                <CheckCircle2 className="h-3 w-3" /> Mã VietQR Học viên thanh toán
              </span>
              <p className="font-bold text-slate-900 text-sm mt-0.5">{sysBankName}</p>
              <p className="text-slate-600 font-mono">STK: <strong className="text-slate-900">{sysAccountNumber}</strong></p>
              <p className="text-slate-600">Chủ TK: <strong className="text-slate-900 uppercase">{sysAccountName}</strong></p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
