import { NavigationItem } from "./student";

export const adminSidebarItems: NavigationItem[] = [
  // Group 1: TỔNG QUAN
  { label: "TỔNG QUAN", isHeader: true },
  { label: "Tổng quan", icon: "PieChart", path: "/admin", module: "user", permission: "admin" },

  // Group 2: NGƯỜI DÙNG & BẢO MẬT
  { label: "NGƯỜI DÙNG & BẢO MẬT", isHeader: true },
  { label: "Người dùng", icon: "Users", path: "/admin/users", module: "user", permission: "admin" },
  { label: "Phân quyền", icon: "ShieldCheck", path: "/admin/permissions", module: "user", permission: "admin" },
  { label: "Bảo mật", icon: "ScrollText", path: "/admin/logs", module: "user", permission: "admin" },

  // Group 3: NỘI DUNG ĐÀO TẠO
  { label: "NỘI DUNG ĐÀO TẠO", isHeader: true },
  { label: "Lĩnh vực", icon: "FolderTree", path: "/admin/fields", module: "course", permission: "admin" },
  { label: "Sự kiện", icon: "CalendarCheck2", path: "/admin/monthly-exams", module: "quiz", permission: "admin" },
  { label: "Chứng chỉ", icon: "Award", path: "/admin/certificates", module: "certificate", permission: "admin" },
  { label: "Lộ trình", icon: "Compass", path: "/admin/roadmaps", module: "roadmap", permission: "admin" },
  { label: "Tài liệu", icon: "Folders", path: "/admin/settings/drive", module: "googleDrive", permission: "admin" },

  // Group 4: KINH DOANH & ƯU ĐÃI
  { label: "KINH DOANH & ƯU ĐÃI", isHeader: true },
  { label: "Khuyến mãi", icon: "Tag", path: "/admin/vouchers", module: "course", permission: "admin" },

  // Group 5: TÀI CHÍNH & BÁO CÁO
  { label: "TÀI CHÍNH & BÁO CÁO", isHeader: true },
  { label: "Ví tiền", icon: "Wallet", path: "/admin/wallet", module: "wallet", permission: "admin" },
  { label: "Dòng tiền", icon: "TrendingUp", path: "/admin/cashflow", module: "wallet", permission: "admin" },
  { label: "Thống kê", icon: "BarChart3", path: "/admin/analytics", module: "user", permission: "admin" },
  { label: "Phân tích AI", icon: "Sparkles", path: "/admin/ai-analytics", module: "user", permission: "admin" },
];

