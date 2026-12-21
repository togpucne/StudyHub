import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Trash2,
  Eye,
  Star,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  X,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { flashcardService, FlashcardSetData, Flashcard } from "@/services/flashcard/flashcard.service";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

// Global in-memory cache for instant tab switching
let flashcardsMemoryCache: FlashcardSetData[] | null = null;

export default function FlashcardsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const isTeacher = user?.role === "teacher" || location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";

  // Real-time permission enforcement
  const { canAccess, canAdd, canDelete } = usePermission(isTeacher ? "t_flashcards" : "s_flashcards");

  // Main Tab Navigation: "home" (Trang chủ) | "library" (Thư viện của bạn) | "starred" (Đã gắn dấu sao)
  const [activeTab, setActiveTab] = useState<"home" | "library" | "starred">(isTeacher ? "library" : "home");

  const [sets, setSets] = useState<FlashcardSetData[]>(() => flashcardsMemoryCache || []);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(() => flashcardsMemoryCache === null);

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  // Preview Modal state
  const [previewSet, setPreviewSet] = useState<FlashcardSetData | null>(null);
  const [previewCards, setPreviewCards] = useState<Flashcard[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Delete Set Confirmation Modal state
  const [deletingSet, setDeletingSet] = useState<FlashcardSetData | null>(null);
  const [isDeletingSet, setIsDeletingSet] = useState(false);

  // Favorites (Starred) state - scoped per user account
  const userId = user?.id || (user as any)?._id || user?.email || "guest";
  const storageKey = `studyhub_starred_flashcards_${userId}`;

  const [starredSetIds, setStarredSetIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Re-sync when logged in user changes
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      setStarredSetIds(stored ? JSON.parse(stored) : []);
    } catch {
      setStarredSetIds([]);
    }
  }, [storageKey]);

  useEffect(() => {
    fetchSets();
  }, [searchTerm, activeTab, isTeacher, starredSetIds]);

  const fetchSets = async () => {
    const isSilent = flashcardsMemoryCache !== null;
    if (!isSilent) setIsLoading(true);
    try {
      let data = await flashcardService.getSets({
        search: searchTerm || undefined,
        my_only: isTeacher || activeTab === "library" ? true : undefined,
      });

      flashcardsMemoryCache = data;

      // Auto-clean stale or deleted set IDs from localStorage & state
      if (!searchTerm && data.length > 0) {
        const validIdsSet = new Set(data.map((s) => s.id || s._id || ""));
        setStarredSetIds((prev) => {
          const cleaned = prev.filter((id) => validIdsSet.has(id));
          if (cleaned.length !== prev.length) {
            try {
              localStorage.setItem(storageKey, JSON.stringify(cleaned));
            } catch { }
            return cleaned;
          }
          return prev;
        });
      }

      if (activeTab === "starred") {
        data = data.filter((s) => {
          const id = s.id || s._id || "";
          return starredSetIds.includes(id);
        });
      } else if (activeTab === "home") {
        data = data.filter((s) => {
          const id = s.id || s._id || "";
          return !starredSetIds.includes(id);
        });
      }

      setSets(data);
    } catch (err: any) {
      console.error("Failed to load flashcard sets:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenPreview = async (set: FlashcardSetData, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const details = await flashcardService.getSetById(set.id || set._id || "");
      setPreviewSet(details.set);
      setPreviewCards(details.cards || []);
      setCurrentCardIndex(0);
      setIsFlipped(false);
    } catch {
      toast.error("Không thể xem trước bộ thẻ.");
    }
  };

  const handleDeleteSet = (set: FlashcardSetData, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingSet(set);
  };

  const handleConfirmDeleteSet = async () => {
    if (!deletingSet) return;
    const setId = deletingSet.id || deletingSet._id;
    if (!setId) return;

    try {
      setIsDeletingSet(true);
      await flashcardService.deleteSet(setId);
      setSets((prev) => prev.filter((s) => s.id !== setId && s._id !== setId));
      if (flashcardsMemoryCache) {
        flashcardsMemoryCache = flashcardsMemoryCache.filter((s) => s.id !== setId && s._id !== setId);
      }
      setStarredSetIds((prev) => {
        const next = prev.filter((id) => id !== setId);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch { }
        return next;
      });
      toast.success(`Đã xóa bộ thẻ "${deletingSet.title}" thành công!`);
      setDeletingSet(null);
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa bộ thẻ.");
    } finally {
      setIsDeletingSet(false);
    }
  };

  const toggleStar = (setId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setStarredSetIds((prev) => {
      const isStarred = prev.includes(setId);
      let updated: string[];
      if (isStarred) {
        updated = prev.filter((id) => id !== setId);
        toast.info("Đã bỏ gắn dấu sao bộ thẻ");
      } else {
        updated = [...prev, setId];
        toast.success("Đã gắn dấu sao bộ thẻ (đã lưu vào danh sách yêu thích)");
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch { }
      return updated;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner - Standard StudyHub Format */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            Thẻ ghi
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Học mọi lúc, ghi nhớ hiệu quả và lưu trữ trực tiếp vào Cơ sở dữ liệu StudyHub
          </p>
        </div>

        {canAdd && (
          <Link to={`${basePath}/flashcards/create`}>
            <Button className="rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold text-xs h-10 px-5 shadow-xs cursor-pointer">
              + Tạo bộ thẻ mới
            </Button>
          </Link>
        )}
      </div>

      {/* Main Tab Bar & Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/60 pb-3">
          <div className="flex items-center gap-2">
            {!isTeacher && (
              <button
                onClick={() => setActiveTab("home")}
                className={cn(
                  "px-4 py-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer",
                  activeTab === "home"
                    ? "bg-[#0056D2] text-white shadow-2xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                )}
              >
                Trang chủ
              </button>
            )}

            <button
              onClick={() => setActiveTab("library")}
              className={cn(
                "px-4 py-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer",
                activeTab === "library"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              )}
            >
              Thư viện của bạn
            </button>

            <button
              onClick={() => setActiveTab("starred")}
              className={cn(
                "px-4 py-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === "starred"
                  ? "bg-[#0056D2] text-white shadow-2xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>Đã gắn dấu sao</span>
              <span className="text-[11px] font-extrabold opacity-80">({starredSetIds.length})</span>
            </button>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm kiếm bộ thẻ (ví dụ: Học lịch sử, Cấu trúc dữ liệu, SQL...)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-[7px] border border-slate-200 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] transition-all"
          />
        </div>
      </div>

      {/* Grid List Title Banner */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            {activeTab === "library"
              ? "Bộ thẻ bạn đã tạo"
              : activeTab === "starred"
                ? "Bộ thẻ đã gắn dấu sao"
                : "Tất cả bộ thẻ học tập"}
          </h2>
          <span className="px-2 py-0.5 rounded-[7px] bg-slate-100 text-slate-600 text-[11px] font-bold">
            {sets.length} bộ thẻ
          </span>
        </div>
      </div>

      {/* FLASHCARDS GRID */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-48 rounded-[7px] bg-slate-100 animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : sets.length === 0 ? (
        <div className="border border-slate-200/80 rounded-[7px] bg-slate-50/50 py-16 text-center text-xs font-semibold text-slate-500">
          {searchTerm
            ? `Không tìm thấy bộ thẻ nào phù hợp với từ khóa "${searchTerm}".`
            : activeTab === "starred"
              ? "Không tìm thấy bộ thẻ nào được gắn dấu sao."
              : "Không tìm thấy bộ thẻ nào. Bấm nút Tạo bộ thẻ mới để bắt đầu!"}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {sets.map((set) => {
            const setId = set.id || set._id || "";
            const isStarred = starredSetIds.includes(setId);

            return (
              <motion.div
                key={setId}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.15 }}
                onClick={() => navigate(`${basePath}/flashcards/${setId}`)}
                className="group relative flex flex-col justify-between rounded-[7px] border border-slate-200/90 bg-white p-6 min-h-[210px] hover:border-[#0056D2] hover:shadow-md transition-all cursor-pointer shadow-2xs"
              >
                <div>
                  {/* Top Bar: Term badge & Star button */}
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="px-3 py-1 rounded-[7px] bg-slate-100 group-hover:bg-blue-50 group-hover:text-[#0056D2] text-slate-700 text-xs font-extrabold transition-colors">
                      {set.total_cards || set.cards?.length || 0} thuật ngữ
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => toggleStar(setId, e)}
                        title={isStarred ? "Bỏ dấu sao" : "Gắn dấu sao"}
                        className={`p-1.5 rounded-full transition-colors ${isStarred ? "text-amber-500 fill-amber-500" : "text-slate-300 hover:text-amber-500"
                          }`}
                      >
                        <Star className="h-4.5 w-4.5" />
                      </button>
                      {canDelete && (
                        <button
                          onClick={(e) => handleDeleteSet(set, e)}
                          title="Xóa bộ thẻ"
                          className="p-1.5 rounded-full text-slate-300 hover:text-rose-600 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="font-extrabold text-base sm:text-lg text-slate-900 group-hover:text-[#0056D2] transition-colors leading-snug line-clamp-2">
                    {set.title}
                  </h3>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-slate-500 font-medium mt-2 line-clamp-2 leading-relaxed">
                    {set.description || "Bộ thẻ học tập ôn luyện thuật ngữ và lý thuyết."}
                  </p>
                </div>

                {/* Bottom Creator Info & Preview Button */}
                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={
                        set.owner_id?.avatar && !set.owner_id.avatar.includes("dicebear")
                          ? set.owner_id.avatar
                          : "/account_first.svg"
                      }
                      alt={set.owner_id?.full_name || (set.owner_id as any)?.name || "Học viên"}
                      className="h-6 w-6 rounded-full border border-slate-200 shrink-0 bg-slate-100 object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/account_first.svg";
                      }}
                    />
                    <span className="text-xs font-bold text-slate-700 truncate">
                      {set.owner_id?.full_name || (set.owner_id as any)?.name || "Học viên"}
                    </span>
                  </div>

                  <button
                    onClick={(e) => handleOpenPreview(set, e)}
                    className="px-3 py-1.5 rounded-[7px] bg-slate-100 group-hover:bg-[#0056D2] group-hover:text-white text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem trước</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* QUIZLET PREVIEW MODAL (PORTAL TO DOCUMENT.BODY) */}
      {createPortal(
        <AnimatePresence>
          {previewSet && (
            <motion.div
              key="preview-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewSet(null)}
              className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg bg-white rounded-[7px] border border-slate-200 shadow-2xl p-5 space-y-4 overflow-hidden text-slate-900"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 truncate max-w-sm">
                      {previewSet.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Xem trước {previewCards.length} thuật ngữ trong bộ thẻ
                    </p>
                  </div>
                  <button
                    onClick={() => setPreviewSet(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-800 rounded-full hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Flipper Card Container */}
                {previewCards.length > 0 ? (
                  <div className="space-y-3">
                    <div
                      onClick={() => setIsFlipped(!isFlipped)}
                      className="h-48 rounded-[7px] border-2 border-dashed border-[#0056D2]/40 bg-blue-50/40 p-5 flex flex-col items-center justify-center text-center cursor-pointer hover:border-[#0056D2] transition-all shadow-inner relative group"
                    >
                      <span className="absolute top-2.5 right-2.5 text-[10px] font-extrabold uppercase bg-white px-2 py-0.5 rounded-[7px] text-[#0056D2] border border-blue-200 flex items-center gap-1">
                        <RotateCw className="h-3 w-3" /> Click để lật thẻ
                      </span>

                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                        {isFlipped ? "MẶT SAU (ĐÁP ÁN)" : "MẶT TRƯỚC (CÂU HỎI)"}
                      </span>

                      <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-relaxed max-w-sm">
                        {isFlipped
                          ? previewCards[currentCardIndex]?.back
                          : previewCards[currentCardIndex]?.front}
                      </p>
                    </div>

                    {/* Navigation controls */}
                    <div className="flex items-center justify-between">
                      <button
                        disabled={currentCardIndex === 0}
                        onClick={() => {
                          setCurrentCardIndex((i) => Math.max(0, i - 1));
                          setIsFlipped(false);
                        }}
                        className="p-1.5 rounded-[7px] border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-slate-700 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>

                      <span className="text-xs font-extrabold text-slate-600">
                        {currentCardIndex + 1} / {previewCards.length}
                      </span>

                      <button
                        disabled={currentCardIndex === previewCards.length - 1}
                        onClick={() => {
                          setCurrentCardIndex((i) => Math.min(previewCards.length - 1, i + 1));
                          setIsFlipped(false);
                        }}
                        className="p-1.5 rounded-[7px] border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-slate-700 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-xs text-slate-500 p-4">Chưa có thẻ ghi nhớ nào trong bộ thẻ này.</p>
                )}

                {/* Modal Footer */}
                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <Button
                    variant="outline"
                    onClick={() => setPreviewSet(null)}
                    className="rounded-[7px] text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </Button>
                  <Button
                    onClick={() => {
                      const id = previewSet.id || previewSet._id;
                      setPreviewSet(null);
                      navigate(`${basePath}/flashcards/${id}`);
                    }}
                    className="rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Bắt đầu học
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* DELETE FLASHCARD SET CONFIRMATION MODAL */}
      {deletingSet &&
        createPortal(
          <div
            onClick={() => setDeletingSet(null)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 cursor-default text-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Xác nhận xóa bộ thẻ ghi nhớ</h3>
                <button
                  type="button"
                  onClick={() => setDeletingSet(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa bộ thẻ <strong className="text-slate-900 font-bold">"{deletingSet.title}"</strong>? Thao tác này sẽ loại bỏ bộ thẻ khỏi hệ thống và không thể hoàn tác.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingSet(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={isDeletingSet}
                  onClick={handleConfirmDeleteSet}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingSet ? "Đang xóa..." : "Xác nhận xóa"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
