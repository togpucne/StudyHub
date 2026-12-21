import { motion, AnimatePresence } from "framer-motion";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Compass,
  FileBarChart,
  FileText,
  FolderTree,
  GraduationCap,
  HelpCircle,
  Layers,
  Layers3,
  LayoutDashboard,
  MessageSquare,
  PlayCircle,
  ScrollText,
  Settings,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserCircle,
  Users,
  X,
  LogOut,
  Plus,
  Search,
  Folders,
  ShieldCheck,
  PieChart,
  Wallet,
  Tag,
  Coins,
  Trophy,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { User } from "@/types";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { getRoleLabel } from "@/config/navigation";
import { useAuth } from "@/context/AuthContext";
import { getEffectivePermission } from "@/hooks/usePermission";
import { toast } from "sonner";

const iconMap: Record<string, LucideIcon> = {
  LayoutDashboard,
  BookOpen,
  PlayCircle,
  Layers,
  Layers3,
  ClipboardList,
  FileText,
  Sparkles,
  Lightbulb,

  TrendingUp,
  Calendar,
  MessageSquare,
  Users,
  HelpCircle,
  BarChart3,
  GraduationCap,
  UserCheck,
  UserCircle,
  FolderTree,
  FileBarChart,
  ScrollText,
  Settings,
  Bell,
  Plus,
  Search,
  PieChart,
  Folders,
  ShieldCheck,
  Award,
  Compass,
  Wallet,
  Tag,
  Coins,
  CalendarCheck2,
  Trophy,
  ChartPie: PieChart,
};

interface SidebarItem {
  label: string;
  icon?: string;
  href?: string;
  path?: string; // alias for href (used by config/listview/*.ts)
  badge?: number | string;
  module?: string;
  permission?: string;
  children?: {
    label: string;
    href?: string;
    path?: string; // alias for href
    icon?: string;
    module?: string;
    permission?: string;
  }[];
  isHeader?: boolean;
}

