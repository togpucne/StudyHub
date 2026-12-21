import { Sparkles, Upload, Wand2, BarChart3, Construction, ArrowLeft, FileSpreadsheet, PieChart } from "lucide-react";
import { Link } from "react-router-dom";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AIGeneratorPage() {
  return (
    <div className="space-y-6 max-w-4xl font-sans pb-16">
      <Breadcrumb items={[{ label: "AI Content Generator" }]} />
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2 text-slate-900">
          <Sparkles className="h-7 w-7 text-[#0056D2]" />
          AI Content Generator
        </h1>
        <p className="text-xs text-slate-500 mt-1">Tự động tạo quiz, thẻ ghi và tóm tắt từ tài liệu</p>
      </div>

      <Tabs defaultValue="quiz">
        <TabsList>
          <TabsTrigger value="quiz">Tạo Quiz</TabsTrigger>
          <TabsTrigger value="flashcards">Tạo thẻ ghi</TabsTrigger>
          <TabsTrigger value="summary">Tóm tắt</TabsTrigger>
        </TabsList>

        <TabsContent value="quiz" className="space-y-6">
          <Card>
            <CardContent className="p-8">
              <div className="border-2 border-dashed rounded-2xl p-12 text-center hover:border-[#0056D2]/50 transition-colors cursor-pointer">
                <Upload className="h-10 w-10 text-slate-400 mx-auto mb-4" />
                <p className="font-bold text-slate-800 mb-1">Upload tài liệu</p>
                <p className="text-xs text-slate-400">PDF, DOCX, PPTX — tối đa 20MB</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm font-bold text-slate-900">Hoặc nhập nội dung thủ công</CardTitle></CardHeader>
            <CardContent>
              <textarea
                className="w-full min-h-[160px] rounded-xl border border-slate-200 p-4 text-xs focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20"
                placeholder="Dán nội dung bài giảng hoặc tài liệu vào đây..."
              />
            </CardContent>
          </Card>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Số câu hỏi</label>
              <input type="number" defaultValue={20} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Độ khó</label>
              <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" defaultValue="Trung bình">
                <option>Dễ</option>
                <option value="Trung bình">Trung bình</option>
                <option>Khó</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Loại câu hỏi</label>
              <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" defaultValue="Trắc nghiệm">
                <option value="Trắc nghiệm">Trắc nghiệm</option>
                <option>Đúng/Sai</option>
                <option>Hỗn hợp</option>
              </select>
            </div>
          </div>

          <Button size="lg" className="w-full sm:w-auto bg-[#0056D2] hover:bg-[#00419E] text-white">
            <Wand2 className="h-4 w-4 mr-2" />
            Generate Quiz
          </Button>
        </TabsContent>

        <TabsContent value="flashcards">
          <Card>
            <CardContent className="p-8 text-center text-slate-500">
              <Sparkles className="h-12 w-12 mx-auto mb-4 text-[#0056D2] opacity-50" />
              <p className="text-xs">Upload tài liệu để AI tự động tạo thẻ ghi</p>
              <Button className="mt-4 bg-[#0056D2] text-white"><Upload className="h-4 w-4 mr-2" /> Upload tài liệu</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary">
          <Card>
            <CardContent className="p-8 text-center text-slate-500">
              <Sparkles className="h-12 w-12 mx-auto mb-4 text-[#0056D2] opacity-50" />
              <p className="text-xs">AI sẽ tóm tắt nội dung tài liệu thành các điểm chính</p>
              <Button className="mt-4 bg-[#0056D2] text-white"><Upload className="h-4 w-4 mr-2" /> Upload tài liệu</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function TeacherAnalyticsPage() {
  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Thống kê
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Báo cáo số liệu giảng dạy, phân tích kết quả học tập và tiến độ của sinh viên.
          </p>
        </div>
      </div>

      {/* ── Main Under Development Container ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-8 sm:p-14 shadow-xs text-center">
        <div className="max-w-md mx-auto space-y-5">
          {/* Icon Badge */}
          <div className="relative inline-flex items-center justify-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100 shadow-sm">
              <BarChart3 className="h-10 w-10" />
            </div>
            <div className="absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-white shadow-xs">
              <Construction className="h-4 w-4" />
            </div>
          </div>

          {/* Heading & Subtext */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
              <Sparkles className="h-3.5 w-3.5" /> Tính năng đang phát triển
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Chức năng đang phát triển
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Phân hệ Thống kê & Báo cáo số liệu chuyên sâu dành cho Giảng viên đang được đội ngũ kỹ thuật hoàn thiện. Tính năng sẽ sớm ra mắt với đầy đủ biểu đồ phân tích và xuất dữ liệu.
            </p>
          </div>

          {/* Feature Teasers */}
          <div className="grid grid-cols-2 gap-3 pt-2 text-left">
            <div className="p-3.5 rounded-[7px] bg-slate-50 border border-slate-100 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <PieChart className="h-4 w-4 text-[#0056D2]" />
                Phổ điểm & Đánh giá
              </div>
              <p className="text-[11px] text-slate-400">Phân tích tỷ lệ đạt, khá, giỏi theo từng đề thi</p>
            </div>

            <div className="p-3.5 rounded-[7px] bg-slate-50 border border-slate-100 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Xuất file Excel / PDF
              </div>
              <p className="text-[11px] text-slate-400">Tải báo cáo bảng điểm và tỷ lệ hoàn thành</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center justify-center gap-3 pt-4">
            <Link to="/teacher">
              <Button variant="outline" className="rounded-[7px] text-xs font-bold h-10 px-4 gap-1.5">
                <ArrowLeft className="h-4 w-4" /> Về trang Tổng quan
              </Button>
            </Link>
            <Link to="/teacher/courses">
              <Button className="bg-[#0056D2] hover:bg-[#00419E] text-white rounded-[7px] text-xs font-bold h-10 px-4 shadow-sm">
                Quản lý Khóa học
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TeacherStudentsPage() {
  return <TeacherAnalyticsPage />;
}

