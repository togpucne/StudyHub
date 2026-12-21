import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { currentUser } from "@/data/mock";
import { getInitials } from "@/lib/utils";
import { Bell, Camera, Lock, User, Save, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function TeacherSettingsPage() {
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success("Cập nhật thông tin giảng viên thành công!");
    }, 600);
  };

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header (Outside of Card) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Cài đặt
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý hồ sơ giảng viên, học vị, bộ môn phụ trách và các tùy chọn tài khoản hệ thống.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-[#0056D2] hover:bg-[#00419E] text-white font-bold py-2.5 px-5 rounded-xl text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? <span className="animate-spin">⏳</span> : <Save className="h-4 w-4" />}
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>

      {/* ── Main Content Card Container ── */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs">
        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="bg-slate-100/80 p-1 rounded-xl">
            <TabsTrigger value="profile" className="rounded-lg text-xs font-bold gap-1.5 data-[state=active]:bg-white data-[state=active]:text-[#0056D2]">
              <User className="h-3.5 w-3.5" /> Thông tin giảng viên
            </TabsTrigger>
            <TabsTrigger value="password" className="rounded-lg text-xs font-bold gap-1.5 data-[state=active]:bg-white data-[state=active]:text-[#0056D2]">
              <Lock className="h-3.5 w-3.5" /> Đổi mật khẩu
            </TabsTrigger>
            <TabsTrigger value="notifications" className="rounded-lg text-xs font-bold gap-1.5 data-[state=active]:bg-white data-[state=active]:text-[#0056D2]">
              <Bell className="h-3.5 w-3.5" /> Thông báo & Tùy chọn
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Profile */}
          <TabsContent value="profile" className="space-y-6 pt-2">
            {/* Avatar & Basic Info */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-5 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="relative">
                <Avatar className="h-20 w-20 border-2 border-white shadow-md">
                  <AvatarImage src={currentUser.avatar} />
                  <AvatarFallback className="text-xl font-bold bg-[#0056D2] text-white">
                    {getInitials(currentUser.name)}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  onClick={() => toast.info("Chọn ảnh đại diện mới từ máy tính.")}
                  className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-[#0056D2] text-white flex items-center justify-center shadow-md hover:bg-[#00419E] transition-colors cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="text-center sm:text-left space-y-1">
                <h3 className="font-bold text-base text-slate-900">{currentUser.name}</h3>
                <p className="text-xs text-slate-500">{currentUser.email}</p>
                <div className="flex items-center gap-2 pt-1 justify-center sm:justify-start">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0056D2] border border-blue-100">
                    <CheckCircle2 className="h-3 w-3" /> Giảng viên chính thức
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">{currentUser.department}</span>
                </div>
              </div>
            </div>

            {/* Form Fields */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Họ và tên giảng viên</Label>
                <Input defaultValue={currentUser.name} className="h-10 rounded-xl text-xs" />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Email công vụ</Label>
                <Input defaultValue={currentUser.email} type="email" className="h-10 rounded-xl text-xs" />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Số điện thoại liên hệ</Label>
                <Input defaultValue="0912 345 678" className="h-10 rounded-xl text-xs" />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Khoa / Bộ môn</Label>
                <Input defaultValue={currentUser.department} className="h-10 rounded-xl text-xs" />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Học vị / Chức danh</Label>
                <Input defaultValue="Thạc sĩ Công nghệ Thông tin" className="h-10 rounded-xl text-xs" />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Phòng làm việc</Label>
                <Input defaultValue="P.402 - Tòa nhà A1" className="h-10 rounded-xl text-xs" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Giới thiệu ngắn (Bio)</Label>
              <textarea
                rows={3}
                defaultValue="Giảng viên Khoa Công nghệ Thông tin với hơn 8 năm kinh nghiệm giảng dạy Lập trình Web, Kiến trúc hệ thống và Cơ sở dữ liệu nâng cao."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2]"
              />
            </div>
          </TabsContent>

          {/* Tab 2: Password */}
          <TabsContent value="password" className="space-y-4 pt-2 max-w-lg">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Mật khẩu hiện tại</Label>
              <Input type="password" placeholder="••••••••" className="h-10 rounded-xl text-xs" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Mật khẩu mới</Label>
              <Input type="password" placeholder="••••••••" className="h-10 rounded-xl text-xs" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Xác nhận mật khẩu mới</Label>
              <Input type="password" placeholder="••••••••" className="h-10 rounded-xl text-xs" />
            </div>

            <Button
              onClick={() => toast.success("Đã đổi mật khẩu thành công!")}
              className="bg-[#0056D2] hover:bg-[#00419E] text-white text-xs font-bold rounded-xl h-10 px-5 mt-2"
            >
              Cập nhật mật khẩu
            </Button>
          </TabsContent>

          {/* Tab 3: Notifications */}
          <TabsContent value="notifications" className="space-y-4 pt-2">
            <div className="space-y-3">
              {[
                { title: "Thông báo nộp bài tập", desc: "Nhận email khi có học viên nộp bài tập hoặc hoàn thành bài thi." },
                { title: "Thông báo diễn đàn & câu hỏi", desc: "Nhận thông báo khi học viên đặt câu hỏi mới trong khóa học." },
                { title: "Báo cáo định kỳ hàng tuần", desc: "Nhận tóm tắt số liệu tiến độ lớp học vào thứ Hai hàng tuần." },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                  <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#0056D2] cursor-pointer" />
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
