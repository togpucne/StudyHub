import { useCallback, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ImportResult {
  added: number;
  skipped: number;
  message: string;
}

interface FileImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the selected File; should call the API and return result */
  onImport: (file: File) => Promise<ImportResult>;
  title?: string;
  mode?: "all" | "rubric";
  quizType?: "multiple_choice" | "essay" | "project";
}

const ACCEPTED_EXTS = ["xlsx", "xls", "csv", "docx", "pdf"];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MC_SAMPLE_TEXT = `Câu 1: Stack hoạt động theo nguyên tắc nào?
A. FIFO
B. LIFO
C. Random
D. Circular
Đáp án: B
Độ khó: Dễ
Lời giải: Stack hoạt động theo nguyên tắc Last In First Out, phần tử vào sau ra trước.

Câu 26: Thủ đô của Việt Nam là [...] 
Đáp án: Hà Nội 
Độ khó: Dễ 
Lời giải: Hà Nội là thủ đô của nước CHXHCN Việt Nam.

Câu 27: Anh em [...] thể tay [...]
Đáp án: như | chân
Độ khó: Dễ 
Lời giải: Tục ngữ về tình anh em`;

const ESSAY_SAMPLE_TEXT = `Câu 1: Hãy nêu cảm nghĩ về nghành IT?
Đáp án:
- Ý 1: Đây là nghành em mơ ước
- Ý 2: Em luôn khao khát cống hiến kiếm tiền nhiều từ IT 
Tổng điểm: 4.0
Rubrics:
Tiêu chí 1: Giải thích vòng lặp (1 điểm)
- Xuất sắc (1đ): Giải thích đầy đủ cách vòng lặp duyệt qua từng phần tử.
- Tốt (0.75đ): Giải thích đúng nhưng còn thiếu một phần.
- Đạt (0.5đ): Nêu được ý chính về việc duyệt mảng.
- Chưa đạt (0đ): Không giải thích đúng cách hoạt động của vòng lặp.
Tiêu chí 2: Giải thích điều kiện kiểm tra số chẵn (1 điểm)
- Xuất sắc (1đ): Giải thích chính xác phép chia lấy dư và điều kiện === 0.
- Tốt (0.75đ): Hiểu đúng điều kiện nhưng giải thích chưa đầy đủ.
- Đạt (0.5đ): Biết điều kiện dùng để kiểm tra số chẵn.`;

const RUBRIC_ONLY_WORD_TEXT = `Rubrics:
Tiêu chí 1: Giải thích vòng lặp (1 điểm)
- Xuất sắc (1đ): Giải thích đầy đủ cách vòng lặp duyệt qua từng phần tử.
- Tốt (0.75đ): Giải thích đúng nhưng còn thiếu một phần.
- Đạt (0.5đ): Nêu được ý chính về việc duyệt mảng.
- Chưa đạt (0đ): Không giải thích đúng cách hoạt động của vòng lặp.

Tiêu chí 2: Giải thích điều kiện kiểm tra số chẵn (1 điểm)
- Xuất sắc (1đ): Giải thích chính xác phép chia lấy dư và điều kiện === 0.
- Tốt (0.75đ): Hiểu đúng điều kiện nhưng giải thích chưa đầy đủ.
- Đạt (0.5đ): Biết điều kiện dùng để kiểm tra số chẵn.`;

