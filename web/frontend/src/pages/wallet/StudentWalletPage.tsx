import { useState, useEffect } from "react";
import {
  Wallet,
  PlusCircle,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  QrCode,
  CreditCard,
  Building2,
  Copy,
  Sparkles,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { walletService, formatVND } from "@/services/wallet.service";
import type { StudentWalletData } from "@/types/wallet.types";
import { toast } from "sonner";

export default function StudentWalletPage() {
  const [wallet, setWallet] = useState<StudentWalletData | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);

  // Top Up Modal State
  const [selectedAmount, setSelectedAmount] = useState<number>(500000);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("momo");
  const [step, setStep] = useState<"select" | "pay">("select");
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchWallet = () => {
    const data = walletService.getStudentWallet();
    setWallet(data);
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  const handleDeposit = () => {
    const amountToDeposit = customAmount ? parseInt(customAmount, 10) : selectedAmount;
    if (!amountToDeposit || amountToDeposit < 10000) {
      toast.error("Số tiền nạp tối thiểu là 10.000 đ");
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      const methodName =
        paymentMethod === "momo"
          ? "Ví MoMo"
          : paymentMethod === "vnpay"
          ? "Cổng VNPay"
          : paymentMethod === "vietqr"
          ? "VietQR MBBank"
          : "Chuyển khoản Ngân hàng";

      walletService.depositStudentWallet(amountToDeposit, methodName);
      toast.success(`Nạp thành công ${formatVND(amountToDeposit)} vào ví!`);
      setIsProcessing(false);
      setIsTopUpOpen(false);
      setStep("select");
      setCustomAmount("");
      fetchWallet();
    }, 1200);
  };

  if (!wallet) return null;

  const filteredTransactions = wallet.transactions.filter((tx) => {
    const matchesSearch =
      tx.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === "all" || tx.type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* 1. Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Ví của tôi
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950 text-[#0056D2] dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              Học viên
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Quản lý số dư, nạp tiền nhanh chóng và theo dõi lịch sử thanh toán mua khóa học
          </p>
        </div>

        <button
          onClick={() => setIsTopUpOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0056D2] to-blue-600 hover:from-blue-700 hover:to-blue-800 text-white px-5 py-2.5 text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 transition-all active:scale-98 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" /> Nạp tiền vào ví
        </button>
      </div>

      {/* 2. Overview Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Main Balance Card */}
        <div className="md:col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2B5C] via-[#0056D2] to-blue-700 text-white p-6 sm:p-8 shadow-xl shadow-blue-900/20 flex flex-col justify-between">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                <Wallet className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-xs font-semibold text-blue-200 uppercase tracking-wider">Số dư ví khả dụng</p>
                <p className="text-2xl sm:text-4xl font-black text-white tracking-tight mt-0.5">
                  {formatVND(wallet.balance)}
                </p>
              </div>
            </div>
            <button
              onClick={fetchWallet}
              title="Làm mới số dư"
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 relative z-10">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[11px] text-blue-200 font-medium">Đã nạp tích lũy</p>
                <p className="text-sm font-bold text-white mt-0.5">{formatVND(wallet.totalDeposited)}</p>
              </div>
              <div className="h-7 w-px bg-white/20" />
              <div>
                <p className="text-[11px] text-blue-200 font-medium">Đã chi mua khóa học</p>
                <p className="text-sm font-bold text-white mt-0.5">{formatVND(wallet.totalSpent)}</p>
              </div>
            </div>

            <button
              onClick={() => setIsTopUpOpen(true)}
              className="px-4 py-2 rounded-xl bg-white text-[#0056D2] hover:bg-blue-50 text-xs font-extrabold shadow-sm transition-all cursor-pointer"
            >
              + Nạp thêm tiền
            </button>
          </div>
        </div>

        {/* Security & Info Banner Card */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-6 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Bảo mật & An toàn</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Thanh toán mã hóa SSL 256-bit</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
            Số dư Ví StudyHub được dùng để mua ngay bất kỳ khóa học nào mà không cần nhập lại thông tin thẻ hay chờ xác nhận ngân hàng.
          </p>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
            <span>Nạp từ 500k nhận ngay mã giảm giá khóa học HOT!</span>
          </div>
        </div>
      </div>

      {/* 3. Transaction History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Lịch sử giao dịch
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Danh sách biến động số dư nạp tiền và thanh toán khóa học
            </p>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm mã GD, mô tả..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0056D2]/30"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold outline-none"
            >
              <option value="all">Tất cả giao dịch</option>
              <option value="deposit">Nạp tiền (+)</option>
              <option value="purchase">Mua khóa học (-)</option>
            </select>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-extrabold text-[10px] tracking-wider border-b border-slate-200/80 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Mã Giao dịch</th>
                <th className="py-3.5 px-4">Mô tả & Khóa học</th>
                <th className="py-3.5 px-4">Phương thức</th>
                <th className="py-3.5 px-4 text-right">Số tiền</th>
                <th className="py-3.5 px-4">Ngày giao dịch</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Không tìm thấy giao dịch nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isPositive = tx.amount > 0;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {tx.code}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                          {tx.description}
                        </p>
                        {tx.courseTitle && (
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold block mt-0.5">
                            📚 {tx.courseTitle}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                          {tx.paymentMethod || "Số dư ví"}
                        </span>
                      </td>
                      <td className={`py-3.5 px-4 text-right font-bold text-sm ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-slate-100"}`}>
                        {isPositive ? `+${formatVND(tx.amount)}` : formatVND(tx.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                        {new Date(tx.createdAt).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {tx.status === "completed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Thành công
                          </span>
                        )}
                        {tx.status === "pending" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            <Clock className="h-3 w-3 animate-spin" /> Đang xử lý
                          </span>
                        )}
                        {tx.status === "failed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                            <XCircle className="h-3 w-3" /> Thất bại
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Top-Up Modal (Nạp tiền vào Ví) */}
      {isTopUpOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-blue-50 dark:bg-blue-950 text-[#0056D2] dark:text-blue-400 flex items-center justify-center">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">Nạp tiền vào Ví StudyHub</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Chọn số tiền và cổng thanh toán nhanh chóng</p>
                </div>
              </div>
              <button
                onClick={() => setIsTopUpOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {step === "select" ? (
              <div className="space-y-5">
                {/* Amount Select Presets */}
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                    Chọn mệnh giá nạp (VNĐ)
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[100000, 200000, 500000, 1000000, 2000000, 5000000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => {
                          setSelectedAmount(amt);
                          setCustomAmount("");
                        }}
                        className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold border transition-all cursor-pointer ${
                          selectedAmount === amt && !customAmount
                            ? "bg-[#0056D2] text-white border-[#0056D2] shadow-sm shadow-blue-500/30"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-300"
                        }`}
                      >
                        {formatVND(amt)}
                      </button>
                    ))}
                  </div>

                  {/* Custom Amount Input */}
                  <div className="mt-3">
                    <input
                      type="number"
                      placeholder="Hoặc nhập số tiền tùy chọn (đ)..."
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold outline-none focus:ring-2 focus:ring-[#0056D2]/30"
                    />
                  </div>
                </div>

                {/* Payment Method Cards */}
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                    Phương thức thanh toán
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { id: "momo", title: "Ví MoMo", desc: "Thanh toán QR MoMo", icon: QrCode, color: "text-pink-600" },
                      { id: "vnpay", title: "Cổng VNPay", desc: "ATM / Thẻ quốc tế", icon: CreditCard, color: "text-blue-600" },
                      { id: "vietqr", title: "VietQR MBBank", desc: "Quét mã CK tự động", icon: Building2, color: "text-emerald-600" },
                      { id: "bank", title: "Chuyển khoản", desc: "Xác nhận trong 1 phút", icon: Building2, color: "text-indigo-600" },
                    ].map((method) => {
                      const IconComp = method.icon;
                      return (
                        <button
                          key={method.id}
                          onClick={() => setPaymentMethod(method.id)}
                          className={`p-3 rounded-2xl text-left border flex items-center gap-3 transition-all cursor-pointer ${
                            paymentMethod === method.id
                              ? "bg-blue-50/80 dark:bg-blue-950/40 border-[#0056D2] ring-1 ring-[#0056D2]"
                              : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <div className={`p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${method.color}`}>
                            <IconComp className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{method.title}</p>
                            <p className="text-[10px] text-slate-400">{method.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => setStep("pay")}
                  className="w-full py-3 rounded-2xl bg-[#0056D2] hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  Tiếp tục thanh toán ({formatVND(customAmount ? parseInt(customAmount, 10) || 0 : selectedAmount)})
                </button>
              </div>
            ) : (
              /* QR Code & Payment Confirmation Step */
              <div className="space-y-5 text-center">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 max-w-xs mx-auto space-y-3">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 inline-block shadow-sm">
                    {/* Simulated VietQR / Payment QR */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=STUDYHUB_DEPOSIT_${selectedAmount}_${paymentMethod}`}
                      alt="Payment QR"
                      className="h-40 w-40 object-contain mx-auto"
                    />
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Số tiền nạp:</p>
                    <p className="text-xl font-black text-[#0056D2] dark:text-blue-400">
                      {formatVND(customAmount ? parseInt(customAmount, 10) : selectedAmount)}
                    </p>
                  </div>
                </div>

                <div className="text-left text-xs space-y-2 bg-blue-50/60 dark:bg-blue-950/30 p-3.5 rounded-2xl border border-blue-200/60 dark:border-blue-900/60">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Ngân hàng thụ hưởng:</span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">MBBank (Ngân Hàng Quân Đội)</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Số tài khoản:</span>
                    <span className="font-mono font-bold text-[#0056D2] dark:text-blue-400 flex items-center gap-1">
                      0898.999.888 <Copy className="h-3 w-3 cursor-pointer" onClick={() => toast.success("Đã chép STK!")} />
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Nội dung chuyển khoản:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      STUDYHUB NAP PHUC99
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setStep("select")}
                    className="flex-1 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    Quay lại
                  </button>
                  <button
                    disabled={isProcessing}
                    onClick={handleDeposit}
                    className="flex-2 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" /> Đang xác nhận thanh toán...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Xác nhận đã chuyển khoản
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
