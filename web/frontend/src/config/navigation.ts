import type { UserRole } from "@/types";

export interface NavItemConfig {
  label: string;
  href: string;
  icon: string;
  badge?: number;
}

export const studentNav: NavItemConfig[] = [
  { label: "Tổng quan", href: "/student", icon: "LayoutDashboard" },
  { label: "Khóa học", href: "/student/courses", icon: "BookOpen" },
  { label: "Đổi thưởng", href: "/student/rewards", icon: "Gift" },
  { label: "Thẻ ghi", href: "/student/flashcards", icon: "Layers" },
  { label: "Bài học", href: "/student/lessons", icon: "PlayCircle" },
  { label: "Tài liệu", href: "/student/materials", icon: "FileText" },
  { label: "AI Assistant", href: "/student/ai", icon: "Sparkles", badge: 1 },
  { label: "Tiến độ", href: "/student/progress", icon: "TrendingUp" },
  { label: "Lịch học", href: "/student/calendar", icon: "Calendar" },
  { label: "Thảo luận", href: "/student/discussion", icon: "MessageSquare" },
];

export const teacherNav: NavItemConfig[] = [
  { label: "Tổng quan", href: "/teacher", icon: "LayoutDashboard" },
  { label: "Khóa học", href: "/teacher/courses", icon: "BookOpen" },
  { label: "Bài học", href: "/teacher/lessons", icon: "PlayCircle" },
  { label: "Tài liệu", href: "/teacher/materials", icon: "FileText" },
  { label: "Thẻ ghi", href: "/teacher/flashcards", icon: "Layers" },
  { label: "Quiz Builder", href: "/teacher/quizzes", icon: "ClipboardList" },
  { label: "Ngân hàng câu hỏi", href: "/teacher/questions", icon: "HelpCircle" },
  { label: "Kết quả thi", href: "/teacher/learning-results", icon: "FileBarChart" },
  { label: "Học viên", href: "/teacher/students", icon: "Users" },
  { label: "AI Generator", href: "/teacher/ai", icon: "Sparkles" },
  { label: "Thống kê", href: "/teacher/analytics", icon: "BarChart3" },
];

export const adminNav: NavItemConfig[] = [
  { label: "Tổng quan", href: "/admin", icon: "LayoutDashboard" },
  { label: "Người dùng", href: "/admin/users", icon: "Users" },
  { label: "Giảng viên", href: "/admin/teachers", icon: "GraduationCap" },
  { label: "Sinh viên", href: "/admin/students", icon: "UserCheck" },
  { label: "Khóa học", href: "/admin/courses", icon: "BookOpen" },
  { label: "Lộ trình học", href: "/admin/roadmaps", icon: "Compass" },
  { label: "Danh mục", href: "/admin/categories", icon: "FolderTree" },
  { label: "Báo cáo", href: "/admin/reports", icon: "FileBarChart" },
  { label: "Phân tích", href: "/admin/analytics", icon: "BarChart3" },
  { label: "Bảo mật", href: "/admin/logs", icon: "ScrollText" },
  { label: "Cài đặt", href: "/admin/settings", icon: "Settings" },
];



export function getNavForRole(role: UserRole): NavItemConfig[] {
  switch (role) {
    case "teacher":
      return teacherNav;
    case "admin":
      return adminNav;
    default:
      return studentNav;
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "teacher":
      return "Giảng viên";
    case "admin":
      return "Quản trị viên";
    default:
      return "Sinh viên";
  }
}

export function getRoleBasePath(role: UserRole): string {
  switch (role) {
    case "teacher":
      return "/teacher";
    case "admin":
      return "/admin";
    default:
      return "/student";
  }
}
