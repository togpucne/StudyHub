import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar
} from "recharts";
import {
  teacherDashboardService,
  TeacherDashboardData
} from "@/services/user/teacherDashboard.service";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

export default function TeacherDashboard() {
  const { canAccess: canAccessOverview } = usePermission("t_overview");

  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await teacherDashboardService.getDashboardData();
      setData(res);
    } catch (err: any) {
      console.error("Error fetching teacher dashboard data:", err);
      setError(err.message || "Không thể tải dữ liệu bảng điều khiển.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (!canAccessOverview) {
    return <PermissionDeniedPage />;
  }

  if (loading) {
    return (
      <div className="space-y-6 font-sans pb-16 animate-pulse">
        <div className="h-14 bg-slate-200/60 rounded-2xl w-full"></div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200/70 rounded-3xl p-5"></div>
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 bg-white border border-slate-200/70 rounded-3xl"></div>
          <div className="h-72 bg-white border border-slate-200/70 rounded-3xl"></div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 bg-white border border-slate-200/80 rounded-3xl text-center space-y-4 my-6">
        <i className="fa-solid fa-triangle-exclamation text-amber-500 text-4xl"></i>
        <h3 className="text-lg font-bold text-slate-900">Không thể kết nối máy chủ</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">{error}</p>
        <button
          onClick={fetchDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0056D2] hover:bg-[#0042a3] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
        >
          <i className="fa-solid fa-rotate-right"></i> Thử lại
        </button>
      </div>
    );
  }

  const { stats, courses, recentActivities, charts } = data;

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* 1. Header Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Tổng quan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý khóa học, ngân hàng đề thi và theo dõi kết quả học tập của học viên trực tiếp từ cơ sở dữ liệu
          </p>
        </div>
      </div>

      {/* 2. 5 Soft Stat Cards Grid with FontAwesome Icons */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Stat 1: Khóa học */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-xs flex items-start justify-between hover:border-blue-300 transition-all">
          <div>
            <p className="text-xs font-semibold text-slate-400">Khóa học</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats.totalCourses}
            </p>
            <p className="text-[11px] font-semibold text-[#0056D2] mt-1.5 flex items-center gap-1">
              <i className="fa-solid fa-graduation-cap"></i> Đang giảng dạy
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2]">
            <i className="fa-solid fa-book-open text-lg"></i>
          </div>
        </div>

        {/* Stat 2: Sinh viên ghi danh */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-xs flex items-start justify-between hover:border-emerald-300 transition-all">
          <div>
            <p className="text-xs font-semibold text-slate-400">Sinh viên ghi danh</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats.totalStudents.toLocaleString("vi-VN")}
            </p>
            <p className="text-[11px] font-semibold text-emerald-600 mt-1.5 flex items-center gap-1">
              <i className="fa-solid fa-user-check"></i> Đang theo học
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] bg-emerald-50 text-emerald-600">
            <i className="fa-solid fa-users text-lg"></i>
          </div>
        </div>

        {/* Stat 3: Đề thi / Quizzes */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-xs flex items-start justify-between hover:border-amber-300 transition-all">
          <div>
            <p className="text-xs font-semibold text-slate-400">Đề thi / Quizzes</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats.totalQuizzes}
            </p>
            <p className="text-[11px] font-semibold text-amber-600 mt-1.5 flex items-center gap-1">
              <i className="fa-solid fa-file-pen"></i> Đã khởi tạo
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] bg-amber-50 text-amber-600">
            <i className="fa-solid fa-file-circle-check text-lg"></i>
          </div>
        </div>

        {/* Stat 4: Lượt nộp bài thi */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-xs flex items-start justify-between hover:border-indigo-300 transition-all">
          <div>
            <p className="text-xs font-semibold text-slate-400">Lượt nộp bài</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {(stats.totalSubmissions ?? 0).toLocaleString("vi-VN")}
            </p>
            <p className="text-[11px] font-semibold text-indigo-600 mt-1.5 flex items-center gap-1">
              <i className="fa-solid fa-file-lines"></i> Bài làm của sinh viên
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] bg-indigo-50 text-indigo-600">
            <i className="fa-solid fa-clipboard-check text-lg"></i>
          </div>
        </div>

        {/* Stat 5: Tỷ lệ hoàn thành */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-xs flex items-start justify-between hover:border-blue-300 transition-all">
          <div>
            <p className="text-xs font-semibold text-slate-400">Tỷ lệ hoàn thành</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats.completionRate}%
            </p>
            <p className="text-[11px] font-semibold text-[#0056D2] mt-1.5 flex items-center gap-1">
              <i className="fa-solid fa-chart-line"></i> Đạt 100% tiến độ
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2]">
            <i className="fa-solid fa-chart-pie text-lg"></i>
          </div>
        </div>
      </div>

      {/* 3. Recharts Graph Section: Biểu đồ Năng suất tạo bài & Biểu đồ Lĩnh vực khóa học */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Chart 1: Biểu đồ Năng suất Tạo bài thi & Khóa học (Area Chart) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-[#0056D2]"></i>
                <h2 className="text-base font-bold text-slate-900">
                  Biểu đồ Năng suất Tạo bài & Khóa học
                </h2>
                <span className="text-[10px] font-bold text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-[7px] border border-blue-100">
                  6 tháng gần nhất
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Tổng số bài thi (Quizzes) và khóa học do bạn tạo theo từng tháng
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[#0056D2]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0056D2]"></span> Số bài thi
              </span>
              <span className="flex items-center gap-1.5 text-indigo-600">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500"></span> Khóa học
              </span>
            </div>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.creationProductivity} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0056D2" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0056D2" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    color: "#FFFFFF",
                    borderRadius: "7px",
                    border: "none",
                    fontSize: "12px",
                    boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.3)"
                  }}
                  formatter={(value: any, keyName: any) => [
                    `${value}`,
                    keyName === "quizzes" ? "Bài thi tạo mới" : keyName === "courses" ? "Khóa học khởi tạo" : "Tổng nội dung"
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="quizzes"
                  stroke="#0056D2"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#blueGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="courses"
                  stroke="#6366F1"
                  strokeWidth={2}
                  fillOpacity={0}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Biểu đồ Cột - Phân bổ Lĩnh vực / Danh mục khóa học của riêng Giảng viên */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-chart-column text-indigo-600"></i>
              <h3 className="text-base font-bold text-slate-900">Lĩnh vực khóa học</h3>
              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-[7px] border border-indigo-100">
                Thực tế
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Số lượng khóa học bạn đang giảng dạy theo ngành / chuyên môn
            </p>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.fieldDistribution} margin={{ top: 10, right: 10, left: -25, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="field"
                  tick={{ fontSize: 10, fill: "#64748B" }}
                  tickFormatter={(val: string) => (val && val.length > 12 ? `${val.slice(0, 10)}...` : val)}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    color: "#FFFFFF",
                    borderRadius: "8px",
                    border: "none",
                    fontSize: "12px"
                  }}
                  formatter={(value: any, _name: any, item: any) => [
                    `${value} khóa học`,
                    `Ngành: ${item.payload.field}`
                  ]}
                />
                <Bar dataKey="count" fill="#0056D2" radius={[6, 6, 0, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Main Content: Courses Table + Recent Student Submissions */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Table: Danh sách khóa học */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-[7px] p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-list-check text-[#0056D2]"></i>
                <h2 className="text-base font-bold text-slate-900">Danh sách khóa học đang dạy</h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Các lớp học và giáo trình của bạn cùng tiến độ thực tế của học viên
              </p>
            </div>
            <Link
              to="/teacher/courses"
              className="text-xs font-bold text-[#0056D2] hover:underline flex items-center gap-1"
            >
              Xem tất cả <i className="fa-solid fa-arrow-right text-[10px]"></i>
            </Link>
          </div>

          <div className="overflow-x-auto rounded-[7px] border border-slate-100 max-h-[340px] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden hover:[&::-webkit-scrollbar]:block hover:[scrollbar-width:thin]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-xs">
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  <th className="text-left py-3.5 px-4 whitespace-nowrap">Khóa học</th>
                  <th className="text-center py-3.5 px-3 whitespace-nowrap">Học viên</th>
                  <th className="text-left py-3.5 px-3 whitespace-nowrap">Tiến độ trung bình</th>
                  <th className="text-center py-3.5 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="text-right py-3.5 px-4 whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {courses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                      Chưa có khóa học nào được khởi tạo.
                    </td>
                  </tr>
                ) : (
                  courses.map((course) => (
                    <tr key={course.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] font-bold text-xs shadow-xs shrink-0">
                            <i className="fa-solid fa-graduation-cap"></i>
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 line-clamp-1">{course.title}</span>
                            <span className="text-[10px] text-slate-400 block font-medium">
                              {course.code} • {course.category}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="font-bold text-slate-900 block">{course.students} học viên</span>
                        {course.completedStudents !== undefined && course.completedStudents > 0 && (
                          <span className="text-[10px] text-emerald-600 font-semibold block">
                            {course.completedStudents} đã xong
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <Progress value={course.progress} className="h-1.5 w-24 bg-slate-100" />
                          <span className="text-xs font-bold text-[#0056D2]">{course.progress}%</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[7px] text-[10px] font-bold whitespace-nowrap border ${
                            course.status === "Bản nháp"
                              ? "bg-slate-100 text-slate-600 border-slate-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              course.status === "Bản nháp" ? "bg-slate-400" : "bg-emerald-500"
                            }`}
                          ></span>
                          {course.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link to={`/teacher/courses/${course.id}/edit`}>
                          <button className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0056D2] bg-blue-50 hover:bg-blue-100 rounded-[7px] transition-colors cursor-pointer whitespace-nowrap">
                            <i className="fa-solid fa-gear text-[10px]"></i> Quản lý
                          </button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Activity Feed: Khởi tạo nội dung & bài nộp gần đây */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 sm:p-8 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-clock-rotate-left text-[#0056D2]"></i>
                <h3 className="text-base font-bold text-slate-900">Hoạt động gần đây</h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Bài nộp của học viên & nội dung mới tạo</p>
            </div>
            <span className="h-2 w-2 rounded-full bg-[#0056D2] animate-pulse"></span>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden hover:[&::-webkit-scrollbar]:block hover:[scrollbar-width:thin]">
            {recentActivities.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">Chưa có hoạt động mới ghi nhận.</p>
            ) : (
              recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-3.5 rounded-[7px] border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-all space-y-1"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-xs font-bold mt-0.5 ${
                        act.type === "course"
                          ? "bg-blue-50 text-[#0056D2]"
                          : act.type === "quiz"
                          ? "bg-amber-50 text-amber-600"
                          : act.type === "question_bank"
                          ? "bg-indigo-50 text-indigo-600"
                          : "bg-emerald-50 text-emerald-600"
                      }`}
                    >
                      {act.type === "course" ? (
                        <i className="fa-solid fa-graduation-cap text-[12px]"></i>
                      ) : act.type === "quiz" ? (
                        <i className="fa-solid fa-file-circle-check text-[12px]"></i>
                      ) : act.type === "question_bank" ? (
                        <i className="fa-solid fa-folder-tree text-[12px]"></i>
                      ) : (
                        <i className="fa-solid fa-layer-group text-[12px]"></i>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-slate-800 leading-snug">
                        <span className="font-bold">{act.user}</span> {act.action}:{" "}
                        <span className="font-semibold text-[#0056D2]">{act.target}</span>
                      </p>
                      <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                        <i className="fa-regular fa-clock text-[9px]"></i> {act.time}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
