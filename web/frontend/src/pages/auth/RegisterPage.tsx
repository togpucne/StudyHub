import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, Mail, User, Phone as PhoneIcon, Brain, Award, TrendingUp } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { sendRegisterOtp } from "@/services/auth/auth.service";
import OtpModal from "./OtpModal";
import GoogleAuthModal from "./GoogleAuthModal";



type Lang = "vi" | "en";

const t = {
  vi: {
    title: "Tạo tài khoản",
    subTitle: "Đăng ký để bắt đầu hành trình học tập cá nhân hóa!",
    fullname: "Họ và tên",
    email: "Địa chỉ Email",
    phone: "Số điện thoại",
    phoneOptional: "tuỳ chọn",
    password: "Mật khẩu",
    confirmPassword: "Xác nhận mật khẩu",
    passHint: "Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (VD: @, #, $, !...).",
    agreeTerms: "Tôi đồng ý với Điều khoản dịch vụ và Chính sách bảo mật",
    registerBtn: "Đăng Ký",
    socialOr: "hoặc đăng ký bằng",
    hasAccount: "Đã có tài khoản?",
    login: "Đăng nhập",
    roleStudent: "Học viên",
    roleTeacher: "Giảng viên",
    validationName: "Vui lòng nhập họ và tên.",
    validationEmail: "Vui lòng nhập địa chỉ email.",
    validationPhone: "Số điện thoại không đúng định dạng (VD: 0912345678).",
    validationPassLength: "Mật khẩu phải có ít nhất 8 ký tự.",
    validationPassRegex: "Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
    validationPassMismatch: "Mật khẩu xác nhận không khớp.",
    validationAgree: "Bạn cần đồng ý với Điều khoản dịch vụ để tiếp tục.",
    successToast: "Đăng ký thành công! Đang chuyển đến trang đăng nhập...",
    failToast: "Đăng ký thất bại. Vui lòng thử lại.",
    btnProcessing: "Đang xử lý...",
    benefit1_title: "Học tập thông minh",
    benefit1_desc: "AI hỗ trợ ôn tập và ôn luyện ngân hàng đề thi.",
    benefit2_title: "Thi trực tuyến",
    benefit2_desc: "Kiểm tra và đánh giá học lực an toàn, linh hoạt.",
    benefit3_title: "Theo dõi tiến độ",
    benefit3_desc: "Báo cáo thống kê chi tiết kết quả học tập vượt trội.",
    c_phrase_title: "Học tập không giới hạn",
    c_phrase_desc_1: "Tham gia cùng ",
    c_phrase_desc_2: "hàng nghìn học viên",
    c_phrase_desc_3: " đang học giỏi hơn mỗi ngày cùng StudyHub.",
    copyright: "© 2030 StudyHub. Đã đăng ký bản quyền."
  },
  en: {
    title: "Create Account",
    subTitle: "Register now to start your custom learning path!",
    fullname: "Full Name",
    email: "Email Address",
    phone: "Phone Number",
    phoneOptional: "optional",
    password: "Password",
    confirmPassword: "Confirm Password",
    passHint: "At least 8 characters, with uppercase, lowercase, number and special character.",
    agreeTerms: "I agree to the Terms of Service & Privacy Policy",
    registerBtn: "Sign Up",
    socialOr: "or sign up with",
    hasAccount: "Already have an account?",
    login: "Sign in",
    roleStudent: "Student",
    roleTeacher: "Teacher",
    validationName: "Please enter your full name.",
    validationEmail: "Please enter your email address.",
    validationPhone: "Invalid phone number format (e.g. 0912345678).",
    validationPassLength: "Password must be at least 8 characters.",
    validationPassRegex: "Password must be at least 8 characters with uppercase, lowercase, number and special character.",
    validationPassMismatch: "Confirm password does not match.",
    validationAgree: "You must agree to the Terms of Service to continue.",
    successToast: "Registration successful! Redirecting...",
    failToast: "Registration failed. Please try again.",
    btnProcessing: "Registering...",
    benefit1_title: "Intelligent Learning",
    benefit1_desc: "AI-assisted review and test banks preparation.",
    benefit2_title: "Online Exams",
    benefit2_desc: "Secure, automated testing and assessment anytime.",
    benefit3_title: "Analytics Tracking",
    benefit3_desc: "Interactive dashboard displaying detail learning reports.",
    c_phrase_title: "Study without Limits",
    c_phrase_desc_1: "Join ",
    c_phrase_desc_2: "thousands of students",
    c_phrase_desc_3: " excelling every single day with StudyHub.",
    copyright: "© 2030 StudyHub. All rights reserved."
  }
};

