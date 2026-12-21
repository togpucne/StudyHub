import { motion, AnimatePresence } from "framer-motion";
import { Lock, LogIn, UserPlus, X } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  actionText?: string;
}

export function AuthModal({
  isOpen,
  onClose,
  title = "Yêu cầu đăng nhập",
  description = "Bạn cần đăng nhập tài khoản StudyHub để thực hiện tính năng này (như mua khóa học, tạo bộ thẻ flashcard, thanh toán).",
  actionText = "Đăng nhập ngay",
}: AuthModalProps) {
  const navigate = useNavigate();
  const location = useLocation();

  if (!isOpen) return null;

  const handleLogin = () => {
    onClose();
    navigate("/login", { state: { from: location } });
  };

  const handleRegister = () => {
    onClose();
    navigate("/register", { state: { from: location } });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-6 space-y-5 overflow-hidden"
        >
          {/* Decorative background glow */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-blue-100/60 rounded-full blur-2xl pointer-events-none" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Icon & Title */}
          <div className="flex flex-col items-center text-center space-y-3 pt-2">
            <div className="h-14 w-14 rounded-2xl bg-blue-50 text-[#0056D2] border border-blue-100 flex items-center justify-center shadow-xs">
              <Lock className="h-7 w-7 text-[#0056D2]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center justify-center gap-1.5">
                {title}
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-xs mx-auto">
                {description}
              </p>
            </div>
          </div>

          {/* Key Features Preview */}
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70 text-xs text-slate-600 space-y-2">
            <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
              Khi có tài khoản StudyHub bạn sẽ được:
            </p>
            <ul className="space-y-1.5 text-[11px] font-medium text-slate-600">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2]" />
                Sở hữu khóa học trọn đời & xem video full HD
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2]" />
                Tạo bộ thẻ Flashcard ghi nhớ kiến thức riêng
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2]" />
                Nhận chứng nhận hoàn thành sau khi hoàn thành bài thi
              </li>
            </ul>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <Button
              onClick={handleLogin}
              className="w-full h-11 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs tracking-wide shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {actionText}
            </Button>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleRegister}
                className="flex-1 h-10 rounded-xl border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-slate-500" />
                Đăng ký tài khoản
              </Button>

            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
