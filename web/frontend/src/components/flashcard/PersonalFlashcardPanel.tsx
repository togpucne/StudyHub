import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Flashcard } from "@/types";
import { Badge } from "@/components/ui/badge";

interface PersonalFlashcardPanelProps {
  cards: Flashcard[];
  onAdd: (card: Flashcard) => void;
}

export function PersonalFlashcardPanel({ cards, onAdd }: PersonalFlashcardPanelProps) {
  const [open, setOpen] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [category, setCategory] = useState("Cá nhân");

  const handleCreate = () => {
    if (!front.trim() || !back.trim()) return;
    onAdd({
      id: `personal-${Date.now()}`,
      front,
      back,
      hint,
      category,
      difficulty: "medium",
      isPersonal: true,
    });
    setFront("");
    setBack("");
    setHint("");
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm">Thẻ ghi cá nhân</h3>
          <p className="text-xs text-muted-foreground">Chỉ bạn thấy — dùng để ôn tập riêng</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="h-4 w-4" />
              Tạo mới
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tạo thẻ ghi cá nhân</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Câu hỏi</Label>
                <Input value={front} onChange={(e) => setFront(e.target.value)} placeholder="Accuracy là gì?" />
              </div>
              <div className="space-y-2">
                <Label>Đáp án</Label>
                <Input value={back} onChange={(e) => setBack(e.target.value)} placeholder="Tỉ lệ dự đoán đúng..." />
              </div>
              <div className="space-y-2">
                <Label>Gợi ý (tuỳ chọn)</Label>
                <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="TP + TN / Total" />
              </div>
              <div className="space-y-2">
                <Label>Chủ đề</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cá nhân">Cá nhân</SelectItem>
                    <SelectItem value="Machine Learning">Machine Learning</SelectItem>
                    <SelectItem value="JavaScript">JavaScript</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={handleCreate}>Tạo thẻ ghi</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {cards.length > 0 ? (
        <div className="space-y-2">
          {cards.map((card) => (
            <div key={card.id} className="p-3 rounded-xl border bg-card text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{card.front}</p>
                <Badge variant="outline" className="text-[10px] shrink-0">Riêng tư</Badge>
              </div>
              <p className="text-muted-foreground text-xs mt-1 line-clamp-1">{card.back}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground text-center py-4 border rounded-xl border-dashed">
          Chưa có thẻ ghi cá nhân. Tạo mới để ôn tập!
        </p>
      )}
    </div>
  );
}
