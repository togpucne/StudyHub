import { Bell, ShieldAlert, Award, MessageSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const mockNotifications = [
  { id: 1, title: "Bài kiểm tra sắp kết thúc!", body: "Lớp cấu trúc dữ liệu: Bài trắc nghiệm chương 1 chỉ còn 2 tiếng để hoàn thành.", type: "warning", time: "10 phút trước", read: false },
  { id: 2, title: "Thông báo thảo luận", body: "Giảng viên đã trả lời câu hỏi của bạn trong chủ đề 'BST implementation'.", type: "info", time: "1 giờ trước", read: false },
  { id: 3, title: "Đã có điểm thi mới", body: "Bạn nhận được điểm số 9.0/10 cho bài thi trắc nghiệm giữa kỳ.", type: "success", time: "Hôm qua", read: true },
];

const icons = {
  warning: <ShieldAlert className="h-5 w-5 text-amber-500" />,
  info: <MessageSquare className="h-5 w-5 text-[#0056D2]" />,
  success: <Award className="h-5 w-5 text-emerald-500" />,
};

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Bell className="h-6 w-6 text-brand" />
          Thông báo
        </h1>
        <p className="text-muted-foreground mt-1">Cập nhật những hoạt động, nhắc nhở và phản hồi mới nhất của bạn</p>
      </div>

      <div className="space-y-4">
        {mockNotifications.map((notif) => (
          <Card key={notif.id} className={`border bg-card/45 backdrop-blur hover:bg-card/75 transition-all overflow-hidden ${!notif.read ? "border-l-4 border-l-brand" : ""}`}>
            <CardContent className="p-4 flex gap-4 items-start">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-muted/60 flex items-center justify-center">
                {icons[notif.type as keyof typeof icons]}
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-foreground">{notif.title}</h3>
                  <span className="text-[10px] font-medium text-muted-foreground">{notif.time}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{notif.body}</p>
              </div>
              {!notif.read && (
                <div className="h-2 w-2 rounded-full bg-brand self-center" />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
