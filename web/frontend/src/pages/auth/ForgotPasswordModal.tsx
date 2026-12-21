import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Mail, CheckCircle2, Copy, Check, ArrowLeft, X } from "lucide-react";
import {
  sendForgotPasswordOtp,
  verifyForgotPasswordOtp,
  resendForgotPasswordOtp
} from "@/services/auth/auth.service";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccessLogin?: (email: string, pass: string) => void;
};

const OTP_DURATION = 5 * 60; // 5 phút (300s)

export default function ForgotPasswordModal({ open, onClose, onSuccessLogin }: Props) {
  const [step, setStep] = useState<"input_email" | "input_otp" | "success">("input_email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("Pass@1234");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(OTP_DURATION);
  const [copied, setCopied] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!open) return;
    setStep("input_email");
    setEmail("");
    setOtp(["", "", "", "", "", ""]);
    setSecondsLeft(OTP_DURATION);
    setCopied(false);
  }, [open]);

  // OTP Countdown Timer
  useEffect(() => {
    if (step !== "input_otp") return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [step]);

  const isExpired = secondsLeft <= 0;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeDisplay = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  // Handle Send OTP (Step 1)
  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.trim()) {
      toast.error("Vui lòng nhập địa chỉ email");
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    setLoading(true);
    try {
      await sendForgotPasswordOtp(cleanEmail);
      toast.success("Đã gửi mã OTP khôi phục mật khẩu về email của bạn!");
      setStep("input_otp");
      setSecondsLeft(OTP_DURATION);
      setOtp(["", "", "", "", "", ""]);
    } catch (err: any) {
      toast.error(err?.message || "Không thể gửi OTP. Vui lòng kiểm tra lại email.");
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP Inputs
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const newOtp = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);
    const nextIndex = pasted.length < 6 ? pasted.length : 5;
    inputRefs.current[nextIndex]?.focus();
  };

  // Handle Verify OTP (Step 2)
  const handleVerifyOtp = async () => {
    if (isExpired) {
      toast.error("Mã OTP đã hết hạn, vui lòng gửi lại mã mới");
      return;
    }
    const code = otp.join("");
    if (code.length !== 6) {
      toast.error("Vui lòng nhập đủ 6 số OTP");
      return;
    }

    setLoading(true);
    try {
      const res = await verifyForgotPasswordOtp(email.trim().toLowerCase(), code);
      if (res.newPassword) {
        setNewPassword(res.newPassword);
      }
      toast.success("Đổi mật khẩu thành công!");
      setStep("success");
    } catch (err: any) {
      toast.error(err?.message || "Mã OTP không hợp lệ");
    } finally {
      setLoading(false);
    }
  };

  // Handle Resend OTP
  const handleResendOtp = async () => {
    setResending(true);
    try {
      await resendForgotPasswordOtp(email.trim().toLowerCase());
      toast.success("Đã gửi lại mã OTP mới");
      setOtp(["", "", "", "", "", ""]);
      setSecondsLeft(OTP_DURATION);
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      toast.error(err?.message || "Không thể gửi lại OTP");
    } finally {
      setResending(false);
    }
  };

  // Handle Copy Password
  const handleCopy = () => {
    navigator.clipboard.writeText(newPassword);
    setCopied(true);
    toast.success("Đã sao chép mật khẩu mới!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFinish = () => {
    if (onSuccessLogin) {
      onSuccessLogin(email.trim().toLowerCase(), newPassword);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 cursor-pointer"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-card w-full max-w-md rounded-2xl p-6 shadow-2xl border border-border space-y-5 relative overflow-hidden cursor-default"
          >
            {/* Top-Right Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors outline-none z-10"
              title="Đóng"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Step 1: Input Email */}
            {step === "input_email" && (
              <div className="space-y-4">
                <div className="text-center space-y-1 pt-1">
                  <h3 className="text-xl font-bold text-foreground">Quên mật khẩu</h3>
                  <p className="text-xs text-muted-foreground">
                    Nhập email đã đăng ký để nhận mã OTP xác minh.
                  </p>
                </div>

                <form onSubmit={handleSendEmail} className="space-y-4 pt-2">
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="email"
                      required
                      placeholder="Nhập địa chỉ email của bạn..."
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-12 pl-10 pr-4 text-sm bg-background border border-input rounded-xl focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none font-medium"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white shadow-sm active:scale-[0.99] transition-all"
                  >
                    {loading ? (
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Đang gửi mã OTP...</span>
                      </div>
                    ) : (
                      "Gửi mã OTP qua Email"
                    )}
                  </Button>
                </form>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs text-muted-foreground hover:text-foreground font-semibold transition-colors"
                  >
                    Quay lại đăng nhập
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Input OTP */}
            {step === "input_otp" && (
              <div className="space-y-4">
                <button
                  onClick={() => setStep("input_email")}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-semibold transition-colors mb-1"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Đổi email khác
                </button>

                <div className="text-center space-y-1">
                  <h3 className="text-lg font-bold text-foreground">Nhập mã xác nhận OTP</h3>
                  <p className="text-xs text-muted-foreground">
                    Mã 6 số đã được gửi tới <span className="font-bold text-foreground">{email}</span>
                  </p>
                </div>

                {/* 6 OTP Inputs */}
                <div className="flex justify-center gap-2 py-2">
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => {
                        inputRefs.current[i] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      onPaste={handleOtpPaste}
                      disabled={isExpired}
                      className="w-11 h-12 text-center text-lg font-bold rounded-xl border border-input focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none bg-background disabled:opacity-50 transition-all"
                    />
                  ))}
                </div>

                {/* Countdown timer */}
                <div className="text-center">
                  {isExpired ? (
                    <p className="text-xs font-semibold text-red-500">
                      ⚠️ Mã OTP đã hết hạn 5 phút. Vui lòng nhấn "Gửi lại mã".
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Mã OTP có hiệu lực trong{" "}
                      <span className="font-bold text-[#0056D2]">{timeDisplay}</span>
                    </p>
                  )}
                </div>

                <Button
                  onClick={handleVerifyOtp}
                  disabled={loading || isExpired}
                  className="w-full h-11 rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white disabled:opacity-50"
                >
                  {loading ? "Đang xác thực..." : "Xác nhận & Đổi mật khẩu"}
                </Button>

                <div className="flex justify-between items-center text-xs pt-1">
                  <button onClick={onClose} className="text-muted-foreground hover:underline">
                    Hủy
                  </button>
                  <button
                    onClick={handleResendOtp}
                    disabled={resending}
                    className="text-[#0056D2] font-bold hover:underline disabled:opacity-50"
                  >
                    {resending ? "Đang gửi lại..." : "Gửi lại mã OTP"}
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Success State & Password Display */}
            {step === "success" && (
              <div className="text-center space-y-4 py-2">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring" }}
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-8 w-8" />
                </motion.div>

                <div className="space-y-1">
                  <h3 className="text-xl font-extrabold text-foreground">
                    Đổi mật khẩu thành công!
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Mật khẩu tài khoản của bạn đã được cập nhật tự động.
                  </p>
                </div>

                {/* Password Box */}
                <div className="p-4 bg-muted/60 border border-border rounded-xl space-y-2 text-left">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Mật khẩu mới của bạn:
                  </span>
                  <div className="flex items-center justify-between bg-card px-3.5 py-2.5 rounded-lg border border-input">
                    <span className="font-mono text-base font-bold text-[#0056D2] tracking-wide select-all">
                      {newPassword}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-xs font-semibold"
                      title="Sao chép mật khẩu"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-500" />
                          <span className="text-emerald-500">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  onClick={handleFinish}
                  className="w-full h-11 rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white shadow-md active:scale-[0.99] transition-all"
                >
                  Đăng nhập ngay với mật khẩu mới
                </Button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
