import { Bell, Calendar, ClipboardList, Layers, Video } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CircularProgress } from "@/components/charts/Charts";
import type { CourseDetail } from "@/types";
import { getInitials } from "@/lib/utils";

const scheduleIcons = {
  live: { icon: Video, color: "text-blue-500", bg: "bg-blue-50" },
  flashcard: { icon: Layers, color: "text-emerald-500", bg: "bg-emerald-50" },
  quiz: { icon: ClipboardList, color: "text-[#0056D2]", bg: "bg-blue-50" },
  deadline: { icon: Calendar, color: "text-red-500", bg: "bg-red-50" },
};

interface CourseRightPanelProps {
  course: CourseDetail;
}

export function CourseRightPanel({ course }: CourseRightPanelProps) {
  const { courseId } = useParams();
  const location = useLocation();
  const roleBase = location.pathname.startsWith("/teacher") ? "/teacher" : "/student";
  const students = course.members.filter((m) => m.role === "student");

  return (
    <aside className="hidden lg:block w-[280px] shrink-0 space-y-4 overflow-y-auto">
      {/* Progress */}
      <Card>
        <CardContent className="p-5 flex flex-col items-center text-center">
          <div className="relative mb-3">
            <CircularProgress value={course.progress} size={100} strokeWidth={8} />
          </div>
          <p className="text-sm font-semibold">
            {course.completedLessons} / {course.totalLessons} bài học
          </p>
          <p className="text-xs text-muted-foreground mt-1">đã hoàn thành</p>
          <Link to={`${roleBase}/courses/${courseId}/results`}>
            <Button variant="outline" size="sm" className="mt-3 w-full">
              Xem chi tiết
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Schedule */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand" />
            Lịch học
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {course.schedule.map((event) => {
            const config = scheduleIcons[event.type];
            const Icon = config.icon;
            return (
              <div key={event.id} className="flex gap-3 items-start">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${config.bg}`}>
                  <Icon className={`h-4 w-4 ${config.color}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium leading-snug">{event.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {event.date} · {event.time}
                  </p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Thành viên</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center -space-x-2 mb-3">
            {students.slice(0, 5).map((member) => (
              <Avatar key={member.id} className="h-8 w-8 border-2 border-card">
                <AvatarImage src={member.avatar} />
                <AvatarFallback className="text-[10px]">{getInitials(member.name)}</AvatarFallback>
              </Avatar>
            ))}
            {course.students > 5 && (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted border-2 border-card text-[10px] font-semibold text-muted-foreground">
                +{course.students - 5}
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{course.students} học viên đã tham gia</p>
          <Link to={`${roleBase}/courses/${courseId}/members`}>
            <Button variant="ghost" size="sm" className="mt-2 w-full text-brand">
              Xem tất cả
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bell className="h-4 w-4 text-brand" />
            Thông báo gần đây
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {[
            { text: "Giảng viên đăng bài mới — Biến và kiểu dữ liệu", time: "2 giờ trước" },
            { text: "Nhắc nhở: Quiz Chương 1 sắp hết hạn", time: "1 ngày trước" },
            { text: "Trần Thị B đã trả lời bình luận của bạn", time: "2 ngày trước" },
          ].map((n, i) => (
            <div key={i} className="text-xs">
              <p className="font-medium leading-snug">{n.text}</p>
              <p className="text-muted-foreground mt-0.5">{n.time}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </aside>
  );
}
