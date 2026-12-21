import { History, Award, CheckCircle, Clock } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const mockHistory = [
  { id: 1, title: "Trắc nghiệm chương 1: Intro to ML", score: "8.5/10", time: "18 phút", status: "Đạt", date: "10/07/2026" },
  { id: 2, title: "Kiểm tra giữa kỳ: Thuật toán quy hoạch động", score: "9.0/10", time: "42 phút", status: "Xuất sắc", date: "05/07/2026" },
  { id: 3, title: "Mini-quiz: CSS Flexbox & Grid layouts", score: "6.0/10", time: "8 phút", status: "Đạt", date: "28/06/2026" },
  { id: 4, title: "Luyện tập: SQL Queries & Joins", score: "4.5/10", time: "15 phút", status: "Chưa đạt", date: "24/06/2026" },
];

export default function QuizHistoryPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Lịch sử làm bài</h1>
        <p className="text-muted-foreground mt-1">Xem lại lịch sử và điểm số của các bài kiểm tra đã thực hiện</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-6">
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tổng số lượt thi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <History className="h-5 w-5 text-[#0056D2]" />
              <span>4 lượt làm bài</span>
            </div>
          </CardContent>
        </Card>
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tỉ lệ hoàn thành đạt</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-emerald-500" />
              <span>75%</span>
            </div>
          </CardContent>
        </Card>
        <Card className="border bg-card/45 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Điểm trung bình</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              <span>7.0 / 10</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border bg-card/45 backdrop-blur">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên bài kiểm tra</TableHead>
              <TableHead>Điểm số</TableHead>
              <TableHead>Thời gian làm</TableHead>
              <TableHead>Kết quả</TableHead>
              <TableHead className="text-right">Ngày thi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockHistory.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-semibold text-sm">{item.title}</TableCell>
                <TableCell className="font-bold text-[#0056D2]">{item.score}</TableCell>
                <TableCell className="text-muted-foreground text-xs"><Clock className="inline h-3 w-3 mr-1" />{item.time}</TableCell>
                <TableCell>
                  <Badge 
                    variant="outline" 
                    className={
                      item.status === "Xuất sắc" || item.status === "Đạt"
                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20 font-bold"
                        : "bg-red-500/10 text-red-500 border-red-500/20 font-bold"
                    }
                  >
                    {item.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right text-muted-foreground text-xs">{item.date}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