function FloatingInput({ icon: Icon, id, label, type, required, value, onChange, disabled, rightElement, className }: any) {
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
    <div className={`relative w-full h-[47px] rounded-xl bg-card border border-input focus-within:border-[#0056D2] focus-within:ring-1 focus-within:ring-[#0056D2]/20 transition-all overflow-hidden group ${className}`}>
      {Icon && (
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-[#0056D2] transition-colors z-10" />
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
        className="w-full h-full pl-9 pr-9 pt-[18px] pb-[4px] text-[13px] bg-transparent outline-none text-foreground font-semibold"
      />

      <label
        htmlFor={id}
        className={`absolute left-9 transition-all duration-200 pointer-events-none text-muted-foreground select-none
          ${isFloating
            ? 'top-1 text-[9.5px] font-bold text-[#0056D2]'
            : 'top-1/2 -translate-y-1/2 text-[13px] font-medium'}`}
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

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [role, setRole] = useState<"student" | "teacher">("student");

  const { isLoading } = useAuth();
  const navigate = useNavigate();

  const [lang] = useState<Lang>(() => {
    return (localStorage.getItem("studyhub_lang") as Lang) || "vi";
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error(t[lang].validationName);
      return;
    }
    if (!email.trim()) {
      toast.error(t[lang].validationEmail);
      return;
    }

    if (phone.trim()) {
      const phoneRegex = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/;
      if (!phoneRegex.test(phone.trim())) {
        toast.error(t[lang].validationPhone);
        return;
      }
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passwordRegex.test(password)) {
      toast.error(t[lang].validationPassRegex);
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t[lang].validationPassMismatch);
      return;
    }
    if (!agreeTerms) {
      toast.error(t[lang].validationAgree);
      return;
    }

    try {
      await sendRegisterOtp({
        fullName: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role
      });
      setRegisteredEmail(email.trim());
      setShowOtpModal(true); // hiện modal OTP thay vì chuyển trang ngay
    } catch (err: any) {
      toast.error(err?.message || t[lang].failToast);
    }
  };

  const handleGoogleAuthRedirect = () => {
    const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    window.location.href = `${API_URL}/auth/google/connect`;
  };

  return (
    <div className="h-screen w-full flex bg-background overflow-hidden relative">


      {/* ── Left: Centered Compact Form Panel ──────────────────── */}
      <div className="flex-1 h-full flex flex-col justify-center items-center p-4 overflow-y-auto relative">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-[340px] flex flex-col items-stretch space-y-3.5"
        >
          {/* Logo & title centered above the form */}
          <div className="flex flex-col items-center text-center space-y-2">
            <img
              src="/StudyHubLogo.svg"
              alt="StudyHub Logo"
              className="h-11 w-auto object-contain drop-shadow-xs"
            />
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground">
                {t[lang].title}
              </h1>
              <p className="text-[12px] text-muted-foreground">
                {t[lang].subTitle}
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-2.5">

            <div className="space-y-2.5">
              {/* Full Name */}
              <FloatingInput
                icon={User}
                id="fullname"
                type="text"
                label={t[lang].fullname}
                required
                value={name}
                onChange={(e: any) => setName(e.target.value)}
                disabled={isLoading}
              />

              {/* Email */}
              <FloatingInput
                icon={Mail}
                id="reg-email"
                type="email"
                label={t[lang].email}
                required
                value={email}
                onChange={(e: any) => setEmail(e.target.value)}
                disabled={isLoading}
              />

              {/* Phone */}
              <FloatingInput
                icon={PhoneIcon}
                id="phone"
                type="tel"
                label={`${t[lang].phone} (${t[lang].phoneOptional})`}
                value={phone}
                onChange={(e: any) => setPhone(e.target.value)}
                disabled={isLoading}
              />

              {/* Passwords grid */}
              <div className="grid grid-cols-2 gap-2">
                <FloatingInput
                  icon={Lock}
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  label={t[lang].password}
                  required
                  value={password}
                  onChange={(e: any) => setPassword(e.target.value)}
                  disabled={isLoading}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-muted-foreground hover:text-foreground outline-none p-0.5"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  }
                />

                <FloatingInput
                  icon={Lock}
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  label={t[lang].confirmPassword}
                  required
                  value={confirmPassword}
                  onChange={(e: any) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="text-muted-foreground hover:text-foreground outline-none p-0.5"
                    >
                      {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  }
                />
              </div>
            </div>

            {/* Role selection */}
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button
                type="button"
                onClick={() => setRole("student")}
                disabled={isLoading}
                className={`h-10 text-[12px] rounded-xl font-bold flex items-center justify-center border transition-all ${role === "student"
                  ? "border-[#0056D2] bg-[#0056D2]/5 text-[#0056D2]"
                  : "border-border hover:bg-muted text-muted-foreground"
                  }`}
              >
                <span>{t[lang].roleStudent}</span>
              </button>
              <button
                type="button"
                onClick={() => setRole("teacher")}
                disabled={isLoading}
                className={`h-10 text-[12px] rounded-xl font-bold flex items-center justify-center border transition-all ${role === "teacher"
                  ? "border-[#0056D2] bg-[#0056D2]/5 text-[#0056D2]"
                  : "border-border hover:bg-muted text-muted-foreground"
                  }`}
              >
                <span>{t[lang].roleTeacher}</span>
              </button>
            </div>

            {/* Password Hint */}
            <p className="text-[10px] text-muted-foreground px-0.5 leading-snug">
              {t[lang].passHint}
            </p>

            {/* Terms checkbox */}
            <div className="flex items-start gap-2 pt-0.5 text-left">
              <input
                type="checkbox"
                id="terms"
                className="h-3.5 w-3.5 mt-0.5 rounded border-input text-brand focus:ring-brand/35 cursor-pointer shrink-0"
                checked={agreeTerms}
                onChange={() => setAgreeTerms(!agreeTerms)}
                disabled={isLoading}
              />
              <label htmlFor="terms" className="text-[10px] text-muted-foreground leading-relaxed cursor-pointer select-none">
                {t[lang].agreeTerms}
              </label>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="w-full h-[42px] text-xs rounded-xl font-bold bg-[#0056D2] hover:bg-[#00419E] text-white shadow-sm active:scale-[0.99] transition-all"
              disabled={isLoading}
            >
              {isLoading ? t[lang].btnProcessing : t[lang].registerBtn}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase">
              <span className="bg-background px-2.5 text-muted-foreground font-semibold">
                {t[lang].socialOr}
              </span>
            </div>
          </div>

          {/* Social Buttons */}
          <div className="w-full">
            <Button
              variant="outline"
              type="button"
              className="w-full h-10 rounded-xl flex items-center justify-center gap-2.5 border border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted font-semibold text-xs text-slate-700 dark:text-foreground cursor-pointer transition-all shadow-2xs hover:shadow-xs active:scale-[0.99]"
              onClick={handleGoogleAuthRedirect}
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{lang === "vi" ? "Đăng ký với Google" : "Sign up with Google"}</span>
            </Button>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {t[lang].hasAccount}{" "}
            <Link to="/login" className="text-[#0056D2] font-bold hover:underline">
              {t[lang].login}
            </Link>
          </p>
        </motion.div>
      </div>

      {/* ── Right: Illustration Column ─────────────────────── */}
      <div className="hidden lg:flex w-[42%] h-full bg-[#F5F7FF] flex-col p-12 justify-center border-l border-border shrink-0 select-none relative">
        <div className="w-full max-w-sm mx-auto flex flex-col justify-center">
          {/* Illustration */}
          <div className="flex flex-col items-center justify-center py-2">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="w-full max-w-[280px]"
            >
              <img
                src="/img-login-no-bg.png"
                alt="Học tập cùng AI"
                className="w-full h-auto object-contain drop-shadow-xl"
                onError={(e) => { (e.target as HTMLImageElement).src = "/img-login.png"; }}
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="mt-4 text-center space-y-1"
            >
              <h3 className="text-sm font-bold text-foreground">
                {t[lang].c_phrase_title}
              </h3>
              <p className="text-xs text-muted-foreground max-w-[240px] leading-relaxed">
                {t[lang].c_phrase_desc_1}
                <strong className="text-[#0056D2]">{t[lang].c_phrase_desc_2}</strong>
                {t[lang].c_phrase_desc_3}
              </p>
            </motion.div>
          </div>

          {/* Features list */}
          <div className="space-y-4 mt-4">
            {[
              { icon: <Brain className="h-4.5 w-4.5" />, color: "bg-blue-50 text-[#0056D2]", title: t[lang].benefit1_title, desc: t[lang].benefit1_desc },
              { icon: <Award className="h-4.5 w-4.5" />, color: "bg-sky-50 text-sky-500", title: t[lang].benefit2_title, desc: t[lang].benefit2_desc },
              { icon: <TrendingUp className="h-4.5 w-4.5" />, color: "bg-emerald-50 text-emerald-500", title: t[lang].benefit3_title, desc: t[lang].benefit3_desc },
            ].map((f) => (
              <div key={f.title} className="flex items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${f.color}`}>
                  {f.icon}
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-foreground">{f.title}</p>
                  <p className="text-[11px] text-muted-foreground leading-snug">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="absolute bottom-6 left-12 text-[10px] text-muted-foreground">{t[lang].copyright}</p>
      </div>

      <OtpModal
        email={registeredEmail}
        open={showOtpModal}
        onClose={() => setShowOtpModal(false)}
        onVerified={() => {
          setShowOtpModal(false);
          setTimeout(() => navigate("/login"), 800);
        }}
      />

      <GoogleAuthModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
      />
    </div>
  );
}
