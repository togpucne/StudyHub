import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Smartphone,
  CreditCard,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Building2,
  Lock,
  ChevronLeft,
  Sparkles,
  Info,
} from "lucide-react";
import { toast } from "sonner";

const API_URL = (import.meta.env.VITE_API_URL as string) || "http://localhost:5000/api";

export default function MoMoGatewaySimulatorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const orderId = searchParams.get("orderId") || "";
  const rawAmount = searchParams.get("amount") || "199000";
  const amount = Number(rawAmount) || 199000;
  const courseId = searchParams.get("courseId") || "";
  const orderInfoParam = searchParams.get("orderInfo") || "";
  const extraData = searchParams.get("extraData") || "";
  const requestTypeParam = searchParams.get("requestType") || "captureWallet";

  // Order Details from backend
  const [courseTitle, setCourseTitle] = useState("Khóa học StudyHub");
  const [studentName, setStudentName] = useState("Học viên");

  // Active Tab
  const [activeTab, setActiveTab] = useState<"wallet" | "atm" | "qr">(
    requestTypeParam === "payWithATM" ? "atm" : "wallet"
  );

  // Form Fields - MoMo Wallet
  const [walletPhone, setWalletPhone] = useState("0968238772");
  const [walletOtp, setWalletOtp] = useState("OTP");

  // Form Fields - ATM Napas Sandbox
  const [selectedBank, setSelectedBank] = useState("MB");
  const [cardNumber, setCardNumber] = useState("9704000000000018");
  const [cardHolder, setCardHolder] = useState("NGUYEN VAN A");
  const [issueDate, setIssueDate] = useState("03/07");
  const [atmOtp, setAtmOtp] = useState("OTP");

  // Countdown timer: 10 minutes
  const [secondsLeft, setSecondsLeft] = useState(600);

  // Payment Execution State
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Fetch Order Details from Backend
  useEffect(() => {
    async function loadOrder() {
      if (!orderId) return;
      try {
        const token = localStorage.getItem("studyhub_token");
        const res = await fetch(`${API_URL}/payments/momo/status/${orderId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success && data.order) {
          if (data.order.courseTitle) setCourseTitle(data.order.courseTitle);
          if (data.order.studentName) setStudentName(data.order.studentName);
        }
      } catch {
        if (orderInfoParam) setCourseTitle(decodeURIComponent(orderInfoParam));
      }
    }
    loadOrder();
  }, [orderId, orderInfoParam]);

  // 2. Countdown Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })
      .format(val)
      .replace("₫", "đ");
  };

  // 3. Quick-fill Helpers
  const fillWalletTestAccount = () => {
    setWalletPhone("0968238772");
    setWalletOtp("OTP");
    toast.info("Đã điền tài khoản Ví MoMo Test!");
  };

  const fillAtmTestAccount = () => {
    setSelectedBank("MB");
    setCardNumber("9704000000000018");
    setCardHolder("NGUYEN VAN A");
    setIssueDate("03/07");
    setAtmOtp("OTP");
    toast.info("Đã điền thẻ ATM Napas Sandbox: 9704 0000 0000 0018!");
  };

  // 4. Handle Payment Submission
  const handleConfirmPayment = async () => {
    if (activeTab === "wallet") {
      if (!walletPhone.trim() || walletPhone.length < 9) {
        toast.error("Vui lòng nhập số điện thoại MoMo hợp lệ");
        return;
      }
    } else if (activeTab === "atm") {
      if (!cardNumber.trim() || cardNumber.length < 12) {
        toast.error("Vui lòng nhập số thẻ ATM hợp lệ");
        return;
      }
      if (!cardHolder.trim()) {
        toast.error("Vui lòng nhập họ tên chủ thẻ");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // Giả lập độ trễ xác thực ngân hàng (1.2 giây)
      await new Promise((resolve) => setTimeout(resolve, 1200));

      // Chuyển hướng về trang kết quả theo đúng chuẩn MoMo v2 Callback:
      // /payment/momo/result?partnerCode=MOMO&orderId=...&resultCode=0&message=Success&extraData=...
      const resultUrl = `/payment/momo/result?partnerCode=MOMO&orderId=${encodeURIComponent(
        orderId
      )}&resultCode=0&message=Successful.&amount=${amount}&extraData=${encodeURIComponent(
        extraData
      )}`;

      window.location.href = resultUrl;
    } catch (err: any) {
      toast.error(err.message || "Lỗi xử lý giao dịch MoMo Sandbox.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5FA] text-slate-800 flex flex-col justify-between font-sans">
      {/* Top Header */}
      <header className="bg-gradient-to-r from-[#A50064] via-[#B81977] to-[#D82D8B] text-white py-4 px-6 shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-md">
              <span className="text-[#A50064] font-black text-xl tracking-tighter">momo</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-base tracking-tight">CỔNG THANH TOÁN MOMO</h1>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black tracking-wider uppercase backdrop-blur-xs border border-white/30">
                  SANDBOX UAT
                </span>
              </div>
              <p className="text-[11px] text-pink-100">
                Môi trường kiểm thử thanh toán MoMo dành cho Lập trình viên & Đồ án tốt nghiệp
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 bg-black/20 px-3 py-1.5 rounded-lg border border-white/10 text-xs">
            <Clock className="w-4 h-4 text-pink-200" />
            <span>Thời gian giữ đơn:</span>
            <span className="font-mono font-bold text-amber-300">{formatTimer(secondsLeft)}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto w-full px-4 py-8 flex-1">
        {/* Notice alert */}
        <div className="mb-6 bg-pink-50 border border-pink-200 rounded-xl p-4 flex items-start gap-3 text-xs text-[#A50064]">
          <Sparkles className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-extrabold text-sm">Cổng kiểm thử MoMo Sandbox</p>
            <p className="text-pink-900 leading-relaxed">
              Bạn đang ở giao diện thanh toán thử nghiệm. Nhập thông tin thẻ ATM test{" "}
              <strong>9704 0000 0000 0018</strong>, Tên: <strong>NGUYEN VAN A</strong>, Hạn: <strong>03/07</strong>, OTP: <strong>OTP</strong>{" "}
              hoặc số điện thoại MoMo test để hoàn tất mua khóa học.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Order Summary */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Đơn vị thụ hưởng</span>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2 mt-0.5">
                <ShieldCheck className="w-5 h-5 text-[#A50064]" />
                Hệ Thống Đào Tạo StudyHub LMS
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Nội dung thanh toán</span>
                <span className="font-bold text-slate-800 text-sm block mt-0.5">{courseTitle}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[11px]">Mã đơn hàng</span>
                  <span className="font-mono font-bold text-slate-700 block truncate" title={orderId}>
                    {orderId || "MOMO_PENDING_ORDER"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Người thanh toán</span>
                  <span className="font-semibold text-slate-700 block truncate">{studentName}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <span className="text-slate-400 block text-[11px]">Tổng số tiền cần thanh toán</span>
                <div className="text-2xl font-black text-[#A50064] tracking-tight mt-0.5">
                  {formatCurrency(amount)}
                </div>
                <span className="text-[10px] text-slate-400">Đã bao gồm VAT và miễn phí cổng giao dịch</span>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 text-[11px] text-slate-500 space-y-1.5 border border-slate-100">
              <div className="flex items-center gap-2 font-bold text-slate-700">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                Bảo mật chuẩn MoMo PCI DSS
              </div>
              <p>Mọi giao dịch trên cổng test đều được mã hóa bằng chuẩn HMAC SHA256 an toàn.</p>
            </div>

            <button
              onClick={() => navigate(courseId ? `/student/courses/${courseId}/checkout` : "/student/courses")}
              className="w-full py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Hủy giao dịch & Quay lại StudyHub
            </button>
          </div>

          {/* Right Column: Payment Methods & Inputs */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-200/80 bg-slate-50/70 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("atm")}
                className={`flex-1 py-3 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "atm"
                    ? "bg-white text-[#A50064] shadow-xs border border-pink-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                Thẻ ATM Napas (Test)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("wallet")}
                className={`flex-1 py-3 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "wallet"
                    ? "bg-white text-[#A50064] shadow-xs border border-pink-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Smartphone className="w-4 h-4" />
                Ví MoMo (Test)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("qr")}
                className={`flex-1 py-3 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "qr"
                    ? "bg-white text-[#A50064] shadow-xs border border-pink-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <QrCode className="w-4 h-4" />
                Quét mã QR
              </button>
            </div>

            {/* Tab: Thẻ ATM Napas */}
            {activeTab === "atm" && (
              <div className="p-6 space-y-4">
                <div className="bg-pink-50/70 border border-pink-100 rounded-xl p-3.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-extrabold text-[#A50064] block">Dữ liệu thẻ ATM Napas Sandbox:</span>
                    <span className="text-slate-600">Số: 9704 0000 0000 0018 • NGUYEN VAN A • 03/07 • OTP: OTP</span>
                  </div>
                  <button
                    type="button"
                    onClick={fillAtmTestAccount}
                    className="px-3 py-1.5 bg-[#A50064] hover:bg-[#880052] text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors shadow-2xs shrink-0"
                  >
                    Điền nhanh
                  </button>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Ngân hàng phát hành</label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <select
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white cursor-pointer"
                      >
                        <option value="MB">MBBank - Ngân hàng Quân Đội</option>
                        <option value="VCB">Vietcombank - Ngoại Thương Việt Nam</option>
                        <option value="TCB">Techcombank - Kỹ Thương</option>
                        <option value="CTG">VietinBank - Công Thương</option>
                        <option value="BIDV">BIDV - Đầu tư và Phát triển</option>
                        <option value="ACB">ACB - Á Châu</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Số thẻ ATM Napas</label>
                    <div className="relative">
                      <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="9704 0000 0000 0018"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Tên in trên thẻ</label>
                      <input
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="NGUYEN VAN A"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Hạn sử dụng (MM/YY)</label>
                      <input
                        type="text"
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        placeholder="03/07"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Mã xác thực OTP (Nhập chữ &quot;OTP&quot;)
                    </label>
                    <input
                      type="text"
                      value={atmOtp}
                      onChange={(e) => setAtmOtp(e.target.value)}
                      placeholder="OTP"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-gradient-to-r from-[#A50064] to-[#D82D8B] hover:brightness-110 text-white font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 shadow-md shadow-pink-900/20 cursor-pointer transition-all disabled:opacity-50 mt-2"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Đang xử lý qua MoMo Gateway...
                    </>
                  ) : (
                    <>
                      Xác nhận thanh toán Thẻ ATM ({formatCurrency(amount)})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Tab: Ví MoMo Test */}
            {activeTab === "wallet" && (
              <div className="p-6 space-y-5">
                <div className="bg-pink-50/70 border border-pink-100 rounded-xl p-3.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-extrabold text-[#A50064] block">Tài khoản Ví MoMo Sandbox:</span>
                    <span className="text-slate-600">SĐT: 0968 238 772 • OTP: OTP</span>
                  </div>
                  <button
                    type="button"
                    onClick={fillWalletTestAccount}
                    className="px-3 py-1.5 bg-[#A50064] hover:bg-[#880052] text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors shadow-2xs shrink-0"
                  >
                    Điền nhanh
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Số điện thoại Ví MoMo (Test) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={walletPhone}
                        onChange={(e) => setWalletPhone(e.target.value)}
                        placeholder="0968 238 772"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Mã xác thực OTP / Mật khẩu (Test) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={walletOtp}
                        onChange={(e) => setWalletOtp(e.target.value)}
                        placeholder="OTP"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#A50064] focus:bg-white"
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 block">Mã OTP test mặc định: OTP hoặc 000000</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-gradient-to-r from-[#A50064] to-[#D82D8B] hover:brightness-110 text-white font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 shadow-md shadow-pink-900/20 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Đang xác thực giao dịch MoMo Sandbox...
                    </>
                  ) : (
                    <>
                      Xác nhận thanh toán Ví MoMo ({formatCurrency(amount)})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Tab: QR Code MoMo */}
            {activeTab === "qr" && (
              <div className="p-6 text-center space-y-5">
                <div className="max-w-xs mx-auto bg-white p-4 rounded-2xl border-2 border-dashed border-pink-300 shadow-xs space-y-3">
                  <div className="w-52 h-52 mx-auto bg-slate-50 rounded-xl flex items-center justify-center border border-slate-200 p-2 relative group">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=2|99|0968238772|||0|0|${amount}|${orderId}|transfer_myqr`}
                      alt="MoMo Sandbox QR"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-[#A50064]/5 rounded-xl pointer-events-none" />
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    Quét mã QR bằng ứng dụng <strong className="text-[#A50064]">MoMo Sandbox</strong>
                  </div>
                </div>

                <div className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Nếu bạn đang thử nghiệm trên máy tính, bạn có thể bấm nút xác nhận bên dưới để hệ thống ghi nhận thanh toán ngay lập tức.
                </div>

                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isSubmitting}
                  className="w-full max-w-sm mx-auto py-3.5 bg-gradient-to-r from-[#A50064] to-[#D82D8B] hover:brightness-110 text-white font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 shadow-md shadow-pink-900/20 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Đang kích hoạt khóa học...
                    </>
                  ) : (
                    <>
                      Tôi đã quét mã & Xác nhận thanh toán
                      <CheckCircle2 className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 StudyHub Education & MoMo Sandbox Gateway Simulation</span>
          <span className="flex items-center gap-1.5 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Môi trường thử nghiệm an toàn tuyệt đối
          </span>
        </div>
      </footer>
    </div>
  );
}
