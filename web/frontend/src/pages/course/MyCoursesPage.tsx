import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  BookOpen,
  PlayCircle,
  CheckCircle2,
  Search,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  FileText,
  Clock,
  X,
  Plus,
  Layers,
  Trash2,
  Calendar as CalendarIcon
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { flashcardService, FlashcardSetData } from "@/services/flashcard/flashcard.service";
import type { UdemyCourse } from "@/types";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";
import { useAuth } from "@/context/AuthContext";

// ── Event data & types ──────────────────────────────────────────────────────
type CalEventType = "quiz" | "flashcard" | "review" | "other" | "assignment" | "lesson" | "material";

type CalEvent = {
  id: string;
  date: string; // "YYYY-MM-DD"
  title: string;
  type: CalEventType;
  course: string;
  courseId?: string;
  itemId?: string;
  time?: string;
  repeat?: string;
  detail?: string;
  link?: string;
  urgent?: boolean;
  reminder?: string;
};

const LOCAL_STORAGE_KEY_CALENDAR_EVENTS = "studyhub_calendar_custom_events_v1";

const INITIAL_SAMPLE_EVENTS: CalEvent[] = [
  {
    id: "e1",
    date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    title: "Bài kiểm tra giữa kỳ React & TypeScript",
    type: "quiz",
    course: "Lập trình Web Frontend",
    time: "20:00 - 21:00",
    detail: "40 câu trắc nghiệm trực tuyến trên hệ thống StudyHub.",
    link: "/student/quizzes",
    urgent: true,
  },
  {
    id: "e2",
    date: new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10),
    title: "Nộp bài tập xây dựng API Node.js",
    type: "assignment",
    course: "Lập trình Backend NodeJS",
    time: "Hạn chót 23:59",
    detail: "Nộp link GitHub repository và tài liệu mô tả endpoint API.",
    link: "/student/my-courses",
  },
];

const EVENT_TYPE_STYLE: Record<CalEventType, { color: string; icon: typeof ClipboardList; dot: string; bg: string; border: string }> = {
  quiz: { color: "text-purple-600", icon: ClipboardList, dot: "bg-purple-500", bg: "bg-purple-50", border: "border-purple-200" },
  flashcard: { color: "text-amber-600", icon: Layers, dot: "bg-amber-500", bg: "bg-amber-50", border: "border-amber-200" },
  review: { color: "text-emerald-600", icon: BookOpen, dot: "bg-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200" },
  other: { color: "text-blue-600", icon: CalendarIcon, dot: "bg-blue-500", bg: "bg-blue-50", border: "border-blue-200" },
  assignment: { color: "text-[#0056D2]", icon: BookOpen, dot: "bg-[#0056D2]", bg: "bg-blue-50", border: "border-blue-200" },
  lesson: { color: "text-emerald-600", icon: PlayCircle, dot: "bg-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200" },
  material: { color: "text-amber-600", icon: FileText, dot: "bg-amber-500", bg: "bg-amber-50", border: "border-amber-200" },
};

const EVENT_TYPE_LABELS: Record<CalEventType, string> = {
  quiz: "Quiz tự tạo / Khóa học",
  flashcard: "Flashcard ôn tập",
  review: "Ôn tập",
  other: "Khác",
  assignment: "Bài tập nộp",
  lesson: "Bài học mới",
  material: "Tài liệu",
};

const DAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const MONTHS_VI = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4",
  "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8",
  "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

