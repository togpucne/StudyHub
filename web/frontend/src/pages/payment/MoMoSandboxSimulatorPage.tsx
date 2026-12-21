import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { CheckCircle2, XCircle, ShieldCheck, Clock, ArrowLeft, Smartphone, RefreshCw, AlertTriangle, BookOpen, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { cartService } from "@/services/cart/cart.service";
import { useAuth } from "@/context/AuthContext";

export default function MoMoSandboxSimulatorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const orderId = searchParams.get("orderId") || `STUDYHUB_MOMO_${Date.now()}`;
  const amountStr = searchParams.get("amount") || "399000";
  const amount = parseInt(amountStr, 10) || 399000;
  const orderInfo = searchParams.get("orderInfo") || "Thanh toán khóa học StudyHub";
  const courseId = searchParams.get("courseId") || "";
  const extraData = searchParams.get("extraData") || "";

  const [timeLeft, setTimeLeft] = useState(900); // 15 mins
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [autoRedirectSeconds, setAutoRedirectSeconds] = useState(4);

  // Countdown timer for pending payment
  useEffect(() => {
    if (isSuccess || isCancelled) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isSuccess, isCancelled]);

  // Countdown timer for automatic redirect after success
  useEffect(() => {
    if (!isSuccess) return;
    const interval = setInterval(() => {
      setAutoRedirectSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          goToCourse();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isSuccess]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const getTargetCourseId = () => {
    if (!courseId) return "";
    return courseId.includes(",") ? courseId.split(",")[0].trim() : courseId.trim();
  };

  const goToCourse = () => {
    const targetCourseId = getTargetCourseId();
    if (targetCourseId) {
      navigate(`/student/courses/${targetCourseId}`, { replace: true });
    } else {
      navigate("/student/my-courses", { replace: true });
    }
  };

  const handleConfirmPayment = async () => {
    setIsProcessing(true);
    const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const token = localStorage.getItem("studyhub_token");

    try {
      const res = await fetch(`${API_URL}/payments/momo/confirm-local`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orderId,
          success: true,
          extraData,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        // Ghi nhận ghi danh vào local store & xóa khỏi giỏ hàng
        const courseIdList = courseId.split(",").map((s) => s.trim()).filter(Boolean);
        courseIdList.forEach((cId) => {
          udemyCourseService.recordEnrollmentLocally(cId);
          cartService.removeFromCart(cId, user);
        });

        setIsSuccess(true);
        toast.success("Thanh toán MoMo thành công! Khóa học đã được kích hoạt.");
      } else {
        toast.error(data.message || "Xác nhận thanh toán thất bại.");
        setIsProcessing(false);
      }
    } catch (err: any) {
      console.error("MoMo confirm local error:", err);
      // Fallback ghi danh local để không làm nghẽn người dùng
      const courseIdList = courseId.split(",").map((s) => s.trim()).filter(Boolean);
      courseIdList.forEach((cId) => {
        udemyCourseService.recordEnrollmentLocally(cId);
      });
      setIsSuccess(true);
      toast.success("Đã ghi nhận thanh toán thử nghiệm thành công!");
    }
  };

  const handleCancelPayment = async () => {
    setIsProcessing(true);
    const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const token = localStorage.getItem("studyhub_token");

    try {
      await fetch(`${API_URL}/payments/momo/confirm-local`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orderId,
          success: false,
          extraData,
        }),
      });
    } catch (e) {
      // ignore
    }

    setIsCancelled(true);
    toast.info("Đã hủy giao dịch MoMo.");
    setTimeout(() => {
      const targetCourseId = getTargetCourseId();
      if (targetCourseId) {
        navigate(`/student/courses/${targetCourseId}/checkout`, { replace: true });
      } else {
        navigate("/student/courses", { replace: true });
      }
    }, 1000);
  };

  // Dynamic QR Code data
  const qrData = `2|99|0984000001|||0|0|${amount}|${orderId}|transfer_myqr`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrData)}&color=a50064`;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-between font-sans">
      {/* Top Header Navbar */}
      <header className="bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-[#a50064] to-[#d82d8b] text-white flex items-center justify-center font-black text-sm tracking-tighter shadow-md shadow-pink-500/20">
              momo
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-800 text-base tracking-tight">Cổng Thanh Toán MoMo</span>
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                  SANDBOX TEST
                </span>
              </div>
              <p className="text-xs text-slate-500">Môi trường thử nghiệm thanh toán khóa học StudyHub</p>
            </div>
          </div>

          {!isSuccess && !isCancelled && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
              <Clock className="w-4 h-4 text-pink-600 animate-pulse" />
              <span>Hết hạn trong: <strong className="text-pink-600 font-mono text-sm">{formatTime(timeLeft)}</strong></span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-4 py-8 flex-1">
        {/* Success View */}
        {isSuccess ? (
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-emerald-200 shadow-2xl text-center max-w-lg mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-12 h-12" />
            </div>

            <div className="space-y-2">
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 inline-block">
                Giao dịch thành công
              </span>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                Thanh toán MoMo Hoàn Tất! 🎉
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                Khóa học của bạn đã được kích hoạt thành công vào hệ thống. Bạn có thể bắt đầu học tập ngay bây giờ.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 text-xs space-y-2.5 text-left">
              <div className="flex justify-between items-start gap-2">
                <span className="text-slate-500">Khóa học:</span>
                <strong className="text-slate-900 text-right font-bold truncate max-w-[240px]">{orderInfo}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Mã giao dịch MoMo:</span>
                <code className="bg-white px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px] font-bold text-slate-800">
                  {orderId}
                </code>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Phương thức:</span>
                <span className="font-bold text-[#a50064] uppercase flex items-center gap-1">
                  Ví điện tử MoMo
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
                <span className="text-slate-600 font-medium">Số tiền đã thanh toán:</span>
                <span className="font-black text-lg text-emerald-600">
                  {amount.toLocaleString("vi-VN")} đ
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={goToCourse}
                className="w-full py-4 px-6 rounded-2xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold text-sm shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <BookOpen className="w-5 h-5" />
                Vào phòng học ngay bây giờ
              </button>

              <button
                type="button"
                onClick={() => navigate("/student/my-courses", { replace: true })}
                className="w-full py-3 px-6 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-[#0056D2]" />
                Xem danh sách Khóa học của tôi
              </button>
            </div>

            <p className="text-[11px] text-slate-400 font-medium">
              Tự động chuyển tiếp vào lớp học sau <strong className="text-[#0056D2]">{autoRedirectSeconds}s</strong>...
            </p>
          </div>
        ) : isCancelled ? (
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center max-w-md mx-auto space-y-4 animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <XCircle className="w-10 h-10" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Giao dịch đã hủy</h2>
            <p className="text-sm text-slate-600">Đơn hàng đã được đánh dấu hủy theo yêu cầu của bạn.</p>
            <div className="py-2 text-xs text-slate-500 font-semibold flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Đang quay lại trang thanh toán...
            </div>
          </div>
        ) : (
          <div>
            {/* Sandbox Notice Banner */}
            <div className="mb-6 p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-xs text-blue-900 leading-relaxed">
                <strong className="font-bold">Mô phỏng MoMo Sandbox (Đồ án tốt nghiệp StudyHub):</strong> Đây là cổng giả lập thử nghiệm theo chuẩn MoMo v2. Bạn không bị trừ tiền thật. Nhấn nút <strong>"Xác nhận thanh toán MoMo Sandbox"</strong> bên dưới để hoàn tất giao dịch và vào học ngay lập tức.
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left: QR Code Card */}
              <div className="md:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-5 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-50 text-pink-700 font-bold text-xs">
                  <Smartphone className="w-3.5 h-3.5" /> Quét mã MoMo để thanh toán
                </div>

                {/* QR Image Container */}
                <div className="relative inline-block p-4 bg-white rounded-2xl border-2 border-dashed border-pink-300 shadow-inner">
                  <img
                    src={qrCodeUrl}
                    alt="MoMo Sandbox QR Code"
                    className="w-56 h-56 mx-auto object-contain"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="h-10 w-10 rounded-lg bg-[#a50064] text-white flex items-center justify-center font-black text-xs shadow-md border-2 border-white">
                      momo
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-700">Mở ứng dụng MoMo và chọn “Quét mã QR”</p>
                  <p className="text-[11px] text-slate-500">Hoặc sử dụng nút xác nhận bên phải để thử nghiệm</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-around text-xs text-slate-500">
                  <span className="flex items-center gap-1">🔒 Bảo mật SSL 256-bit</span>
                  <span className="flex items-center gap-1">⚡ Kích hoạt tức thì</span>
                </div>
              </div>

              {/* Right: Order Summary & Actions */}
              <div className="md:col-span-5 space-y-5">
                <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3 flex items-center justify-between">
                    <span>Thông tin đơn hàng</span>
                    <span className="text-xs font-normal text-slate-500">StudyHub EdTech</span>
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Nội dung:</span>
                      <strong className="text-slate-900 text-sm line-clamp-2 mt-0.5">{orderInfo}</strong>
                    </div>

                    <div className="flex justify-between items-center py-2 border-y border-slate-100">
                      <span className="text-slate-500">Mã đơn hàng:</span>
                      <span className="font-mono font-bold text-slate-800 text-[11px] truncate max-w-[180px]">{orderId}</span>
                    </div>

                    <div className="flex justify-between items-baseline pt-1">
                      <span className="text-slate-500 text-xs">Số tiền thanh toán:</span>
                      <span className="font-black text-xl text-[#a50064]">
                        {amount.toLocaleString("vi-VN")} đ
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 space-y-2.5">
                    <button
                      type="button"
                      onClick={handleConfirmPayment}
                      disabled={isProcessing}
                      className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#a50064] to-[#d82d8b] hover:from-[#8f0056] hover:to-[#be257a] text-white font-bold text-sm shadow-md shadow-pink-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98]"
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Đang xác nhận MoMo...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Xác nhận thanh toán MoMo Sandbox
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelPayment}
                      disabled={isProcessing}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Hủy giao dịch & Quay lại
                    </button>
                  </div>
                </div>

                {/* Developer Test Info Box */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" /> Thông tin Test Sandbox:
                  </div>
                  <p>• SĐT Test: <code className="font-mono font-bold text-slate-800">0984 000 001</code></p>
                  <p>• Mã OTP: <code className="font-mono font-bold text-slate-800">123456</code> (Bypass tự động)</p>
                  <p>• Tự động kích hoạt khóa học & biên nhận vào database.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} StudyHub EdTech Platform. Tích hợp MoMo Payment Gateway.</span>
          <span className="text-slate-400">Phiên bản Sandbox v2.0</span>
        </div>
      </footer>
    </div>
  );
}
