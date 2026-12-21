import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, Mail, Brain, Award, TrendingUp } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import ForgotPasswordModal from "./ForgotPasswordModal";
import GoogleAuthModal from "./GoogleAuthModal";

function FloatingInput({ icon: Icon, id, label, type, required, value, onChange, disabled, rightElement }: any) {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [innerVal, setInnerVal] = useState(value || "");

  useEffect(() => {
    setInnerVal(value || "");
  }, [value]);

  // Monitor DOM value to handle autofill/password managers
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const checkValue = () => {
      if (el.value !== innerVal) {
        setInnerVal(el.value);
      }
    };
    const interval = setInterval(checkValue, 100);
    return () => clearInterval(interval);
  }, [innerVal]);

  const isFloating = isFocused || !!innerVal;

  return (
    <div className="relative w-full h-[52px] rounded-xl bg-card border border-input focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all overflow-hidden group">
      {Icon && (
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-muted-foreground group-focus-within:text-blue-600 transition-colors z-10" />
      )}

      <input
        ref={inputRef}
        id={id}
        type={type}
        placeholder=" "
        value={value}
        onChange={(e) => {
          setInnerVal(e.target.value);
          if (onChange) onChange(e);
        }}
        disabled={disabled}
        required={required}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        className="w-full h-full pl-11 pr-11 pt-[22px] pb-[6px] text-[13.5px] bg-transparent outline-none text-foreground font-semibold"
      />

      <label
        htmlFor={id}
        className={`absolute left-11 transition-all duration-200 pointer-events-none text-muted-foreground select-none
          ${isFloating
            ? 'top-2 text-[10.5px] font-bold text-blue-600'
            : 'top-1/2 -translate-y-1/2 text-[14px] font-medium'}`}
      >
        {label} {required && <span className="text-red-500">*</span>}
      </label>

      {rightElement && (
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center">
          {rightElement}
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  // Kiểm tra callback từ Google OAuth chuyển hướng về
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleSso = params.get("google_sso");
    const tokenParam = params.get("token");
    const userParam = params.get("user");
    const errorParam = params.get("google_error");

    if (errorParam) {
      toast.error(decodeURIComponent(errorParam));
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (googleSso === "success" && tokenParam && userParam) {
      try {
        const refreshParam = params.get("refresh_token");
        const rawUser = JSON.parse(decodeURIComponent(userParam));
        const mappedUser = {
          id: rawUser._id || rawUser.id,
          name: rawUser.name || rawUser.full_name || rawUser.email?.split("@")[0] || "Học viên",
          email: rawUser.email,
          role: rawUser.role || "student",
          avatar: rawUser.avatar || "/default-avatar.svg",
        };
        localStorage.setItem("studyhub_user", JSON.stringify(mappedUser));
        localStorage.setItem("studyhub_token", tokenParam);
        if (refreshParam) {
          localStorage.setItem("studyhub_refresh_token", refreshParam);
        }
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
        window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
        toast.success(`Đăng nhập Google thành công!`);
        window.history.replaceState({}, document.title, window.location.pathname);

        const redirectUrl = sessionStorage.getItem("redirectAfterLogin");
        if (redirectUrl) {
          sessionStorage.removeItem("redirectAfterLogin");
          window.location.href = redirectUrl;
        } else {
          window.location.href = `/${mappedUser.role}`;
        }
      } catch (err) {
        toast.error("Lỗi nhận dữ liệu xác thực Google.");
      }
    }
  }, []);

  const handleGoogleAuthRedirect = () => {
    // Chuyển hướng trực tiếp tới Google OAuth (accounts.google.com) tương tự cấu hình Drive Storage
    window.location.href = `${API_URL}/auth/google/connect`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast.error("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    try {
      const loggedUser = await login(email, password);
      toast.success("Đăng nhập thành công!");

      const redirectUrl = sessionStorage.getItem("redirectAfterLogin");
      if (redirectUrl) {
        sessionStorage.removeItem("redirectAfterLogin");
        navigate(redirectUrl);
      } else {
        navigate(`/${loggedUser.role}`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
    }
  };

  return (
    <div className="h-screen w-full flex bg-background overflow-hidden relative">

      {/* Left - Centered Login Panel */}
      <div className="flex-1 h-full flex flex-col justify-center items-center p-6 sm:p-12 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[340px] flex flex-col items-stretch space-y-6"
        >
          {/* Logo & Welcome text centered above the form */}
          <div className="flex flex-col items-center text-center space-y-3">
            <img
              src="/StudyHubLogo.svg"
              alt="StudyHub Logo"
              className="h-11 w-auto object-contain drop-shadow-xs"
            />
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                Chào mừng quay trở lại!
              </h1>
              <p className="text-[13px] text-muted-foreground">
                Vui lòng nhập thông tin để tiếp tục.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">

            <div className="space-y-3">
              <FloatingInput
                icon={Mail}
                id="email"
                type="email"
                label="Địa chỉ Email"
                required
                value={email}
                onChange={(e: any) => setEmail(e.target.value)}
                disabled={isLoading}
              />

              <div>
                <FloatingInput
                  icon={Lock}
                  id="password"
                  type={showPassword ? "text" : "password"}
                  label="Mật khẩu"
                  required
                  value={password}
                  onChange={(e: any) => setPassword(e.target.value)}
                  disabled={isLoading}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-muted-foreground hover:text-foreground outline-none p-1"
                    >
                      {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                    </button>
                  }
                />
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                    className="text-[11px] font-bold text-blue-600 hover:underline outline-none"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-2 px-0.5 mt-2">
              <input
                type="checkbox"
                id="remember"
                className="h-3.5 w-3.5 rounded border-input text-blue-600 focus:ring-blue-500/30 cursor-pointer"
                defaultChecked
              />
              <label htmlFor="remember" className="text-xs text-muted-foreground font-semibold cursor-pointer select-none">
                Ghi nhớ đăng nhập
              </label>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-[48px] text-[13px] rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white shadow-sm active:scale-[0.99] transition-all mt-2"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                "Đăng Nhập"
              )}
            </Button>
          </form>

          {/* Social Sign Ins */}
          <div className="space-y-4 pt-1">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase">
                <span className="bg-background px-2.5 text-muted-foreground font-semibold">
                  hoặc đăng nhập bằng
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              type="button"
              className="w-full h-11 rounded-xl flex items-center justify-center gap-3 border border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 font-semibold text-[13px] text-slate-700 dark:text-foreground transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.99]"
              onClick={handleGoogleAuthRedirect}
            >
              <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Đăng nhập với Google</span>
            </Button>
          </div>

          <p className="text-center text-[13px] text-muted-foreground mt-4">
            Bạn chưa có tài khoản?{" "}
            <Link to="/register" className="text-[#0056D2] font-bold hover:underline">
              Đăng ký ngay
            </Link>
          </p>
        </motion.div>
      </div>

      {/* Right - Illustration Column */}
      <div className="hidden lg:flex w-[45%] h-full bg-[#F5F7FF] flex-col p-12 justify-center border-l border-border shrink-0 select-none relative">
        <div className="w-full max-w-sm mx-auto h-full flex flex-col justify-center">

          {/* Central Illustration Area */}
          <div className="flex flex-col items-center justify-center py-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="w-full max-w-[340px]"
            >
              <img
                src="/img-login-no-bg.png"
                alt="Học tập cùng AI"
                className="w-full h-auto object-contain drop-shadow-md rounded-2xl"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = "/img-login.png";
                }}
              />
            </motion.div>
          </div>

          {/* Features List */}
          <div className="space-y-5 mt-4">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0056D2]">
                <Brain className="h-5 w-5" />
              </div>
              <div className="pt-0.5">
                <h4 className="font-bold text-[13px] text-foreground">
                  Học tập thông minh
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                  Các bài giảng sinh động, hệ thống ngân hàng câu hỏi động có hỗ trợ AI.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-500">
                <Award className="h-5 w-5" />
              </div>
              <div className="pt-0.5">
                <h4 className="font-bold text-[13px] text-foreground">
                  Thi trắc nghiệm trực tuyến
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                  Tiến hành các bài kiểm tra được cá nhân hóa một cách an toàn ở mọi nơi.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-500">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div className="pt-0.5">
                <h4 className="font-bold text-[13px] text-foreground">
                  Theo dõi tiến độ
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                  Bảng điều khiển theo dõi chi tiết hiệu suất và tiến trình học tập.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Copyright Footer */}
        <p className="absolute bottom-6 left-12 text-[11px] text-muted-foreground">
          © 2030 StudyHub. Đã đăng ký bản quyền.
        </p>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        open={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
        onSuccessLogin={(userEmail, newPass) => {
          setEmail(userEmail);
          setPassword(newPass);
        }}
      />

      {/* Google Auth & Duplicate Check Modal */}
      <GoogleAuthModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
      />
    </div>
  );
}
