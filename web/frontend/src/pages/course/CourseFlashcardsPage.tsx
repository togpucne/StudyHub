import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useOutletContext, useLocation } from "react-router-dom";
import {
  Layers,
  Search,
  Plus,
  Star,
  Link2,
  Check,
  Loader2,
  X
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { CourseDetail } from "@/types";
import { flashcardService, FlashcardSetData } from "@/services/flashcard/flashcard.service";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CourseFlashcardsPage() {
  const { course } = useOutletContext<{ course: CourseDetail }>();
  const { user } = useAuth();
  const location = useLocation();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const isTeacher = user?.role === "teacher" || location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";

  const [sets, setSets] = useState<FlashcardSetData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);
  const [teacherOwnSets, setTeacherOwnSets] = useState<FlashcardSetData[]>([]);
  const [attachingId, setAttachingId] = useState<string | null>(null);
  const [starredSetIds, setStarredSetIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("studyhub_starred_flashcard_ids");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const toggleStar = (e: React.MouseEvent, setId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setStarredSetIds((prev) => {
      const next = prev.includes(setId) ? prev.filter((id) => id !== setId) : [...prev, setId];
      localStorage.setItem("studyhub_starred_flashcard_ids", JSON.stringify(next));
      return next;
    });
  };

  const loadCourseFlashcards = useCallback(async () => {
    setLoading(true);
    try {
      const allSets = await flashcardService.getSets({ include_teacher: true, course_id: course.id });
      
      const attachedSetIds = new Set<string>();
      const attachedSetTitles = new Set<string>();

      if (Array.isArray(course.chapters)) {
        course.chapters.forEach((ch: any) => {
          if (Array.isArray(ch.lectures)) {
            ch.lectures.forEach((lec: any) => {
              if (lec.flashcardId) attachedSetIds.add(String(lec.flashcardId));
              if (lec.flashcardTitle) attachedSetTitles.add(String(lec.flashcardTitle).trim().toLowerCase());
            });
          }
          if (Array.isArray(ch.items)) {
            ch.items.forEach((item: any) => {
              if (item.flashcardId) attachedSetIds.add(String(item.flashcardId));
              if (item.flashcardTitle) attachedSetTitles.add(String(item.flashcardTitle).trim().toLowerCase());
            });
          }
        });
      }

      if (Array.isArray(course.posts)) {
        course.posts.forEach((p: any) => {
          if (p.flashcardId) attachedSetIds.add(String(p.flashcardId));
          if (p.flashcardTitle) attachedSetTitles.add(String(p.flashcardTitle).trim().toLowerCase());
        });
      }

      if (Array.isArray((course as any).lectures)) {
        (course as any).lectures.forEach((l: any) => {
          if (l.flashcardId) attachedSetIds.add(String(l.flashcardId));
          if (l.flashcardTitle) attachedSetTitles.add(String(l.flashcardTitle).trim().toLowerCase());
        });
      }

      const courseTeacherSets = allSets.filter((s) => {
        const sId = String(s._id || s.id || "");
        const sTitle = (s.title || "").trim().toLowerCase();

        const isAttached =
          attachedSetIds.has(sId) ||
          attachedSetTitles.has(sTitle) ||
          s.course_id === course.id ||
          (s.course_id as any)?._id === course.id ||
          (Array.isArray((s as any).course_ids) && (s as any).course_ids.includes(course.id));

        return isAttached;
      });

      setSets(courseTeacherSets);
    } catch (e) {
      console.warn("Lỗi tải bộ thẻ flashcard cho khóa học:", e);
    } finally {
      setLoading(false);
    }
  }, [course.id, course.chapters, course.posts, course.instructor, (course as any).instructorId, (course as any).lectures, user?.name, user?.id]);

  useEffect(() => {
    loadCourseFlashcards();
  }, [loadCourseFlashcards]);

  const openAttachModal = async () => {
    setIsAttachModalOpen(true);
    try {
      const own = await flashcardService.getSets({ my_only: true });
      setTeacherOwnSets(own);
    } catch {
      // ignore
    }
  };

  const handleToggleAttach = async (setId: string, isCurrentlyAttached: boolean) => {
    setAttachingId(setId);
    try {
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      const token = localStorage.getItem("studyhub_token");
      const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      if (isCurrentlyAttached) {
        await fetch(`${API_URL}/student/flashcards/${setId}/attach-course`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ course_id: course.id, action: "detach" }),
        }).catch(() => {});
        toast.success("Đã gỡ bộ thẻ khỏi khóa học này");
      } else {
        await flashcardService.attachFlashcardToCourse(setId, course.id);
        toast.success("Đã gắn bộ thẻ vào khóa học thành công!");
      }

      const own = await flashcardService.getSets({ my_only: true });
      setTeacherOwnSets(own);
      await loadCourseFlashcards();
    } catch {
      toast.error("Thao tác thất bại!");
    } finally {
      setAttachingId(null);
    }
  };

  const filteredSets = sets.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.title.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
    );
  });

  const totalTerms = sets.reduce((acc, s) => acc + (s.total_cards || (s.cards ? s.cards.length : 0)), 0);

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Thẻ ghi khóa học</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Danh sách bộ thẻ học tập, thuật ngữ & định nghĩa dành riêng cho khóa học: {course.title}
          </p>
        </div>

        {isTeacher ? (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              onClick={openAttachModal}
              variant="outline"
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-extrabold text-xs h-9.5 px-3.5 cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Link2 className="h-4 w-4 text-[#0056D2]" />
              Gắn bộ thẻ có sẵn
            </Button>
            <Link to={`${basePath}/flashcards/create`}>
              <Button className="rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs h-9.5 px-4 shadow-2xs cursor-pointer flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                Tạo bộ thẻ mới
              </Button>
            </Link>
          </div>
        ) : (
          <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-lg border border-blue-100">
            {sets.length} bộ thẻ
          </span>
        )}
      </div>

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TỔNG BỘ THẺ GHI</span>
          <p className="text-lg font-black text-slate-900">{sets.length} bộ thẻ</p>
          <span className="text-[11px] text-slate-500 font-medium">Đã gắn vào khóa học</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TỔNG THUẬT NGỮ</span>
          <p className="text-lg font-black text-[#0056D2]">{totalTerms} định nghĩa</p>
          <span className="text-[11px] text-slate-500 font-medium">Sẵn sàng học tập & ghi nhớ</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">CHẾ ĐỘ ÔN BÀI</span>
          <p className="text-lg font-black text-emerald-600">Lật thẻ & Ghi nhớ</p>
          <span className="text-[11px] text-slate-500 font-medium">Tự động xáo trộn thuật ngữ</span>
        </div>
      </div>

      {/* ── Search Bar ── */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Tìm kiếm bộ thẻ trong khóa học này..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-10 rounded-[7px] border border-slate-200 bg-white pl-9 pr-4 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2] focus:border-[#0056D2] shadow-2xs transition-all"
        />
      </div>

      {/* ── Flashcards List Grid ── */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs font-bold animate-pulse">
          Đang tải danh sách thẻ ghi khóa học...
        </div>
      ) : filteredSets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-[7px] p-10 text-center space-y-3 shadow-2xs">
          <div className="h-12 w-12 rounded-[7px] bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto border border-blue-100">
            <Layers className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-800">
            Giảng viên chưa đính kèm bộ thẻ ghi nào cho khóa học này
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
            {isTeacher
              ? "Hãy chọn bộ thẻ trong phần Đính kèm thẻ ghi của bài giảng hoặc tạo bộ thẻ mới để sinh viên ôn luyện."
              : "Bộ thẻ ghi nhớ của giảng viên sẽ xuất hiện tại đây khi bài học được cập nhật."
            }
          </p>
          {isTeacher && (
            <Link to={`${basePath}/flashcards/create`}>
              <Button className="mt-2 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs h-9 px-4 cursor-pointer shadow-2xs">
                + Tạo bộ thẻ mới
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSets.map((set) => {
            const setId = set._id || set.id || "";
            const isStarred = starredSetIds.includes(setId);
            const cardCount = set.total_cards || (set.cards ? set.cards.length : 0);

            return (
              <Card
                key={setId}
                className="group relative bg-white border border-slate-200 hover:border-[#0056D2]/50 rounded-[7px] p-5 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0056D2] bg-blue-50 px-2.5 py-1 rounded-[7px] border border-blue-100">
                      {cardCount} thuật ngữ
                    </span>

                    <button
                      type="button"
                      onClick={(e) => toggleStar(e, setId)}
                      className={cn(
                        "p-1.5 rounded-full transition-colors cursor-pointer",
                        isStarred
                          ? "text-amber-500 bg-amber-50 hover:bg-amber-100"
                          : "text-slate-300 hover:text-amber-400 hover:bg-slate-50"
                      )}
                      title={isStarred ? "Bỏ gắn dấu sao" : "Gắn dấu sao bộ thẻ này"}
                    >
                      <Star className={cn("h-4 w-4", isStarred && "fill-amber-400")} />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-2">
                      {set.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium line-clamp-2 mt-1">
                      {set.description || "Bộ thẻ ghi nhớ thuật ngữ và định nghĩa học tập."}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={set.owner_id?.avatar && !set.owner_id.avatar.includes("dicebear") ? set.owner_id.avatar : "/account_first.svg"}
                      alt="Owner"
                      className="h-6 w-6 rounded-full border border-slate-200 object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/account_first.svg";
                      }}
                    />
                    <span className="text-[11px] font-bold text-slate-700 truncate max-w-[100px]">
                      {set.owner_id?.full_name || "Giảng viên"}
                    </span>
                  </div>

                  <Link to={`${basePath}/courses/${course.id}/flashcards/${setId}`}>
                    <Button
                      className="rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs h-8.5 px-4 shadow-2xs transition-colors cursor-pointer"
                    >
                      Học thẻ
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Attach Flashcards Modal for Teachers (Many-to-Many course linking) */}
      {isAttachModalOpen &&
        createPortal(
          <div
            onClick={() => setIsAttachModalOpen(false)}
            className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-xl bg-blue-50 text-[#0056D2] flex items-center justify-center border border-blue-100">
                    <Link2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Gắn bộ thẻ ghi vào khóa học
                    </h3>
                    <p className="text-[11px] text-slate-500 font-medium">
                      1 Bộ thẻ có thể thuộc 1 hoặc nhiều khóa học (giữ nguyên ID)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
                {teacherOwnSets.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    Bạn chưa có bộ thẻ ghi nào. Hãy chọn "Tạo bộ thẻ mới".
                  </p>
                ) : (
                  teacherOwnSets.map((s) => {
                    const sId = String(s._id || s.id || "");
                    const isAttached =
                      s.course_id === course.id ||
                      (Array.isArray((s as any).course_ids) && (s as any).course_ids.includes(course.id)) ||
                      sets.some((cs) => String(cs._id || cs.id || "") === sId);
                    const isBusy = attachingId === sId;

                    return (
                      <div
                        key={sId}
                        className={cn(
                          "flex items-center justify-between p-3.5 rounded-2xl border transition-all",
                          isAttached
                            ? "bg-blue-50/60 border-blue-200 text-slate-900"
                            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                        )}
                      >
                        <div className="min-w-0 pr-3">
                          <h4 className="text-xs font-bold truncate">{s.title}</h4>
                          <p className="text-[11px] text-slate-500 font-medium line-clamp-1">
                            {s.total_cards || 0} thuật ngữ • {s.description || "Bộ thẻ cá nhân"}
                          </p>
                        </div>

                        <Button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleAttach(sId, isAttached)}
                          variant={isAttached ? "default" : "outline"}
                          className={cn(
                            "rounded-xl text-xs font-bold h-8 px-3 shrink-0 cursor-pointer transition-all",
                            isAttached
                              ? "bg-[#0056D2] hover:bg-rose-600 text-white border-transparent"
                              : "border-slate-200 text-slate-700 hover:bg-slate-100"
                          )}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isAttached ? (
                            <>
                              <Check className="h-3.5 w-3.5 mr-1" /> Đã gắn
                            </>
                          ) : (
                            "+ Gắn vào khóa"
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <Button
                  onClick={() => setIsAttachModalOpen(false)}
                  className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 px-5 cursor-pointer"
                >
                  Xác nhận & Đóng
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
