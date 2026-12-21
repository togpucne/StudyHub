import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { verifyRegisterOtp, resendRegisterOtp } from "@/services/auth/auth.service";

type Props = {
    email: string;
    open: boolean;
    onClose: () => void;
    onVerified: () => void;
};

const OTP_DURATION = 5 * 60; // 5 phút = 300 giây, khớp với backend

export default function OtpModal({ email, open, onClose, onVerified }: Props) {
    const [otp, setOtp] = useState(["", "", "", "", "", ""]);
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(OTP_DURATION);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Reset & chạy đếm ngược mỗi khi modal mở ra
    useEffect(() => {
        if (!open) return;
        setSecondsLeft(OTP_DURATION);
        setOtp(["", "", "", "", "", ""]);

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
    }, [open]);

    const isExpired = secondsLeft <= 0;
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    const timeDisplay = `${minutes}:${seconds.toString().padStart(2, "0")}`;

    const handleChange = (index: number, value: string) => {
        if (!/^\d?$/.test(value)) return;
        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);
        if (value && index < 5) inputRefs.current[index + 1]?.focus();
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === "Backspace" && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    // Dán mã OTP - hỗ trợ Ctrl+V dán cả 6 số vào 1 ô, tự động điền vào các ô còn lại
    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (!pasted) return;

        const newOtp = ["", "", "", "", "", ""];
        for (let i = 0; i < pasted.length; i++) {
            newOtp[i] = pasted[i];
        }
        setOtp(newOtp);

        // Focus vào ô trống tiếp theo, hoặc ô cuối nếu đã điền đủ 6 số
        const nextIndex = pasted.length < 6 ? pasted.length : 5;
        inputRefs.current[nextIndex]?.focus();
    };

    const handleVerify = async () => {
        if (isExpired) {
            toast.error("Mã OTP đã hết hạn, vui lòng gửi lại mã");
            return;
        }
        const code = otp.join("");
        if (code.length !== 6) {
            toast.error("Vui lòng nhập đủ 6 số");
            return;
        }
        setLoading(true);
        try {
            await verifyRegisterOtp(email, code);
            toast.success("Xác nhận thành công! Đang chuyển đến trang đăng nhập...");
            onVerified();
        } catch (err: any) {
            toast.error(err?.message || "Mã OTP không đúng");
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        setResending(true);
        try {
            await resendRegisterOtp(email);
            toast.success("Đã gửi lại mã OTP");
            setOtp(["", "", "", "", "", ""]);
            setSecondsLeft(OTP_DURATION); // reset đếm ngược
            inputRefs.current[0]?.focus();
        } catch (err: any) {
            toast.error(err?.message || "Gửi lại thất bại");
        } finally {
            setResending(false);
        }
    };

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-card w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4"
                    >
                        <div className="text-center space-y-1">
                            <h3 className="text-lg font-bold text-foreground">Nhập mã OTP</h3>
                            <p className="text-xs text-muted-foreground">
                                Mã xác nhận đã được gửi đến <span className="font-semibold">{email}</span>
                            </p>
                        </div>

                        <div className="flex justify-center gap-2">
                            {otp.map((digit, i) => (
                                <input
                                    key={i}
                                    ref={(el) => { inputRefs.current[i] = el; }}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleChange(i, e.target.value)}
                                    onKeyDown={(e) => handleKeyDown(i, e)}
                                    onPaste={handlePaste}
                                    disabled={isExpired}
                                    className="w-11 h-12 text-center text-lg font-bold rounded-xl border border-input focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 outline-none bg-background disabled:opacity-50"
                                />
                            ))}
                        </div>

                        {/* Đếm ngược / trạng thái hết hạn */}
                        <div className="text-center">
                            {isExpired ? (
                                <p className="text-xs font-semibold text-red-500">
                                    Mã OTP đã hết hạn, vui lòng bấm "Gửi lại mã"
                                </p>
                            ) : (
                                <p className="text-xs text-muted-foreground">
                                    Mã hết hạn sau{" "}
                                    <span className="font-bold text-[#0056D2]">{timeDisplay}</span>
                                </p>
                            )}
                        </div>

                        <Button
                            onClick={handleVerify}
                            disabled={loading || isExpired}
                            className="w-full h-11 rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white disabled:opacity-50"
                        >
                            {loading ? "Đang xác nhận..." : "Xác nhận"}
                        </Button>

                        <div className="flex justify-between items-center text-xs">
                            <button onClick={onClose} className="text-muted-foreground hover:underline">
                                Huỷ
                            </button>
                            <button
                                onClick={handleResend}
                                disabled={resending}
                                className="text-[#0056D2] font-semibold hover:underline disabled:opacity-50"
                            >
                                {resending ? "Đang gửi..." : "Gửi lại mã"}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}