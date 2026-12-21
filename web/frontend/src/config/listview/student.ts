export interface NavigationItem {
  label: string;
  icon?: string;
  path?: string;
  module?: string;
  permission?: string;
  isHeader?: boolean;
  badge?: string | number;
  children?: NavigationItem[];
}

export const studentSidebarItems: NavigationItem[] = [
  { label: "TỔNG QUAN", isHeader: true },
  { label: "Tổng quan", icon: "LayoutDashboard", path: "/student", module: "user", permission: "student" },

  { label: "KHÓA HỌC", isHeader: true },
  {
    label: "Khóa học",
    icon: "BookOpen",
    module: "course",
    children: [
      { label: "Khám phá khóa học", path: "/student/courses", icon: "Search", module: "course", permission: "student" },
      { label: "Khóa học của tôi", path: "/student/my-courses", icon: "BookOpen", module: "course", permission: "student" },
    ],
  },

  { label: "TÀI CHÍNH & TÀI KHOẢN", isHeader: true },
  { label: "Ví của tôi", icon: "Wallet", path: "/student/wallet", module: "wallet", permission: "student" },
  { label: "Cài đặt tài khoản", icon: "Settings", path: "/student/settings", module: "user", permission: "student" },
];
