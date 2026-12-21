import { Link } from "react-router-dom";
import { Mail, Phone, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-[#0B0F19] text-white mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">

          {/* Brand */}
          <div className="lg:col-span-2 space-y-3">
            <Link to="/student" className="inline-flex items-center gap-2.5">
              <img
                src="/StudyHubLogoFooter.svg"
                alt="STUDYHUB"
                className="h-12 w-auto object-contain"
              />
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              Hệ thống học tập trực tuyến thông minh tích hợp AI dành cho sinh viên và giảng viên.
              Tối ưu hóa lộ trình học tập, bài giảng video, trắc nghiệm và thẻ ghi.
            </p>
          </div>

          {/* Column 1 */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Khám phá học tập</h4>
            <ul className="space-y-2">
              {[
                { label: "Khóa học của tôi", href: "/student/my-courses" },
                { label: "Khám phá khóa học", href: "/student/courses" },
                { label: "Môn học chuyên ngành", href: "/student/subjects" },
                { label: "Ngân hàng trắc nghiệm", href: "/student/quizzes" },
                { label: "Thẻ ghi ôn tập", href: "/student/flashcards" },
                { label: "Trợ lý AI Assistant", href: "/student/ai" },
              ].map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-xs text-slate-400 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2 */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Hỗ trợ sinh viên</h4>
            <ul className="space-y-2">
              {["Hướng dẫn học tập", "Câu hỏi thường gặp", "Điều khoản dịch vụ", "Chính sách bảo mật"].map((item) => (
                <li key={item}>
                  <a href="#" className="text-xs text-slate-400 hover:text-white transition-colors">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Liên hệ</h4>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 text-xs text-slate-400">
                <Mail className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                support@studyhub.edu.vn
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-400">
                <Phone className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                Hotline: 1900 6868
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                TP. Hồ Chí Minh, Việt Nam
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-slate-800/80 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 STUDYHUB Platform. Bảo lưu mọi quyền.</p>
          <p>Phát triển với ❤️ dành cho sinh viên Việt Nam</p>
        </div>
      </div>
    </footer>
  );
}
