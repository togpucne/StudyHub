import { useState, useEffect } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Edit,
  Volume2,
  Star,
  Share2,
  Layers,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { flashcardService, FlashcardSetData, Flashcard } from "@/services/flashcard/flashcard.service";
import { toast } from "sonner";

export default function FlashcardDetailPage() {
  const { courseId, id } = useParams<{ courseId?: string; id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";
  const backUrl = courseId ? `${basePath}/courses/${courseId}/flashcards` : `${basePath}/flashcards`;

  const [setInfo, setSetInfo] = useState<FlashcardSetData | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Study states
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<number[]>([]);
  const [weakIds, setWeakIds] = useState<number[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [onlyWeakMode, setOnlyWeakMode] = useState(false);
  const [activeStudyTab, setActiveStudyTab] = useState<"flashcards" | "learn" | "test">("flashcards");

  // Starred cards map
  const [starredCards, setStarredCards] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (id) {
      fetchSetDetails();
    }
  }, [id]);

  const fetchSetDetails = async () => {
    setIsLoading(true);
    try {
      const data = await flashcardService.getSetById(id!);
      setSetInfo(data.set);
      setCards(data.cards || []);
      setCurrentIndex(0);
      setIsFlipped(false);
      setKnownIds([]);
      setWeakIds([]);
      setIsFinished(false);
      setOnlyWeakMode(false);
    } catch (err: any) {
      toast.error(err.message || "Không thể tải thông tin chi tiết bộ thẻ");
      navigate(backUrl);
    } finally {
      setIsLoading(false);
    }
  };

  // Keyboard navigation (Space to flip, Left/Right arrows)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      if (isLoading || !setInfo) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        if (currentIndex > 0) {
          setIsFlipped(false);
          setTimeout(() => {
            setCurrentIndex((prev) => prev - 1);
          }, 100);
        }
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        const activeCardsLength = onlyWeakMode
          ? cards.filter((_, idx) => weakIds.includes(idx)).length
          : cards.length;
        if (currentIndex < activeCardsLength - 1) {
          setIsFlipped(false);
          setTimeout(() => {
            setCurrentIndex((prev) => prev + 1);
          }, 100);
        } else {
          setIsFinished(true);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [currentIndex, isLoading, setInfo, cards, weakIds, onlyWeakMode]);

  // Text to speech (Web Speech API)
  const speakText = (text: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = /[a-zA-Z]/.test(text) ? "en-US" : "vi-VN";
      window.speechSynthesis.speak(utterance);
    } else {
      toast.info("Trình duyệt không hỗ trợ phát âm thanh");
    }
  };

  const toggleStarCard = (index: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setStarredCards((prev) => {
      const isStarred = !prev[index];
      toast.success(isStarred ? "Đã gắn dấu sao thuật ngữ này" : "Đã bỏ dấu sao");
      return { ...prev, [index]: isStarred };
    });
  };

  if (isLoading || !setInfo) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0056D2] border-t-transparent mx-auto" />
          <p className="text-slate-500 text-sm font-semibold">Đang tải bộ thẻ học tập...</p>
        </div>
      </div>
    );
  }

  const activeCards = onlyWeakMode
    ? cards.filter((_, idx) => weakIds.includes(idx))
    : cards;

  const currentCard = activeCards[currentIndex];

  const handleNext = () => {
    if (currentIndex < activeCards.length - 1) {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev + 1);
      }, 100);
    } else {
      setIsFinished(true);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev - 1);
      }, 100);
    }
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  const markKnown = (e: React.MouseEvent) => {
    e.stopPropagation();
    const originalCardIdx = cards.indexOf(currentCard);
    if (!knownIds.includes(originalCardIdx)) {
      setKnownIds((prev) => [...prev, originalCardIdx]);
    }
    setWeakIds((prev) => prev.filter((val) => val !== originalCardIdx));
    handleNext();
  };

  const markWeak = (e: React.MouseEvent) => {
    e.stopPropagation();
    const originalCardIdx = cards.indexOf(currentCard);
    if (!weakIds.includes(originalCardIdx)) {
      setWeakIds((prev) => [...prev, originalCardIdx]);
    }
    setKnownIds((prev) => prev.filter((val) => val !== originalCardIdx));
    handleNext();
  };

  const restartSession = (onlyWeak = false) => {
    setOnlyWeakMode(onlyWeak);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsFinished(false);
    if (!onlyWeak) {
      setKnownIds([]);
      setWeakIds([]);
    }
  };

  const isOwner = setInfo.owner_id?._id === user?.id || setInfo.owner_id?.full_name === "Nguyễn Văn A";

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header Info Bar (Single Clean Horizontal Row) */}
      <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-[7px] px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Link to={backUrl} className="shrink-0">
            <button
              className="px-3 py-1.5 rounded-[7px] text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors border border-slate-200 cursor-pointer flex items-center gap-1 font-bold text-xs shadow-2xs"
              title="Quay lại danh sách bộ thẻ"
            >
              <ChevronLeft className="h-4 w-4 text-slate-500" />
              <span>Quay lại</span>
            </button>
          </Link>

          <div className="h-4 w-[1px] bg-slate-200 shrink-0" />

          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
            {setInfo.title}
          </h1>

          <span className="bg-blue-50 text-[#0056D2] px-2.5 py-0.5 rounded-[7px] border border-blue-100 uppercase tracking-wider text-[10px] font-extrabold shrink-0">
            {setInfo.subject || "Luyện tập"}
          </span>

          <span className="text-xs font-semibold text-slate-500 shrink-0 hidden sm:inline-block">
            • {cards.length} thuật ngữ
          </span>
        </div>

        {isOwner && (
          <Link to={`${basePath}/flashcards/edit/${setInfo._id || setInfo.id}`} className="shrink-0">
            <Button variant="outline" className="rounded-[7px] text-xs font-bold gap-1.5 border-slate-200 cursor-pointer h-8 px-3">
              <Edit className="h-3.5 w-3.5 text-[#0056D2]" /> Chỉnh sửa
            </Button>
          </Link>
        )}
      </div>

      {/* Quizlet Mode Switcher Tabs: Thẻ ghi nhớ | Học | Kiểm tra */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2">
        <button
          onClick={() => setActiveStudyTab("flashcards")}
          className={`px-4 py-2 rounded-[7px] text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all cursor-pointer ${activeStudyTab === "flashcards"
            ? "bg-[#0056D2] text-white shadow-2xs border border-[#0056D2]"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200"
            }`}
        >
          Thẻ ghi
        </button>


      </div>

      {/* QUIZLET FLIPPER CARD STUDY CONTAINER */}
      {!isFinished && currentCard ? (
        <div className="space-y-4 max-w-3xl mx-auto">
          {/* Card Container - Solid Border 7px */}
          <div
            onClick={handleFlip}
            className="h-80 sm:h-96 rounded-[7px] border border-slate-200 bg-white p-8 flex flex-col justify-between cursor-pointer hover:border-[#0056D2] hover:shadow-md transition-all duration-200 shadow-2xs relative group select-none"
          >
            {/* Top Toolbar inside Flipper Card */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {isFlipped ? "MẶT SAU" : "MẶT TRƯỚC"}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => speakText(isFlipped ? currentCard.back : currentCard.front, e)}
                  title="Phát âm thanh"
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-[#0056D2] transition-colors"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
                <button
                  onClick={(e) => toggleStarCard(currentIndex, e)}
                  title="Gắn dấu sao thuật ngữ này"
                  className={`p-2 rounded-full transition-colors ${starredCards[currentIndex] ? "text-amber-500 fill-amber-500" : "text-slate-300 hover:text-amber-500"
                    }`}
                >
                  <Star className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Main Question / Answer text */}
            <div className="text-center my-auto">
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-relaxed max-w-xl mx-auto">
                {isFlipped ? currentCard.back : currentCard.front}
              </p>
            </div>

            {/* Bottom Hint */}

          </div>

          {/* Navigation Controls Bar (Quizlet style) */}
          <div className="flex items-center justify-between px-2">
            <Button
              onClick={markWeak}
              variant="outline"
              className="rounded-[7px] border-rose-300 bg-rose-50/80 hover:bg-rose-100 text-rose-700 font-extrabold gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <ThumbsDown className="h-4 w-4 text-rose-600" /> Chưa thuộc
            </Button>

            <div className="flex items-center gap-3">
              <button
                disabled={currentIndex === 0}
                onClick={handlePrev}
                className="p-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-800 shadow-2xs font-bold transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="text-xs font-extrabold text-slate-700">
                {currentIndex + 1} / {activeCards.length}
              </span>

              <button
                disabled={currentIndex === activeCards.length - 1}
                onClick={handleNext}
                className="p-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-800 shadow-2xs font-bold transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Button
              onClick={markKnown}
              className="rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold gap-1.5 shadow-2xs transition-colors cursor-pointer border border-emerald-500"
            >
              <ThumbsUp className="h-4 w-4" /> Đã thuộc
            </Button>
          </div>
        </div>
      ) : (
        /* FINISHED SCREEN UI */
        <Card className="rounded-3xl border shadow-lg overflow-hidden bg-card text-center p-8 md:p-12 space-y-6">
          <div className="h-20 w-20 bg-emerald-50 text-emerald-500 flex items-center justify-center rounded-3xl mx-auto shadow-inner">
            <CheckCircle className="h-10 w-10" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">Học phần hoàn thành!</h2>
            <p className="text-muted-foreground text-sm text-balance max-w-md mx-auto">
              Chu kỳ ôn tập của bạn đã hoàn tất. Dưới đây là kết quả thống kê quá trình ghi nhớ từ vựng.
            </p>
          </div>

          {/* Stats details inside finished pane */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl mx-auto text-center pt-2">
            <div className="bg-muted/30 border p-4 rounded-2xl flex flex-col justify-center">
              <span className="text-2xl font-black text-slate-800">{cards.length}</span>
              <span className="text-[10px] text-muted-foreground font-extrabold uppercase">Tổng số thẻ</span>
            </div>
            <div className="bg-emerald-50/40 border border-emerald-100 p-4 rounded-2xl flex flex-col justify-center">
              <span className="text-2xl font-black text-emerald-600">{knownIds.length}</span>
              <span className="text-[10px] text-emerald-600/80 font-extrabold uppercase">Đã ghi nhớ</span>
            </div>
            <div className="bg-rose-50/40 border border-rose-100 p-4 rounded-2xl flex flex-col justify-center">
              <span className="text-2xl font-black text-rose-500">{weakIds.length}</span>
              <span className="text-[10px] text-rose-500 overlay font-extrabold uppercase">Cần ôn lại</span>
            </div>
            <div className="bg-blue-50/40 border border-blue-100 p-4 rounded-2xl flex flex-col justify-center">
              <span className="text-2xl font-black text-[#0056D2]">
                {cards.length > 0 ? Math.round((knownIds.length / cards.length) * 100) : 0}%
              </span>
              <span className="text-[10px] text-[#0056D2]/80 font-extrabold uppercase">Tỉ lệ thuộc</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-6 border-t">
            <Button
              onClick={() => restartSession(false)}
              className="rounded-xl px-5 h-11 bg-slate-900 text-white hover:bg-slate-800 font-bold"
            >
              <RotateCcw className="h-4 w-4 mr-2" /> Học lại tất cả
            </Button>
            <Button
              onClick={() => restartSession(true)}
              disabled={weakIds.length === 0}
              variant="outline"
              className="rounded-xl px-5 h-11 border-dashed hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 font-semibold"
            >
              Ôn thẻ chưa thuộc ({weakIds.length})
            </Button>
          </div>
        </Card>
      )}

      {/* TERMS LIST SECTION (Quizlet Terms List matching Screenshot 5) */}
      <div className="pt-8 space-y-4 border-t border-slate-200/80">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
            Danh sách thuật ngữ trong bộ thẻ ({cards.length})
          </h3>
        </div>

        <div className="space-y-3">
          {cards.map((card, idx) => {
            const isStarred = starredCards[idx];
            return (
              <div
                key={idx}
                className="p-4 sm:p-5 rounded-[7px] border border-slate-200 bg-white hover:border-[#0056D2]/50 hover:shadow-sm transition-all flex items-center justify-between gap-4 group"
              >
                {/* Term Front & Back Side (Quizlet 2-column layout) */}
                <div className="grid sm:grid-cols-2 gap-4 flex-1 min-w-0">
                  <div className="border-r sm:border-slate-100 sm:pr-4">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      THUẬT NGỮ {idx + 1}
                    </span>
                    <p className="text-sm font-extrabold text-slate-900">{card.front}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      ĐỊNH NGHĨA
                    </span>
                    <p className="text-sm font-medium text-slate-700">{card.back}</p>
                  </div>
                </div>

                {/* Actions: Audio & Star */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => speakText(card.front)}
                    className="p-2 rounded-[7px] text-slate-400 hover:text-[#0056D2] hover:bg-blue-50 transition-colors"
                    title="Phát âm thuật ngữ"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>

                  <button
                    onClick={() => toggleStarCard(idx)}
                    className={`p-2 rounded-[7px] transition-colors ${isStarred ? "text-amber-500 fill-amber-500 bg-amber-50" : "text-slate-300 hover:text-amber-500 hover:bg-slate-50"
                      }`}
                    title="Gắn dấu sao"
                  >
                    <Star className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
