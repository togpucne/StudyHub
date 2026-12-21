import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  X,
  Plus,
  Layers,
  Trash2,
  Calendar as CalendarIcon
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { flashcardService, FlashcardSetData } from "@/services/flashcard/flashcard.service";
import type { UdemyCourse } from "@/types";
import { useAuth } from "@/context/AuthContext";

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

const INITIAL_EVENTS: CalEvent[] = [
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
  lesson: { color: "text-emerald-600", icon: BookOpen, dot: "bg-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200" },
  material: { color: "text-amber-600", icon: BookOpen, dot: "bg-amber-500", bg: "bg-amber-50", border: "border-amber-200" },
};

const DAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const MONTHS_VI = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4",
  "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8",
  "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

export default function CalendarPage() {
  const { user } = useAuth();
  const userAccountKey = user?.id || (user as any)?._id || user?.email || "anonymous";

  const [courses, setCourses] = useState<Array<UdemyCourse & { progress: number }>>([]);
  const [eventsList, setEventsList] = useState<CalEvent[]>([]);

  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null);

  // Add Modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newEventType, setNewEventType] = useState<CalEventType>("quiz");
  const [newEventDate, setNewEventDate] = useState(() => today.toISOString().slice(0, 10));
  const [newEventRepeat, setNewEventRepeat] = useState("none");
  const [newEventDetail, setNewEventDetail] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedItemId, setSelectedItemId] = useState<string>("");

  const [availableQuizzes, setAvailableQuizzes] = useState<Array<{ id: string; title: string }>>([]);
  const [availableFlashcards, setAvailableFlashcards] = useState<Array<{ id: string; title: string }>>([]);

  useEffect(() => {
    async function load() {
      const data = await udemyCourseService.getMyEnrolledCourses();
      setCourses(data);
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
      console.warn("Error loading events", e);
    }

    if (courses && courses.length > 0) {
      const boughtTitles = courses.map((c) => c.title.trim().toLowerCase());
      const filteredSamples = INITIAL_EVENTS.filter((ev) =>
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
      console.warn(e);
    }
  }, [eventsList, userAccountKey]);

  // Unfinished courses fallback (keep courses bought by user)
  const unfinishedCourses = courses;

  useEffect(() => {
    if (!selectedCourseId) {
      setAvailableQuizzes([]);
      setAvailableFlashcards([]);
      return;
    }

    const courseObj = courses.find((c) => c.id === selectedCourseId);
    if (!courseObj) return;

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

    if (quizzes.length === 0) {
      quizzes.push(
        { id: `q_${selectedCourseId}_1`, title: `Bài kiểm tra tiến độ — ${courseObj.title}` },
        { id: `q_${selectedCourseId}_2`, title: `Quiz ôn tập tổng hợp` }
      );
    }
    setAvailableQuizzes(quizzes);

    async function fetchCourseFlashcards() {
      try {
        const sets: FlashcardSetData[] = await flashcardService.getSets({ course_id: selectedCourseId });
        if (sets && sets.length > 0) {
          setAvailableFlashcards(sets.map((s) => ({ id: s.id || s._id || "", title: s.title })));
        } else {
          setAvailableFlashcards([
            { id: `fc_${selectedCourseId}_1`, title: `Bộ thẻ ghi nhớ — ${courseObj?.title}` },
          ]);
        }
      } catch (e) {
        setAvailableFlashcards([
          { id: `fc_${selectedCourseId}_1`, title: `Bộ thẻ ghi nhớ — ${courseObj?.title}` },
        ]);
      }
    }
    fetchCourseFlashcards();
  }, [selectedCourseId, courses]);

  // Calendar math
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
    return day === today.getDate() && calMonth === today.getMonth() && calYear === today.getFullYear();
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
    .slice(0, 6);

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

    const titleToUse = itemTitle || (newEventType === "quiz" ? "Quiz ôn tập" : "Thẻ ghi ôn tập");
    const baseDate = new Date(newEventDate);
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();

    const newEventsToCreate: CalEvent[] = [];

    if (newEventRepeat === "daily") {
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
          detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
          link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
          urgent: false,
        });
      }
    } else if (newEventRepeat === "weekly") {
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
          detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
          link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
          urgent: false,
        });
      }
    } else {
      newEventsToCreate.push({
        id: `custom_e_${Date.now()}`,
        date: newEventDate,
        title: titleToUse,
        type: newEventType,
        course: courseObj ? courseObj.title : "Tự do",
        courseId: selectedCourseId,
        itemId: selectedItemId,
        detail: newEventDetail.trim() || (itemTitle ? `Mục chọn: ${itemTitle}` : ""),
        link: newEventType === "quiz" ? "/student/quizzes" : "/student/flashcards",
        urgent: false,
      });
    }

    setEventsList((prev) => [...newEventsToCreate, ...prev]);
    setNewEventDetail("");
    setSelectedCourseId("");
    setSelectedItemId("");
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Lịch học trực tuyến</h1>
          <p className="text-xs text-slate-500 mt-1">Theo dõi hạn nộp bài, thời gian kiểm tra và tự xếp lịch ôn tập thẻ ghi / quiz</p>
        </div>
        <button
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold transition-all shadow-md cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Thêm sự kiện
        </button>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-3 bg-white border border-slate-200/80 rounded-[7px] overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/50">
            <button onClick={prevMonth} className="flex h-8 w-8 items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-600 cursor-pointer">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-extrabold text-slate-900">{MONTHS_VI[calMonth]} {calYear}</span>
            <button onClick={nextMonth} className="flex h-8 w-8 items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-600 cursor-pointer">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/30">
            {DAYS_VI.map((d) => (
              <div key={d} className="py-2.5 text-center text-[11px] font-bold text-slate-400">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-slate-100">
            {cells.map((day, idx) => {
              const dayEvents = day ? eventsOnDay(day) : [];
              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (!day) return;
                    setNewEventDate(toISO(day));
                    setAddModalOpen(true);
                  }}
                  className={`min-h-[100px] p-1.5 border-b border-slate-100 ${day ? "hover:bg-slate-50/80 cursor-pointer" : "bg-slate-50/30"}`}
                >
                  {day && (
                    <>
                      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold mb-1 ${isToday(day) ? "bg-[#0056D2] text-white" : "text-slate-700"}`}>
                        {day}
                      </span>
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
                              className={`w-full flex items-center gap-1 rounded px-1.5 py-0.5 text-left truncate cursor-pointer border text-[10px] font-semibold ${style.bg} ${style.border} ${style.color}`}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                              <span className="truncate">{ev.title}</span>
                            </button>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span className="text-[10px] text-slate-400 font-medium block">+{dayEvents.length - 3} khác</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] overflow-hidden h-fit shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Danh sách sắp tới</h4>
          </div>
          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {upcomingEvents.map((ev) => {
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
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{ev.course}</p>
                    <p className="text-[10px] text-slate-400">{ev.date.split("-").reverse().join("/")} {ev.time ? `• ${ev.time}` : ""}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ADD MODAL */}
      {addModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs" onClick={() => setAddModalOpen(false)}>
          <div className="relative w-full max-w-lg bg-white rounded-[7px] shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95" onClick={(e) => e.stopPropagation()}>
            <div className="relative flex items-center justify-center px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-base font-bold text-slate-900 text-center">Thêm sự kiện lịch</h3>
              <button onClick={() => setAddModalOpen(false)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
            </div>

            <form onSubmit={handleAddEvent} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Loại sự kiện</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => setNewEventType("quiz")} className={`p-3 rounded-[7px] border text-xs font-bold flex items-center justify-center gap-2 ${newEventType === "quiz" ? "border-[#0056D2] bg-blue-50/80 text-[#0056D2]" : "border-slate-200 bg-slate-50/50"}`}>
                    <ClipboardList className="h-4 w-4 text-purple-600" /> Quiz tự tạo / Khóa học
                  </button>
                  <button type="button" onClick={() => setNewEventType("flashcard")} className={`p-3 rounded-[7px] border text-xs font-bold flex items-center justify-center gap-2 ${newEventType === "flashcard" ? "border-[#0056D2] bg-blue-50/80 text-[#0056D2]" : "border-slate-200 bg-slate-50/50"}`}>
                    <Layers className="h-4 w-4 text-amber-500" /> Thẻ ghi ôn tập
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Chọn khóa học đang học (Chưa xong)</label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => { setSelectedCourseId(e.target.value); setSelectedItemId(""); }}
                  className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs bg-slate-50/30 focus:bg-white focus:border-[#0056D2]"
                >
                  <option value="">-- Chọn khóa học chưa hoàn thành --</option>
                  {unfinishedCourses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title} ({c.progress || 0}% tiến độ)</option>
                  ))}
                </select>
              </div>

              {selectedCourseId && newEventType === "quiz" && (
                <div>
                  <label className="block text-xs font-bold text-[#0056D2] mb-1">Chọn Quiz trong khóa học</label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    className="w-full h-10 rounded-[7px] border border-purple-200 bg-purple-50/40 px-3 text-xs text-purple-900 font-bold"
                  >
                    <option value="">-- Chọn bài quiz / kiểm tra --</option>
                    {availableQuizzes.map((q) => (
                      <option key={q.id} value={q.id}>{q.title}</option>
                    ))}
                  </select>
                </div>
              )}

              {selectedCourseId && newEventType === "flashcard" && (
                <div>
                  <label className="block text-xs font-bold text-amber-600 mb-1">Chọn Bộ thẻ ghi trong khóa học</label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    className="w-full h-10 rounded-[7px] border border-amber-200 bg-amber-50/40 px-3 text-xs text-amber-900 font-bold"
                  >
                    <option value="">-- Chọn Bộ thẻ ghi --</option>
                    {availableFlashcards.map((f) => (
                      <option key={f.id} value={f.id}>{f.title}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ngày làm bài</label>
                <input type="date" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)} className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs" />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Lặp lại (trong tháng)</label>
                <select
                  value={newEventRepeat}
                  onChange={(e) => setNewEventRepeat(e.target.value)}
                  className="w-full h-10 rounded-[7px] border border-slate-200 px-3 text-xs bg-slate-50/30 font-medium"
                >
                  <option value="none">Không lặp lại</option>
                  <option value="daily">Mỗi ngày trong tháng</option>
                  <option value="weekly">Mỗi tuần trong tháng</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setAddModalOpen(false)} className="px-4 py-2 rounded-[7px] text-xs font-bold text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 rounded-[7px] bg-[#0056D2] text-white text-xs font-bold">Thêm sự kiện</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* DETAIL MODAL */}
      {selectedEvent && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs" onClick={() => setSelectedEvent(null)}>
          <div className="relative w-full max-w-md bg-white rounded-[7px] shadow-2xl border border-slate-200 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 space-y-4 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm text-slate-900">{selectedEvent.title}</span>
                <button onClick={() => setSelectedEvent(null)}><X className="h-4 w-4 text-slate-400" /></button>
              </div>
              <p className="text-slate-600">Khóa học: <strong>{selectedEvent.course}</strong></p>
              <p className="text-slate-600">Ngày: <strong>{selectedEvent.date}</strong></p>
              <div className="flex items-center gap-2 mt-2">
                {selectedEvent.link && (
                  <Link to={selectedEvent.link} onClick={() => setSelectedEvent(null)} className="flex-1">
                    <button className="w-full py-2.5 bg-[#0056D2] hover:bg-[#00419E] text-white rounded-[7px] font-bold transition-colors cursor-pointer">
                      Vào làm bài ngay →
                    </button>
                  </Link>
                )}
                <button
                  onClick={() => {
                    setEventsList((prev) => prev.filter((ev) => ev.id !== selectedEvent.id));
                    setSelectedEvent(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[7px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold transition-colors cursor-pointer"
                  title="Xóa sự kiện"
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
