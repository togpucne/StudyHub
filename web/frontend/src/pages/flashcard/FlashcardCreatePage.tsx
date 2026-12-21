import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { flashcardService, Flashcard } from "@/services/flashcard/flashcard.service";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

export default function FlashcardCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";

  const { canAdd } = usePermission(isTeacher ? "t_flashcards" : "s_flashcards");

  if (!canAdd) {
    return <PermissionDeniedPage />;
  }

  // Core Metadata states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Flashcards list (default 2 cards)
  const [cards, setCards] = useState<Flashcard[]>([
    { front: "", back: "" },
    { front: "", back: "" },
  ]);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Import Dialog states
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [termSeparator, setTermSeparator] = useState<"tab" | "comma" | "custom">("tab");
  const [termSeparatorCustom, setTermSeparatorCustom] = useState("");
  const [cardSeparator, setCardSeparator] = useState<"newline" | "semicolon" | "custom">("newline");
  const [cardSeparatorCustom, setCardSeparatorCustom] = useState("");

  const addCard = () => {
    setCards((prev) => [...prev, { front: "", back: "" }]);
  };

  const deleteCard = (index: number) => {
    if (cards.length <= 1) {
      toast.error("Bộ thẻ ghi nhớ phải có ít nhất 1 thẻ!");
      return;
    }
    setCards((prev) => prev.filter((_, i) => i !== index));
  };

  const moveCardUp = (index: number) => {
    if (index <= 0) return;
    const updated = [...cards];
    const temp = updated[index];
    updated[index] = updated[index - 1];
    updated[index - 1] = temp;
    setCards(updated);
  };

  const moveCardDown = (index: number) => {
    if (index >= cards.length - 1) return;
    const updated = [...cards];
    const temp = updated[index];
    updated[index] = updated[index + 1];
    updated[index + 1] = temp;
    setCards(updated);
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    const updated = [...cards];
    const item = updated.splice(draggedIndex, 1)[0];
    updated.splice(index, 0, item);
    setDraggedIndex(index);
    setCards(updated);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleCardChange = (index: number, side: "front" | "back", value: string) => {
    setCards((prev) =>
      prev.map((card, i) => (i === index ? { ...card, [side]: value } : card))
    );
  };

  const swapAllCards = () => {
    setCards((prev) =>
      prev.map((card) => ({
        ...card,
        front: card.back,
        back: card.front,
      }))
    );
    toast.success("Đã đảo mặt tất cả các thẻ!");
  };

  const handleImportKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const value = importText;
      const newValue = value.substring(0, start) + "\t" + value.substring(end);
      setImportText(newValue);
      setTimeout(() => {
        if (e.currentTarget) {
          e.currentTarget.selectionStart = e.currentTarget.selectionEnd = start + 1;
        }
      }, 0);
    }
  };

  const parseImportText = (): Flashcard[] => {
    if (!importText.trim()) return [];

    let termSep = "\t";
    if (termSeparator === "comma") termSep = ",";
    else if (termSeparator === "custom") termSep = termSeparatorCustom || "\t";

    let cardSep = "\n";
    if (cardSeparator === "semicolon") cardSep = ";";
    else if (cardSeparator === "custom") cardSep = cardSeparatorCustom || "\n";

    const rawCards = importText.split(cardSep);
    const parsed: Flashcard[] = [];

    rawCards.forEach((rawLine) => {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine) return;

      const parts = trimmedLine.split(termSep);
      if (parts.length >= 2) {
        parsed.push({
          front: parts[0].trim(),
          back: parts.slice(1).join(termSep).trim(),
        });
      } else if (parts.length === 1 && parts[0].trim()) {
        parsed.push({
          front: parts[0].trim(),
          back: "",
        });
      }
    });

    return parsed;
  };

  const parsedPreview = parseImportText();

  const handleApplyImport = () => {
    if (parsedPreview.length === 0) {
      toast.error("Không tìm thấy dữ liệu hợp lệ để nhập!");
      return;
    }
    const cleanCurrent = cards.filter((c) => c.front.trim() || c.back.trim());
    setCards([...cleanCurrent, ...parsedPreview]);
    setShowImport(false);
    setImportText("");
    toast.success(`Đã nhập thành công ${parsedPreview.length} thẻ mới!`);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề cho học phần!");
      return;
    }

    const validCards = cards.filter((c) => c.front.trim() && c.back.trim());
    if (validCards.length === 0) {
      toast.error("Vui lòng điền thuật ngữ & định nghĩa của ít nhất 1 thẻ!");
      return;
    }

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        visibility: "public" as const,
        subject: "Chung",
        source: "manual" as const,
        cards: validCards,
      };

      const result = await flashcardService.createSet(payload);
      toast.success("Tạo học phần mới thành công!");
      const newId = result.set._id || result.set.id;
      navigate(`${basePath}/flashcards/${newId}`);
    } catch (err: any) {
      toast.error(err.message || "Không thể tạo học phần.");
    }
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <Link to={`${basePath}/flashcards`}>
            <button className="px-2.5 py-1 rounded-[7px] text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 cursor-pointer">
              Quay lại
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Tạo một học phần mới
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tạo thẻ thuật ngữ, định nghĩa cho bài học
            </p>
          </div>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowImport(true)}
            className="rounded-[7px] border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs h-9 px-3.5 cursor-pointer"
          >
            Nhập văn bản
          </Button>

          <Button
            onClick={() => handleSubmit()}
            className="rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs h-9 px-4 cursor-pointer shadow-none"
          >
            Tạo và lưu
          </Button>
        </div>
      </div>

      {/* TEXT IMPORT MODAL (PORTALED TO DOCUMENT.BODY) */}
      {showImport && createPortal(
        <div
          onClick={() => setShowImport(false)}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] bg-white text-slate-900 rounded-[7px] border border-slate-300 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Nhập dữ liệu{" "}
                <span className="text-xs text-slate-500 font-normal">
                  (Chép và dán từ Word, Excel, Docs, v.v.)
                </span>
              </h3>
              <button
                onClick={() => setShowImport(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              <textarea
                rows={6}
                placeholder={`Từ 1\tĐịnh nghĩa 1\nTừ 2\tĐịnh nghĩa 2\nTừ 3\tĐịnh nghĩa 3`}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                onKeyDown={handleImportKeyDown}
                className="w-full rounded-[7px] border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#0056D2] resize-none"
              />

              {/* Separators options */}
              <div className="grid md:grid-cols-2 gap-4 bg-slate-50 p-3 rounded-[7px] border border-slate-200">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700">Giữa thuật ngữ và định nghĩa:</Label>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={termSeparator === "tab"}
                        onChange={() => setTermSeparator("tab")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Tab</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={termSeparator === "comma"}
                        onChange={() => setTermSeparator("comma")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Phẩy (,)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={termSeparator === "custom"}
                        onChange={() => setTermSeparator("custom")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Tùy chọn:</span>
                      {termSeparator === "custom" && (
                        <Input
                          placeholder="..."
                          value={termSeparatorCustom}
                          onChange={(e) => setTermSeparatorCustom(e.target.value)}
                          className="w-14 h-6 rounded-[7px] border-slate-200 bg-white inline-block px-1.5 text-xs text-slate-900 focus:border-[#0056D2]"
                          maxLength={3}
                        />
                      )}
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700">Giữa các thẻ:</Label>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={cardSeparator === "newline"}
                        onChange={() => setCardSeparator("newline")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Dòng mới</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={cardSeparator === "semicolon"}
                        onChange={() => setCardSeparator("semicolon")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Chấm phẩy (;)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        checked={cardSeparator === "custom"}
                        onChange={() => setCardSeparator("custom")}
                        className="accent-[#0056D2] h-3.5 w-3.5"
                      />
                      <span>Tùy chọn:</span>
                      {cardSeparator === "custom" && (
                        <Input
                          placeholder="..."
                          value={cardSeparatorCustom}
                          onChange={(e) => setCardSeparatorCustom(e.target.value)}
                          className="w-14 h-6 rounded-[7px] border-slate-200 bg-white inline-block px-1.5 text-xs text-slate-900 focus:border-[#0056D2]"
                          maxLength={3}
                        />
                      )}
                    </label>
                  </div>
                </div>
              </div>

              {/* Table Preview */}
              <div className="space-y-1.5 pt-1 border-t border-slate-200">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Xem trước {parsedPreview.length} thẻ
                </Label>
                {parsedPreview.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-1">Không có nội dung để xem trước</p>
                ) : (
                  <div className="border border-slate-200 rounded-[7px] overflow-hidden max-h-[160px] overflow-y-auto">
                    <table className="w-full text-slate-800 text-xs py-1">
                      <thead className="bg-slate-50 text-slate-600 text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-1.5 w-10 text-center">STT</th>
                          <th className="px-3 py-1.5 text-left">Thuật ngữ</th>
                          <th className="px-3 py-1.5 text-left">Định nghĩa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white font-medium">
                        {parsedPreview.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-3 py-1.5 text-center text-slate-400 font-bold">{idx + 1}</td>
                            <td className="px-3 py-1.5 font-bold text-slate-900">{item.front}</td>
                            <td className="px-3 py-1.5 text-slate-700">{item.back || <em className="text-slate-400">Chưa có định nghĩa</em>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowImport(false)}
                className="rounded-[7px] border-slate-200 text-slate-700 bg-white hover:bg-slate-100 text-xs px-4 font-semibold cursor-pointer"
              >
                Hủy nhập
              </Button>
              <Button
                type="button"
                onClick={handleApplyImport}
                disabled={parsedPreview.length === 0}
                className="rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold px-5 shadow-none disabled:opacity-40 cursor-pointer"
              >
                Nhập ({parsedPreview.length})
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Metadata Form Section */}
      <div className="space-y-4 bg-white p-4 rounded-[7px] border border-slate-200 shadow-none">
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Tiêu đề học phần <span className="text-slate-900">*</span>
          </label>
          <input
            type="text"
            placeholder='Ví dụ: "Học lịch sử thế giới", "Từ vựng IELTS"'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-10 rounded-[7px] border border-slate-200 px-3.5 font-bold text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Mô tả học phần
          </label>
          <input
            type="text"
            placeholder="Thêm mô tả chi tiết về học phần..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full h-9 rounded-[7px] border border-slate-200 px-3.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2]"
          />
        </div>
      </div>

      {/* Toolbar Controls Above Cards */}
      <div className="flex items-center justify-between bg-slate-100/70 p-3 rounded-[7px] border border-slate-200 text-xs font-medium text-slate-700">
        <h3 className="text-xs font-bold text-slate-900">
          Danh sách thuật ngữ ({cards.length} thẻ)
        </h3>

        <button
          onClick={swapAllCards}
          className="rounded-[7px] border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 h-8 px-3 cursor-pointer"
        >
          Đảo mặt tất cả
        </button>
      </div>

      {/* TERM CARDS LIST */}
      <div className="space-y-3">
        {cards.map((card, index) => (
          <div
            key={index}
            draggable
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            className={cn(
              "rounded-[7px] border border-slate-200 bg-white shadow-none space-y-0 overflow-hidden",
              draggedIndex === index && "opacity-40 border-dashed border-[#0056D2]"
            )}
          >
            {/* Header row inside term card */}
            <div className="py-1.5 px-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between font-bold text-slate-700 text-xs">
              <span className="text-xs font-extrabold text-slate-900">
                {index + 1}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveCardUp(index)}
                  disabled={index === 0}
                  className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-30 cursor-pointer"
                  title="Di chuyển lên"
                >
                  Lên
                </button>
                <button
                  type="button"
                  onClick={() => moveCardDown(index)}
                  disabled={index === cards.length - 1}
                  className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-30 cursor-pointer"
                  title="Di chuyển xuống"
                >
                  Xuống
                </button>
                <button
                  type="button"
                  onClick={() => deleteCard(index)}
                  className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-black hover:bg-slate-200/60 cursor-pointer"
                  title="Xóa thẻ"
                >
                  Xóa
                </button>
              </div>
            </div>

            {/* Content inputs grid */}
            <div className="p-4 grid sm:grid-cols-12 gap-4 items-start bg-white">
              {/* Front Side Input */}
              <div className="sm:col-span-6 space-y-1">
                <input
                  type="text"
                  placeholder="Nhập thuật ngữ..."
                  value={card.front}
                  onChange={(e) => handleCardChange(index, "front", e.target.value)}
                  className="w-full h-9 border-b border-slate-200 focus:border-[#0056D2] text-xs sm:text-sm font-bold text-slate-900 focus:outline-none transition-colors"
                />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  THUẬT NGỮ
                </span>
              </div>

              {/* Back Side Input */}
              <div className="sm:col-span-6 space-y-1">
                <input
                  type="text"
                  placeholder="Nhập định nghĩa..."
                  value={card.back}
                  onChange={(e) => handleCardChange(index, "back", e.target.value)}
                  className="w-full h-9 border-b border-slate-200 focus:border-[#0056D2] text-xs sm:text-sm font-medium text-slate-800 focus:outline-none transition-colors"
                />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  ĐỊNH NGHĨA
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Centered Add Card Button */}
      <div className="text-center pt-1">
        <button
          type="button"
          onClick={addCard}
          className="w-full py-4 text-xs font-bold border-dashed border border-slate-300 hover:border-[#0056D2] hover:bg-slate-50 text-slate-800 transition-all rounded-[7px] bg-white cursor-pointer shadow-none"
        >
          + Thêm thẻ ghi nhớ mới
        </button>
      </div>
    </div>
  );
}
