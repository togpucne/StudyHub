import { NavigationItem } from "./student";

export const teacherSidebarItems: NavigationItem[] = [
  { label: "TỔNG QUAN", isHeader: true },
  {
    label: "Tổng quan",
    icon: "PieChart",
    path: "/teacher",
    module: "user",
    permission: "teacher",
  },

  { label: "GIẢNG DẠY", isHeader: true },
  {
    label: "Khóa học",
    icon: "BookOpen",
    path: "/teacher/courses",
    module: "course",
    permission: "teacher",
  },
  {
    label: "Ngân hàng",
    icon: "ClipboardList",
    path: "/teacher/questions",
    module: "questionBank",
    permission: "teacher",
  },
  {
    label: "Thẻ ghi",
    icon: "Layers3",
    path: "/teacher/flashcards",
    module: "flashcard",
    permission: "teacher",
  },
  {
    label: "Đề thi",
    icon: "FileText",
    path: "/teacher/quizzes",
    module: "quiz",
    permission: "teacher",
  },
  {
    label: "AI Assistant",
    icon: "Sparkles",
    path: "/teacher/ai",
    badge: "Beta",
    module: "ai",
    permission: "teacher",
  },
  {
    label: "Thử thách",
    icon: "Trophy",
    path: "/teacher/challenges",
    module: "quiz",
    permission: "teacher",
  },
  {
    label: "Kết quả",
    icon: "FileBarChart",
    path: "/teacher/learning-results",
    module: "quiz",
    permission: "teacher",
  },

  { label: "HỌC VIÊN & TƯƠNG TÁC", isHeader: true },
  {
    label: "Trò chuyện",
    icon: "MessageSquare",
    path: "/teacher/chat",
    module: "chat",
    permission: "teacher",
  },
  {
    label: "Chứng nhận",
    icon: "Award",
    path: "/teacher/certificates",
    module: "certificate",
    permission: "teacher",
  },

  { label: "TÀI CHÍNH & BÁO CÁO", isHeader: true },
  {
    label: "Ví tiền",
    icon: "Wallet",
    path: "/teacher/wallet",
    module: "wallet",
    permission: "teacher",
  },
  {
    label: "Doanh thu",
    icon: "TrendingUp",
    path: "/teacher/revenue",
    module: "wallet",
    permission: "teacher",
  },
  {
    label: "Thống kê",
    icon: "BarChart3",
    path: "/teacher/analytics",
    module: "user",
    permission: "teacher",
  },

  { label: "CẤU HÌNH", isHeader: true },
  {
    label: "Cấu hình lĩnh vực",
    icon: "FolderTree",
    path: "/teacher/fields",
    module: "course",
    permission: "teacher",
  },
];