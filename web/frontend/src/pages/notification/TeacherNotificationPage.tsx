import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Sparkles } from "lucide-react";
import { notificationService } from "@/services";

export default function TeacherNotificationPage() {
  const [apiMessage, setApiMessage] = useState<string>("Đang tải dữ liệu...");

  useEffect(() => {
    async function fetchNotification() {
      try {
        const data = await notificationService.getTeacherNotifications();
        setApiMessage(data.message || "Hello World từ API!");
      } catch (err: any) {
        setApiMessage("Lỗi gọi API: " + err.message);
      }
    }
    fetchNotification();
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
        <div className="p-3 bg-blue-50 text-[#0056D2] rounded-2xl border border-blue-100">
          <Bell className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Thông Báo Giảng Viên (Teacher Notification Module)
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Module thông báo mẫu dành cho Giảng viên
          </p>
        </div>
      </div>

      {/* Demo Card */}
      <div className="soft-card p-6 bg-white border border-slate-200/90 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm">
          <CheckCircle2 className="h-5 w-5" />
          <span>Module Notification đã sẵn sàng!</span>
        </div>

        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phản hồi từ Backend API:</p>
          <div className="flex items-center gap-2 text-base font-extrabold text-[#0056D2]">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <span>{apiMessage}</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Đây là trang mẫu giao diện cho Module <strong>Notification</strong> dành cho Teacher. Bạn có thể xây dựng thêm danh sách thông báo, bộ lọc hoặc tính năng tương tự tại đây.
        </p>
      </div>
    </div>
  );
}
