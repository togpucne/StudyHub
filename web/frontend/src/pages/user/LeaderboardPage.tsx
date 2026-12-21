import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Bell, Search, ChevronDown, ChevronUp, Trophy, CheckCircle2, X, Coins, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fieldService, FieldData } from "@/services/course/field.service";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { useAuth } from "@/context/AuthContext";
import { initChatSocket } from "@/services/chat/chat.service";
import { toast } from "sonner";

interface CandidateRow {
  0: string; // name
  1: number; // score
  2: number; // time (seconds)
  3?: number; // isMe flag
  4?: string; // avatar
  5?: string; // userId
  6?: string; // submitted_at
}

interface FieldItem {
  id: string;
  name: string;
  description?: string;
  n: number;
  rows: CandidateRow[];
}

// Global memory cache for instant switching between leaderboard fields and initial load
let leaderboardEventsCache: ExamEventData[] | null = null;
let leaderboardFieldsCache: FieldItem[] | null = null;
const leaderboardRankingsCache = new Map<string, any>();

// ── Robust Candidate Avatar with Referrer-Policy and Fallback ──
function CandidateAvatar({
  src,
  name,
  sizeClass = "w-13 h-13",
  borderClass = "border border-slate-200",
  fallbackBg = "bg-blue-500",
  textSize = "text-base",
}: {
  src?: string;
  name: string;
  sizeClass?: string;
  borderClass?: string;
  fallbackBg?: string;
  textSize?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const initial = name ? name.charAt(0).toUpperCase() : "U";

  if (src && !imgError && src.trim().length > 5) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover ${borderClass} shadow-2xs`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center ${fallbackBg} text-white font-bold ${textSize} ${borderClass} shadow-2xs shrink-0`}
    >
      {initial}
    </div>
  );
}

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?._id || user?.id || "";

  // Real data state
  const [eventsList, setEventsList] = useState<ExamEventData[]>(() => leaderboardEventsCache || []);
  const [loadingEvents, setLoadingEvents] = useState(() => leaderboardEventsCache === null);
  const [selectedEventId, setSelectedEventId] = useState<string>(() => {
    if (leaderboardEventsCache && leaderboardEventsCache.length > 0) {
      const ongoing = leaderboardEventsCache.find((ev: any) => ev.status === "ongoing");
      const first = ongoing || leaderboardEventsCache[0];
      return (first as any)._id || (first as any).id || "";
    }
    return "";
  });

  const [fields, setFields] = useState<FieldItem[]>(() => leaderboardFieldsCache || []);
  const [selectedFieldId, setSelectedFieldId] = useState<string>(() => {
    if (leaderboardFieldsCache && leaderboardFieldsCache.length > 0) {
      const ktpm = leaderboardFieldsCache.find((f) => f.name === "Kiểm thử phần mềm");
      return ktpm ? ktpm.id : leaderboardFieldsCache[0].id;
    }
    return "";
  });
  const [loadingFields, setLoadingFields] = useState(() => leaderboardFieldsCache === null);

  const initialFieldKey = (leaderboardFieldsCache && leaderboardFieldsCache.length > 0)
    ? (leaderboardFieldsCache.find((f) => f.name === "Kiểm thử phần mềm")?.name || leaderboardFieldsCache[0].name)
    : "";
  const cachedRanking = initialFieldKey ? leaderboardRankingsCache.get(initialFieldKey) : null;

  // Real leaderboard state for selected field
  const [rankingData, setRankingData] = useState<{
    hasApprovedExam: boolean;
    exam: any;
    event?: any;
    count: number;
    rows: CandidateRow[];
    myRank: number | null;
    hasSubmitted: boolean;
    myAttempt: any;
  }>(() => cachedRanking || {
    hasApprovedExam: false,
    exam: null,
    event: null,
    count: 0,
    rows: [],
    myRank: null,
    hasSubmitted: false,
    myAttempt: null,
  });
  const [loadingRankings, setLoadingRankings] = useState(() => !cachedRanking);

  const [expanded, setExpanded] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [reminders, setReminders] = useState<Record<string, boolean>>({});

  // 1. Fetch real events created by Admin/Teacher
  useEffect(() => {
    async function fetchRealEvents() {
      setLoadingEvents(true);
      try {
        const evs = await examEventService.getExamEvents();
        leaderboardEventsCache = evs || [];
        leaderboardRankingsCache.clear();
        setEventsList(leaderboardEventsCache);
        if (leaderboardEventsCache.length > 0) {
          setSelectedEventId((prev) => {
            if (prev && leaderboardEventsCache!.some((ev: any) => (ev._id || ev.id) === prev)) {
              return prev;
            }
            const ongoing = leaderboardEventsCache!.find((ev: any) => ev.status === "ongoing");
            const first = ongoing || leaderboardEventsCache![0];
            return (first as any)._id || (first as any).id || "";
          });
        } else {
          setSelectedEventId("");
        }
      } catch (err) {
        console.warn("Error loading exam events:", err);
        setEventsList([]);
      } finally {
        setLoadingEvents(false);
      }
    }
    fetchRealEvents();
  }, []);

  // 2. Fetch real fields from API & prefetch rankings in background
  useEffect(() => {
    async function loadRealFields() {
      if (!leaderboardFieldsCache) setLoadingFields(true);
      try {
        const rawFields: FieldData[] = await fieldService.getFields();
        if (rawFields && rawFields.length > 0) {
          const mapped: FieldItem[] = rawFields.map((f) => ({
            id: f._id || f.name,
            name: f.name,
            description: f.description || "",
            n: 0,
            rows: [],
          }));
          leaderboardFieldsCache = mapped;
          setFields(mapped);

          // Default select "Kiểm thử phần mềm" if exists, else first field
          if (!selectedFieldId) {
            const ktpm = mapped.find((f) => f.name === "Kiểm thử phần mềm");
            setSelectedFieldId(ktpm ? ktpm.id : mapped[0].id);
          }

          // Background prefetch ranking data for all fields for instant tab switching
          mapped.forEach((field) => {
            if (!leaderboardRankingsCache.has(field.name)) {
              examEventService
                .getLeaderboardRankings({
                  field: field.name,
                  fieldId: field.id !== field.name ? field.id : undefined,
                })
                .then((data) => {
                  if (data) {
                    leaderboardRankingsCache.set(field.name, data);
                  }
                })
                .catch(() => {});
            }
          });
        }
      } catch {
        // ignore
      } finally {
        setLoadingFields(false);
      }
    }
    loadRealFields();
  }, [selectedFieldId]);

  const selectedEvent = useMemo(() => {
    return (
      eventsList.find((ev: any) => (ev._id || ev.id) === selectedEventId) ||
      eventsList[0] ||
      null
    );
  }, [eventsList, selectedEventId]);

  const currentField = useMemo(() => {
    return fields.find((f) => f.id === selectedFieldId) || fields[0] || { id: "", name: "Lĩnh vực", n: 0, rows: [] };
  }, [fields, selectedFieldId]);

  const currentFieldRef = useRef(currentField.name);
  useEffect(() => {
    currentFieldRef.current = currentField.name;
  }, [currentField.name]);

  // 3. Fetch real leaderboard rankings for current field & selected event
  const fetchRankings = useCallback(async (fieldName: string, fieldId?: string, eventId?: string) => {
    if (!fieldName) return;
    const cacheKey = `${eventId || "default"}::${fieldName}`;
    const cached = leaderboardRankingsCache.get(cacheKey);
    if (cached) {
      setRankingData(cached);
      setLoadingRankings(false);
    } else {
      setLoadingRankings(true);
    }

    try {
      const data = await examEventService.getLeaderboardRankings({
        field: fieldName,
        fieldId: fieldId && fieldId !== fieldName ? fieldId : undefined,
        eventId: eventId || undefined,
      });
      if (data) {
        leaderboardRankingsCache.set(cacheKey, data);
        if (currentFieldRef.current === fieldName) {
          setRankingData(data);
        }
      }
    } catch (err) {
      console.warn("Error fetching rankings:", err);
    } finally {
      if (currentFieldRef.current === fieldName) {
        setLoadingRankings(false);
      }
    }
  }, []);

  const handleSelectEvent = (evId: string) => {
    if (!evId || evId === selectedEventId) return;
    setSelectedEventId(evId);
    setExpanded(false);
  };

  const handleSelectField = (f: FieldItem) => {
    if (f.id === selectedFieldId) return;
    setSelectedFieldId(f.id);
    setExpanded(false);
    setIsPanelOpen(false);

    const cacheKey = `${selectedEventId || "default"}::${f.name}`;
    const cached = leaderboardRankingsCache.get(cacheKey);
    if (cached) {
      setRankingData(cached);
      setLoadingRankings(false);
    } else {
      setLoadingRankings(true);
    }
  };

  useEffect(() => {
    if (currentField?.name) {
      fetchRankings(currentField.name, currentField.id, selectedEventId || undefined);
    }
  }, [currentField, selectedEventId, fetchRankings]);

  // 4. Real-time Socket.IO Broadcast for Live Rankings
  useEffect(() => {
    if (!userId || !currentField?.name) return;

    const socket = initChatSocket(userId);
    socket.emit("join_leaderboard", currentField.name);

    const handleLeaderboardUpdated = (data: { field: string; newSubmission?: any }) => {
      if (data.field === currentField.name) {
        if (data.newSubmission) {
          toast.info(`Thí sinh ${data.newSubmission.studentName} vừa hoàn thành bài thi với ${data.newSubmission.score} điểm!`);
        }
        fetchRankings(currentField.name, currentField.id);
      }
    };

    socket.on("leaderboard_updated", handleLeaderboardUpdated);

    return () => {
      socket.emit("leave_leaderboard", currentField.name);
      socket.off("leaderboard_updated", handleLeaderboardUpdated);
    };
  }, [userId, currentField, fetchRankings]);

  // Sorted candidates from real API data
  const rankedCandidates = useMemo(() => {
    return rankingData.rows || [];
  }, [rankingData]);

  // My rank index & row
  const myIndex = rankedCandidates.findIndex((r) => r[3] === 1);
  const myRow = myIndex >= 0 ? rankedCandidates[myIndex] : null;

  // Filtered domains in panel search
  const filteredFields = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return fields.filter((f) => (f.name + " " + (f.description || "")).toLowerCase().includes(q));
  }, [fields, searchQuery]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const toggleReminder = (evId: string) => {
    setReminders((prev) => ({ ...prev, [evId]: !prev[evId] }));
  };

  // Date parser helper for events
  const parseEventDate = (dateStr?: string) => {
    if (!dateStr) return { day: 24, month: 9, fullDate: new Date() };
    if (dateStr.includes("/")) {
      const parts = dateStr.split("/");
      if (parts.length >= 2) {
        const d = parseInt(parts[0], 10) || 1;
        const m = parseInt(parts[1], 10) || 9;
        const y = parts[2] ? parseInt(parts[2], 10) : new Date().getFullYear();
        return { day: d, month: m, fullDate: new Date(y, m - 1, d) };
      }
    }
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return { day: parsed.getDate(), month: parsed.getMonth() + 1, fullDate: parsed };
    }
    return { day: 24, month: 9, fullDate: new Date() };
  };

  const getDaysRemainingText = (targetDate: Date) => {
    const now = new Date();
    const diff = targetDate.getTime() - now.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days > 0) return `Còn ${days} ngày`;
    if (days === 0) return "Diễn ra hôm nay";
    return "Đang diễn ra";
  };

  // Check whether current user is student, current field has an approved exam, AND current time is within event [studentStart, studentEnd]
  const examAvailability = useMemo(() => {
    if (user?.role !== "student") {
      return {
        canTakeExam: false,
        reason: "Chỉ tài khoản Sinh viên mới có thể tham gia làm bài thi.",
      };
    }

    const activeEvent: any = selectedEvent || rankingData.event || null;
    if (!activeEvent) {
      return {
        canTakeExam: false,
        reason: "Hiện chưa có sự kiện thi nào đang diễn ra.",
      };
    }

    const nowMs = Date.now();
    const startMs = activeEvent.studentStart ? new Date(activeEvent.studentStart).getTime() : null;
    const endMs = activeEvent.studentEnd ? new Date(activeEvent.studentEnd).getTime() : null;
    const evStatus = activeEvent.status;

    const isCancelled = evStatus === "cancelled";
    const isBeforeStart =
      evStatus === "upcoming" || (startMs !== null && !isNaN(startMs) && nowMs < startMs);
    const isAfterEnd =
      evStatus === "completed" ||
      evStatus === "ended" ||
      (endMs !== null && !isNaN(endMs) && nowMs > endMs);

    if (isCancelled) {
      return { canTakeExam: false, reason: "Sự kiện thi đã bị hủy." };
    }
    if (isBeforeStart) {
      const startLabel = activeEvent.studentStart
        ? new Date(activeEvent.studentStart).toLocaleString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "sắp tới";
      return {
        canTakeExam: false,
        reason: `Chưa đến thời gian mở thi (Mở từ ${startLabel}).`,
      };
    }
    if (isAfterEnd) {
      return { canTakeExam: false, reason: "Sự kiện thi đã kết thúc." };
    }
    if (!rankingData.hasApprovedExam || !rankingData.exam) {
      return {
        canTakeExam: false,
        reason: `Lĩnh vực "${currentField.name}" chưa có đề thi được duyệt.`,
      };
    }
    if (rankingData.hasSubmitted) {
      return {
        canTakeExam: false,
        reason: `Bạn đã hoàn thành bài thi cho lĩnh vực "${currentField.name}".`,
      };
    }
    return { canTakeExam: true, reason: "" };
  }, [user?.role, rankingData, selectedEvent, currentField.name]);

  // Handler for Start Challenge Exam (Single Attempt Rule & Real Exam Navigation)
  const handleStartChallenge = () => {
    if (!examAvailability.canTakeExam || !rankingData.exam) {
      toast.info(examAvailability.reason);
      return;
    }

    navigate(`/student/challenge/${rankingData.exam._id}`);
  };

  // Top visible tabs (first 3 fields)
  const visibleTabs = useMemo(() => {
    const topThree = fields.slice(0, 3);
    if (selectedFieldId && !topThree.some((f) => f.id === selectedFieldId)) {
      const selected = fields.find((f) => f.id === selectedFieldId);
      if (selected) return [...topThree.slice(0, 2), selected];
    }
    return topThree;
  }, [fields, selectedFieldId]);

  return (
    <div className={`space-y-6 font-sans text-slate-900 ${!loadingEvents && eventsList.length > 0 ? "pb-24" : "pb-8"}`}>
      {/* ── Top Header Banner ── */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Bảng vinh danh
        </h1>
        <p className="text-xs text-slate-500 font-medium mt-1">
          Challenge thi theo các kỳ kiểm tra của giảng viên & nhà trường. Mỗi lĩnh vực có đề và bảng xếp hạng riêng.
        </p>
      </div>

      {/* ── Real Upcoming Events Section ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            Sự kiện thi
          </h2>
          {eventsList.length > 0 && (
            <span className="text-[11px] font-medium text-slate-500">
              Chọn sự kiện để xem bảng vinh danh tương ứng
            </span>
          )}
        </div>

        {loadingEvents ? (
          <div className="bg-white border border-slate-200 rounded-[7px] p-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-medium shadow-2xs">
            <Loader2 className="w-4 h-4 text-[#0056D2] animate-spin" />
            <span>Đang tải danh sách sự kiện thi...</span>
          </div>
        ) : eventsList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-[7px] p-6 text-center text-xs text-slate-400 font-medium shadow-2xs">
            Chưa có sự kiện thi nào được khởi tạo trong hệ thống.
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
            {eventsList.map((e) => {
              const evId = e._id || e.id || e.name;
              const isSelectedEv = evId === selectedEventId;
              const dateInfo = parseEventDate(e.studentStart || e.teacherDeadline || e.month);
              const daysLeftText = getDaysRemainingText(dateInfo.fullDate);
              const fieldCount = e.fields?.length || (e.field ? 1 : 0);

              return (
                <button
                  type="button"
                  key={evId}
                  onClick={() => handleSelectEvent(evId)}
                  className={`flex-none w-72 text-left rounded-[7px] p-3.5 flex gap-3 transition-all cursor-pointer ${
                    isSelectedEv
                      ? "bg-blue-50/40 border-2 border-[#0056D2] shadow-sm"
                      : "bg-white border border-slate-200 hover:border-[#0056D2]/60 hover:bg-slate-50/70 shadow-2xs"
                  }`}
                >
                  <div
                    className={`flex-none w-12 h-14 rounded-[7px] flex flex-col items-center justify-center font-extrabold leading-none ${
                      isSelectedEv
                        ? "bg-[#0056D2] text-white"
                        : "bg-blue-50 text-[#0056D2]"
                    }`}
                  >
                    <span className="text-base">{dateInfo.day}</span>
                    <span
                      className={`text-[10px] font-semibold mt-1 ${
                        isSelectedEv ? "text-blue-100" : "text-slate-500"
                      }`}
                    >
                      thg {dateInfo.month}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <b className="text-xs font-bold text-slate-900 truncate">
                          {e.name}
                        </b>
                        {isSelectedEv && (
                          <span className="shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#0056D2] text-white">
                            Đang xem
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 block truncate mt-0.5">
                        {e.type || "Sự kiện"} • {e.period || e.month || "Kỳ thi"}. {daysLeftText}
                      </span>
                      {fieldCount > 0 && (
                        <span className="text-[10px] text-slate-400 block font-mono mt-0.5">
                          {fieldCount} lĩnh vực thi
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Real Fields & Leaderboard Section ── */}
      {!loadingEvents && eventsList.length > 0 && (
        <section className="space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-wrap">
            {loadingFields ? (
              <div className="text-xs text-slate-400 py-1.5 font-medium flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 text-[#0056D2] animate-spin" />
                <span>Đang tải danh sách lĩnh vực...</span>
              </div>
            ) : (
              visibleTabs.map((f) => {
                const isSelected = f.id === selectedFieldId;
                return (
                  <button
                    key={f.id}
                    onClick={() => handleSelectField(f)}
                    className={`px-4 py-1.5 text-xs font-bold rounded-[7px] border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {f.name}
                  </button>
                );
              })
            )}

            {!loadingFields && (
              <button
                onClick={() => setIsPanelOpen((prev) => !prev)}
                className="px-4 py-1.5 text-xs font-bold rounded-[7px] border border-dashed border-slate-300 bg-white text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              >
                <span>Tất cả lĩnh vực ({fields.length})</span>
                {isPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* All Fields Modal Overlay (Floating modal dialog, does NOT push page layout) */}
          {isPanelOpen &&
            createPortal(
              <div
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
                onClick={() => setIsPanelOpen(false)}
              >
              <div
                className="w-full max-w-2xl bg-white border border-slate-200 rounded-[7px] p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      Chọn lĩnh vực vinh danh
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Chọn lĩnh vực để xem bảng xếp hạng hoặc tham gia thử thách.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPanelOpen(false)}
                    className="p-1 rounded-[5px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Tìm lĩnh vực..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-[7px] border border-slate-200 bg-slate-50 text-slate-900 outline-none focus:border-[#0056D2]"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {filteredFields.length > 0 ? (
                    filteredFields.map((f) => {
                      const isSelected = f.id === selectedFieldId;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleSelectField(f)}
                          className={`text-left p-3 rounded-[7px] text-xs transition-all cursor-pointer border ${
                            isSelected
                              ? "bg-blue-50 border-[#0056D2] text-[#0056D2] font-bold shadow-2xs"
                              : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800 font-medium"
                          }`}
                        >
                          <div className="font-bold truncate">{f.name}</div>
                          {f.description && (
                            <div className="text-[11px] text-slate-400 truncate mt-0.5 font-normal">
                              {f.description}
                            </div>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-xs text-slate-400 col-span-full p-4 text-center">
                      Không tìm thấy lĩnh vực phù hợp.
                    </span>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}
        </div>

        {/* Meta Bar */}
        <div className="text-xs font-semibold text-slate-500">
          <span>{rankingData.count} thí sinh tham gia</span>
        </div>

        {/* ── Empty State / Ranked List ── */}
        <div className="min-h-[420px] flex flex-col transition-all duration-200">
          {loadingRankings ? (
            <div className="flex-1 bg-white border border-slate-200 rounded-[7px] p-16 flex flex-col items-center justify-center text-center shadow-2xs min-h-[420px] animate-in fade-in duration-150">
              <Loader2 className="w-8 h-8 text-[#0056D2] animate-spin mb-3" />
              <span className="text-xs font-semibold text-slate-600">Đang tải dữ liệu xếp hạng lĩnh vực {currentField.name}...</span>
            </div>
          ) : rankedCandidates.length === 0 ? (
            <div className="flex-1 bg-white border border-slate-200 rounded-[7px] p-12 flex flex-col items-center justify-center text-center shadow-2xs space-y-3 min-h-[420px] animate-in fade-in duration-150">
              <Trophy className="w-12 h-12 text-slate-300 mx-auto stroke-[1.5]" />
              <h3 className="text-base font-bold text-slate-800">
                Chưa có thí sinh tham gia vinh danh
              </h3>
              <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto">
                Bảng xếp hạng lĩnh vực <strong className="text-slate-700">{currentField.name}</strong> sẽ tự động cập nhật ngay khi bạn hoặc các sinh viên khác nộp bài thi.
              </p>
              <div className="pt-1">
                {examAvailability.canTakeExam ? (
                  <Button
                    onClick={handleStartChallenge}
                    className="bg-[#0056D2] hover:bg-[#0041a8] text-white font-bold text-xs h-9 rounded-[7px] px-4 shadow-2xs cursor-pointer"
                  >
                    Làm bài thi ngay
                  </Button>
                ) : (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-[7px] bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold">
                    {examAvailability.reason}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 bg-white border border-slate-200 rounded-[7px] p-4 sm:p-6 shadow-2xs space-y-5 text-slate-900 min-h-[420px] animate-in fade-in duration-150">
            {/* ── Top 3 Podium (Basic Light Theme & rounded-[7px]) ── */}
            {(() => {
              const eventTop1Coin = (rankingData.event as any)?.rewardCoinTop1 || 0;
              const top1Coin = eventTop1Coin;
              const top2Coin = Math.round(eventTop1Coin * 0.7);
              const top3Coin = Math.round(eventTop1Coin * 0.5);

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 items-end pt-2 pb-1 max-w-4xl mx-auto">
                  {/* Rank 2 (Left - Silver) */}
                  <div className="order-2 md:order-1">
                    {rankedCandidates[1] ? (
                      <div className="bg-white border border-slate-200 rounded-[7px] p-4 text-center relative shadow-2xs hover:border-slate-300 transition-all">
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-slate-300 text-slate-800 font-black text-xs flex items-center justify-center border-2 border-white shadow-2xs">
                          2
                        </div>
                        <div className="mt-1 mb-2 flex justify-center">
                          <CandidateAvatar
                            src={rankedCandidates[1][4]}
                            name={rankedCandidates[1][0]}
                            sizeClass="w-14 h-14"
                            borderClass="border border-slate-200"
                            fallbackBg="bg-blue-500"
                            textSize="text-base"
                          />
                        </div>
                        <div className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                          {rankedCandidates[1][0]}
                        </div>
                        <div className="text-xl font-black text-[#0056D2] mt-0.5">
                          {rankedCandidates[1][1]} điểm
                        </div>
                        <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                          {formatTime(rankedCandidates[1][2])}
                        </div>
                        {top2Coin > 0 && (
                          <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold">
                            <Coins className="w-3.5 h-3.5 text-slate-500" />
                            +{top2Coin.toLocaleString()} Coin
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-slate-50/60 border border-dashed border-slate-200 rounded-[7px] p-5 text-center text-slate-400 text-xs">
                        <span className="block font-bold text-slate-500 mb-1">Hạng 2</span>
                        <span>Đang chờ thí sinh</span>
                      </div>
                    )}
                  </div>

                  {/* Rank 1 (Center - Gold) */}
                  <div className="order-1 md:order-2">
                    {rankedCandidates[0] && (
                      <div className="bg-white border-2 border-[#e9a616] rounded-[7px] p-5 text-center relative shadow-sm">
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-[#e9a616] text-white font-black text-xs flex items-center justify-center shadow-2xs border-2 border-white">
                          1
                        </div>
                        <div className="mt-2 mb-2 flex justify-center">
                          <CandidateAvatar
                            src={rankedCandidates[0][4]}
                            name={rankedCandidates[0][0]}
                            sizeClass="w-16 h-16"
                            borderClass="border-2 border-[#e9a616]"
                            fallbackBg="bg-amber-500"
                            textSize="text-xl"
                          />
                        </div>
                        <div className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1">
                          {rankedCandidates[0][0]}
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#0056D2] mt-0.5">
                          {rankedCandidates[0][1]} điểm
                        </div>
                        <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                          {formatTime(rankedCandidates[0][2])}
                        </div>
                        {top1Coin > 0 && (
                          <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[5px] bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-extrabold">
                            <Coins className="w-3.5 h-3.5 text-amber-500" />
                            +{top1Coin.toLocaleString()} Coin
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Rank 3 (Right - Bronze) */}
                  <div className="order-3 md:order-3">
                    {rankedCandidates[2] ? (
                      <div className="bg-white border border-slate-200 rounded-[7px] p-4 text-center relative shadow-2xs hover:border-slate-300 transition-all">
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#c9783c] text-white font-black text-xs flex items-center justify-center border-2 border-white shadow-2xs">
                          3
                        </div>
                        <div className="mt-1 mb-2 flex justify-center">
                          <CandidateAvatar
                            src={rankedCandidates[2][4]}
                            name={rankedCandidates[2][0]}
                            sizeClass="w-14 h-14"
                            borderClass="border border-slate-200"
                            fallbackBg="bg-emerald-500"
                            textSize="text-base"
                          />
                        </div>
                        <div className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                          {rankedCandidates[2][0]}
                        </div>
                        <div className="text-xl font-black text-[#0056D2] mt-0.5">
                          {rankedCandidates[2][1]} điểm
                        </div>
                        <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                          {formatTime(rankedCandidates[2][2])}
                        </div>
                        {top3Coin > 0 && (
                          <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-amber-50/70 text-amber-800 border border-amber-200/70 text-[11px] font-bold">
                            <Coins className="w-3.5 h-3.5 text-amber-600" />
                            +{top3Coin.toLocaleString()} Coin
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-slate-50/60 border border-dashed border-slate-200 rounded-[7px] p-5 text-center text-slate-400 text-xs">
                        <span className="block font-bold text-slate-500 mb-1">Hạng 3</span>
                        <span>Đang chờ thí sinh</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ── Ranked List (Rank 4 to 20 from Database) ── */}
            {rankedCandidates.length > 3 && (
              <div className="bg-white border border-slate-200 rounded-[7px] overflow-hidden divide-y divide-slate-100 shadow-2xs">
                {rankedCandidates.slice(3, 20).map((p, idx) => {
                  const rank = idx + 4;
                  const isMe = !!p[3];

                  return (
                    <div
                      key={idx}
                      className={`grid grid-cols-[36px_40px_1fr_auto] gap-3 items-center px-4 py-3 text-xs sm:text-sm transition-colors ${
                        isMe
                          ? "bg-blue-50/80 border-l-4 border-l-[#0056D2]"
                          : "hover:bg-slate-50/60"
                      }`}
                    >
                      <div className="font-extrabold text-slate-400 text-center">
                        {rank}
                      </div>

                      <div className="flex justify-center">
                        <CandidateAvatar
                          src={p[4]}
                          name={p[0]}
                          sizeClass="w-8 h-8"
                          borderClass="border border-slate-200"
                          fallbackBg="bg-slate-500"
                          textSize="text-xs"
                        />
                      </div>

                      <div className="font-bold text-slate-900 flex items-center gap-2 truncate">
                        <span className="truncate">{p[0]}</span>
                        {isMe && (
                          <span className="bg-[#0056D2] text-white text-[10px] font-bold px-2 py-0.5 rounded-[4px]">
                            Bạn
                          </span>
                        )}
                      </div>

                      <div className="text-right font-black text-slate-900">
                        <div>{p[1]} điểm</div>
                        <small className="font-normal text-slate-400 block text-[11px]">
                          {formatTime(p[2])}
                        </small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </div>

        {/* ── Rule Note ── */}
        <p className="text-[11px] text-slate-400 font-medium px-1">
          Quy định: Mỗi thí sinh thi 1 lần duy nhất. Đồng điểm thì ai làm bài nhanh hơn xếp trên. Nếu vẫn bằng nhau, ai nộp sớm hơn xếp trên.
        </p>
      </section>
      )}

      {/* ── Fixed Bottom Bar (Current User Status) ── */}
      {!loadingEvents && eventsList.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-slate-200 py-3 px-4 sm:px-8 shadow-lg">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs font-medium">
            {rankingData.hasSubmitted && myRow ? (
              <>
                <div>
                  <span className="text-slate-500">
                    Thứ hạng của bạn ở {currentField.name}:
                  </span>
                  <div className="text-base font-black text-[#0056D2]">
                    #{rankingData.myRank || myIndex + 1}{" "}
                    <span className="text-xs font-normal text-slate-400">/ {rankingData.count} thí sinh</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right font-bold text-slate-800">
                    <span>{myRow[1]} điểm, {formatTime(myRow[2])}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 text-[11px] font-bold px-2.5 py-1 rounded-[5px]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã hoàn thành</span>
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="text-slate-600 font-semibold">
                  Bạn chưa tham gia thi lĩnh vực {currentField.name}.
                </span>
                {examAvailability.canTakeExam ? (
                  <Button
                    onClick={handleStartChallenge}
                    className="bg-[#0056D2] hover:bg-[#0041a8] text-white font-bold text-xs h-9 rounded-[7px] px-4 shadow-2xs cursor-pointer"
                  >
                    Làm bài ngay
                  </Button>
                ) : (
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-[7px]">
                    {examAvailability.reason}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
