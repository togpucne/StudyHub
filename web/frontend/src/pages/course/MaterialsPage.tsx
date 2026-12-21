import { useState } from "react";
import { BookOpen, Download, FileText, Play, Search, FileCode } from "lucide-react";
import { toast } from "sonner";

const materials = [
  { id: "1", name: "Slide Chương 1 — Giới thiệu JavaScript & Lập trình Web.pdf", type: "PDF", size: "2.4 MB", course: "Cấu trúc dữ liệu", date: "15/06/2026" },
  { id: "2", name: "Video bài giảng Cây tìm kiếm nhị phân BST.mp4", type: "Video", size: "156 MB", course: "Cấu trúc dữ liệu", date: "16/06/2026" },
  { id: "3", name: "Source Code Examples React Hooks & State.zip", type: "Code", size: "1.8 MB", course: "React Web", date: "18/06/2026" },
  { id: "4", name: "Bài tập SQL nâng cao & Truy vấn nâng cao.pdf", type: "PDF", size: "890 KB", course: "Cơ sở dữ liệu", date: "20/06/2026" },
  { id: "5", name: "Slide Machine Learning & Đánh giá mô hình AI.pptx", type: "Slide", size: "5.2 MB", course: "Machine Learning", date: "22/06/2026" },
];

const typeFilters = ["Tất cả", "PDF", "Video", "Slide", "Code"];

export default function MaterialsPage() {
  const [selectedFilter, setSelectedFilter] = useState("Tất cả");
  const [search, setSearch] = useState("");

  const filteredMaterials = materials.filter((m) => {
    const matchesFilter = selectedFilter === "Tất cả" || m.type === selectedFilter;
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) || m.course.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const handleDownload = (fileName: string) => {
    toast.success(`Đang tải xuống tệp: ${fileName}`);
  };

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Tài liệu học tập
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Tổng hợp {materials.length} tài liệu bài giảng, video và bài tập từ các khóa học
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-5 overflow-x-auto border-b border-slate-200 scrollbar-none">
          {typeFilters.map((f) => (
            <button
              key={f}
              onClick={() => setSelectedFilter(f)}
              className={`shrink-0 border-b-2 px-0 py-3 text-xs font-bold transition-colors ${
                selectedFilter === f
                  ? "border-slate-950 text-slate-950"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Tìm kiếm tài liệu bài giảng, tệp PDF, video..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-10 rounded-2xl border border-slate-200/80 bg-white pl-10 pr-4 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 shadow-sm"
        />
      </div>

      {/* Unified Combined Soft-Card Container (HIỆN CHUNG TRONG 1 KHUNG KHÔNG BỊ PADDING RỜI) */}
      <div className="soft-card overflow-hidden border border-slate-200/80 shadow-md">
        <div className="p-3.5 bg-slate-50/80 border-b border-slate-200/80 grid grid-cols-12 gap-2 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
          <div className="col-span-6 sm:col-span-7">Tên tài liệu</div>
          <div className="col-span-3 sm:col-span-3">Môn học / Dung lượng</div>
          <div className="col-span-3 sm:col-span-2 text-right">Thao tác</div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredMaterials.map((mat) => {
            const isPdf = mat.type === "PDF";
            const isVideo = mat.type === "Video";
            const isSlide = mat.type === "Slide";

            return (
              <div
                key={mat.id}
                className="p-3.5 sm:p-4 grid grid-cols-12 gap-2 items-center hover:bg-blue-50/40 transition-colors group"
              >
                {/* File Icon & Name */}
                <div className="col-span-6 sm:col-span-7 flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-xs ${
                      isPdf
                        ? "bg-rose-50 text-rose-600 border border-rose-100"
                        : isVideo
                        ? "bg-blue-50 text-[#0056D2] border border-blue-100"
                        : isSlide
                        ? "bg-amber-50 text-amber-600 border border-amber-100"
                        : "bg-emerald-50 text-emerald-600 border border-emerald-100"
                    }`}
                  >
                    {isPdf && <FileText className="h-4.5 w-4.5" />}
                    {isVideo && <Play className="h-4.5 w-4.5" />}
                    {isSlide && <BookOpen className="h-4.5 w-4.5" />}
                    {!isPdf && !isVideo && !isSlide && <FileCode className="h-4.5 w-4.5" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate group-hover:text-[#0056D2] transition-colors leading-snug">
                      {mat.name}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">Đăng ngày {mat.date}</p>
                  </div>
                </div>

                {/* Course & Size */}
                <div className="col-span-3 sm:col-span-3 min-w-0">
                  <span className="text-[10px] font-extrabold uppercase text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 inline-block truncate">
                    {mat.course}
                  </span>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{mat.size}</p>
                </div>

                {/* Download Button */}
                <div className="col-span-3 sm:col-span-2 text-right">
                  <button
                    onClick={() => handleDownload(mat.name)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0056D2] text-slate-700 hover:text-white text-xs font-bold transition-all shadow-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tải về</span>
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
