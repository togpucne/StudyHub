import {
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Layers,
  Megaphone,
  Plus,
  Upload,
} from "lucide-react";
import { useLocation } from "react-router-dom";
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

export function TeacherPublishBar() {
  const location = useLocation();
  const isTeacher = location.pathname.startsWith("/teacher");

  if (!isTeacher) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border bg-muted/30">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-2">
        Giảng viên
      </span>

      <Dialog>
        <DialogTrigger asChild>
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Bài viết mới
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Đăng bài học mới</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tiêu đề</Label>
              <Input placeholder="VD: 1. Giới thiệu" />
            </div>
            <div className="space-y-2">
              <Label>Chương</Label>
              <Input placeholder="Chương 1" />
            </div>
            <div className="space-y-2">
              <Label>Nội dung</Label>
              <textarea className="w-full min-h-[160px] rounded-xl border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30" placeholder="Viết nội dung bài học..." />
            </div>
            <Button className="w-full">Xuất bản</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">
            <Upload className="h-4 w-4" />
            Tài liệu
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload tài liệu</DialogTitle>
          </DialogHeader>
          <div className="border-2 border-dashed rounded-xl p-8 text-center space-y-3">
            <div className="flex justify-center gap-3">
              <FileText className="h-8 w-8 text-red-500" />
              <FileSpreadsheet className="h-8 w-8 text-emerald-500" />
              <FileText className="h-8 w-8 text-blue-500" />
            </div>
            <p className="text-sm font-medium">PDF, Word, Excel, PowerPoint, ZIP</p>
            <p className="text-xs text-muted-foreground">Kéo thả hoặc bấm để chọn file</p>
            <Button variant="outline" size="sm">Chọn file</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Button size="sm" variant="outline">
        <Megaphone className="h-4 w-4" />
        Thông báo
      </Button>

      <Button size="sm" variant="outline">
        <Layers className="h-4 w-4" />
        Thẻ ghi
      </Button>

      <Button size="sm" variant="outline">
        <ClipboardList className="h-4 w-4" />
        Quiz
      </Button>
    </div>
  );
}
