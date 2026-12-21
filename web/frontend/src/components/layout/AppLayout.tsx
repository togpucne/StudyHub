import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { MobileNav } from "./MobileNav";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";
import { StudentNavbar } from "@/components/layout/StudentNavbar";
import { Footer } from "@/components/layout/Footer";
import ContactFloatingWidget from "@/components/common/ContactFloatingWidget";
import { useAuth } from "@/context/AuthContext";
import { useActiveXP } from "@/hooks/useActiveXP";
import { LevelUpToast } from "@/components/common/LevelUpToast";
import { chatService, initChatSocket, disconnectChatSocket } from "@/services/chat/chat.service";
import { Lock } from "lucide-react";

// Role-based sidebar configurations (canonical source)
import { studentSidebarItems } from "@/config/listview/student";
import { teacherSidebarItems } from "@/config/listview/teacher";
import { adminSidebarItems } from "@/config/listview/admin";

interface AppLayoutProps {
  role?: "student" | "teacher" | "admin";
}

export function AppLayout({ role = "student" }: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, isLoading } = useAuth();

  // Active XP heartbeat hook for logged in users
  useActiveXP();
  
  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#0056D2] border-t-transparent" />
      </div>
    );
  }

  // Teacher & Admin routes require authentication
  if (role !== "student" && (!isAuthenticated || !user)) {
    return <Navigate to="/login" replace />;
  }

  // Check role matching for logged-in user
  if (user && user.role !== role) {
    if (user.role === "admin") {
      return <Navigate to="/admin" replace />;
    }
    if (user.role === "teacher") {
      return <Navigate to="/teacher" replace />;
    }
    return <Navigate to="/student/courses" replace />;
  }

  // STUDENT ROLE: Website Top Navigation Bar + Footer
  if (role === "student") {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <StudentNavbar />

        <main className="flex-1 w-full pb-12">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
          >
            <Outlet />
          </motion.div>
        </main>

        <Footer />
        <MobileNav role="student" />

        {/* Floating Quick Contact Widget (3 buttons: Hotline, Zalo, Telegram Send) */}
        <ContactFloatingWidget />

        {/* Global Level Up Celebration Toast with Fireworks */}
        <LevelUpToast />
      </div>
    );
  }

  // TEACHER / ADMIN ROLE: Full-width Header at Top + Left Sidebar Dashboard Layout
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);

  useEffect(() => {
    if (!user) return;

    const fetchUnread = async () => {
      try {
        const convs = await chatService.getConversations();
        const totalUnread = convs.reduce((sum, c) => sum + (c.unread || 0), 0);
        setUnreadChatCount(totalUnread);
      } catch {
        // ignore
      }
    };

    fetchUnread();

    const userId = user.id || user._id;
    if (!userId) return;

    const socket = initChatSocket(userId);
    const handleUpdate = () => {
      fetchUnread();
    };

    socket.on("new_message", handleUpdate);
    socket.on("conversation_updated", handleUpdate);
    socket.on("messages_read", handleUpdate);
    window.addEventListener("chat_unread_updated", handleUpdate);

    return () => {
      socket.off("new_message", handleUpdate);
      socket.off("conversation_updated", handleUpdate);
      socket.off("messages_read", handleUpdate);
      window.removeEventListener("chat_unread_updated", handleUpdate);
      disconnectChatSocket();
    };
  }, [user]);

  const getNavItems = () => {
    let rawItems;
    switch (role) {
      case "teacher":
        rawItems = teacherSidebarItems;
        break;
      case "admin":
        rawItems = adminSidebarItems;
        break;
      default:
        rawItems = studentSidebarItems;
        break;
    }

    return rawItems.map((item) => {
      if (item.module === "chat" || item.path?.includes("/chat")) {
        return { ...item, badge: unreadChatCount };
      }
      return item;
    });
  };

  const navItems = getNavItems();

  // Chỉ đổi màu Sidebar và Header, giữ nguyên nền trang chính
  const dashboardBg = "bg-slate-50";

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${dashboardBg}`}>
      {/* Top Header spanning full width */}
      <Navbar
        user={user}
        onMenuClick={() => setMobileMenuOpen(true)}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Soft Lock Alert Banner if user account is locked */}
      {user && ((user as any).status === false || (user as any).isSoftLocked === true) && (
        <div className="bg-amber-600 text-white px-4 py-2 text-xs font-bold text-center flex items-center justify-center gap-2 shadow-xs shrink-0 z-50">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Tài khoản của bạn đang ở chế độ KHÓA MỀM bởi Quản trị viên (Bạn vẫn được quyền xem vãng lai, các thao tác tạo/sửa/gửi dữ liệu bị tạm dừng).
          </span>
        </div>
      )}

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <Sidebar
            items={navItems}
            user={user}
            mobile
            onClose={() => setMobileMenuOpen(false)}
          />
        </>
      )}

      {/* Main Content Area: Left Sidebar + Right Scrollable Page Content */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        <Sidebar
          items={navItems}
          user={user}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        <main className={`flex-1 overflow-y-auto pb-20 lg:pb-6 min-w-0 ${dashboardBg}`}>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="page-container p-4 sm:p-6 lg:p-8"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <MobileNav role={role} />

      {/* Level Up Notification Toast with Fireworks */}
      <LevelUpToast />
    </div>
  );
}
