import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { flashcardService, Flashcard } from "@/services/flashcard/flashcard.service";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

export default function FlashcardEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";

  const { canEdit } = usePermission(isTeacher ? "t_flashcards" : "s_flashcards");

  if (!canEdit) {
    return <PermissionDeniedPage />;
  }

  // Basic info states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private" | "course">("public");
  const [isLoading, setIsLoading] = useState(true);
  const [suggestActive, setSuggestActive] = useState(false);

  // Cards list
  const [cards, setCards] = useState<Flashcard[]>([]);

  // Drag & drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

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

  // Import Dialog states
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [termSeparator, setTermSeparator] = useState<"tab" | "comma" | "custom">("tab");
  const [termSeparatorCustom, setTermSeparatorCustom] = useState("");
  const [cardSeparator, setCardSeparator] = useState<"newline" | "semicolon" | "custom">("newline");
  const [cardSeparatorCustom, setCardSeparatorCustom] = useState("");

  const handleImportTextTab = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const target = e.currentTarget;
      const value = target.value;
      const newValue = value.substring(0, start) + "\t" + value.substring(end);
      setImportText(newValue);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 1;
      }, 0);
    }
  };

  // Load existing set data
  useEffect(() => {
    if (!id) return;
    fetchSetData();
  }, [id]);

  const fetchSetData = async () => {
    setIsLoading(true);
    try {
      const data = await flashcardService.getSetById(id!);
      setTitle(data.set.title);
      setDescription(data.set.description || "");
      setVisibility(data.set.visibility);
      setCards(data.cards || []);
    } catch (err: any) {
      toast.error(err.message || "Không thể tải thông tin bộ thẻ");
      navigate(`${basePath}/flashcards`);
    } finally {
      setIsLoading(false);
    }
  };

  const addCard = () => {
    setCards((prev) => [...prev, { front: "", back: "" }]);
  };

  const deleteCard = (index: number) => {
    if (cards.length <= 1) {
      toast.error("Bộ thẻ ghi nhớ của bạn phải có ít nhất 1 thẻ!");
      return;
    }
    setCards((prev) => prev.filter((_, i) => i !== index));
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
        back: card.front
      }))
    );
    toast.success("Đã phản đảo mặt tất cả các thẻ!");
  };

  const swapSingleCard = (index: number) => {
    setCards((prev) =>
      prev.map((card, i) =>
        i === index
          ? { ...card, front: card.back, back: card.front }
          : card
      )
    );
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
          back: parts.slice(1).join(termSep).trim()
        });
      } else if (parts.length === 1 && parts[0].trim()) {
        parsed.push({
          front: parts[0].trim(),
          back: ""
        });
      }
    });

    return parsed;
  };

  const parsedPreview = parseImportText();

  const handleApplyImport = () => {
    if (parsedPreview.length === 0) {
      toast.error("Không tìm thấy dòng hợp lệ nào để nhập!");
      return;
    }
    const cleanDefault = cards.filter((c) => c.front.trim() || c.back.trim());
    setCards([...cleanDefault, ...parsedPreview]);
    setShowImport(false);
    setImportText("");
    toast.success(`Đã thêm thành công ${parsedPreview.length} thẻ ghi nhớ từ văn bản!`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Vui lòng điền tiêu đề bộ thẻ!");
      return;
    }

    const validCards = cards.filter((c) => c.front.trim() && c.back.trim());

    if (validCards.length === 0) {
      toast.error("Vui lòng điền đầy đủ cả hai mặt của ít nhất 1 thẻ!");
      return;
    }

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        visibility,
        cards: validCards
      };

      await flashcardService.updateSet(id!, payload);
      toast.success("Cập nhật bộ thẻ ghi nhớ thành công!");
      navigate(`${basePath}/flashcards/${id}`);
    } catch (err: any) {
      toast.error(err.message || "Cập nhật bộ thẻ thất bại");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0056D2] border-t-transparent mx-auto" />
          <p className="text-slate-500 text-xs font-semibold">Đang tải thông tin bộ thẻ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12 font-sans">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Chỉnh sửa bộ thẻ</h1>
          <p className="text-xs text-slate-500 mt-1">Cập nhật tiêu đề, mô tả và nội dung thẻ ghi nhớ của bạn.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowImport(true)}
            className="rounded-[7px] border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold px-3.5 h-9 cursor-pointer"
          >
            Nhập văn bản mới
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            className="rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold px-4 h-9 cursor-pointer shadow-none"
          >
            Cập nhật bộ thẻ
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Core Metadata */}
        <div className="bg-white border border-slate-200 rounded-[7px] p-4 space-y-4 shadow-none">
          <div className={cn("grid gap-4", isTeacher ? "grid-cols-1" : "md:grid-cols-3")}>
            <div className={cn("space-y-1", isTeacher ? "col-span-1" : "md:col-span-2")}>
              <Label htmlFor="title" className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Tiêu đề bộ thẻ <span className="text-slate-900">*</span>
              </Label>
              <Input
                id="title"
                placeholder="Nhập tiêu đề bộ thẻ..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 rounded-[7px] border border-slate-200 bg-white font-bold text-sm text-slate-900 focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2]"
                required
              />
            </div>

            {!isTeacher && (
              <div className="space-y-1">
                <Label htmlFor="visibility" className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Quyền hiển thị <span className="text-slate-900">*</span>
                </Label>
                <Select
                  value={visibility}
                  onValueChange={(val: any) => setVisibility(val)}
                >
                  <SelectTrigger id="visibility" className="h-10 rounded-[7px] border border-slate-200 bg-white text-xs text-slate-900 focus:border-[#0056D2]">
                    <SelectValue placeholder="Chọn quyền hiển thị" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[7px] border-slate-200">
                    <SelectItem value="public">Công khai (Ai cũng tìm thấy)</SelectItem>
                    <SelectItem value="private">Riêng tư (Chỉ mình bạn)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="description" className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Mô tả học phần
            </Label>
            <textarea
              id="description"
              placeholder="Thêm mô tả..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-[7px] border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0056D2] focus:ring-1 focus:ring-[#0056D2] resize-none"
            />
          </div>
        </div>

        {/* Tools bar */}
        <div className="flex items-center justify-between gap-4 bg-slate-100/70 p-3 rounded-[7px] border border-slate-200 text-xs font-medium text-slate-700">
          <div className="flex items-center gap-5">
            <span>
              Tổng cộng: <strong className="text-slate-900 font-bold">{cards.length}</strong> thẻ
            </span>
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold">Gợi ý AI</span>
              <button
                type="button"
                onClick={() => setSuggestActive(!suggestActive)}
                className={`w-8 h-4 flex items-center rounded-[7px] p-0.5 transition-colors ${
                  suggestActive ? "bg-[#0056D2]" : "bg-slate-300"
                }`}
              >
                <div
                  className={`bg-white w-3 h-3 rounded-[5px] transform transition-transform ${
                    suggestActive ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={swapAllCards}
            className="rounded-[7px] border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 h-8 px-3 cursor-pointer"
          >
            Đảo mặt tất cả
          </Button>
        </div>

        {/* Cards stack */}
        <div className="space-y-3">
          {cards.map((card, index) => (
            <div
              key={index}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              className={cn(
                "rounded-[7px] border border-slate-200 bg-white overflow-hidden space-y-0 shadow-none",
                draggedIndex === index && "opacity-40 border-dashed border-[#0056D2]"
              )}
            >
              {/* Header row inside term card */}
              <div className="py-1.5 px-4 bg-slate-50 border-b border-slate-200 flex flex-row items-center justify-between font-bold text-slate-700 text-xs">
                <span className="text-xs font-extrabold text-slate-900">{index + 1}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-30 cursor-pointer"
                    onClick={() => moveCardUp(index)}
                    disabled={index === 0}
                    title="Di chuyển lên"
                  >
                    Lên
                  </button>
                  <button
                    type="button"
                    className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-30 cursor-pointer"
                    onClick={() => moveCardDown(index)}
                    disabled={index === cards.length - 1}
                    title="Di chuyển xuống"
                  >
                    Xuống
                  </button>
                  <button
                    type="button"
                    className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 cursor-pointer"
                    onClick={() => swapSingleCard(index)}
                    title="Đảo mặt thẻ này"
                  >
                    Đảo mặt
                  </button>
                  <button
                    type="button"
                    className="px-2 py-0.5 rounded-[7px] text-[11px] font-semibold text-slate-600 hover:text-black hover:bg-slate-200/60 cursor-pointer"
                    onClick={() => deleteCard(index)}
                    title="Xóa thẻ"
                  >
                    Xóa
                  </button>
                </div>
              </div>

              <div className="p-4 grid md:grid-cols-2 gap-4 items-start bg-white">
                <div className="space-y-1">
                  <textarea
                    placeholder="THUẬT NGỮ (Mặt trước)"
                    value={card.front}
                    onChange={(e) => handleCardChange(index, "front", e.target.value)}
                    rows={2}
                    className="w-full resize-none font-bold text-sm border-b border-slate-200 bg-white px-0 py-1.5 focus:outline-none focus:border-[#0056D2] text-slate-900 rounded-none"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500 tracking-wider font-extrabold uppercase">
                    <span>Thuật ngữ</span>
                    <button type="button" className="text-[#0056D2] hover:underline font-bold cursor-pointer">
                      Chọn ngôn ngữ
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <textarea
                    placeholder="ĐỊNH NGHĨA (Mặt sau)"
                    value={card.back}
                    onChange={(e) => handleCardChange(index, "back", e.target.value)}
                    rows={2}
                    className="w-full resize-none font-medium text-sm border-b border-slate-200 bg-white px-0 py-1.5 focus:outline-none focus:border-[#0056D2] text-slate-800 rounded-none"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500 tracking-wider font-extrabold uppercase">
                    <span>Định nghĩa</span>
                    <button type="button" className="text-[#0056D2] hover:underline font-bold cursor-pointer">
                      Chọn ngôn ngữ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add Card Button */}
        <Button
          type="button"
          onClick={addCard}
          variant="outline"
          className="w-full py-4 text-xs font-bold border-dashed border border-slate-300 hover:border-[#0056D2] hover:bg-slate-50 text-slate-800 transition-all rounded-[7px] bg-white cursor-pointer shadow-none"
        >
          + Thêm thẻ ghi nhớ mới
        </Button>

        {/* Buttons Bottom */}
        <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 font-semibold">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`${basePath}/flashcards/${id}`)}
            className="rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 px-4 h-9 text-xs cursor-pointer"
          >
            Hủy bỏ
          </Button>
          <Button type="submit" className="rounded-[7px] px-5 h-9 bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold cursor-pointer shadow-none">
            Cập nhật và lưu
          </Button>
        </div>
      </form>

      {/* TEXT IMPORT MODAL (PORTALED TO DOCUMENT.BODY) */}
      {showImport && createPortal(
        <div
          onClick={() => setShowImport(false)}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-300 w-full max-w-3xl max-h-[85vh] rounded-[7px] shadow-2xl flex flex-col overflow-hidden text-slate-900"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900">
                Nhập dữ liệu{" "}
                <span className="text-xs text-slate-500 font-normal">(Chép và dán từ Word, Excel, Docs, v.v.)</span>
              </h3>
              <button onClick={() => setShowImport(false)} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
                Đóng
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              <textarea
                placeholder={"Từ 1\tĐịnh nghĩa 1\nTừ 2\tĐịnh nghĩa 2"}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                onKeyDown={handleImportTextTab}
                rows={6}
                className="w-full rounded-[7px] border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#0056D2] resize-none"
              />

              {/* Separators */}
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

            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <Button type="button" variant="outline" onClick={() => setShowImport(false)} className="rounded-[7px] px-4 h-8 text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 font-semibold text-xs cursor-pointer">
                Hủy nhập
              </Button>
              <Button
                type="button"
                onClick={handleApplyImport}
                disabled={parsedPreview.length === 0}
                className="rounded-[7px] px-5 h-8 bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs cursor-pointer shadow-none disabled:opacity-40"
              >
                Nhập ({parsedPreview.length})
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
