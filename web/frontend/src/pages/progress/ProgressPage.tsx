import { ActivityChart } from "@/components/charts/Charts";
import { CircularProgress } from "@/components/charts/Charts";
import { StatCard } from "@/components/common/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { chartData } from "@/data/mock";
import { BookOpen, Flame, Target, TrendingUp, Award } from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { useState, useEffect } from "react";

export default function ProgressPage() {
  const [enrolledCourses, setEnrolledCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await udemyCourseService.getMyEnrolledCourses();
        setEnrolledCourses(data);
      } catch (e) {
        console.warn(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalCourses = enrolledCourses.length;
  
  // Calculate average progress
  const averageProgress = totalCourses > 0 
    ? Math.round(enrolledCourses.reduce((acc, c) => acc + (c.progress || 0), 0) / totalCourses) 
    : 0;

  // Calculate total completed lectures
  const totalCompleted = enrolledCourses.reduce((acc, c) => acc + (c.completedLectures?.length || 0), 0);

  return (
    <div className="space-y-6 font-sans">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Tiến độ học tập</h1>
        <p className="text-muted-foreground mt-1.5 text-xs font-medium">Theo dõi quá trình học tập và đánh giá xếp hạng của bạn</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Tiến độ trung bình" value={`${averageProgress}%`} icon={Target} trend={{ value: "+5% tháng này", positive: true }} />
        <StatCard label="Khóa học tham gia" value={`${totalCourses} khóa`} icon={BookOpen} iconClassName="text-blue-600 bg-blue-50" />
        <StatCard label="Streak học tập" value="7 ngày" icon={Flame} iconClassName="text-amber-500 bg-amber-50" />
        <StatCard label="Bài học hoàn thành" value={`${totalCompleted} bài`} icon={TrendingUp} iconClassName="text-emerald-600 bg-emerald-50" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border border-slate-200 shadow-2xs rounded-2xl bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-800 uppercase tracking-wider">
              <TrendingUp className="h-5 w-5 text-[#0056D2]" /> Hoạt động học tập
            </CardTitle>
          </CardHeader>
          <CardContent><ActivityChart data={chartData} /></CardContent>
        </Card>
        
        <Card className="flex items-center justify-center p-8 border border-slate-200 shadow-2xs rounded-2xl bg-white">
          <div className="flex flex-col items-center gap-4">
            <CircularProgress value={averageProgress} size={160} />
            <div className="text-center">
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Tiến trình chung</p>
              <p className="text-base font-black text-slate-800 mt-1">{averageProgress}% Hoàn thành</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="border border-slate-200 shadow-2xs rounded-2xl bg-white">
        <CardHeader>
          <CardTitle className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" />
            Tiến độ & Xếp hạng theo khóa học
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <div className="text-center py-6">
              <div className="h-6 w-6 border-2 border-[#0056D2] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : enrolledCourses.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 font-bold border border-dashed border-slate-250 rounded-xl bg-slate-50/50">
              Bạn chưa đăng ký khóa học nào.
            </div>
          ) : (
            enrolledCourses.map((course) => (
              <div key={course.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                <div className="flex justify-between items-start gap-4">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-900 text-sm leading-snug">{course.title}</span>
                    <div className="flex items-center gap-2 flex-wrap mt-1">
                      <span className="text-[10px] text-slate-500 font-bold">
                        {course.completedLectures?.length || 0} bài đã học
                      </span>
                      {course.letterGrade && (
                        <span className="text-[9px] font-extrabold uppercase bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                          Xếp loại: {course.letterGrade} (GPA {course.gpa || "0.0"})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[#0056D2] font-black text-xs">{course.progress}%</span>
                    {course.grade !== undefined && course.grade !== null && (
                      <p className="text-[10px] text-slate-500 font-extrabold mt-0.5">
                        Điểm: {course.grade.toFixed(1)} / 10
                      </p>
                    )}
                  </div>
                </div>
                <Progress value={course.progress} className="h-2 rounded-full" />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
