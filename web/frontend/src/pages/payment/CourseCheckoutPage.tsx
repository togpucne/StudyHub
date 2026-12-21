import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  QrCode,
  CheckCircle2,
  Lock,
  ArrowRight,
  ShieldCheck,
  ChevronLeft,
  Clock,
  RefreshCw,
  X,
  Maximize2,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { promotionService } from "@/services/promotion.service";
import { walletService, getVietQrUrl } from "@/services/wallet.service";
import { cashflowService } from "@/services/cashflow.service";
import { cartService } from "@/services/cart/cart.service";
import { useAuth } from "@/context/AuthContext";
import type { UdemyCourse } from "@/types";
import { toast } from "sonner";

const API_URL = (import.meta.env.VITE_API_URL as string) || "http://localhost:5000/api";

export default function CourseCheckoutPage() {
  const { user } = useAuth();
  const { courseId } = useParams<{ courseId?: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<UdemyCourse[]>([]);
  const [loading, setLoading] = useState(true);

  // Tạo order code cố định cho phiên thanh toán giỏ hàng
  const cartOrderCodeRef = useRef<string>(`CART${Date.now().toString().slice(-6)}`);
  const activeOrderCode = courseId ? courseId : cartOrderCodeRef.current;
  const orderMemo = `STUDYHUB ${activeOrderCode}`;

  const [paymentMethod, setPaymentMethod] = useState<"qr_bank">("qr_bank");
  const [couponInput, setCouponInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    name: string;
    discountType: string;
    discountValue: number;
    minOrderValue: number;
    maxDiscountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");

  // Processing & Success State
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  // SePay QR Payment State
  const [sepayPaymentId, setSepayPaymentId] = useState<string | null>(null);
  const [sepayPolling, setSepayPolling] = useState(false);
  const sepayPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // QR Countdown: 10 minutes, persisted across reloads
  const CHECKOUT_DURATION = 600; // 10 minutes in seconds
  const storageKey = `checkout_expiry_${activeOrderCode}`;

  const getOrInitExpiry = () => {
    if (!storageKey) return Date.now() + CHECKOUT_DURATION * 1000;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const expiry = parseInt(saved, 10);
      if (expiry > Date.now()) return expiry;
    }
    const newExpiry = Date.now() + CHECKOUT_DURATION * 1000;
    localStorage.setItem(storageKey, String(newExpiry));
    return newExpiry;
  };

  const [qrExpiry, setQrExpiry] = useState<number>(() => getOrInitExpiry());
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.floor((getOrInitExpiry() - Date.now()) / 1000))
  );
  const [qrExpired, setQrExpired] = useState(false);
  const [isZoomQrOpen, setIsZoomQrOpen] = useState(false);

  // Dynamic Admin System Receiving Bank sync for real-time VietQR generation across checkout pages
  const [systemBank, setSystemBank] = useState(() => {
    return walletService.getAdminWallet().systemReceivingBank || {
      bankName: "MBBank - MB",
      accountNumber: "0343635667",
      accountName: "CTY TNHH STUDYHUB",
    };
  });

  useEffect(() => {
    const fetchBank = async () => {
      const apiBank = await walletService.getSystemReceivingBankApi();
      if (apiBank) {
        setSystemBank(apiBank);
      }
    };

    fetchBank();

    const handleBankUpdate = async () => {
      const apiBank = await walletService.getSystemReceivingBankApi();
      if (apiBank) {
        setSystemBank(apiBank);
      }
    };

    window.addEventListener("studyhub_admin_bank_updated", handleBankUpdate);
    window.addEventListener("storage", handleBankUpdate);

    return () => {
      window.removeEventListener("studyhub_admin_bank_updated", handleBankUpdate);
      window.removeEventListener("storage", handleBankUpdate);
    };
  }, []);

  // Start/refresh QR countdown
  useEffect(() => {
    const tick = () => {
      const remaining = Math.max(0, Math.floor((qrExpiry - Date.now()) / 1000));
      setQrSecondsLeft(remaining);
      if (remaining <= 0) setQrExpired(true);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [qrExpiry]);

  const handleRegenerateQR = () => {
    if (!storageKey) return;
    const newExpiry = Date.now() + CHECKOUT_DURATION * 1000;
    localStorage.setItem(storageKey, String(newExpiry));
    setQrExpiry(newExpiry);
    setQrExpired(false);
    setQrSecondsLeft(CHECKOUT_DURATION);
    // Reset SePay payment → trigger useEffect tạo payment mới
    setSepayPaymentId(null);
    setSepayPolling(false);
  };

  // Load course(s) data: 1 course hoặc cả giỏ hàng
  useEffect(() => {
    async function load() {
      setLoading(true);
      if (courseId && courseId !== "cart") {
        try {
          const data = await udemyCourseService.getCourseLandingDetail(courseId);
          if (data) {
            setCourses([data]);
          } else {
            setCourses([]);
          }
        } catch {
          setCourses([]);
        }
      } else {
        // Multi-course checkout from cart
        const cartItems = cartService.getCart(user);
        setCourses(cartItems as any);
      }
      setLoading(false);
    }
    load();
  }, [courseId]);

  // ── Tạo SePay Payment khi user chọn tab QR bank ────────────────────────────
  useEffect(() => {
    if (paymentMethod !== "qr_bank" || courses.length === 0 || loading) return;

    const token = localStorage.getItem("studyhub_token") || localStorage.getItem("token");
    if (!token) return;

    let cancelled = false;

    const createPayment = async () => {
      try {
        const res = await fetch(`${API_URL}/payments/sepay/create`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            courseId:
              courses.length === 1
                ? courses[0].id || (courses[0] as any)._id
                : courses.map((c) => c.id || (c as any)._id).filter(Boolean).join(","),
            couponCode: appliedVoucher?.code || undefined,
          }),
        });
        const json = await res.json();
        if (!cancelled && json.success && json.paymentId) {
          setSepayPaymentId(json.paymentId);
          setSepayPolling(true);
        }
      } catch (e) {
        console.warn("[SePay] Could not create payment:", e);
      }
    };

    createPayment();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, courses.length, loading]);

  // ── Polling mỗi 3 giây để kiểm tra status ─────────────────────────────────
  useEffect(() => {
    if (!sepayPolling || !sepayPaymentId || qrExpired) {
      if (sepayPollingRef.current) clearInterval(sepayPollingRef.current);
      return;
    }

    const token = localStorage.getItem("studyhub_token");
    if (!token) return;

    const poll = async () => {
      try {
        const res = await fetch(`${API_URL}/payments/sepay/status/${sepayPaymentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();

        if (json.status === "paid") {
          // ✅ Thanh toán xong!
          if (sepayPollingRef.current) clearInterval(sepayPollingRef.current);
          setSepayPolling(false);
          await enrollAllCoursesAndFinalize();
        } else if (json.status === "expired") {
          if (sepayPollingRef.current) clearInterval(sepayPollingRef.current);
          setSepayPolling(false);
          setQrExpired(true);
        }
      } catch (e) {
        console.warn("[SePay] Polling error:", e);
      }
    };

    sepayPollingRef.current = setInterval(poll, 3000);
    return () => {
      if (sepayPollingRef.current) clearInterval(sepayPollingRef.current);
    };
  }, [sepayPolling, sepayPaymentId, qrExpired]);

  // Khi QR hết hạn, dừng polling
  useEffect(() => {
    if (qrExpired) {
      if (sepayPollingRef.current) clearInterval(sepayPollingRef.current);
      setSepayPolling(false);
    }
  }, [qrExpired]);

  useEffect(() => {
    if (searchParams.get("status") === "success") {
      enrollAllCoursesAndFinalize();
      toast.success("Thanh toán thành công!");
    }
  }, [searchParams]);

  const handleRemoveCourse = (id: string, title: string) => {
    cartService.removeFromCart(id, user);
    setCourses((prev) => prev.filter((c) => c.id !== id));
    toast.success(`Đã xóa "${title}" khỏi danh sách thanh toán`);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] gap-3">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Đang chuẩn bị trang thanh toán...</p>
      </div>
    );
  }

  if (courses.length === 0) {
    if (searchParams.get("status") === "success") {
      return (
        <div className="bg-white border border-emerald-200 rounded-[12px] p-12 text-center max-w-lg mx-auto space-y-5 my-12 shadow-lg animate-in fade-in zoom-in-95">
          <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-slate-900">Thanh toán thành công! 🎉</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Khóa học đã được kích hoạt thành công vào tài khoản của bạn.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            {courseId && courseId !== "cart" ? (
              <Link
                to={`/student/courses/${courseId}`}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-extrabold transition-all cursor-pointer shadow-xs"
              >
                Vào học ngay
              </Link>
            ) : null}
            <Link
              to="/student/my-courses"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[7px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            >
              Khóa học của tôi
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div className="bg-white border border-slate-200/90 rounded-[12px] p-12 text-center max-w-lg mx-auto space-y-4 my-12 shadow-xs">
        <div className="h-16 w-16 bg-blue-50 text-[#0056D2] rounded-full flex items-center justify-center mx-auto shadow-2xs">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">Không có khóa học nào để thanh toán</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Giỏ hàng của bạn đang trống hoặc bạn đã thanh toán thành công tất cả các khóa học này.
        </p>
        <Link
          to="/student/courses"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-extrabold transition-all cursor-pointer shadow-2xs"
        >
          Khám phá danh sách khóa học
        </Link>
      </div>
    );
  }

  function parseEffectiveMinOrder(v: any): number {
    if (!v) return 0;
    if (v.min_order_value && Number(v.min_order_value) > 0) {
      const val = Number(v.min_order_value);
      return val > 0 && val < 1000 ? val * 1000 : val;
    }
    if (v.minOrderValue && Number(v.minOrderValue) > 0) {
      const val = Number(v.minOrderValue);
      return val > 0 && val < 1000 ? val * 1000 : val;
    }
    const text = (v.name || v.title || "").toLowerCase();
    const match = text.match(/(?:đơn|hóa đơn|từ)\s*(\d+)\s*k/i);
    if (match && match[1]) {
      return Number(match[1]) * 1000;
    }
    return 0;
  }

  function parseEffectiveMaxDiscount(v: any): number {
    if (!v) return 0;
    if (v.max_discount_amount && Number(v.max_discount_amount) > 0) {
      const val = Number(v.max_discount_amount);
      return val > 0 && val < 1000 ? val * 1000 : val;
    }
    if (v.maxDiscountAmount && Number(v.maxDiscountAmount) > 0) {
      const val = Number(v.maxDiscountAmount);
      return val > 0 && val < 1000 ? val * 1000 : val;
    }
    const text = (v.name || v.title || "").toLowerCase();
    const match = text.match(/tối đa\s*(\d+)\s*k/i);
    if (match && match[1]) {
      return Number(match[1]) * 1000;
    }
    return 0;
  }

  function parseEffectiveDiscountVal(v: any): { type: "percent" | "amount"; value: number } {
    if (!v) return { type: "percent", value: 0 };
    let type: "percent" | "amount" =
      v.discount_type === "amount" || v.discount_type === "fixed" || v.discountType === "amount" || v.discountType === "fixed"
        ? "amount"
        : "percent";
    let val = Number(v.discount_value || v.discountValue || 0);

    if (type === "amount" && val > 0 && val < 1000) {
      val = val * 1000;
    }
    const text = (v.name || v.title || "").toLowerCase();
    const amountMatch = text.match(/giảm\s*(\d+)\s*k/i);
    if (amountMatch && amountMatch[1] && type === "amount" && val < 1000) {
      val = Number(amountMatch[1]) * 1000;
    }
    const percentMatch = text.match(/giảm\s*(\d+)\s*%/i);
    if (percentMatch && percentMatch[1] && type === "percent") {
      val = Number(percentMatch[1]);
    }
    return { type, value: val };
  }

  // Calculate pricing for single or multiple courses
  const basePrice = courses.reduce((sum, c) => sum + (c.price || 0), 0);
  const totalOriginalPrice = courses.reduce((sum, c) => sum + (c.originalPrice || c.price || 0), 0);
  const totalSavings = Math.max(0, totalOriginalPrice - basePrice);
  const totalEarnedCoins = courses.reduce((sum, c) => sum + (c.coin !== undefined ? Number(c.coin) : 50), 0);

  let discountAmount = 0;
  if (appliedVoucher) {
    const minOrder = parseEffectiveMinOrder(appliedVoucher);
    if (minOrder > 0 && basePrice < minOrder) {
      discountAmount = 0;
    } else {
      const maxDiscount = parseEffectiveMaxDiscount(appliedVoucher);
      const { type: discType, value: discValue } = parseEffectiveDiscountVal(appliedVoucher);

      if (discType === "percent") {
        const rawDiscount = Math.round(basePrice * (discValue / 100));
        discountAmount = maxDiscount > 0 ? Math.min(rawDiscount, maxDiscount) : rawDiscount;
      } else {
        const rawDiscount = discValue;
        discountAmount = maxDiscount > 0 ? Math.min(rawDiscount, maxDiscount) : Math.min(rawDiscount, basePrice);
      }
    }
  }

  const totalAmount = Math.max(0, basePrice - discountAmount);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponError("");

    const code = couponInput.trim().toUpperCase();

    // 1. Check in user's redeemed vouchers from localStorage
    const userId = localStorage.getItem("studyhub_user")
      ? JSON.parse(localStorage.getItem("studyhub_user")!).id || JSON.parse(localStorage.getItem("studyhub_user")!)._id
      : "guest";
    const myVouchersStr = localStorage.getItem(`studyhub_my_vouchers_${userId}`);
    const myVouchers = myVouchersStr ? JSON.parse(myVouchersStr) : [];
    const matchedVoucher = myVouchers.find((v: any) => v.code === code && v.status === "unused");

    if (matchedVoucher) {
      const minOrder = parseEffectiveMinOrder(matchedVoucher);
      if (minOrder > 0 && basePrice < minOrder) {
        setCouponError(`Mã này chỉ áp dụng cho đơn từ ${minOrder.toLocaleString("vi-VN")}đ trở lên.`);
        return;
      }

      const maxDiscount = parseEffectiveMaxDiscount(matchedVoucher);
      const { type: discType, value: discValue } = parseEffectiveDiscountVal(matchedVoucher);

      setAppliedVoucher({
        code: matchedVoucher.code,
        name: matchedVoucher.name,
        discountType: discType,
        discountValue: discValue,
        minOrderValue: minOrder,
        maxDiscountAmount: maxDiscount,
      });
      setCouponInput("");
      toast.success("Áp dụng mã giảm giá thành công!");
      return;
    }

    // 2. Otherwise check via promotionService coupons API
    try {
      const coupons = await promotionService.getCoupons();
      const matchedCoupon = coupons.find((c) => c.code.toUpperCase() === code && c.status === "active");
      if (matchedCoupon) {
        const minOrder = parseEffectiveMinOrder(matchedCoupon);
        if (minOrder > 0 && basePrice < minOrder) {
          setCouponError(`Mã này chỉ áp dụng cho đơn từ ${minOrder.toLocaleString("vi-VN")}đ trở lên.`);
          return;
        }

        const maxDiscount = parseEffectiveMaxDiscount(matchedCoupon);
        const { type: discType, value: discValue } = parseEffectiveDiscountVal(matchedCoupon);

        setAppliedVoucher({
          code: matchedCoupon.code,
          name: matchedCoupon.title,
          discountType: discType,
          discountValue: discValue,
          minOrderValue: minOrder,
          maxDiscountAmount: maxDiscount,
        });
        setCouponInput("");
        toast.success("Áp dụng mã giảm giá thành công!");
        return;
      }
    } catch {
      // ignore
    }

    setCouponError("Mã giảm giá không hợp lệ hoặc không tồn tại.");
  };

  const formatPrice = (p: number) => {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })
      .format(p)
      .replace("₫", "đ");
  };

  const enrollAllCoursesAndFinalize = async () => {
    // 1. Kích hoạt toàn bộ các khóa học
    for (const c of courses) {
      udemyCourseService.recordEnrollmentLocally(c.id);
      try {
        await udemyCourseService.checkoutCourse({
          courseId: c.id,
          paymentMethod,
          couponCode: appliedVoucher?.code,
          discountAmount: Math.round(discountAmount / courses.length),
          discountApplied: Math.round(discountAmount / courses.length),
          billingOption: "onetime",
        });
      } catch {}
      // Xóa khỏi giỏ hàng
      cartService.removeFromCart(c.id, user);
    }

    // 2. Ghi nhận giao dịch Cashflow
    try {
      const uRaw = localStorage.getItem("studyhub_user");
      const u = uRaw ? JSON.parse(uRaw) : {};
      const studentName = u.name || u.full_name || u.userName || u.email || "Học viên";
      const courseTitles = courses.map((c) => c.title).join(", ");
      cashflowService.addTransaction({
        code: activeOrderCode,
        student: studentName,
        course: courses.length === 1 ? courses[0].title : `Gói ${courses.length} khóa học: ${courseTitles}`,
        original: basePrice,
        discount: discountAmount,
        received: totalAmount,
        status: "paid",
        promo: appliedVoucher?.code || null,
      });
    } catch {}

    // 3. Tích coin thưởng cho học viên
    try {
      const userId = localStorage.getItem("studyhub_user")
        ? JSON.parse(localStorage.getItem("studyhub_user")!).id || JSON.parse(localStorage.getItem("studyhub_user")!)._id
        : "guest";
      const key = `studyhub_coin_balance_${userId}`;
      const current = Number(localStorage.getItem(key) || "0");
      localStorage.setItem(key, String(current + totalEarnedCoins));
    } catch {}

    // 4. Đánh dấu voucher đã dùng
    if (appliedVoucher?.code) {
      try {
        const userId = localStorage.getItem("studyhub_user")
          ? JSON.parse(localStorage.getItem("studyhub_user")!).id || JSON.parse(localStorage.getItem("studyhub_user")!)._id
          : "guest";
        const key = `studyhub_my_vouchers_${userId}`;
        const myVouchersStr = localStorage.getItem(key);
        if (myVouchersStr) {
          const list = JSON.parse(myVouchersStr);
          let marked = false;
          const updatedList = list.map((item: any) => {
            if (!marked && item.code === appliedVoucher.code && item.status !== "used") {
              marked = true;
              return { ...item, status: "used", usedAt: new Date().toLocaleDateString("vi-VN") };
            }
            return item;
          });
          localStorage.setItem(key, JSON.stringify(updatedList));
        }
      } catch {}
    }

    if (storageKey) localStorage.removeItem(storageKey);
    setIsProcessing(false);
    setIsSuccessModalOpen(true);
    toast.success(
      courses.length === 1
        ? "Thanh toán thành công! Khóa học đã được kích hoạt."
        : `Thanh toán thành công gói ${courses.length} khóa học!`
    );
  };

  const handleSimulatePayment = async () => {
    if (isProcessing || courses.length === 0) return;
    setIsProcessing(true);
    try {
      await enrollAllCoursesAndFinalize();
    } catch {
      setIsProcessing(false);
    }
  };

  const handleCompletePayment = async () => {
    // ── QR Bank: không tự enroll, chỉ nhắc user chờ SePay webhook ──
    if (paymentMethod === "qr_bank") {
      if (sepayPolling) {
        toast.info("Hệ thống đang chờ xác nhận thanh toán của bạn. Vui lòng quét mã QR và chuyển khoản.");
      } else if (qrExpired) {
        toast.warning("Mã QR đã hết hạn. Vui lòng tạo lại mã.");
      } else {
        toast.info("Vui lòng quét mã QR bằng App Ngân hàng để hoàn tất thanh toán. Hệ thống sẽ tự kích hoạt khóa học sau khi xác nhận.");
      }
      return;
    }



    setIsProcessing(true);
    try {
      await enrollAllCoursesAndFinalize();
    } catch {
      setIsProcessing(false);
      toast.error("Có lỗi xảy ra trong quá trình xử lý thanh toán.");
    }
  };

  return (
    <div className="font-sans space-y-6 pb-20">
      {/* ── Top Navigation Bar ── */}
      <div className="bg-white rounded-[7px] p-5 border border-slate-200/90 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to={courses.length === 1 && courseId ? `/student/courses/${courses[0].id}/detail` : `/student/courses`}
            className="h-9 w-9 rounded-[7px] bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
            title="Quay lại"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-none">
              {courses.length === 1 && courseId ? "Thanh toán mua khóa học" : `Thanh toán ${courses.length} khóa học`}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Hoàn tất giao dịch an toàn để bắt đầu học ngay</p>
          </div>
        </div>
      </div>

      {/* ── Main 2-Column Checkout Layout ── */}
      <div className="grid lg:grid-cols-3 gap-8 items-start">
        {/* ── Left Column (2/3): Course Info, Benefits, Payment Methods ── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Selected Course(s) Banner / List */}
          {courses.length === 1 && courseId ? (
            <div className="bg-white border border-slate-200/90 rounded-[7px] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={courses[0].thumbnail}
                  alt={courses[0].title}
                  className="h-20 w-32 rounded-[7px] object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 line-clamp-2 leading-snug">
                    {courses[0].title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Giảng viên: <span className="font-semibold text-slate-800">{courses[0].instructorName}</span> • {courses[0].level || "Tất cả cấp độ"}
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-base font-extrabold text-[#0056D2]">
                      {formatPrice(courses[0].price)}
                    </span>
                    {courses[0].originalPrice && courses[0].originalPrice > courses[0].price && (
                      <span className="text-xs text-slate-400 line-through">
                        {formatPrice(courses[0].originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200/90 rounded-[7px] p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Danh sách khóa học đăng ký ({courses.length} khóa học)
                  </h3>
                  <p className="text-xs text-slate-500">Thanh toán trọn gói các khóa học trong giỏ hàng</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#0056D2] text-xs font-bold border border-blue-100">
                  Gói {courses.length} khóa
                </span>
              </div>

              <div className="space-y-3 divide-y divide-slate-100">
                {courses.map((c) => (
                  <div key={c.id} className="pt-3 first:pt-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={c.thumbnail || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=80"}
                        alt={c.title}
                        className="h-14 w-20 rounded-[7px] object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {c.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">
                          {c.instructorName} • {c.level || "Tất cả cấp độ"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-xs sm:text-sm font-extrabold text-[#0056D2]">
                          {formatPrice(c.price)}
                        </div>
                        {c.originalPrice && c.originalPrice > c.price && (
                          <div className="text-[10px] text-slate-400 line-through">
                            {formatPrice(c.originalPrice)}
                          </div>
                        )}
                      </div>

                      {!courseId && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCourse(c.id, c.title)}
                          className="text-slate-400 hover:text-rose-500 p-1 rounded transition-colors cursor-pointer"
                          title="Bỏ khóa học này"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Target Audience / Benefits Checklist */}
          <div className="bg-white rounded-[7px] p-5 border border-slate-200 shadow-2xs space-y-2.5">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Quyền lợi học viên khi đăng ký khóa học
            </h4>
            <div className="space-y-2 text-xs text-slate-700">
              {courses.length === 1 && courses[0].targetAudience && courses[0].targetAudience.length > 0 ? (
                courses[0].targetAudience.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0056D2] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))
              ) : (
                <>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0056D2] shrink-0 mt-0.5" />
                    <span>Quyền truy cập toàn bộ bài giảng video HD và tài liệu học tập trọn đời không giới hạn.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0056D2] shrink-0 mt-0.5" />
                    <span>Tài liệu thực hành, mã nguồn và bài tập trắc nghiệm đính kèm theo từng bài học.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0056D2] shrink-0 mt-0.5" />
                    <span>Nhận chứng chỉ tốt nghiệp từ StudyHub LMS sau khi hoàn thành 100% từng khóa học.</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Country Address - Clean Redesigned Layout */}
          <div className="bg-white rounded-[7px] p-5 border border-slate-200/90 shadow-2xs flex items-center justify-between">
            <div className="space-y-0.5">
              <label className="text-xs font-extrabold text-slate-900">Quốc gia thanh toán</label>
              <p className="text-[11px] text-slate-500 font-medium">Áp dụng mặc định hệ thống khu vực Việt Nam</p>
            </div>
            <div className="px-3.5 py-1.5 rounded-[7px] bg-slate-50 border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center gap-2 shadow-2xs">
              <span>🇻🇳</span>
              <span>Việt Nam</span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="bg-white rounded-[7px] p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Phương thức thanh toán
              </label>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-emerald-600" /> An toàn & mã hóa SSL 256-bit
              </span>
            </div>

            {/* Method Selector Tabs */}
            <div className="grid grid-cols-1">
              <div
                className="border rounded-[7px] py-3 px-4 flex items-center justify-center gap-2 border-[#0056D2] bg-blue-50/70 text-[#0056D2] font-bold shadow-2xs"
              >
                <QrCode className="h-5 w-5" />
                <span className="text-xs">Quét mã VietQR (Chuyển khoản Ngân hàng tự động 24/7)</span>
              </div>
            </div>

            {/* Payment Method Details */}

            {paymentMethod === "qr_bank" && (
              <div className="border border-blue-100 rounded-[7px] p-5 bg-blue-50/30 space-y-4">
                {/* Countdown Timer */}
                <div className={`flex items-center justify-between rounded-[7px] px-4 py-2.5 text-xs font-bold border ${qrExpired
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : qrSecondsLeft < 120
                    ? "bg-amber-50 border-amber-200 text-amber-700 animate-pulse"
                    : "bg-white border-slate-200 text-slate-700"
                  }`}>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{qrExpired ? "Mã QR đã hết hạn" : "Mã QR hết hạn sau:"}</span>
                  </div>
                  {!qrExpired ? (
                    <span className="font-mono text-base tracking-widest">
                      {String(Math.floor(qrSecondsLeft / 60)).padStart(2, "0")}:{String(qrSecondsLeft % 60).padStart(2, "0")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRegenerateQR}
                      className="flex items-center gap-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Tạo lại mã
                    </button>
                  )}
                </div>

                {(() => {
                  const sysBank = systemBank || {
                    bankName: "MBBank - MB",
                    accountNumber: "0343635667",
                    accountName: "CTY TNHH STUDYHUB",
                  };
                  const studentQrUrl = getVietQrUrl(
                    sysBank.bankName,
                    sysBank.accountNumber,
                    totalAmount,
                    orderMemo,
                    sysBank.accountName
                  );

                  return (
                    <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
                      {/* Zoomed QR Modal for Student Checkout */}
                      {isZoomQrOpen && (
                        <div
                          onClick={() => setIsZoomQrOpen(false)}
                          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
                        >
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white rounded-[12px] p-6 max-w-sm w-full space-y-4 shadow-xl border border-slate-200 relative text-left"
                          >
                            <button
                              onClick={() => setIsZoomQrOpen(false)}
                              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-100 cursor-pointer transition-colors"
                            >
                              <X className="h-5 w-5" />
                            </button>

                            <div className="text-center space-y-1">
                              <h3 className="font-bold text-base text-slate-900">Quét mã VietQR thanh toán</h3>
                              <p className="text-xs text-slate-500">Mở ứng dụng Ngân hàng để quét mã QR bên dưới</p>
                            </div>

                            <div className="bg-white p-3 rounded-[10px] border border-slate-200 shadow-inner flex items-center justify-center">
                              <img
                                src={studentQrUrl}
                                alt="Mã VietQR Phóng To"
                                className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                              />
                            </div>

                            <div className="bg-slate-50 p-3 rounded-[7px] text-xs space-y-1 text-slate-700 border border-slate-200">
                              <p>Ngân hàng: <strong className="font-semibold text-slate-900">{sysBank.bankName}</strong></p>
                              <p>Số tài khoản: <strong className="font-mono font-bold text-[#0056D2]">{sysBank.accountNumber}</strong></p>
                              <p>Chủ tài khoản: <strong className="font-bold uppercase text-slate-900">{sysBank.accountName}</strong></p>
                              <p>Số tiền: <strong className="font-bold text-[#0056D2] text-sm">{formatPrice(totalAmount)}</strong></p>
                              <p>Nội dung: <strong className="font-mono font-bold text-slate-900">{orderMemo}</strong></p>
                            </div>

                            <button
                              onClick={() => setIsZoomQrOpen(false)}
                              className="w-full py-2.5 bg-[#0056D2] hover:bg-[#00419E] text-white rounded-[7px] text-xs font-bold cursor-pointer transition-colors"
                            >
                              Đóng
                            </button>
                          </div>
                        </div>
                      )}

                      <div
                        onClick={() => !qrExpired && setIsZoomQrOpen(true)}
                        className={`p-4 bg-white border border-slate-200 rounded-[7px] shadow-sm shrink-0 relative cursor-pointer group/qr hover:border-[#0056D2] transition-all ${
                          qrExpired ? "opacity-30 grayscale cursor-not-allowed" : ""
                        }`}
                        title="Bấm vào để xem mã QR to"
                      >
                        <img
                          src={studentQrUrl}
                          alt="VietQR Payment Code"
                          className="h-52 w-52 object-contain group-hover/qr:scale-105 transition-transform"
                        />
                        {!qrExpired && (
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/qr:opacity-100 rounded-[7px] transition-opacity flex flex-col items-center justify-center text-white">
                            <Maximize2 className="h-6 w-6" />
                            <span className="text-xs font-bold mt-1">Phóng to</span>
                          </div>
                        )}
                        {qrExpired && (
                          <div className="absolute inset-0 flex items-center justify-center bg-white/70 rounded-[7px]">
                            <div className="text-center">
                              <p className="text-xs font-bold text-rose-600">Hết hạn</p>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="space-y-2 text-xs">
                        <p className="font-bold text-slate-900">Quét mã QR bằng App Ngân hàng (MB Bank, VCB, TCB...)</p>
                        <div className="space-y-1 text-slate-600">
                          <p>Ngân hàng: <strong className="text-slate-900">{sysBank.bankName}</strong></p>
                          <p>Số tài khoản: <strong className="text-[#0056D2] font-mono">{sysBank.accountNumber}</strong></p>
                          <p>Chủ tài khoản: <strong className="text-slate-900 uppercase">{sysBank.accountName}</strong></p>
                          <p>Số tiền cần chuyển: <strong className="text-slate-900 font-bold">{formatPrice(totalAmount)}</strong></p>
                          <p>Nội dung chuyển khoản: <strong className="text-[#0056D2] font-bold font-mono">{orderMemo}</strong></p>
                        </div>
                        {sepayPolling && !qrExpired ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <span className="relative flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                            </span>
                            <p className="text-[11px] text-emerald-600 font-semibold">
                              Đang theo dõi giao dịch theo thời gian thực...
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] text-emerald-600 font-semibold pt-1 flex items-center justify-center sm:justify-start gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Hệ thống kích hoạt khóa học tự động sau khi xác nhận
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}


          </div>
        </div>

        {/* ── Right Column (1/3): Order Summary & Coupon ── */}
        <div className="lg:col-span-1 lg:sticky lg:top-8 space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-[7px] p-6 shadow-2xs space-y-5">
            <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100">
              Tóm tắt đơn hàng
            </h2>

            {/* Coupon / Voucher Input */}
            <div className="pt-1 space-y-2">
              <label className="text-xs font-bold text-slate-700 block">
                Mã giảm giá / Voucher
              </label>

              {appliedVoucher ? (
                <div className="bg-emerald-50/60 border border-emerald-200/90 rounded-[7px] p-3 text-xs flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                      <span className="font-mono text-xs">{appliedVoucher.code}</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 font-medium">{appliedVoucher.name}</p>
                    {appliedVoucher.maxDiscountAmount > 0 && discountAmount === appliedVoucher.maxDiscountAmount && (
                      <p className="text-[10px] text-emerald-600 font-medium italic">
                        (Áp dụng mức giảm tối đa: {formatPrice(appliedVoucher.maxDiscountAmount)})
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedVoucher(null)}
                    className="text-emerald-500 hover:text-emerald-800 p-0.5 rounded-[7px] cursor-pointer shrink-0 transition-colors"
                    title="Bỏ áp dụng mã"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value);
                      setCouponError("");
                    }}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyCoupon()}
                    placeholder="Nhập mã voucher..."
                    className="flex-1 border border-slate-200 rounded-[7px] px-3 py-2 text-xs uppercase font-mono font-bold text-slate-900 focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] focus:outline-none placeholder:font-normal placeholder:normal-case"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] text-white text-xs font-bold transition cursor-pointer shrink-0 shadow-2xs"
                  >
                    Áp dụng
                  </button>
                </div>
              )}

              {couponError && <p className="text-[11px] text-rose-500 font-semibold">{couponError}</p>}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span>
                  {courses.length > 1 ? `Học phí (${courses.length} khóa học)` : "Học phí nguyên giá"}
                </span>
                <span className="font-bold text-slate-900">{formatPrice(basePrice)}</span>
              </div>

              {appliedVoucher && discountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 font-semibold">
                  <span>Giảm giá voucher ({appliedVoucher.code})</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}

              <div className="border-t border-slate-100 pt-3 flex items-baseline justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900">Tổng tiền thanh toán:</p>
                  <p className="text-[10px] text-slate-400">Đã bao gồm VAT</p>
                </div>
                <span className="text-2xl font-extrabold text-[#0056D2]">
                  {formatPrice(totalAmount)}
                </span>
              </div>
            </div>

            {/* Main Submit Button */}
            <button
              disabled={isProcessing}
              onClick={handleCompletePayment}
              className="w-full bg-[#0056D2] hover:bg-[#0046b0] disabled:bg-slate-300 text-white font-bold py-3 px-4 rounded-[7px] text-xs sm:text-sm shadow-2xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Đang xử lý giao dịch...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {courses.length > 1
                    ? `Hoàn tất thanh toán (${courses.length} khóa học)`
                    : "Hoàn tất thanh toán"}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isProcessing || courses.length === 0}
              onClick={handleSimulatePayment}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold py-2.5 px-4 rounded-[7px] text-xs sm:text-sm shadow-2xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Giả lập thanh toán (Vào học ngay)
            </button>

            {/* Guarantee note */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Đảm bảo hoàn tiền trong 30 ngày nếu không hài lòng</span>
            </div>

            <p className="text-[10px] text-slate-400 leading-relaxed text-center">
              Bằng cách nhấp vào "Hoàn tất thanh toán", bạn đồng ý với Điều khoản dịch vụ & Chính sách bảo mật của StudyHub.
            </p>
          </div>
        </div>
      </div>

      {/* ── Success Celebration Modal ── */}
      {isSuccessModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 text-center space-y-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="h-20 w-20 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-lg">
                <CheckCircle2 className="h-10 w-10" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-2xl font-extrabold text-slate-900">Chúc mừng bạn! 🎉</h3>
                <p className="text-xs text-slate-600">
                  Giao dịch thanh toán thành công. Bạn đã được cấp toàn quyền truy cập vào các khóa học:
                </p>
                {courses.length === 1 ? (
                  <p className="text-sm font-bold text-[#0056D2] pt-1">{courses[0].title}</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 py-1 text-left">
                    {courses.map((c) => (
                      <div key={c.id} className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
                        <img
                          src={c.thumbnail || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=80"}
                          alt={c.title}
                          className="h-7 w-11 rounded object-cover shrink-0"
                        />
                        <span className="text-xs font-bold text-slate-800 truncate flex-1">{c.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 text-xs text-slate-600 text-left space-y-1.5 border border-slate-200/80">
                <div className="flex justify-between">
                  <span>Số tiền thanh toán:</span>
                  <strong className="text-slate-900">{formatPrice(totalAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Phương thức:</span>
                  <strong className="text-slate-900 uppercase">
                    Quét mã VietQR (Ngân hàng)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Trạng thái:</span>
                  <strong className="text-emerald-600">Đã kích hoạt {courses.length} khóa học</strong>
                </div>
                {totalEarnedCoins > 0 && (
                  <div className="flex justify-between pt-1 border-t border-slate-200/60 font-bold text-amber-600">
                    <span>Coin thưởng nhận được:</span>
                    <span>+{totalEarnedCoins} Coin 🪙</span>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  if (courses.length === 1) {
                    navigate(`/student/courses/${courses[0].id}?welcome=show`);
                  } else {
                    navigate("/student/my-courses");
                  }
                }}
                className="w-full bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-3.5 px-6 rounded-xl text-xs tracking-wide shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {courses.length === 1 ? "Vào phòng học ngay" : "Xem Khóa học của tôi"} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