export default function MyCoursesPage() {
  const { canAccess } = usePermission("s_my_courses");
  const { user } = useAuth();
  const userAccountKey = user?.id || (user as any)?._id || user?.email || "anonymous";

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  const [courses, setCourses] = useState<Array<UdemyCourse & { progress: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Events State (Account Scoped Local Storage)
  const [eventsList, setEventsList] = useState<CalEvent[]>([]);

  // Calendar State
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null);

  // Add Event Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newEventType, setNewEventType] = useState<CalEventType>("quiz");
  const [newEventDate, setNewEventDate] = useState(() => today.toISOString().slice(0, 10));
  const [newEventStartTime, setNewEventStartTime] = useState("09:00");
  const [newEventEndTime, setNewEventEndTime] = useState("10:00");
  const [newEventRepeat, setNewEventRepeat] = useState("none");
  const [newEventDetail, setNewEventDetail] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedItemId, setSelectedItemId] = useState<string>("");

  // Quiz / Flashcard options per course
  const [availableQuizzes, setAvailableQuizzes] = useState<Array<{ id: string; title: string }>>([]);
  const [availableFlashcards, setAvailableFlashcards] = useState<Array<{ id: string; title: string }>>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const data = await udemyCourseService.getMyEnrolledCourses();
      setCourses(data);
      setLoading(false);
    }
    load();
  }, []);

  // Load account-scoped events
  useEffect(() => {
    if (!userAccountKey) return;
    try {
      const stored = localStorage.getItem(`studyhub_calendar_events_${userAccountKey}`);
      if (stored) {
        setEventsList(JSON.parse(stored));
        return;
      }
    } catch (e) {
      console.warn("Error loading stored calendar events", e);
    }

    if (courses && courses.length > 0) {
      const boughtTitles = courses.map((c) => c.title.trim().toLowerCase());
      const filteredSamples = INITIAL_SAMPLE_EVENTS.filter((ev) =>
        boughtTitles.some((t) => ev.course.trim().toLowerCase().includes(t) || t.includes(ev.course.trim().toLowerCase()))
      );
      setEventsList(filteredSamples);
    } else {
      setEventsList([]);
    }
  }, [userAccountKey, courses]);

  // Save account-scoped events
  useEffect(() => {
    if (!userAccountKey) return;
    try {
      localStorage.setItem(`studyhub_calendar_events_${userAccountKey}`, JSON.stringify(eventsList));
    } catch (e) {
      console.warn("Failed to save calendar events", e);
    }
  }, [eventsList, userAccountKey]);

  // Load items when selected course or event type changes
  useEffect(() => {
    if (!selectedCourseId) {
      setAvailableQuizzes([]);
      setAvailableFlashcards([]);
      return;
    }

    const courseObj = courses.find((c) => c.id === selectedCourseId);
    if (!courseObj) return;

    // Load Quizzes from course sections
    const quizzes: Array<{ id: string; title: string }> = [];
    if (courseObj.sections && Array.isArray(courseObj.sections)) {
      courseObj.sections.forEach((section) => {
        if (section.lectures && Array.isArray(section.lectures)) {
          section.lectures.forEach((lec) => {
            if (lec.type === "quiz" || lec.quizId || lec.quizTitle) {
              quizzes.push({
                id: lec.quizId || lec.id,
                title: lec.quizTitle || lec.title || "Quiz bài học",
              });
            }
          });
        }
      });
    }

    // Default mock fallback if course doesn't have embedded section quizzes
    if (quizzes.length === 0) {
      quizzes.push(
        { id: `q_${selectedCourseId}_1`, title: `Bài kiểm tra tiến độ 1 — ${courseObj.title}` },
        { id: `q_${selectedCourseId}_2`, title: `Quiz trắc nghiệm tổng hợp — ${courseObj.title}` },
        { id: `q_${selectedCourseId}_3`, title: `Bài kiểm tra giữa kỳ — ${courseObj.title}` }
      );
    }
    setAvailableQuizzes(quizzes);

    // Load Flashcards for course
    async function fetchCourseFlashcards() {
      try {
        const sets: FlashcardSetData[] = await flashcardService.getSets({ course_id: selectedCourseId });
        if (sets && sets.length > 0) {
          setAvailableFlashcards(sets.map((s) => ({ id: s.id || s._id || "", title: s.title })));
        } else {
          // Fallback mock flashcards
          setAvailableFlashcards([
            { id: `fc_${selectedCourseId}_1`, title: `Bộ thẻ ghi nhớ khái niệm — ${courseObj?.title}` },
            { id: `fc_${selectedCourseId}_2`, title: `Thẻ ôn tập thuật ngữ quan trọng` },
          ]);
        }
      } catch (e) {
        setAvailableFlashcards([
          { id: `fc_${selectedCourseId}_1`, title: `Bộ thẻ ghi nhớ khái niệm — ${courseObj?.title}` },
          { id: `fc_${selectedCourseId}_2`, title: `Thẻ ôn tập thuật ngữ quan trọng` },
        ]);
      }
    }
    fetchCourseFlashcards();
  }, [selectedCourseId, courses]);

  const filteredCourses = courses.filter((c) => {
    const prog = c.progress || 0;
    const matchesFilter =
      filter === "all"
        ? true
        : filter === "in-progress"
          ? prog < 100
          : prog >= 100;
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const inProgressCount = courses.filter((c) => (c.progress || 0) < 100).length;
  const completedCount = courses.filter((c) => (c.progress || 0) >= 100).length;

  const tabs = [
    { key: "all", label: `Tất cả khóa học (${courses.length})` },
    { key: "in-progress", label: `Đang học (${inProgressCount})` },
    { key: "completed", label: `Đã hoàn thành (${completedCount})` },
  ];

  // Calendar helpers
  const firstDay = new Date(calYear, calMonth, 1);
  const lastDay = new Date(calYear, calMonth + 1, 0);
  const startWeekDay = firstDay.getDay();
  const daysInMonth = lastDay.getDate();

  const cells: (number | null)[] = [
    ...Array(startWeekDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function toISO(day: number) {
    return `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function eventsOnDay(day: number) {
    return eventsList.filter((e) => e.date === toISO(day));
  }

  function isToday(day: number) {
    return (
      day === today.getDate() &&
      calMonth === today.getMonth() &&
      calYear === today.getFullYear()
    );
  }

  function prevMonth() {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
  }

  function nextMonth() {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
  }

  const upcomingEvents = [...eventsList]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();

    const courseObj = courses.find((c) => c.id === selectedCourseId);
    let itemTitle = "";
    if (newEventType === "quiz" && selectedItemId) {
      const q = availableQuizzes.find((x) => x.id === selectedItemId);
      if (q) itemTitle = q.title;
    } else if (newEventType === "flashcard" && selectedItemId) {
      const f = availableFlashcards.find((x) => x.id === selectedItemId);
      if (f) itemTitle = f.title;
    }

    const titleToUse = itemTitle || (newEventType === "quiz" ? "Quiz ôn tập" : "Flashcard ôn tập");

    const baseDate = new Date(newEventDate);
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();

    const newEventsToCreate: CalEvent[] = [];

    if (newEventRepeat === "daily") {
      // Repeat every day from chosen date to end of the month
      for (let d = baseDate.getDate(); d <= lastDayOfMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        newEventsToCreate.push({
          id: `custom_e_${Date.now()}_${d}`,
          date: dateStr,
          title: titleToUse,
          type: newEventType,
          course: courseObj ? courseObj.title : "Tự do",
          courseId: selectedCourseId,
          itemId: selectedItemId,
          time: `${newEventStartTime} - ${newEventEndTime}`,
          repeat: newEventRepeat,
          detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
          link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
          urgent: false,
        });
      }
    } else if (newEventRepeat === "weekly") {
      // Repeat every 7 days from chosen date to end of the month
      for (let d = baseDate.getDate(); d <= lastDayOfMonth; d += 7) {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        newEventsToCreate.push({
          id: `custom_e_${Date.now()}_${d}`,
          date: dateStr,
          title: titleToUse,
          type: newEventType,
          course: courseObj ? courseObj.title : "Tự do",
          courseId: selectedCourseId,
          itemId: selectedItemId,
          time: `${newEventStartTime} - ${newEventEndTime}`,
          repeat: newEventRepeat,
          detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
          link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
          urgent: false,
        });
      }
    } else {
      // Single event
      newEventsToCreate.push({
        id: `custom_e_${Date.now()}`,
        date: newEventDate,
        title: titleToUse,
        type: newEventType,
        course: courseObj ? courseObj.title : "Tự do",
        courseId: selectedCourseId,
        itemId: selectedItemId,
        time: `${newEventStartTime} - ${newEventEndTime}`,
        repeat: newEventRepeat,
        detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
        link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
        urgent: false,
      });
    }

    setEventsList((prev) => [...newEventsToCreate, ...prev]);

    // Reset Form
    setNewEventDetail("");
    setSelectedCourseId("");
    setSelectedItemId("");
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-10 font-sans pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            Khóa học của tôi
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý lịch học trực tuyến, theo dõi các kỳ thi sắp đến hạn và tiến độ khóa học
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thêm sự kiện lịch
          </button>

        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          1. LỊCH HỌC & HẠN NỘP BÀI TẬP (CALENDAR & DEADLINES) - ON TOP
         ══════════════════════════════════════════════════════════════════ */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            Hạn nộp bài tập & Lịch học
          </h2>

        </div>

        <div className="grid lg:grid-cols-4 gap-5">
          {/* Calendar grid */}
          <div className="lg:col-span-3 bg-white border border-slate-200/80 rounded-[7px] overflow-hidden shadow-xs">
            {/* Month navigation */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/50">
              <button
                onClick={prevMonth}
                className="flex h-8 w-8 items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-600 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {/* Interactive Month & Year Picker */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMonthPickerOpen(!monthPickerOpen)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] hover:bg-slate-200/50 text-sm font-extrabold text-slate-900 transition-all cursor-pointer border border-transparent hover:border-slate-200"
                >
                  <span>{MONTHS_VI[calMonth]} {calYear}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${monthPickerOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Dropdown Popover */}
                {monthPickerOpen && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-64 bg-white border border-slate-200 rounded-[7px] shadow-xl p-3 z-30 animate-in fade-in zoom-in-95 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-700">Chọn tháng & năm</span>
                      <select
                        value={calYear}
                        onChange={(e) => setCalYear(Number(e.target.value))}
                        className="text-xs font-bold bg-slate-100 border border-slate-200 rounded-[7px] px-2 py-1 text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#0056D2] cursor-pointer"
                      >
                        {Array.from({ length: 11 }, (_, i) => 2020 + i).map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {MONTHS_VI.map((mName, mIdx) => (
                        <button
                          key={mIdx}
                          type="button"
                          onClick={() => {
                            setCalMonth(mIdx);
                            setMonthPickerOpen(false);
                          }}
                          className={`py-1.5 px-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer text-center ${mIdx === calMonth
                            ? "bg-[#0056D2] text-white shadow-2xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-150"
                            }`}
                        >
                          {mName}
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setCalYear(today.getFullYear());
                          setCalMonth(today.getMonth());
                          setMonthPickerOpen(false);
                        }}
                        className="text-[11px] font-bold text-[#0056D2] hover:underline cursor-pointer"
                      >
                        Về tháng hiện tại
                      </button>
                      <button
                        type="button"
                        onClick={() => setMonthPickerOpen(false)}
                        className="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        Đóng
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={nextMonth}
                className="flex h-8 w-8 items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-600 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Day-of-week headers */}
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/30">
              {DAYS_VI.map((d) => (
                <div key={d} className="py-2.5 text-center text-[11px] font-bold text-slate-400">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar cells */}
            <div className="grid grid-cols-7 divide-x divide-slate-100">
              {cells.map((day, idx) => {
                const dayEvents = day ? eventsOnDay(day) : [];
                const hasUrgent = dayEvents.some(e => e.urgent);

                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (!day) return;
                      setNewEventDate(toISO(day));
                      setAddModalOpen(true);
                    }}
                    className={`relative min-h-[95px] p-1.5 border-b border-slate-100 ${day ? "hover:bg-slate-50/80 transition-colors cursor-pointer" : "bg-slate-50/30"
                      }`}
                  >
                    {day && (
                      <>
                        {/* Day number */}
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday(day)
                              ? "bg-[#0056D2] text-white shadow-xs"
                              : hasUrgent
                                ? "text-rose-600 font-bold bg-rose-50"
                                : "text-slate-700"
                              }`}
                          >
                            {day}
                          </span>
                        </div>

                        {/* Events */}
                        <div className="space-y-1">
                          {dayEvents.slice(0, 3).map((ev) => {
                            const style = EVENT_TYPE_STYLE[ev.type] || EVENT_TYPE_STYLE.other;
                            return (
                              <button
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEvent(ev);
                                }}
                                className={`w-full flex items-center gap-1 rounded px-1.5 py-0.5 hover:brightness-95 text-left transition-all cursor-pointer border ${style.bg} ${style.border}`}
                              >
                                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                                <span className={`text-[10px] font-semibold truncate ${style.color}`}>
                                  {ev.title}
                                </span>
                              </button>
                            );
                          })}
                          {dayEvents.length > 3 && (
                            <span className="text-[10px] text-slate-400 px-1 font-medium block">
                              +{dayEvents.length - 3} khác
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upcoming events sidebar */}
          <div className="bg-white border border-slate-200/80 rounded-[7px] overflow-hidden h-fit shadow-xs">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Sắp đến hạn</h4>

            </div>
            <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
              {upcomingEvents.length === 0 ? (
                <p className="text-xs text-slate-400 px-4 py-6 text-center">Không có sự kiện hoặc bài thi nào sắp đến hạn.</p>
              ) : (
                upcomingEvents.map((ev) => {
                  const style = EVENT_TYPE_STYLE[ev.type] || EVENT_TYPE_STYLE.other;
                  const Icon = style.icon;
                  return (
                    <button
                      key={ev.id}
                      onClick={() => setSelectedEvent(ev)}
                      className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                    >
                      <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.bg} ${style.color}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 line-clamp-1 leading-snug">{ev.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">{ev.course}</p>
                        <p className="text-[10px] text-slate-400">
                          {ev.date.split("-").reverse().join("/")}
                          {ev.time ? ` • ${ev.time}` : ""}
                        </p>
                      </div>
                      {ev.urgent && (
                        <span className="shrink-0 text-[9px] font-bold text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded-full">
                          Gấp
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Legend */}
            <div className="border-t border-slate-100 px-4 py-3 space-y-1.5 bg-slate-50/30">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Loại sự kiện</p>
              {(["quiz", "flashcard", "review", "other"] as CalEventType[]).map((t) => {
                const style = EVENT_TYPE_STYLE[t];
                return (
                  <div key={t} className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${style.dot}`} />
                    <span className="text-[11px] text-slate-600">{EVENT_TYPE_LABELS[t]}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          2. KHÓA HỌC ĐÃ ĐĂNG KÝ (TẤT CẢ / ĐANG HỌC / ĐÃ HOÀN THÀNH) - BELOW
         ══════════════════════════════════════════════════════════════════ */}
      <section className="space-y-5 pt-4 border-t border-slate-200/80">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-900">Danh sách khóa học</h2>
        </div>

        {/* Filter Tabs + Search Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-center gap-6 overflow-x-auto border-b border-slate-200 text-xs font-bold scrollbar-none">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`shrink-0 border-b-2 py-3 cursor-pointer transition-colors ${filter === tab.key
                  ? "border-slate-950 text-slate-950"
                  : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm trong khóa học của bạn..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 rounded-[7px] border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] transition-all"
            />
          </div>
        </div>

        {/* Loading state */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 border-3 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center bg-white rounded-[7px] border border-slate-200/80 p-8 space-y-4 shadow-xs">
            <div className="h-14 w-14 rounded-full bg-blue-50 flex items-center justify-center text-[#0056D2]">
              <BookOpen className="h-7 w-7" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h3 className="text-sm font-bold text-slate-900">Bạn chưa có khóa học nào ở mục này</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Khám phá danh mục khóa học của STUDYHUB và ghi danh để bắt đầu bài giảng video ngay hôm nay.
              </p>
            </div>
            <Link
              to="/student/courses"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold shadow-md transition-all"
            >
              Khám phá khóa học
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredCourses.map((course) => {
              const prog = course.progress || 0;

              return (
                <Link
                  key={course.id}
                  to={`/student/courses/${course.id}/learn`}
                  className="bg-white border border-slate-200/80 rounded-[7px] overflow-hidden flex flex-col group hover:shadow-md transition-all duration-200 shadow-xs justify-between cursor-pointer"
                >
                  <div>
                    {/* Thumbnail */}
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                      <img
                        src={course.thumbnail || "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80"}
                        alt={course.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <Badge className="absolute top-2.5 left-2.5 bg-black/60 text-white backdrop-blur-xs text-[10px] font-bold px-2 py-0.5">
                        {course.category}
                      </Badge>
                      {prog >= 100 && (
                        <div className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 shadow">
                          <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="p-4 space-y-3">
                      <div>
                        <p className="text-[11px] font-medium text-slate-400 truncate">{course.instructorName}</p>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 line-clamp-2 leading-snug group-hover:text-[#0056D2] transition-colors">
                          {course.title}
                        </h3>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span className="text-slate-500">Tiến độ bài giảng</span>
                          <span className={prog >= 100 ? "text-emerald-600" : "text-[#0056D2]"}>
                            {prog}%
                          </span>
                        </div>
                        <Progress
                          value={prog}
                          className={`h-2 ${prog >= 100 ? "bg-emerald-50" : "bg-blue-50"}`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Single Action Button */}
                  <div className="p-4 pt-0 border-t border-slate-100 mt-2">
                    <button className="w-full rounded-[7px] bg-[#0056D2] group-hover:bg-[#00419E] py-2.5 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer">
                      <PlayCircle className="h-4 w-4" />
                      Vào học ngay
                    </button>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          3. ADD EVENT MODAL (MATCH USER UI SPEC)
         ══════════════════════════════════════════════════════════════════ */}
      {addModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-[7px] shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative flex items-center justify-center px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-base font-bold text-slate-900 text-center">Thêm sự kiện lịch</h3>
              <button
                onClick={() => setAddModalOpen(false)}
                className="absolute right-4 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleAddEvent} className="p-6 space-y-4 text-xs">
              {/* Loại sự kiện */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Loại sự kiện
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewEventType("quiz")}
                    className={`flex items-center justify-center gap-2 p-3 rounded-[7px] border text-xs font-bold transition-all cursor-pointer ${newEventType === "quiz"
                      ? "border-[#0056D2] bg-blue-50/80 text-[#0056D2] shadow-xs"
                      : "border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-100"
                      }`}
                  >
                    <ClipboardList className="h-4 w-4 text-purple-600" />
                    <span>Quiz khóa học</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewEventType("flashcard")}
                    className={`flex items-center justify-center gap-2 p-3 rounded-[7px] border text-xs font-bold transition-all cursor-pointer ${newEventType === "flashcard"
                      ? "border-[#0056D2] bg-blue-50/80 text-[#0056D2] shadow-xs"
                      : "border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-100"
                      }`}
                  >
                    <Layers className="h-4 w-4 text-amber-500" />
                    <span>Flashcard ôn tập</span>
                  </button>
                </div>
              </div>

              {/* Khóa học đang học */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Khóa học đang học
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSelectedItemId("");
                  }}
                  className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs text-slate-800 bg-slate-50/30 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] cursor-pointer transition-all font-medium"
                >
                  <option value="">-- Chọn khóa học --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.progress || 0}%)
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Quiz hoặc Flashcard của Khóa học */}
              {selectedCourseId && newEventType === "quiz" && (
                <div>
                  <label className="block text-xs font-bold text-[#0056D2] mb-1">
                    Chọn bài Quiz
                  </label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => {
                      setSelectedItemId(e.target.value);
                    }}
                    className="w-full h-10 rounded-[7px] border border-purple-200 bg-purple-50/40 px-3 text-xs text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-400 cursor-pointer font-bold transition-all"
                  >
                    <option value="">-- Chọn bài kiểm tra / Quiz --</option>
                    {availableQuizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedCourseId && newEventType === "flashcard" && (
                <div>
                  <label className="block text-xs font-bold text-amber-600 mb-1">
                    Chọn Bộ Flashcard
                  </label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => {
                      setSelectedItemId(e.target.value);
                    }}
                    className="w-full h-10 rounded-[7px] border border-amber-200 bg-amber-50/40 px-3 text-xs text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer font-bold transition-all"
                  >
                    <option value="">-- Chọn Bộ Flashcard --</option>
                    {availableFlashcards.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Ngày */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ngày làm bài
                </label>
                <input
                  type="date"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs text-slate-800 bg-slate-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] cursor-pointer transition-all font-medium"
                />
              </div>

              {/* Thời gian */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thời gian
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={newEventStartTime}
                    onChange={(e) => setNewEventStartTime(e.target.value)}
                    className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] font-medium bg-slate-50/30 cursor-pointer"
                  />
                  <span className="text-slate-400 font-bold">—</span>
                  <input
                    type="time"
                    value={newEventEndTime}
                    onChange={(e) => setNewEventEndTime(e.target.value)}
                    className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] font-medium bg-slate-50/30 cursor-pointer"
                  />
                </div>
              </div>

              {/* Lặp lại trong tháng */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lặp lại
                </label>
                <select
                  value={newEventRepeat}
                  onChange={(e) => setNewEventRepeat(e.target.value)}
                  className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs text-slate-800 bg-slate-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] cursor-pointer transition-all font-medium"
                >
                  <option value="none">Không lặp lại</option>
                  <option value="daily">Mỗi ngày trong tháng</option>
                  <option value="weekly">Mỗi tuần trong tháng</option>
                </select>
              </div>

              {/* Ghi chú */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ghi chú (không bắt buộc)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ghi chú thêm..."
                  value={newEventDetail}
                  onChange={(e) => setNewEventDetail(e.target.value)}
                  className="w-full rounded-[7px] border border-slate-200 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2]"
                />
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-[7px] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold transition-all shadow-md cursor-pointer"
                >
                  Thêm sự kiện
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ══════════════════════════════════════════════════════════════════
          4. EVENT DETAIL MODAL
         ══════════════════════════════════════════════════════════════════ */}
      {selectedEvent && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className={`px-5 py-4 ${selectedEvent.urgent ? "bg-rose-50 border-b border-rose-100" : "bg-blue-50 border-b border-blue-100"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`h-2 w-2 rounded-full ${EVENT_TYPE_STYLE[selectedEvent.type]?.dot || "bg-blue-500"}`} />
                    <span className={`text-xs font-bold uppercase tracking-wider ${EVENT_TYPE_STYLE[selectedEvent.type]?.color || "text-blue-600"}`}>
                      {EVENT_TYPE_LABELS[selectedEvent.type] || "Sự kiện"}
                    </span>
                    {selectedEvent.urgent && (
                      <span className="rounded-full bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5">Gấp</span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{selectedEvent.title}</h3>
                </div>
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/10 text-slate-500 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal body */}
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-100">
                  <CalendarDays className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-400 font-medium">Ngày</p>
                    <p className="text-xs font-bold text-slate-800">
                      {selectedEvent.date.split("-").reverse().join("/")}
                    </p>
                  </div>
                </div>
                {selectedEvent.time && (
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-100">
                    <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">Thời gian</p>
                      <p className="text-xs font-bold text-slate-800">{selectedEvent.time}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-100">
                <BookOpen className="h-4 w-4 text-[#0056D2] shrink-0" />
                <div>
                  <p className="text-[10px] text-slate-400 font-medium">Khóa học</p>
                  <p className="text-xs font-bold text-slate-800">{selectedEvent.course}</p>
                </div>
              </div>

              {selectedEvent.detail && (
                <div>
                  <p className="text-xs font-bold text-slate-500 mb-1">Chi tiết</p>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">{selectedEvent.detail}</p>
                </div>
              )}

              {/* CTA & Delete */}
              <div className="flex items-center gap-2 mt-3">
                {selectedEvent.link && (
                  <Link to={selectedEvent.link} onClick={() => setSelectedEvent(null)} className="flex-1">
                    <button className="w-full rounded-xl bg-[#0056D2] hover:bg-[#00419E] py-2.5 text-xs font-bold text-white transition-colors shadow-xs cursor-pointer">
                      Vào làm bài ngay →
                    </button>
                  </Link>
                )}
                <button
                  onClick={() => {
                    setEventsList((prev) => prev.filter((ev) => ev.id !== selectedEvent.id));
                    setSelectedEvent(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-colors cursor-pointer"
                  title="Xóa sự kiện này khỏi lịch"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
