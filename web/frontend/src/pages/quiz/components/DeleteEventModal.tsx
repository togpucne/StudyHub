import { useState } from "react";
import { createPortal } from "react-dom";
import { Trash2, AlertTriangle } from "lucide-react";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { toast } from "sonner";

interface DeleteEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  event: ExamEventData | null;
}

export default function DeleteEventModal({
  isOpen,
  onClose,
  onSuccess,
  event,
}: DeleteEventModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !event) return null;

  const handleDelete = async () => {
    if (!event._id && !event.id) return;
    const targetId = event._id || event.id || "";

    setIsDeleting(true);
    try {
      const res = await examEventService.deleteExamEvent(targetId);
      if (res.success) {
        toast.success(res.message || "Xóa sự kiện thành công");
        onSuccess();
        onClose();
      } else {
        toast.error(res.message || "Không thể xóa sự kiện");
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi xóa sự kiện");
    } finally {
      setIsDeleting(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 cursor-default"
      >
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-900">
              Xác nhận xóa sự kiện
            </h3>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn xóa sự kiện{" "}
              <strong className="text-slate-900 font-bold">"{event.name}"</strong> ({event.period})?
            </p>
          </div>

          <div className="bg-red-50/70 border border-red-200 rounded-[7px] p-3 text-left text-xs text-red-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-red-900">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hệ quả khi xóa:</span>
            </div>
            <ul className="list-disc list-inside text-[11px] text-red-700 space-y-0.5 pl-1">
              <li>Sự kiện sẽ bị xóa khỏi danh sách hoạt động và chuyển vào trạng thái đã xóa.</li>
              <li>Chỉ có thể xóa khi sự kiện <strong>Chưa mở</strong> và <strong>Chưa có sinh viên làm bài</strong>.</li>
            </ul>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="h-9 px-4 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="h-9 px-5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-[7px] shadow-xs cursor-pointer disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isDeleting ? "Đang xóa..." : "Xác nhận xóa"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
