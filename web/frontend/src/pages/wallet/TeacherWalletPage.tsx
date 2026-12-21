import { useState, useEffect } from "react";
import { walletService, getVietQrUrl, VIETQR_BANKS } from "@/services/wallet.service";
import type { TeacherWalletData, TeacherBankAccount } from "@/types/wallet.types";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function TeacherWalletPage() {
  const { user } = useAuth();
  const [wallet, setWallet] = useState<TeacherWalletData | null>(null);

  // Bank Form State
  const [bankName, setBankName] = useState("(970415) VietinBank");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState(user?.name ? user.name.toUpperCase() : "");
  const [isSaved, setIsSaved] = useState(false);
  const [showQrPreview, setShowQrPreview] = useState(false);

  // QR Zoom Modal State
  const [isZoomQrOpen, setIsZoomQrOpen] = useState(false);

  const fetchWallet = async () => {
    const data = await walletService.getTeacherWalletApi();
    setWallet(data);
    const bk = (data.teacherBankAccount && data.teacherBankAccount.accountNumber)
      ? data.teacherBankAccount
      : walletService.getSavedTeacherBankAccount() || data.teacherBankAccount;

    if (bk && bk.accountNumber) {
      setBankName(bk.bankName || "(970415) VietinBank");
      setAccountNumber(bk.accountNumber);
      setAccountName(bk.accountName || (user?.name || "").toUpperCase());
      setShowQrPreview(true);
    } else {
      setBankName(bk?.bankName || "(970415) VietinBank");
      setAccountNumber(bk?.accountNumber || "");
      setAccountName(bk?.accountName || (user?.name || "").toUpperCase());
      setShowQrPreview(false);
    }
  };

  useEffect(() => {
    fetchWallet();

    const handleSync = () => {
      fetchWallet();
    };

    window.addEventListener("studyhub_teacher_bank_updated", handleSync);
    window.addEventListener("studyhub_cashflow_updated", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      window.removeEventListener("studyhub_teacher_bank_updated", handleSync);
      window.removeEventListener("studyhub_cashflow_updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const handleSaveBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName || !accountNumber || !accountName) {
      toast.error("Vui lòng điền đầy đủ thông tin ngân hàng");
      return;
    }
    const newBank: TeacherBankAccount = { bankName, accountNumber, accountName };
    walletService.updateTeacherBankAccount(newBank);
    setIsSaved(true);
    setShowQrPreview(true);
    toast.success("Đã lưu thông tin tài khoản ngân hàng!");
    setTimeout(() => setIsSaved(false), 3000);
    fetchWallet();
  };

  if (!wallet) return null;

  // Live VietQR preview URL for teacher's own bank account
  const teacherQrUrl = getVietQrUrl(
    bankName,
    accountNumber,
    100000, // sample amount for display
    "STUDYHUB NHAN TIEN",
    accountName
  );

  return (
    <div className="space-y-6 font-sans text-slate-900 w-full pb-16">
      {/* Zoomed Large QR Modal */}
      {isZoomQrOpen && (
        <div
          onClick={() => setIsZoomQrOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[7px] p-6 max-w-sm w-full space-y-4 border border-slate-200 shadow-lg relative"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">Mã VietQR cá nhân</h3>
              <button
                onClick={() => setIsZoomQrOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>

            <div className="bg-white p-3 rounded-[7px] border border-slate-200 flex items-center justify-center">
              <img
                src={teacherQrUrl}
                alt="Mã VietQR Phóng To"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
              />
            </div>

            <div className="bg-slate-50 p-3 rounded-[7px] text-xs space-y-1 text-slate-700 border border-slate-200 font-mono">
              <p><span className="text-slate-500 font-sans">Ngân hàng:</span> <strong className="text-slate-900 font-sans">{bankName}</strong></p>
              <p><span className="text-slate-500 font-sans">Số tài khoản:</span> <strong className="text-blue-700">{accountNumber}</strong></p>
              <p><span className="text-slate-500 font-sans">Chủ tài khoản:</span> <strong className="text-slate-900 uppercase font-sans">{accountName}</strong></p>
            </div>

            <button
              onClick={() => setIsZoomQrOpen(false)}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-[7px] text-xs font-medium cursor-pointer transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="border-b border-slate-200/80 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Ví tiền
        </h1>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Nhập thông tin tài khoản ngân hàng để nhận tiền.
        </p>
      </div>

      {/* Bank Account Card */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="font-bold text-sm text-slate-900">
            Tài khoản ngân hàng nhận tiền
          </h2>
          {isSaved && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-[7px] border border-emerald-200">
              Đã lưu thành công
            </span>
          )}
        </div>

        <form onSubmit={handleSaveBank} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Ngân hàng
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-semibold text-xs outline-none focus:bg-white focus:border-[#0056D2] transition-colors"
              >
                {VIETQR_BANKS.map((b) => (
                  <option key={b.bin} value={b.label}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1.5">
                Chủ tài khoản
              </label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                placeholder="VD: HELLO BOY"
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-bold text-xs outline-none focus:bg-white focus:border-[#0056D2] transition-colors"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1.5">
                Số tài khoản
              </label>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="VD: 8823901234"
                className="w-full p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#0056D2] transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
            >
              Lưu thông tin
            </button>
            {accountNumber.trim() !== "" && (
              <button
                type="button"
                onClick={() => setShowQrPreview(!showQrPreview)}
                className="px-4 py-2.5 rounded-[7px] border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {showQrPreview ? "Ẩn mã VietQR" : "Hiện mã VietQR"}
              </button>
            )}
          </div>
        </form>

        {/* Minimal VietQR Panel */}
        {showQrPreview && accountNumber.trim() !== "" && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center gap-5 bg-slate-50 p-4 rounded-[7px] border border-slate-200">
            <div
              onClick={() => setIsZoomQrOpen(true)}
              className="w-32 h-32 bg-white p-2 rounded-[7px] border border-slate-200 shrink-0 flex items-center justify-center cursor-pointer hover:border-blue-600 transition-all"
              title="Bấm để phóng to mã QR"
            >
              <img
                src={teacherQrUrl}
                alt="Mã VietQR cá nhân"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-xs space-y-1.5 text-center sm:text-left">
              <span className="inline-block font-semibold text-blue-700 text-[11px] bg-blue-50 px-2 py-0.5 rounded-[7px] border border-blue-200 mb-1">
                Mã VietQR cá nhân sẵn sàng
              </span>
              <p className="font-bold text-slate-900 text-sm">{bankName}</p>
              <p className="text-slate-600">Số tài khoản: <strong className="text-blue-700 font-mono text-xs">{accountNumber}</strong></p>
              <p className="text-slate-600">Chủ tài khoản: <strong className="text-slate-900 uppercase font-semibold">{accountName}</strong></p>
              <button
                type="button"
                onClick={() => setIsZoomQrOpen(true)}
                className="text-[11px] text-slate-500 hover:text-blue-700 underline mt-1 block cursor-pointer"
              >
                Bấm vào mã QR để phóng to
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
