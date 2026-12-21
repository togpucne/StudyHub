import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Mail, User, ShieldCheck, ChevronDown, Sparkles, CheckCircle2, Lock } from "lucide-react";

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GoogleAuthModal({ isOpen, onClose }: GoogleAuthModalProps) {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();

  const [emailInput, setEmailInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState<"input_account" | "confirm_authorize">("input_account");

  const googleBtnRef = useRef<HTMLDivElement>(null);

  // Thử khởi tạo nút Google OAuth gốc (Google Identity Services API) nếu có Client ID hoặc SDK
  useEffect(() => {
    if (!isOpen) return;

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (clientId && (window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleJwtResponse,
        });

        if (googleBtnRef.current) {
          (window as any).google.accounts.id.renderButton(googleBtnRef.current, {
            theme: "filled_blue",
            size: "large",
            width: "320",
            text: "signup_with",
            shape: "pill",
          });
        }
      } catch (err) {
        console.warn("Chưa cấu hình Google Client ID chính thức, dùng chế độ nhập tài khoản Google cá nhân.");
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Xử lý khi đăng nhập qua Google JWT Token chính thức
  const handleGoogleJwtResponse = async (response: any) => {
    try {
      setIsSubmitting(true);
      setErrorMessage("");
      // Base64 decode payload của JWT token Google trả về
      const base64Url = response.credential.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const decoded = JSON.parse(jsonPayload);

      const user = await googleLogin({
        email: decoded.email,
        full_name: decoded.name,
        avatar: decoded.picture,
        google_id: decoded.sub,
      });

      toast.success(`Đăng ký Google thành công! Tài khoản: ${user.email} (Pass: Pass@1234)`);
      onClose();
      navigate("/student");
    } catch (err: any) {
      setErrorMessage(err?.message || "Không thể xác thực tài khoản Google của bạn.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.toLowerCase().trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Vui lòng nhập địa chỉ Email Google hợp lệ của bạn.");
      return;
    }

    setErrorMessage("");
    setStep("confirm_authorize");
  };

  const handleConfirmRegisterWithGoogle = async () => {
    const cleanEmail = emailInput.toLowerCase().trim();
    const cleanName = nameInput.trim() || cleanEmail.split("@")[0];

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const user = await googleLogin({
        email: cleanEmail,
        full_name: cleanName,
        avatar: "/account_first.svg",
        google_id: `google-user-${Date.now()}`,
      });

      toast.success(`Đăng ký thành công! Mật khẩu truy cập hệ thống của bạn là Pass@1234`);
      onClose();
      navigate(`/${user.role || 'student'}`);
    } catch (err: any) {
      setErrorMessage(err?.message || "Đăng ký bằng Google thất bại. Vui lòng kiểm tra lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      {/* Google SSO Dark Mode Popup chuẩn UI */}
      <div className="bg-[#1f1f1f] text-[#e3e3e3] rounded-[28px] max-w-[420px] w-full p-8 shadow-2xl border border-[#333333] relative flex flex-col justify-between min-h-[490px] animate-in fade-in zoom-in duration-200">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
        >
          ✕
        </button>

        <div>
          {/* Google Header */}
          <div className="flex items-center gap-2.5 mb-6">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.65 1.54 14.98 1 12 1 7.35 1 3.37 3.65 1.42 7.55l3.87 3C6.2 7.74 8.87 5.04 12 5.04z" />
              <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.47h6.45c-.28 1.46-1.1 2.7-2.34 3.53l3.65 2.83c2.14-1.97 3.38-4.88 3.38-8.47z" />
              <path fill="#FBBC05" d="M5.29 14.77C5.07 14.1.48 13 .37 12c0-.68.1-1.34.22-2l-3.87-3C1.04 8.24.8 9.93.8 12c0 2.07.24 3.76.71 4.77l3.78-3z" />
              <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.65-2.83c-1.1.74-2.52 1.18-4.31 1.18-3.13 0-5.8-2.7-6.71-5.51l-3.87 3C3.37 20.35 7.35 23 12 23z" />
            </svg>
            <span className="text-[13px] font-medium text-[#c4c7c5]">Đăng ký / Đăng nhập bằng Google</span>
          </div>

          {/* BƯỚC 1: NHẬP TÀI KHOẢN GOOGLE CỦA NGƯỜI DÙNG */}
          {step === "input_account" && (
            <form onSubmit={handleProceedToConfirm} className="space-y-5">
              <div>
                <h2 className="text-2xl font-normal text-white tracking-tight mb-1">
                  Chọn hoặc Nhập tài khoản Google
                </h2>
                <p className="text-[13.5px] text-[#a8c7fa]">
                  Đăng ký tài khoản Học viên mới tại <span className="font-semibold text-white">Studyhub</span>
                </p>
              </div>

              {/* Khu vực Nút Google OAuth gốc (nếu có SDK Google) */}
              <div ref={googleBtnRef} className="flex justify-center empty:hidden my-2"></div>

              <div className="space-y-4 pt-1">
                <div>
                  <label className="text-[12.5px] text-[#c4c7c5] font-semibold block mb-1">
                    Nhập địa chỉ Email Google của bạn *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#888888]" />
                    <input
                      type="email"
                      required
                      placeholder="VD: email-cua-ban@gmail.com"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        setErrorMessage("");
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#111111] border border-[#444444] text-white text-sm outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12.5px] text-[#c4c7c5] font-semibold block mb-1">
                    Họ và Tên trên Google (Tùy chọn)
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#888888]" />
                    <input
                      type="text"
                      placeholder="VD: Trọng Phúc Nguyễn"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#111111] border border-[#444444] text-white text-sm outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8]"
                    />
                  </div>
                </div>
              </div>

              {errorMessage && (
                <p className="text-xs text-rose-400 font-semibold">{errorMessage}</p>
              )}

              <div className="pt-3">
                <button
                  type="submit"
                  className="w-full py-3 rounded-full bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#001d35] font-bold text-xs transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="h-4 w-4" /> Tiếp tục đăng ký với Google
                </button>
              </div>
            </form>
          )}

          {/* BƯỚC 2: CẤP QUYỀN ĐĂNG KÝ VÀ TẠO TÀI KHOẢN STUDENT */}
          {step === "confirm_authorize" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-normal text-white tracking-tight mb-1">
                  Xác nhận cấp quyền Google
                </h2>
                <p className="text-[13px] text-[#c4c7c5]">
                  <span className="font-semibold text-white">Studyhub</span> sẽ đăng ký tài khoản cho Email:
                </p>
              </div>

              {/* Thông tin tài khoản người dùng đã nhập */}
              <div className="p-3.5 rounded-xl bg-[#2a2a2a] border border-[#3d3d3d] flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-[#8ab4f8]/20 text-[#8ab4f8] flex items-center justify-center font-bold text-base shrink-0 border border-[#8ab4f8]/40">
                  {emailInput.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-white truncate">
                    {nameInput.trim() || emailInput.split("@")[0]}
                  </p>
                  <p className="text-[12px] text-[#8ab4f8] truncate">
                    {emailInput}
                  </p>
                </div>
              </div>

              {/* Các điều kiện đăng ký */}
              <div className="space-y-2.5 text-xs text-[#c4c7c5]">
                <p className="font-medium text-white">Quy quyền tài khoản khi Đăng ký bằng Google:</p>
                
                <div className="flex items-start gap-2.5 bg-[#171717] p-2.5 rounded-lg border border-[#2b2b2b]">
                  <CheckCircle2 className="h-4 w-4 text-[#8ab4f8] shrink-0 mt-0.5" />
                  <span>Vai trò tài khoản mặc định: <strong className="text-white">Student (Học viên)</strong>.</span>
                </div>

                <div className="flex items-start gap-2.5 bg-[#171717] p-2.5 rounded-lg border border-[#2b2b2b]">
                  <Lock className="h-4 w-4 text-[#8ab4f8] shrink-0 mt-0.5" />
                  <span>Tài khoản tự động tạo mật khẩu đăng nhập mặc định: <strong className="text-[#8ab4f8]">Pass@1234</strong>.</span>
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setStep("input_account");
                  }}
                  className="text-xs text-[#8ab4f8] hover:underline font-medium cursor-pointer"
                >
                  ← Nhập lại email
                </button>

                <button
                  type="button"
                  onClick={handleConfirmRegisterWithGoogle}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#001d35] font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {isSubmitting ? "Đang tạo tài khoản..." : "Xác nhận & Vào hệ thống"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer chuẩn Google UI */}
        <div className="pt-6 border-t border-[#333333] mt-6 flex items-center justify-between text-[11px] text-[#999999]">
          <div className="flex items-center gap-1 cursor-pointer hover:text-white">
            <span>Tiếng Việt</span>
            <ChevronDown className="h-3 w-3" />
          </div>

          <div className="flex items-center gap-3">
            <a href="#" className="hover:text-white transition-colors">Trợ giúp</a>
            <a href="#" className="hover:text-white transition-colors">Quyền riêng tư</a>
            <a href="#" className="hover:text-white transition-colors">Điều khoản</a>
          </div>
        </div>

      </div>
    </div>
  );
}
