import { GraduationCap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function QuizResultsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Kết quả học tập</h1>
        <p className="text-muted-foreground mt-1">Báo cáo hiệu suất học tập và phân tích điểm số trắc nghiệm</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Xếp loại học lực</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-brand">Khá / Giỏi</div>
            <p className="text-[11px] text-muted-foreground mt-1">Dựa trên điểm trung bình toàn hệ thống</p>
          </CardContent>
        </Card>
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Điểm tích lũy cao nhất</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">9.5/10</div>
            <p className="text-[11px] text-muted-foreground mt-1">Môn: Cấu trúc dữ liệu & giải thuật</p>
          </CardContent>
        </Card>
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tốc độ làm bài TB</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#0056D2]">22.4 phút</div>
            <p className="text-[11px] text-muted-foreground mt-1">Khoảng 1.2 phút cho mỗi câu trả lời</p>
          </CardContent>
        </Card>
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Số câu đã trả lời</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">148 câu</div>
            <p className="text-[11px] text-muted-foreground mt-1">Đúng: 121 câu (Tỷ lệ: 81.7%)</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border bg-card/45 backdrop-blur p-6">
        <div className="flex flex-col items-center justify-center py-10 space-y-4 text-center">
          <div className="h-16 w-16 rounded-full bg-brand/10 flex items-center justify-center">
            <GraduationCap className="h-8 w-8 text-brand" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold">Chưa có chứng chỉ tích lũy</h2>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Hãy cố gắng hoàn thành các khóa học cần thiết để nhận chứng chỉ hoàn thành học phần thông minh của StudyHub.
            </p>
          </div>
          <Button className="bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold rounded-lg h-10 px-5">
            Đi học ngay
          </Button>
        </div>
      </Card>
    </div>
  );
}