interface SidebarProps {
  items: SidebarItem[];
  user: User;
  collapsed?: boolean;
  onToggle?: () => void;
  mobile?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  items,
  user,
  collapsed = false,
  onToggle: _onToggle,
  mobile = false,
  onClose,
}: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Đã đăng xuất thành công!");
      navigate("/login");
    } catch {
      toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
    }
  };

  const isPathAllowed = (path?: string) => {
    if (!path) return true;
    const { canAccess } = getEffectivePermission(user, path);
    return canAccess;
  };

  const renderNavItems = () => {
    const processedItems: SidebarItem[] = [];

    for (let i = 0; i < items.length; i++) {
      const rawItem = items[i];
      const item = { ...rawItem, href: rawItem.href ?? rawItem.path };

      if (item.isHeader) {
        // Look ahead to check if any non-header item under this section is allowed
        let hasAllowedChild = false;
        for (let j = i + 1; j < items.length; j++) {
          const nextRaw = items[j];
          if (nextRaw.isHeader) break;

          const nextItem = { ...nextRaw, href: nextRaw.href ?? nextRaw.path };

          if (nextItem.children) {
            const allowedChildren = nextItem.children.filter((c) =>
              isPathAllowed(c.href ?? c.path)
            );
            if (allowedChildren.length > 0) {
              hasAllowedChild = true;
              break;
            }
          } else if (isPathAllowed(nextItem.href)) {
            hasAllowedChild = true;
            break;
          }
        }

        if (hasAllowedChild) {
          processedItems.push(item);
        }
      } else {
        if (item.children) {
          const allowedChildren = item.children
            .map((c) => ({ ...c, href: c.href ?? c.path }))
            .filter((c) => isPathAllowed(c.href));

          if (allowedChildren.length > 0) {
            processedItems.push({ ...item, children: allowedChildren });
          }
        } else if (isPathAllowed(item.href)) {
          processedItems.push(item);
        }
      }
    }

    return processedItems.map((item) => {
      if (item.isHeader) {
        if (collapsed && !mobile) return null;
        return (
          <div key={`header-${item.label}`} className="px-3 pt-5 pb-1.5 first:pt-1">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {item.label}
            </h3>
          </div>
        );
      }

      const Icon = item.icon ? iconMap[item.icon] : null;
      const hasChildren = !!item.children?.length;
      const isParentActive = hasChildren
        ? item.children!.some((child) => location.pathname === child.href || location.pathname.startsWith(child.href + "/"))
        : location.pathname === item.href || (item.href && item.href !== `/${user.role}` && location.pathname.startsWith(item.href));

      if (hasChildren) {
        return (
          <div key={item.label} className="space-y-0.5">
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                isParentActive ? "text-[#0056D2] font-semibold" : "text-slate-600 hover:text-slate-900",
                collapsed && !mobile && "justify-center px-2"
              )}
            >
              {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-900" strokeWidth={2.3} />}
              {(!collapsed || mobile) && <span className="flex-1 truncate">{item.label}</span>}
            </div>
            {(!collapsed || mobile) && (
              <div className="ml-3 space-y-0.5 border-l border-blue-100 pl-2.5">
                {item.children!.map((child) => {
                  const ChildIcon = child.icon ? iconMap[child.icon] : null;
                  const childHref = child.href ?? "#";
                  const isChildActive =
                    location.pathname === childHref ||
                    location.pathname.startsWith(childHref + "/");
                  return (
                    <Link
                      key={childHref}
                      to={childHref}
                      onClick={mobile ? onClose : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                        isChildActive
                          ? "bg-[#0056D2] text-white font-semibold shadow-sm shadow-blue-500/20"
                          : "text-slate-600 hover:bg-blue-50 hover:text-[#0056D2]"
                      )}
                    >
                      {ChildIcon ? (
                        <ChildIcon className="h-4 w-4 shrink-0 text-slate-900" strokeWidth={2.3} />
                      ) : (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                      )}
                      <span className="truncate">{child.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      const isActive =
        location.pathname === item.href ||
        (item.href && item.href !== `/${user.role}` && location.pathname.startsWith(item.href));

      return (
        <Link
          key={item.href}
          to={item.href || "#"}
          onClick={mobile ? onClose : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-150",
            isActive
              ? "bg-[#0056D2]/10 text-[#0056D2] dark:bg-[#0056D2]/20 dark:text-blue-400 font-bold shadow-2xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white",
            collapsed && !mobile && "justify-center px-2"
          )}
        >
          {Icon && (
            <Icon
              className="h-[18px] w-[18px] shrink-0 text-slate-900 dark:text-slate-100"
              strokeWidth={2.3}
            />
          )}
          {collapsed && !mobile && item.badge !== undefined && item.badge !== null && item.badge !== 0 && (
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
          )}
          {(!collapsed || mobile) && (
            <>
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge !== undefined && item.badge !== null && item.badge !== 0 && (
                <span
                  className={cn(
                    "h-5 min-w-[20px] rounded-full px-1.5 text-[10px] font-extrabold inline-flex items-center justify-center transition-all shadow-2xs shrink-0",
                    item.badge === "Beta"
                      ? "bg-blue-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-[5px]"
                      : "bg-rose-500 text-white"
                  )}
                >
                  {typeof item.badge === "number" && item.badge > 5 ? "+5" : item.badge}
                </span>
              )}
            </>
          )}
        </Link>
      );
    });
  };

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0B0F17] border-r border-slate-200/80 dark:border-slate-800/80 select-none">
      {/* Brand Header for Mobile Drawer */}
      {mobile && (
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <Link to={`/${user.role}`} onClick={onClose} className="flex items-center gap-3">
            <img
              src="/StudyHubLogo.svg"
              alt="StudyHub Logo"
              className="h-10 w-auto object-contain"
            />
          </Link>
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-lg text-slate-400">
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
      )}

      {/* Nav List */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3.5 py-4">{renderNavItems()}</nav>

      {/* User Footer Profile */}
      <div className={cn("border-t border-slate-100 dark:border-slate-800/80 p-3", collapsed && !mobile && "p-2")}>
        <div className="flex items-center justify-between gap-2.5 rounded-xl p-2.5 transition-all hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-100/60 dark:border-slate-800 dark:bg-slate-900/60 shadow-2xs hover:shadow-xs group">
          <Link
            to={`/${user.role === "student" ? "student" : user.role}/profile`}
            className="flex min-w-0 flex-1 items-center gap-3"
            onClick={mobile ? onClose : undefined}
          >
            <Avatar className="h-10 w-10 shrink-0 border border-slate-200/80 dark:border-slate-700 shadow-2xs transition-transform group-hover:scale-105 overflow-hidden">
              <img
                src={user.avatar || "/account_first.svg"}
                alt={user.name}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/account_first.svg";
                }}
              />
            </Avatar>
            {(!collapsed || mobile) && (
              <div className="min-w-0 text-left">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0056D2] dark:group-hover:text-blue-400 transition-colors">{user.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="truncate text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{getRoleLabel(user.role)}</span>
                </div>
              </div>
            )}
          </Link>
          {(!collapsed || mobile) && (
            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 rounded-lg p-2 text-slate-400 dark:text-slate-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (mobile) {
    return (
      <AnimatePresence>
        <motion.aside
          initial={{ x: -280 }}
          animate={{ x: 0 }}
          exit={{ x: -280 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed inset-y-0 left-0 z-50 w-[280px] shadow-2xl lg:hidden"
        >
          {content}
        </motion.aside>
      </AnimatePresence>
    );
  }

  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col transition-all duration-300 lg:flex h-full",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      {content}
    </aside>
  );
}