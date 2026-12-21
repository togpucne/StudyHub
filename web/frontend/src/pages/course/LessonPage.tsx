import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Lock,
  MessageSquare,
  Play,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const sidebarLessons = [
  { id: "1", title: "Giới thiệu về Cấu trúc dữ liệu", duration: "15:30", completed: true, locked: false },
  { id: "2", title: "Mảng và Linked List", duration: "22:45", completed: true, locked: false },
  { id: "3", title: "Binary Search Tree", duration: "28:00", completed: false, locked: false, active: true },
  { id: "4", title: "AVL Tree", duration: "35:20", completed: false, locked: true },
  { id: "5", title: "Graph — BFS và DFS", duration: "30:15", completed: false, locked: true },
];

export default function LessonPage() {
  const { courseId } = useParams();
  const [aiOpen, setAiOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="space-y-4 pb-10">

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
        <Link to="/student/courses" className="hover:text-[#0056D2] transition-colors">Khóa học</Link>
        <span>/</span>
        <Link to={`/student/courses/${courseId}`} className="hover:text-[#0056D2] transition-colors">Cấu trúc dữ liệu</Link>
        <span>/</span>
        <span className="text-slate-700">Binary Search Tree</span>
      </nav>

      {/* ── Main Layout: Sidebar + Content ── */}
      <div className={cn("grid gap-5 transition-all", sidebarCollapsed ? "lg:grid-cols-[0fr_1fr]" : "lg:grid-cols-[280px_1fr]")}>

        {/* ── Sidebar ── */}
        <div className={cn("overflow-hidden transition-all duration-300", sidebarCollapsed ? "w-0 opacity-0 pointer-events-none" : "w-full opacity-100")}>
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Nội dung bài học</h3>
              <span className="text-[10px] text-slate-400 font-medium">
                {sidebarLessons.filter(l => l.completed).length}/{sidebarLessons.length} hoàn thành
              </span>
            </div>
            <div>
              {sidebarLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 cursor-pointer transition-colors",
                    lesson.active ? "bg-blue-50 border-l-2 border-l-[#0056D2]" : "hover:bg-slate-50",
                    lesson.locked && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <div className="shrink-0">
                    {lesson.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : lesson.locked ? (
                      <Lock className="h-4 w-4 text-slate-300" />
                    ) : (
                      <div className={cn("h-4 w-4 rounded-full border-2", lesson.active ? "border-[#0056D2] bg-[#0056D2]/10" : "border-slate-300")} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-xs font-medium truncate", lesson.active ? "text-[#0056D2]" : lesson.locked ? "text-slate-400" : "text-slate-700")}>
                      {lesson.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{lesson.duration}</p>
                  </div>
                  {lesson.active && <Play className="h-3.5 w-3.5 text-[#0056D2] shrink-0" />}
                </div>
              ))}
            </div>

            {/* Materials in sidebar */}
            <div className="border-t border-slate-100 px-4 py-3 space-y-2">
              <h4 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Tài liệu bài này</h4>
              {["Slide BST.pdf", "Code mẫu.zip"].map((file) => (
                <div key={file} className="flex items-center gap-2 py-1">
                  <FileText className="h-3.5 w-3.5 text-red-400 shrink-0" />
                  <span className="text-xs text-slate-600 truncate flex-1">{file}</span>
                  <button className="text-[10px] font-medium text-[#0056D2] hover:underline shrink-0">Tải</button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Main Content ── */}
        <div className="space-y-5 min-w-0">

          {/* Toggle Sidebar Button */}
          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
              {sidebarCollapsed ? "Hiện danh sách bài" : "Ẩn danh sách bài"}
            </button>
          </div>

          {/* Video Player */}
          <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-900 shadow-sm">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-white space-y-3">
                <button className="h-16 w-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mx-auto hover:bg-white/30 transition-colors">
                  <Play className="h-7 w-7 fill-white ml-0.5" />
                </button>
                <div>
                  <p className="text-base font-semibold">Binary Search Tree</p>
                  <p className="text-sm text-white/60">28:00 · Video bài giảng</p>
                </div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="absolute bottom-0 inset-x-0">
              <div className="h-1 bg-white/20">
                <div className="h-full w-[45%] bg-[#0056D2]" />
              </div>
              {/* Controls bar */}
              <div className="bg-black/60 backdrop-blur-sm px-4 py-2 flex items-center justify-between">
                <span className="text-xs text-white/70 font-medium">12:36 / 28:00</span>
                <div className="flex items-center gap-3 text-xs text-white/70 font-medium">
                  <span>1x tốc độ</span>
                  <span>HD</span>
                </div>
              </div>
            </div>
          </div>

          {/* Lesson Title */}
          <div>
            <h1 className="text-lg font-bold text-slate-900">Binary Search Tree (BST)</h1>
            <p className="text-sm text-slate-500 mt-1">Chương 2 · Bài 3 trong 6</p>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="overview">
            <TabsList className="w-full sm:w-auto bg-transparent border-b border-slate-200 rounded-none p-0 h-auto gap-0">
              {["overview", "notes", "qa"].map((tab) => {
                const labels: Record<string, string> = { overview: "Tổng quan", notes: "Ghi chú của tôi", qa: "Hỏi đáp" };
                return (
                  <TabsTrigger
                    key={tab}
                    value={tab}
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#0056D2] data-[state=active]:text-[#0056D2] data-[state=active]:shadow-none px-4 py-2.5 text-sm font-medium text-slate-500 data-[state=active]:bg-transparent"
                  >
                    {labels[tab]}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            <TabsContent value="overview">
              <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4 mt-4">
                <h2 className="text-sm font-semibold text-slate-900">Về bài học này</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Binary Search Tree là cấu trúc dữ liệu cây nhị phân trong đó mỗi node có tối đa hai con.
                  Với mỗi node, tất cả giá trị ở cây con trái nhỏ hơn node, và tất cả giá trị ở cây con phải lớn hơn node.
                </p>
                <pre className="bg-slate-50 border border-slate-100 rounded-lg p-4 text-xs text-slate-700 overflow-x-auto font-mono leading-relaxed">
{`class Node {
  constructor(value) {
    this.value = value;
    this.left = null;
    this.right = null;
  }
}

class BST {
  insert(value) { /* ... */ }
  search(value) { /* ... */ }
  delete(value) { /* ... */ }
}`}
                </pre>
                <p className="text-sm text-slate-600 leading-relaxed">
                  <strong className="font-semibold text-slate-800">Độ phức tạp:</strong>{" "}
                  Search, Insert, Delete — O(h) với h là chiều cao cây. Trung bình O(log n), xấu nhất O(n).
                </p>
              </div>
            </TabsContent>

            <TabsContent value="notes">
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 mt-4 space-y-3">
                <p className="text-xs text-slate-400 font-medium">Ghi chú sẽ được lưu tự động khi bạn nhập</p>
                <textarea
                  className="w-full min-h-[180px] rounded-lg border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] transition-all placeholder:text-slate-400"
                  placeholder="Viết ghi chú của bạn tại đây... (Ví dụ: BST property: left < root < right)"
                  defaultValue="BST property: left < root < right&#10;Inorder traversal cho kết quả sorted"
                />
                <button className="text-xs font-semibold text-[#0056D2] hover:underline">
                  Lưu ghi chú
                </button>
              </div>
            </TabsContent>

            <TabsContent value="qa">
              <div className="bg-white border border-slate-200/80 rounded-xl p-10 mt-4 text-center space-y-3">
                <MessageSquare className="h-9 w-9 mx-auto text-slate-200" />
                <p className="text-sm font-medium text-slate-500">Đặt câu hỏi về bài học này</p>
                <p className="text-xs text-slate-400">Giảng viên và học viên khác sẽ trả lời bạn sớm nhất có thể.</p>
                <button className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-200 text-slate-600 px-4 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors">
                  Viết câu hỏi
                </button>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ── Bottom Navigation ── */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors">
          <ChevronLeft className="h-4 w-4" />
          Bài trước
        </button>

        <button className="inline-flex items-center gap-2 rounded-lg bg-[#0056D2] hover:bg-[#00419E] px-5 py-2.5 text-sm font-semibold text-white transition-colors">
          Đánh dấu hoàn thành & Bài tiếp theo
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* ── AI Floating Button ── */}
      <button
        onClick={() => setAiOpen(!aiOpen)}
        className="fixed bottom-24 lg:bottom-8 right-6 h-13 w-13 rounded-full bg-[#0056D2] shadow-lg flex items-center justify-center text-white hover:bg-[#00419E] transition-colors z-50 hover:scale-105 duration-200"
        style={{ height: "52px", width: "52px" }}
        title="AI Study Assistant"
      >
        <Sparkles className="h-5 w-5" />
      </button>

      {/* AI Chat Panel */}
      {aiOpen && (
        <div className="fixed bottom-40 lg:bottom-24 right-6 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between bg-[#0056D2] px-4 py-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4" /> AI Study Assistant
            </h3>
            <button
              onClick={() => setAiOpen(false)}
              className="text-white/70 hover:text-white text-xs font-medium"
            >
              Đóng
            </button>
          </div>
          <div className="p-4 space-y-3 max-h-60 overflow-y-auto">
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-sm text-slate-700">
              Xin chào! Tôi có thể giúp bạn hiểu bài Binary Search Tree. Hãy hỏi tôi bất cứ điều gì! 🌟
            </div>
          </div>
          <div className="p-3 border-t border-slate-100">
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] transition-all placeholder:text-slate-400"
                placeholder="Hỏi về bài học..."
              />
              <button className="rounded-lg bg-[#0056D2] px-3 py-2 text-sm font-semibold text-white hover:bg-[#00419E] transition-colors">
                Gửi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
