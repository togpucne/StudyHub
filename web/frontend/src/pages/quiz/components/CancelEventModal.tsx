import { useState } from "react";
import { createPortal } from "react-dom";
import { Ban, AlertCircle } from "lucide-react";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { toast } from "sonner";

interface CancelEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  event: ExamEventData | null;
}

export default function CancelEventModal({
  isOpen,
  onClose,
  onSuccess,
  event,
}: CancelEventModalProps) {
  const [isCancelling, setIsCancelling] = useState(false);

  if (!isOpen || !event) return null;

  const handleCancel = async () => {
    if (!event._id && !event.id) return;
    const targetId = event._id || event.id || "";

    setIsCancelling(true);
    try {
      const res = await examEventService.cancelExamEvent(targetId);
      if (res.success) {
        toast.success(res.message || "Đã hủy sự kiện thành công");
        onSuccess();
        onClose();
      } else {
        toast.error(res.message || "Không thể hủy sự kiện");
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi hủy sự kiện");
    } finally {
      setIsCancelling(false);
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
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
            <Ban className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-900">
              Xác nhận hủy sự kiện
            </h3>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn hủy sự kiện{" "}
              <strong className="text-slate-900 font-bold">"{event.name}"</strong>?
            </p>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-[7px] p-3 text-left text-xs text-amber-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-950">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Lưu ý khi hủy:</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-normal">
              Sự kiện sẽ chuyển sang trạng thái <strong>Đã hủy</strong> và dừng mở thi cho sinh viên. Dữ liệu các bài làm đã hoàn thành trước đó vẫn được lưu trữ an toàn.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isCancelling}
              className="h-9 px-4 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer disabled:opacity-50"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isCancelling}
              className="h-9 px-5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-[7px] shadow-xs cursor-pointer disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>{isCancelling ? "Đang hủy..." : "Xác nhận hủy"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
