import { Bell, Menu, Settings, LogOut, User as UserIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@/types";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface NavbarProps {
  user: User;
  onMenuClick?: () => void;
  title?: string;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  className?: string;
}

export function Navbar({
  user,
  onMenuClick,
  title,
  sidebarCollapsed: _sidebarCollapsed = false,
  onToggleSidebar: _onToggleSidebar,
  className,
}: NavbarProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const settingsPath = `/${user.role}/settings`;

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Đã đăng xuất thành công!");
      navigate("/login");
    } catch {
      toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
    }
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex h-16 w-full flex-col justify-center border-b border-slate-200/80 bg-white/95 dark:bg-gradient-to-r dark:from-[#0056D2] dark:via-[#0F2B5C] dark:to-[#0B0F17] dark:border-slate-800 backdrop-blur-md px-4 lg:px-6 transition-all shrink-0 shadow-xs dark:shadow-md",
        className
      )}
    >
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Toggle + Brand Logo + Collapse Button */}
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden text-slate-600 dark:text-white hover:bg-blue-50 dark:hover:bg-white/10 hover:text-[#0056D2]"
            onClick={onMenuClick}
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Brand Logo & Name */}
          <Link to={`/${user.role}`} className="flex items-center gap-3 group shrink-0">
            <img
              src="/StudyHubLogo.svg"
              alt="STUDYHUB"
              className="h-10 sm:h-12 w-auto object-contain hover:opacity-90 transition-opacity dark:hidden"
            />
            <img
              src="/StudyHubLogoDarkTheme.svg"
              alt="STUDYHUB"
              className="h-10 sm:h-12 w-auto object-contain hover:opacity-90 transition-opacity hidden dark:block"
            />
          </Link>

          {title && (
            <h2 className="hidden text-lg font-bold text-slate-900 dark:text-white md:block ml-3 pl-3 border-l border-slate-200 dark:border-white/20">{title}</h2>
          )}
        </div>

        {/* Right User Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 pl-1">
            <ThemeToggle />

            {user.role !== "teacher" && user.role !== "admin" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    title="Thông báo"
                    className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white transition-colors cursor-pointer outline-none shrink-0"
                  >
                    <Bell className="h-[18px] w-[18px] text-slate-700 dark:text-white" />
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white shadow-sm">
                      3
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80">
                  <DropdownMenuLabel className="flex items-center justify-between">
                    <span>Thông báo</span>
                    <Link to={`/${user.role}/notifications`} className="text-[10px] text-[#0056D2] hover:underline">
                      Xem tất cả
                    </Link>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <div className="max-h-[300px] overflow-y-auto py-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex gap-3 px-3 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer">
                        <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#0056D2]" />
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-slate-900 leading-snug">
                            Hệ thống vừa cập nhật tính năng mới
                          </p>
                          <p className="text-[10px] text-slate-500">2 giờ trước</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {user.role !== "teacher" && user.role !== "admin" && (
              <Link to={settingsPath}>
                <button
                  type="button"
                  title="Cài đặt tài khoản"
                  className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white transition-colors cursor-pointer outline-none shrink-0"
                >
                  <Settings className="h-[18px] w-[18px] text-slate-700 dark:text-white" />
                </button>
              </Link>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 pl-1.5 outline-none group">
                  <Avatar className="h-9 w-9 border border-slate-200/80 dark:border-white/30 shadow-sm transition-transform active:scale-95 overflow-hidden">
                    <img
                      src={user.avatar || "/account_first.svg"}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/account_first.svg";
                      }}
                    />
                  </Avatar>
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug group-hover:text-[#0056D2] dark:group-hover:text-blue-300 transition-colors">{user.name}</p>
                    <p className="text-[10px] text-slate-500 dark:text-blue-200/80 font-medium">
                      {user.role === "student" ? "Sinh viên" : user.role === "teacher" ? "Giảng viên" : "Quản trị viên"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-0 shadow-xl border border-slate-200/90 bg-white overflow-hidden">
                {/* Profile Header */}
                <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-11 w-11 border-2 border-white shadow-sm ring-1 ring-slate-200/80 shrink-0 overflow-hidden">
                      <img
                        src={user.avatar || "/account_first.svg"}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/account_first.svg";
                        }}
                      />
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate leading-snug">{user.name}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                      <div className="mt-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-[#0056D2] text-[10px] font-semibold border border-blue-100">
                          {user.role === "student" ? "Sinh viên" : user.role === "teacher" ? "Giảng viên" : "Quản trị viên"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Menu items */}
                <div className="p-1.5 space-y-0.5">
                  <DropdownMenuItem
                    onClick={() => navigate(`/${user.role}/profile`)}
                    className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 focus:bg-slate-50 rounded-xl transition-colors"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <UserIcon className="h-3.5 w-3.5 shrink-0" />
                    </div>
                    <span>Hồ sơ</span>
                  </DropdownMenuItem>
                  {user.role !== "teacher" && user.role !== "admin" && (
                    <DropdownMenuItem
                      onClick={() => navigate(settingsPath)}
                      className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 focus:bg-slate-50 rounded-xl transition-colors"
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <Settings className="h-3.5 w-3.5 shrink-0" />
                      </div>
                      <span>Cài đặt tài khoản</span>
                    </DropdownMenuItem>
                  )}
                </div>

                {/* Logout */}
                <div className="border-t border-slate-100 p-1.5">
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-rose-600 cursor-pointer hover:bg-rose-50 focus:bg-rose-50 rounded-xl transition-colors"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                      <LogOut className="h-3.5 w-3.5 shrink-0" />
                    </div>
                    <span>Đăng xuất</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