export default function FileImportModal({
  open,
  onOpenChange,
  onImport,
  title,
  mode = "all",
  quizType = "multiple_choice",
}: FileImportModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"excel" | "word">("excel");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEssay = mode === "rubric" || quizType === "essay";

  const modalTitle =
    title ||
    (mode === "rubric"
      ? "Import bảng Rubric chấm điểm từ file"
      : isEssay
      ? "Import câu hỏi tự luận từ file"
      : "Import câu hỏi trắc nghiệm từ file");

  const resetState = () => {
    setSelectedFile(null);
    setResult(null);
    setError(null);
    setUploading(false);
  };

  const handleClose = () => {
    if (!uploading) {
      resetState();
      onOpenChange(false);
    }
  };

  const validateFile = (file: File): string | null => {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ACCEPTED_EXTS.includes(ext)) {
      return `Định dạng .${ext} không được hỗ trợ. Vui lòng nạp file .xlsx, .csv, .docx hoặc .pdf`;
    }
    if (file.size > 10 * 1024 * 1024) {
      return "Dung lượng file vượt quá giới hạn 10 MB";
    }
    return null;
  };

  const handleFile = (file: File) => {
    const err = validateFile(file);
    if (err) {
      setError(err);
      setSelectedFile(null);
      return;
    }
    setError(null);
    setResult(null);
    setSelectedFile(file);
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) handleFile(file);
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    try {
      setUploading(true);
      setError(null);
      const res = await onImport(selectedFile);
      setResult(res);
      setSelectedFile(null);
    } catch (err: any) {
      setError(
        err?.message ||
          "File không đúng định dạng câu hỏi. Vui lòng xem kỹ hướng dẫn cấu trúc mẫu bên dưới."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    const csvRows =
      mode === "rubric"
        ? [
            ["STT / Tiêu đề (Cột A)", "Nội dung chi tiết (Cột B)"],
            ["Rubrics:", ""],
            ["Tiêu chí 1:", "Giải thích vòng lặp (1 điểm)"],
            ["- Xuất sắc (1đ):", "Giải thích đầy đủ cách vòng lặp duyệt qua từng phần tử."],
            ["- Tốt (0.75đ):", "Giải thích đúng nhưng còn thiếu một phần."],
            ["- Đạt (0.5đ):", "Nêu được ý chính về việc duyệt mảng."],
            ["- Chưa đạt (0đ):", "Không giải thích đúng cách hoạt động của vòng lặp."],
            ["Tiêu chí 2:", "Giải thích điều kiện kiểm tra số chẵn (1 điểm)"],
            ["- Xuất sắc (1đ):", "Giải thích chính xác phép chia lấy dư và điều kiện === 0."],
            ["- Tốt (0.75đ):", "Hiểu đúng điều kiện nhưng giải thích chưa đầy đủ."],
            ["- Đạt (0.5đ):", "Biết điều kiện dùng để kiểm tra số chẵn."]
          ]
        : isEssay
        ? [
            ["STT / Tiêu đề (Cột A)", "Nội dung chi tiết (Cột B)"],
            ["Câu 1:", "Hãy nêu cảm nghĩ về nghành IT?"],
            [
              "Đáp án:",
              "- Ý 1: Đây là nghành em mơ ước\n- Ý 2: Em luôn khao khát cống hiến kiếm tiền nhiều từ IT"
            ],
            ["Tổng điểm:", "4.0"],
            ["Rubrics:", ""],
            ["Tiêu chí 1:", "Giải thích vòng lặp (1 điểm)"],
            ["- Xuất sắc (1đ):", "Giải thích đầy đủ cách vòng lặp duyệt qua từng phần tử."],
            ["- Tốt (0.75đ):", "Giải thích đúng nhưng còn thiếu một phần."],
            ["- Đạt (0.5đ):", "Nêu được ý chính về việc duyệt mảng."],
            ["- Chưa đạt (0đ):", "Không giải thích đúng cách hoạt động của vòng lặp."],
            ["Tiêu chí 2:", "Giải thích điều kiện kiểm tra số chẵn (1 điểm)"],
            ["- Xuất sắc (1đ):", "Giải thích chính xác phép chia lấy dư và điều kiện === 0."],
            ["- Tốt (0.75đ):", "Hiểu đúng điều kiện nhưng giải thích chưa đầy đủ."],
            ["- Đạt (0.5đ):", "Biết điều kiện dùng để kiểm tra số chẵn."]
          ]
        : [
            ["STT / Tiêu đề (Cột A)", "Nội dung chi tiết (Cột B)"],
            ["Câu 1:", "Stack hoạt động theo nguyên tắc nào?"],
            ["A.", "FIFO"],
            ["B.", "LIFO"],
            ["C.", "Random"],
            ["D.", "Circular"],
            ["Đáp án:", "B"],
            ["Độ khó:", "Dễ"],
            ["Lời giải:", "Stack hoạt động theo nguyên tắc Last In First Out, phần tử vào sau ra trước."],
            ["", ""],
            ["Câu 26:", "Thủ đô của Việt Nam là [...]"],
            ["Đáp án:", "Hà Nội"],
            ["Độ khó:", "Dễ"],
            ["Lời giải:", "Hà Nội là thủ đô của nước CHXHCN Việt Nam."],
            ["", ""],
            ["Câu 27:", "Anh em [...] thể tay [...]"],
            ["Đáp án:", "như | chân"],
            ["Độ khó:", "Dễ"],
            ["Lời giải:", "Tục ngữ về tình anh em"]
          ];

    const csvString = csvRows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      mode === "rubric"
        ? "mau_rubric_cham_diem.csv"
        : isEssay
        ? "mau_cau_hoi_tu_luan.csv"
        : "mau_cau_hoi_trac_nghiem.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadWordSample = () => {
    const textContent =
      mode === "rubric"
        ? RUBRIC_ONLY_WORD_TEXT
        : isEssay
        ? ESSAY_SAMPLE_TEXT
        : MC_SAMPLE_TEXT;
    const blob = new Blob(["\uFEFF" + textContent], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      mode === "rubric"
        ? "mau_rubric_word.txt"
        : isEssay
        ? "mau_cau_hoi_tu_luan_word.txt"
        : "mau_cau_hoi_trac_nghiem_word.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl w-[90vw] max-h-[90vh] overflow-y-auto rounded-3xl p-0 bg-white border border-slate-200 shadow-xl font-sans">
        {/* Header - Navy Blue (#0056D2), Minimal Slate */}
        <div className="bg-[#0056D2] px-6 py-4 flex items-center justify-between">
          <div>
            <DialogHeader>
              <DialogTitle className="text-white text-base font-bold">
                {modalTitle}
              </DialogTitle>
            </DialogHeader>
            <p className="text-blue-100 text-xs mt-0.5 font-medium">
              Hỗ trợ tệp: Word (.docx) · PDF (.pdf) · Excel (.xlsx, .csv)
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={uploading}
            className="text-white/80 hover:text-white px-2 py-1 text-xs font-bold rounded cursor-pointer"
          >
            Đóng
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {/* Result Notification */}
          {result ? (
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-5 text-center space-y-3">
              <p className="font-bold text-[#0F172A] text-sm">{result.message}</p>
              <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-medium">
                <span className="bg-blue-50 text-[#0056D2] px-3 py-1 rounded-lg border border-blue-200 font-bold">
                  Đã nạp: {result.added} câu / tiêu chí
                </span>
                {result.skipped > 0 && (
                  <span className="bg-slate-200 text-slate-700 px-3 py-1 rounded-lg border border-slate-300 font-bold">
                    Bỏ qua: {result.skipped} câu trùng
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* Drop Zone */
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              className={`
                relative flex flex-col items-center justify-center gap-2 min-h-[110px]
                border-2 border-dashed rounded-xl p-4 cursor-pointer text-center
                transition-all duration-150 select-none
                ${
                  isDragging
                    ? "border-[#0056D2] bg-blue-50/70"
                    : selectedFile
                    ? "border-[#0056D2] bg-blue-50/30"
                    : "border-slate-300 bg-slate-50 hover:border-[#0056D2] hover:bg-slate-100/70"
                }
              `}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.docx,.pdf"
                className="hidden"
                onChange={handleInputChange}
              />

              {selectedFile ? (
                <div className="flex items-center justify-between w-full px-2">
                  <div className="text-left">
                    <p className="font-bold text-sm text-[#0F172A] truncate max-w-md">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatBytes(selectedFile.size)}
                    </p>
                    <p className="text-[11px] text-[#0056D2] font-extrabold mt-1">
                      Đã chọn tệp thành công
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      resetState();
                    }}
                    className="text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                </div>
              ) : (
                <div>
                  <p className="font-bold text-xs sm:text-sm text-[#0F172A]">
                    {isDragging
                      ? "Thả tệp vào đây"
                      : isEssay
                      ? "Nhấp để chọn tệp câu hỏi tự luận / Rubric hoặc kéo thả vào đây"
                      : "Nhấp để chọn tệp câu hỏi trắc nghiệm / điền từ hoặc kéo thả vào đây"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Định dạng hỗ trợ: Word (.docx), PDF (.pdf), Excel (.xlsx, .csv) — Tối đa 10MB
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 space-y-1">
              <p className="text-xs font-extrabold text-rose-900">
                Thông báo lỗi định dạng tệp:
              </p>
              <p className="text-xs text-rose-800 font-medium leading-relaxed">{error}</p>
            </div>
          )}

          {/* Format Guide & Tabs */}
          {!result && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveTab("excel")}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      activeTab === "excel"
                        ? "bg-white text-[#0056D2] border border-slate-200 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Mẫu Excel (2 Cột)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("word")}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      activeTab === "word"
                        ? "bg-white text-[#0056D2] border border-slate-200 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Mẫu Word / PDF / TXT
                  </button>
                </div>

                {activeTab === "excel" ? (
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="text-xs font-bold text-[#0056D2] hover:underline cursor-pointer"
                  >
                    Tải mẫu Excel (.csv)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDownloadWordSample}
                    className="text-xs font-bold text-[#0056D2] hover:underline cursor-pointer"
                  >
                    Tải mẫu Word/TXT (.txt)
                  </button>
                )}
              </div>

              {/* Tab 1: Excel Format */}
              {activeTab === "excel" && (
                <div className="border border-slate-200 rounded-xl overflow-hidden text-xs bg-white">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-[#0F172A] font-bold border-b border-slate-200 text-[11px]">
                        <th className="py-2 px-3 border-r border-slate-200 w-40">Cột A (Từ khóa)</th>
                        <th className="py-2 px-3">Cột B (Nội dung chi tiết)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono text-[11px] text-[#0F172A]">
                      {!isEssay ? (
                        <>
                          <tr className="bg-blue-50/40">
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-[#0056D2]">Câu 1:</td>
                            <td className="py-1.5 px-3 font-semibold">Stack hoạt động theo nguyên tắc nào?</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700">A.</td>
                            <td className="py-1 px-3">FIFO</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700">B.</td>
                            <td className="py-1 px-3">LIFO</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700">C.</td>
                            <td className="py-1 px-3">Random</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700">D.</td>
                            <td className="py-1 px-3">Circular</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 font-bold text-slate-900">Đáp án:</td>
                            <td className="py-1 px-3 font-bold text-[#0056D2]">B</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-600">Độ khó:</td>
                            <td className="py-1 px-3 text-slate-600">Dễ</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-600">Lời giải:</td>
                            <td className="py-1 px-3 text-slate-600">Stack hoạt động theo nguyên tắc Last In First Out...</td>
                          </tr>
                          <tr className="bg-slate-50">
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-[#0056D2]">Câu 26:</td>
                            <td className="py-1.5 px-3 font-semibold">Thủ đô của Việt Nam là [...]</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 font-bold text-slate-900">Đáp án:</td>
                            <td className="py-1 px-3 font-bold text-[#0056D2]">Hà Nội</td>
                          </tr>
                          <tr className="bg-slate-50">
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-[#0056D2]">Câu 27:</td>
                            <td className="py-1.5 px-3 font-semibold">Anh em [...] thể tay [...]</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 font-bold text-slate-900">Đáp án:</td>
                            <td className="py-1 px-3 font-bold text-[#0056D2]">như | chân</td>
                          </tr>
                        </>
                      ) : (
                        <>
                          <tr className="bg-blue-50/40">
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-[#0056D2]">Câu 1:</td>
                            <td className="py-1.5 px-3 font-semibold">Hãy nêu cảm nghĩ về nghành IT?</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-900">Đáp án:</td>
                            <td className="py-1.5 px-3 text-slate-800">- Ý 1: Đây là nghành em mơ ước<br/>- Ý 2: Em luôn khao khát cống hiến...</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 font-bold text-slate-900">Tổng điểm:</td>
                            <td className="py-1 px-3 font-bold text-[#0056D2]">4.0</td>
                          </tr>
                          <tr className="bg-slate-50">
                            <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-900">Tiêu chí 1:</td>
                            <td className="py-1.5 px-3 font-semibold text-slate-900">Giải thích vòng lặp (1 điểm)</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700 pl-4">- Xuất sắc (1đ):</td>
                            <td className="py-1 px-3">Giải thích đầy đủ cách vòng lặp duyệt qua từng phần tử.</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700 pl-4">- Tốt (0.75đ):</td>
                            <td className="py-1 px-3">Giải thích đúng nhưng còn thiếu một phần.</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700 pl-4">- Đạt (0.5đ):</td>
                            <td className="py-1 px-3">Nêu được ý chính về việc duyệt mảng.</td>
                          </tr>
                          <tr>
                            <td className="py-1 px-3 border-r border-slate-200 text-slate-700 pl-4">- Chưa đạt (0đ):</td>
                            <td className="py-1 px-3">Không giải thích đúng cách hoạt động của vòng lặp.</td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab 2: Word / PDF / TXT Format Preview */}
              {activeTab === "word" && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 font-mono text-[11px] text-[#0F172A] max-h-56 overflow-y-auto leading-relaxed whitespace-pre-wrap">
                  {mode === "rubric"
                    ? RUBRIC_ONLY_WORD_TEXT
                    : isEssay
                    ? ESSAY_SAMPLE_TEXT
                    : MC_SAMPLE_TEXT}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2 border-t border-slate-200">
            {result ? (
              <>
                <Button
                  variant="outline"
                  onClick={resetState}
                  className="flex-1 rounded-xl h-9 text-xs font-bold border-slate-300 cursor-pointer"
                >
                  Import thêm tệp khác
                </Button>
                <Button
                  onClick={handleClose}
                  className="flex-1 bg-[#0056D2] hover:bg-[#00419E] text-white rounded-xl h-9 text-xs font-bold cursor-pointer"
                >
                  Hoàn tất
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={handleClose}
                  disabled={uploading}
                  className="flex-1 rounded-xl h-9 text-xs font-semibold border-slate-300 cursor-pointer"
                >
                  Hủy bỏ
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={!selectedFile || uploading}
                  className="flex-1 bg-[#0056D2] hover:bg-[#00419E] text-white rounded-xl h-9 text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? "Đang xử lý..." : "Import ngay"}
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
