import {
  BookOpen,
  Gift,
  Home,
  Layers,
  User,
  ClipboardList,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface MobileNavProps {
  role: UserRole;
}

const studentMobileNav = [
  { label: "Trang chủ", href: "/student", icon: Home },
  { label: "Khóa học", href: "/student/my-courses", icon: BookOpen },
  { label: "Thẻ ghi", href: "/student/flashcards", icon: Layers },
  { label: "Đổi thưởng", href: "/student/rewards", icon: Gift },
  { label: "Hồ sơ", href: "/student/profile", icon: User },
];

const teacherMobileNav = [
  { label: "Trang chủ", href: "/teacher", icon: Home },
  { label: "Khóa học", href: "/teacher/courses", icon: BookOpen },
  { label: "Thẻ ghi", href: "/teacher/flashcards", icon: Layers },
  { label: "Trắc nghiệm", href: "/teacher/quizzes", icon: ClipboardList },
  { label: "Hồ sơ", href: "/teacher/profile", icon: User },
];

const adminMobileNav = [
  { label: "Trang chủ", href: "/admin", icon: Home },
  { label: "Người dùng", href: "/admin/users", icon: User },
  { label: "Khóa học", href: "/admin/courses", icon: BookOpen },
  { label: "Nhật ký", href: "/admin/logs", icon: ClipboardList },
  { label: "Hồ sơ", href: "/admin/profile", icon: User },
];

export function MobileNav({ role }: MobileNavProps) {
  const location = useLocation();
  const items =
    role === "admin" ? adminMobileNav : role === "teacher" ? teacherMobileNav : studentMobileNav;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur-xl safe-area-pb lg:hidden">
      <div className="flex h-16 items-center justify-around px-1">
        {items.map((item) => {
          const isActive =
            location.pathname === item.href ||
            (item.href !== `/${role}` && location.pathname.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors",
                isActive ? "text-brand" : "text-muted-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", isActive && "stroke-[2.5]")} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
