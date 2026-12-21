import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  MessageSquare,
  Layers,
  FolderTree,
  User,
  LogOut,
  ChevronDown,
  ChevronRight,
  Compass,
  LayoutGrid,
  Heart,
  Users,
  ShieldCheck,
  Gift,
  ShoppingCart
} from "lucide-react";
import StudentCartDrawer from "@/components/cart/StudentCartDrawer";
import { cartService } from "@/services/cart/cart.service";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { getInitials } from "@/lib/utils";
import OnboardingSurveyModal from "@/components/modals/OnboardingSurveyModal";
import DailyCheckInModal from "@/components/modals/DailyCheckInModal";
import { toast } from "sonner";
import { fieldService, FieldData } from "@/services/course/field.service";
import { chatService, initChatSocket } from "@/services/chat/chat.service";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { usePermission } from "@/hooks/usePermission";

export function StudentNavbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Dynamic permission enforcement for student portal
  const coursesPerm = usePermission("s_courses");
  const myCoursesPerm = usePermission("s_my_courses");
  const fieldsPerm = usePermission("s_fields");
  const favoritesPerm = usePermission("s_favorites");
  const flashcardsPerm = usePermission("s_flashcards");

  const [searchQuery, setSearchQuery] = useState("");
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isExploreOpen, setIsExploreOpen] = useState(false);
  const [isFieldSubMenuOpen, setIsFieldSubMenuOpen] = useState(false);
  const [isSurveyModalOpen, setIsSurveyModalOpen] = useState(false);
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [careerFields, setCareerFields] = useState<FieldData[]>([]);

  useEffect(() => {
    const syncCart = () => {
      setCartCount(cartService.getCartCount(user));
    };
    syncCart();
    window.addEventListener("studyhub_cart_change", syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener("studyhub_cart_change", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, [user?.id, user?.email]);

  const exploreTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleExploreMouseEnter = () => {
    if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
    setIsExploreOpen(true);
  };

  const handleExploreMouseLeave = () => {
    exploreTimeoutRef.current = setTimeout(() => {
      setIsExploreOpen(false);
      setIsFieldSubMenuOpen(false);
    }, 200);
  };

  const handleFieldMouseEnter = () => {
    if (fieldTimeoutRef.current) clearTimeout(fieldTimeoutRef.current);
    setIsFieldSubMenuOpen(true);
  };

  const handleFieldMouseLeave = () => {
    fieldTimeoutRef.current = setTimeout(() => {
      setIsFieldSubMenuOpen(false);
    }, 200);
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Đăng xuất thành công!");
      navigate("/login");
    } catch {
      toast.error("Có lỗi xảy ra khi đăng xuất.");
    }
  };

  useEffect(() => {
    async function loadFields() {
      try {
        const fields = await fieldService.getFields();
        setCareerFields(fields);
      } catch (err) {
        console.warn("Error loading career fields:", err);
      }
    }
    loadFields();
  }, []);

  // Fetch & sync unread chat count for student
  const fetchUnreadChatCount = async () => {
    if (!user) return;
    try {
      const convs = await chatService.getConversations();
      const totalUnread = (convs || []).reduce((acc, c) => acc + (c.unread || 0), 0);
      setUnreadChatCount(totalUnread);
    } catch (err) {
      console.warn("Error fetching unread chat count:", err);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchUnreadChatCount();

    const handleChatUnreadUpdate = () => {
      fetchUnreadChatCount();
    };

    window.addEventListener("chat_unread_updated", handleChatUnreadUpdate);

    const userId = user.id || (user as any)._id;
    if (userId) {
      const socket = initChatSocket(userId);
      const handleSocketEvent = () => fetchUnreadChatCount();
      socket.on("new_message", handleSocketEvent);
      socket.on("conversation_updated", handleSocketEvent);

      return () => {
        window.removeEventListener("chat_unread_updated", handleChatUnreadUpdate);
        socket.off("new_message", handleSocketEvent);
        socket.off("conversation_updated", handleSocketEvent);
      };
    }

    return () => {
      window.removeEventListener("chat_unread_updated", handleChatUnreadUpdate);
    };
  }, [user]);

  const profileMenuItems = [
    { label: "Hồ sơ", href: "/student/profile", icon: User, show: true },
    { label: "Lộ trình", href: "/student/roadmap", icon: Compass, show: true },
    { label: "Giỏ hàng", href: "cart_drawer", icon: ShoppingCart, show: true, badge: cartCount },
    { label: "Yêu thích", href: "/student/wishlist", icon: Heart, show: favoritesPerm.canAccess },
    { label: "Đổi thưởng", href: "/student/rewards", icon: Gift, show: true },
  ].filter((item) => item.show);

  const handleProfileMenuItemClick = (href: string) => {
    if (href === "cart_drawer") {
      setIsCartOpen(true);
      return;
    }
    if (href === "/student/roadmap") {
      const userId = user?.id || (user as any)?._id;
      const surveyRaw = userId ? localStorage.getItem(`user_onboarding_survey_${userId}`) : null;
      const hasSurvey = surveyRaw || ((user as any)?.onboarding_survey && Object.keys((user as any).onboarding_survey).length > 0);

      if (!hasSurvey) {
        setIsSurveyModalOpen(true);
      } else {
        navigate("/student/roadmap");
      }
    } else {
      navigate(href);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      try {
        const raw = localStorage.getItem("studyhub_recent_searches");
        let searches: string[] = raw ? JSON.parse(raw) : [];
        if (!searches.includes(searchQuery.trim())) {
          searches = [searchQuery.trim(), ...searches].slice(0, 10);
          localStorage.setItem("studyhub_recent_searches", JSON.stringify(searches));
        }
      } catch { }
      navigate(`/student/courses?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-gradient-to-r dark:from-[#0056D2] dark:via-[#0F2B5C] dark:to-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800 backdrop-blur-md transition-all shadow-xs dark:shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-3 sm:gap-6 text-slate-800 dark:text-white">

          {/* ── Brand & Explore ── */}
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <Link to="/student" className="flex items-center gap-2">
              <img
                src="/StudyHubLogo.svg"
                alt="STUDYHUB"
                className="h-14 sm:h-16 w-auto object-contain hover:opacity-90 transition-opacity dark:hidden"
              />
              <img
                src="/StudyHubLogoDarkTheme.svg"
                alt="STUDYHUB"
                className="h-14 sm:h-16 w-auto object-contain hover:opacity-90 transition-opacity hidden dark:block"
              />
            </Link>

            {/* Explore Dropdown with Nested IT Fields Submenu */}
            <div
              className="relative inline-block"
              onMouseEnter={handleExploreMouseEnter}
              onMouseLeave={handleExploreMouseLeave}
            >
              <button
                onClick={() => setIsExploreOpen((prev) => !prev)}
                className={`hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold transition-colors py-2 px-2.5 rounded-lg outline-none cursor-pointer ${isExploreOpen
                  ? "bg-slate-100 dark:bg-white/15 text-[#0056D2] dark:text-white"
                  : "text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white"
                  }`}
              >
                <LayoutGrid className="h-4 w-4" />
                <span>Khám phá</span>
                <ChevronDown className={`h-3.5 w-3.5 text-slate-400 dark:text-blue-200/80 transition-transform duration-200 ${isExploreOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Main Dropdown Menu */}
              {isExploreOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-80 rounded-2xl p-2 shadow-2xl border border-slate-200 bg-white z-50 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                  <div className="space-y-1">
                    {/* Item 1: Khám phá tất cả khóa học */}
                    {coursesPerm.canAccess && (
                      <button
                        onClick={() => {
                          setIsExploreOpen(false);
                          navigate("/student/courses");
                        }}
                        className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50/70 text-left transition-colors cursor-pointer group"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 group-hover:bg-[#0056D2] group-hover:text-white transition-colors">
                          <Compass className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 group-hover:text-[#0056D2] leading-tight">
                            Khám phá tất cả khóa học
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            Khám phá danh sách khóa học mới và ghi danh
                          </p>
                        </div>
                      </button>
                    )}

                    {/* Item 3: Khám phá Thẻ ghi */}
                    {flashcardsPerm.canAccess && (
                      <button
                        onClick={() => {
                          setIsExploreOpen(false);
                          navigate("/student/flashcards");
                        }}
                        className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50/70 text-left transition-colors cursor-pointer group"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 group-hover:bg-[#0056D2] group-hover:text-white transition-colors">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 group-hover:text-[#0056D2] leading-tight">
                            Khám phá Thẻ ghi
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            Tìm kiếm và học các bộ thẻ từ cộng đồng StudyHub
                          </p>
                        </div>
                      </button>
                    )}

                    {/* Item 4: Đội ngũ giảng viên */}
                    <button
                      onClick={() => {
                        setIsExploreOpen(false);
                        navigate("/student/instructors");
                      }}
                      className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50/70 text-left transition-colors cursor-pointer group"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 group-hover:bg-[#0056D2] group-hover:text-white transition-colors">
                        <Users className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-[#0056D2] leading-tight">
                          Đội ngũ giảng viên
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          Xem hồ sơ, đánh giá và các khóa học của các giảng viên
                        </p>
                      </div>
                    </button>

                    {/* Divider */}
                    {fieldsPerm.canAccess && <div className="my-1 border-t border-slate-100" />}

                    {/* Item 5: Lĩnh vực (Hover to open IT Career Submenu) */}
                    {fieldsPerm.canAccess && (
                      <div
                        onMouseEnter={handleFieldMouseEnter}
                        onMouseLeave={handleFieldMouseLeave}
                      >
                        <button
                          onClick={() => {
                            setIsExploreOpen(false);
                            navigate("/student/courses");
                          }}
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-colors cursor-pointer group ${isFieldSubMenuOpen ? "bg-blue-50/80 text-[#0056D2]" : "hover:bg-slate-50 text-slate-800"
                            }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${isFieldSubMenuOpen ? "bg-[#0056D2] text-white" : "bg-slate-50 text-slate-700 group-hover:bg-[#0056D2] group-hover:text-white"
                              }`}>
                              <FolderTree className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-bold leading-tight ${isFieldSubMenuOpen ? "text-[#0056D2]" : "text-slate-800 group-hover:text-[#0056D2]"}`}>
                                Lĩnh vực đào tạo IT
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                Lộ trình theo các nghề nghiệp IT
                              </p>
                            </div>
                          </div>
                          <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${isFieldSubMenuOpen ? "text-[#0056D2] translate-x-0.5" : "text-slate-400"}`} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── Submenu Flyout (IT Career Fields) aligned to top of main dropdown ── */}
                  {fieldsPerm.canAccess && isFieldSubMenuOpen && (
                    <div
                      className="absolute left-full top-0 ml-1.5 w-80 max-h-[min(520px,calc(100vh-96px))] overflow-y-auto rounded-2xl p-2.5 shadow-2xl border border-slate-200 bg-white z-50 animate-in fade-in-0 slide-in-from-left-2 duration-150 space-y-1"
                      onMouseEnter={handleFieldMouseEnter}
                      onMouseLeave={handleFieldMouseLeave}
                    >
                      <div className="px-2.5 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            LĨNH VỰC NGHỀ NGHIỆP IT
                          </p>
                          <p className="text-[11px] text-slate-600 font-semibold">Chọn chuyên ngành đào tạo</p>
                        </div>
                        <span className="text-[10px] text-[#0056D2] font-bold bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-100">
                          {careerFields.length} ngành
                        </span>
                      </div>

                      {careerFields.length > 0 ? (
                        careerFields.map((field) => (
                          <button
                            key={field._id || field.name}
                            onClick={() => {
                              setIsExploreOpen(false);
                              setIsFieldSubMenuOpen(false);
                              navigate(`/student/courses?category=${encodeURIComponent(field.name)}`);
                            }}
                            className="w-full text-left p-3 rounded-xl hover:bg-blue-50/70 transition-colors cursor-pointer"
                          >
                            <p className="text-sm font-semibold text-slate-900 leading-tight">
                              {field.name}
                            </p>
                            {field.description && (
                              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                                {field.description}
                              </p>
                            )}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-4 text-sm text-slate-500">
                          Đang tải lĩnh vực...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* My Learning nav link */}
            {myCoursesPerm.canAccess && (
              <Link
                to="/student/my-courses"
                className={`hidden md:inline-flex items-center text-sm transition-all py-1.5 px-3.5 rounded-xl font-bold ${location.pathname.startsWith("/student/my-courses")
                  ? "bg-[#0056D2] text-white shadow-sm shadow-blue-500/20"
                  : "text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white"
                  }`}
              >
                Khóa học của tôi
              </Link>
            )}

            {/* Vinh danh nav link */}
            <Link
              to="/student/leaderboard"
              className={`hidden md:inline-flex items-center text-sm transition-all py-1.5 px-3.5 rounded-xl font-bold ${location.pathname.startsWith("/student/leaderboard")
                ? "bg-[#0056D2] text-white shadow-sm shadow-blue-500/20"
                : "text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white"
                }`}
            >
              Vinh danh
            </Link>
          </div>

          {/* ── Search ── */}
          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-xl mx-2 sm:mx-4 relative hidden sm:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-blue-200/80" />
            <input
              type="text"
              placeholder="Tìm kiếm khóa học..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/10 pl-9 pr-8 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-blue-200/60 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/25 focus:border-[#0056D2] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-blue-200/80 hover:text-slate-700 dark:hover:text-white transition-colors"
              >
                <span className="text-xs">✕</span>
              </button>
            )}
          </form>

          {/* ── Right Actions ── */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />

            {/* Quick Button to Return to Teacher / Admin View */}
            {user && (user.role === "teacher" || user.role === "admin") && (
              <button
                type="button"
                onClick={() => navigate(user.role === "admin" ? "/admin" : "/teacher")}
                title={`Quay lại Giao diện ${user.role === "admin" ? "Quản trị viên" : "Giảng viên"}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white transition-colors cursor-pointer outline-none shrink-0"
              >
                <ShieldCheck className="h-5 w-5 text-slate-700 dark:text-white" />
              </button>
            )}

            {/* ── Cart Icon (Only when logged in) ── */}
            {user && (
              <button
                id="cart-nav-button"
                onClick={() => setIsCartOpen(true)}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors outline-none cursor-pointer"
                aria-label="Giỏ hàng"
                title="Giỏ hàng học tập"
              >
                <ShoppingCart className="h-5 w-5 text-slate-700 dark:text-white" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#0056D2] text-white text-[10px] font-extrabold border border-white dark:border-slate-900 shadow-2xs">
                    {cartCount > 9 ? "9+" : cartCount}
                  </span>
                )}
              </button>
            )}

            {/* ── Chat Icon (Only when logged in) ── */}
            {user && (
              <button
                id="chat-nav-button"
                onClick={() => navigate("/student/chat")}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors outline-none cursor-pointer"
                aria-label="Trò chuyện"
                title="Trò chuyện với Giảng viên"
              >
                <MessageSquare className="h-5 w-5 text-slate-700 dark:text-white" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-extrabold border border-white dark:border-slate-900 shadow-2xs">
                    {unreadChatCount > 9 ? "9+" : unreadChatCount}
                  </span>
                )}
              </button>
            )}

            {/* ── Profile Dropdown or Guest Login / Register ── */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    id="profile-menu"
                    className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0056D2]/30"
                  >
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
                    <div className="hidden lg:block text-left">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white leading-tight">{user.name}</p>
                      <p className="text-[11px] font-medium text-slate-400 dark:text-blue-200/80">
                        {user.role === "teacher" ? "Giảng viên" : user.role === "admin" ? "Quản trị viên" : "Sinh viên"}
                      </p>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 dark:text-blue-200/80 hidden sm:block" />
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-64 rounded-2xl p-0 shadow-xl border border-slate-200/90 bg-white overflow-hidden"
                >
                  <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11 border-2 border-white shadow-sm ring-1 ring-slate-200/80 shrink-0 overflow-hidden">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                              const fb = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                              if (fb) fb.style.display = "flex";
                            }}
                          />
                        ) : null}
                        <AvatarFallback className={`bg-blue-50 text-[#0056D2] text-sm font-bold ${user.avatar ? "hidden" : "flex"}`}>
                          {getInitials(user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate leading-snug">{user.name}</p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                        <div className="mt-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-[#0056D2] text-[10px] font-semibold border border-blue-100">
                            {user.role === "teacher" ? "Giảng viên" : user.role === "admin" ? "Quản trị viên" : "Sinh viên"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    {(user.role === "teacher" || user.role === "admin") && (
                      <DropdownMenuItem
                        onClick={() => navigate(user.role === "admin" ? "/admin" : "/teacher")}
                        className="flex items-center gap-3 px-3 py-2 text-xs font-bold text-[#0056D2] cursor-pointer hover:bg-blue-50 focus:bg-blue-50 rounded-xl transition-colors mb-1 border border-blue-100/60 bg-blue-50/30"
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0056D2] text-white">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        </div>
                        <span>Quay lại Giao diện {user.role === "admin" ? "Quản trị viên" : "Giảng viên"}</span>
                      </DropdownMenuItem>
                    )}

                    {profileMenuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <DropdownMenuItem
                          key={item.href}
                          onClick={() => handleProfileMenuItemClick(item.href)}
                          className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 focus:bg-slate-50 rounded-xl transition-colors"
                        >
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                          </div>
                          <span className="flex-1">{item.label}</span>
                          {(item as any).badge !== undefined && (item as any).badge > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#0056D2] text-white text-[10px] font-extrabold shadow-2xs">
                              {(item as any).badge}
                            </span>
                          )}
                        </DropdownMenuItem>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-100 p-1.5">
                    <DropdownMenuItem
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-rose-600 cursor-pointer hover:bg-rose-50 focus:bg-rose-50 rounded-xl transition-colors"
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <LogOut className="h-3.5 w-3.5 shrink-0" />
                      </div>
                      Đăng xuất
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-xs sm:text-sm font-extrabold text-slate-700 hover:text-[#0056D2] px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="text-xs sm:text-sm font-extrabold text-white bg-[#0056D2] hover:bg-[#0043a8] px-3.5 py-1.5 rounded-xl shadow-xs transition-colors"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <OnboardingSurveyModal
        isOpen={isSurveyModalOpen}
        onClose={() => setIsSurveyModalOpen(false)}
      />

      <DailyCheckInModal
        isOpen={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
      />

      <StudentCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
      />
    </>
  );
}
