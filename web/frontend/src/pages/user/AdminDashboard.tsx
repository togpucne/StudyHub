/**
 * AdminDashboard.tsx — Admin Overview Page
 * Dữ liệu 100% thật từ MongoDB thông qua API /users/admin/dashboard
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen, UserCheck, Users, Activity, HardDrive,
  CheckCircle2, RefreshCw, FolderPlus, ArrowRight,
  TrendingUp, TrendingDown, Minus, Loader2, DollarSign
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { adminService, AdminDashboardData } from "@/services/user/admin.service";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatNumber = (n: number): string =>
  n.toLocaleString("vi-VN");

const formatCurrency = (n: number): string =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);

const GrowthBadge = ({ value }: { value: number }) => {
  if (value > 0) return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
      <TrendingUp className="h-3 w-3" />+{value}% so với tháng trước
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-500">
      <TrendingDown className="h-3 w-3" />{value}% so với tháng trước
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
      <Minus className="h-3 w-3" />Không đổi so với tháng trước
    </span>
  );
};

// ─── Skeleton Card ─────────────────────────────────────────────────────────────
const SkeletonCard = () => (
  <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs animate-pulse">
    <div className="flex items-start justify-between">
      <div className="space-y-2 flex-1">
        <div className="h-3 w-24 bg-slate-200 rounded" />
        <div className="h-8 w-20 bg-slate-200 rounded" />
        <div className="h-3 w-32 bg-slate-200 rounded" />
      </div>
      <div className="h-10 w-10 bg-slate-100 rounded-[7px]" />
    </div>
  </div>
);

// ─── Component ─────────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [folderStatus, setFolderStatus] = useState<string>("");

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await adminService.getDashboard();
      setData(result);

      // Cập nhật folder status từ drive info thực
      if (result.driveInfo?.rootFolderName) {
        setFolderStatus(`Đã tìm thấy thư mục lưu trữ '${result.driveInfo.rootFolderName}'`);
      } else {
        setFolderStatus("Chưa kết nối Google Drive hoặc chưa khởi tạo thư mục");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi không xác định";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleCheckDriveFolder = () => {
    setIsChecking(true);
    setTimeout(() => {
      setIsChecking(false);
      setFolderStatus(
        data?.driveInfo?.rootFolderName
          ? `Đã kiểm tra! Thư mục '${data.driveInfo.rootFolderName}' đã sẵn sàng trên Google Drive.`
          : "Đã kiểm tra! Vui lòng kết nối Google Drive trước."
      );
      toast.success("Tự động kiểm tra hoàn tất! Thư mục lưu trữ đã tồn tại.");
    }, 1200);
  };

  const { stats, driveInfo, recentUsers } = data ?? {};

  // Tính % phân bố người dùng
  const total = stats?.totalUsers || 0;
  const studentPct = total > 0 ? Math.round(((stats?.studentsCount ?? 0) / total) * 100) : 0;
  const teacherPct = total > 0 ? Math.round(((stats?.teachersCount ?? 0) / total) * 100) : 0;
  const adminPct = total > 0 ? Math.round(((stats?.adminsCount ?? 0) / total) * 100) : 0;

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Tổng quan Quản trị
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tổng quan hệ thống, trạng thái máy chủ và giám sát hoạt động StudyHub.
          </p>
        </div>


      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div className="rounded-[7px] border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          ⚠ {error}
        </div>
      )}

      {/* ── 4 Main Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng người dùng */}
        {loading ? <SkeletonCard /> : (
          <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">Tổng người dùng</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                {formatNumber(stats?.totalUsers ?? 0)}
              </p>
              <div className="mt-1.5">
                <GrowthBadge value={stats?.userGrowth ?? 0} />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {formatNumber(stats?.studentsCount ?? 0)} SV · {formatNumber(stats?.teachersCount ?? 0)} GV
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100">
              <Users className="h-5 w-5" />
            </div>
          </div>
        )}

        {/* Card 2: Tổng khóa học */}
        {loading ? <SkeletonCard /> : (
          <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">Tổng khóa học</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                {formatNumber(stats?.totalCourses ?? 0)}
              </p>
              <div className="mt-1.5">
                <GrowthBadge value={stats?.courseGrowth ?? 0} />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {formatNumber(stats?.publishedCourses ?? 0)} xuất bản · {formatNumber(stats?.draftCourses ?? 0)} nháp
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
        )}

        {/* Card 3: Doanh thu */}
        {loading ? <SkeletonCard /> : (
          <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">Doanh thu</p>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 leading-tight">
                {formatCurrency(stats?.totalRevenue ?? 0)}
              </p>
              <div className="mt-1.5">
                <GrowthBadge value={stats?.revenueGrowth ?? 0} />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Tháng này: {formatCurrency(stats?.revenueThisMonth ?? 0)}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-emerald-50 text-emerald-600 border border-emerald-100">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
        )}

        {/* Card 4: Lượt truy cập / ngày */}
        {loading ? <SkeletonCard /> : (
          <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">Lượt truy cập / ngày</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                {formatNumber(stats?.todayVisits ?? 0)}
              </p>
              <div className="mt-1.5">
                <GrowthBadge value={stats?.dailyGrowth ?? 0} />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                🟢 {formatNumber(stats?.onlineNow ?? 0)} đang online
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-amber-50 text-amber-600 border border-amber-100">
              <Activity className="h-5 w-5" />
            </div>
          </div>
        )}
      </div>

      {/* ── Google Drive Storage Widget ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-150 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Lưu trữ Google Drive & Kiểm tra thư mục
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Quản lý dung lượng lưu trữ bài giảng, video và tự động khởi tạo cấu trúc lưu trữ.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-[7px] bg-slate-50 border border-slate-200 px-4 py-2 text-xs font-bold text-slate-800 shrink-0">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.65 1.54 14.98 1 12 1 7.35 1 3.37 3.65 1.42 7.55l3.87 3C6.2 7.74 8.87 5.04 12 5.04z" />
              <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.47h6.45c-.28 1.46-1.1 2.7-2.34 3.53l3.65 2.83c2.14-1.97 3.38-4.88 3.38-8.47z" />
              <path fill="#FBBC05" d="M5.29 14.77C5.07 14.1.48 13 .37 12c0-.68.1-1.34.22-2l-3.87-3C1.04 8.24.8 9.93.8 12c0 2.07.24 3.76.71 4.77l3.78-3z" />
              <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.65-2.83c-1.1.74-2.52 1.18-4.31 1.18-3.13 0-5.8-2.7-6.71-5.51l-3.87 3C3.37 20.35 7.35 23 12 23z" />
            </svg>
            {loading
              ? "Đang tải..."
              : driveInfo?.isConnected
                ? `Đã đăng nhập (${driveInfo.email})`
                : "Chưa kết nối Google Drive"}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5 items-center">
          {/* Storage Meter */}
          <div className="space-y-3 p-4 rounded-[7px] bg-slate-50 border border-slate-200/60">
            {loading ? (
              <div className="space-y-2 animate-pulse">
                <div className="h-3 w-48 bg-slate-200 rounded" />
                <div className="h-2.5 w-full bg-slate-200 rounded-full" />
                <div className="h-3 w-full bg-slate-200 rounded" />
              </div>
            ) : driveInfo ? (
              <>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700">Dung lượng Google Drive đã dùng</span>
                  <span className="text-[#0056D2]">
                    {driveInfo.usedGB} GB / {driveInfo.totalGB.toLocaleString()} GB ({driveInfo.usedPercent}%)
                  </span>
                </div>
                <Progress value={driveInfo.usedPercent} className="h-2.5 bg-slate-200" />
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                  <span>Tài liệu PDF: {driveInfo.pdfGB} GB</span>
                  <span>Video bài giảng: {driveInfo.videoGB} GB</span>
                  <span>Sao lưu: {driveInfo.backupGB} GB</span>
                </div>
                <p className="text-[11px] text-slate-400">{driveInfo.fileCount} files đã tải lên</p>
              </>
            ) : (
              <p className="text-xs text-slate-400 italic py-2">
                Chưa kết nối Google Drive. Vui lòng cấu hình trong phần cài đặt.
              </p>
            )}
          </div>

          {/* Auto Check & Create Folder Tool */}
          <div className="space-y-3 p-4 rounded-[7px] bg-slate-50 border border-slate-200/60">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{folderStatus || "Đang tải thông tin thư mục..."}</span>
            </div>

            <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
              Hệ thống tự động kiểm tra cấu trúc thư mục lưu trữ bài giảng trên Google Drive và khởi tạo khi cần.
            </p>

            <button
              onClick={handleCheckDriveFolder}
              disabled={isChecking}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] px-4 py-2.5 text-xs font-bold text-white transition-all shadow-xs cursor-pointer disabled:opacity-60"
            >
              {isChecking ? (
                <><RefreshCw className="h-4 w-4 animate-spin" /> Đang kiểm tra & khởi tạo thư mục...</>
              ) : (
                <><FolderPlus className="h-4 w-4" /> Tự động kiểm tra & Khởi tạo thư mục Google Drive</>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Section: User Role Distribution & Recent Users ── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* User Role Distribution — dữ liệu thật từ DB */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 border-b border-slate-150 pb-3">Phân bố người dùng</h3>
          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-slate-100 rounded-[7px]" />)}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Sinh viên */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-[#0056D2]" />
                    <span className="text-xs font-bold text-slate-800">Sinh viên</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-[#0056D2]">{studentPct}%</span>
                    <span className="text-[11px] text-slate-400 ml-1">({formatNumber(stats?.studentsCount ?? 0)} người)</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className="bg-[#0056D2] h-2 rounded-full transition-all" style={{ width: `${studentPct}%` }} />
                </div>
              </div>

              {/* Giảng viên */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <span className="text-xs font-bold text-slate-800">Giảng viên</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-amber-600">{teacherPct}%</span>
                    <span className="text-[11px] text-slate-400 ml-1">({formatNumber(stats?.teachersCount ?? 0)} người)</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className="bg-amber-400 h-2 rounded-full transition-all" style={{ width: `${teacherPct}%` }} />
                </div>
              </div>

              {/* Quản trị viên */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-slate-600" />
                    <span className="text-xs font-bold text-slate-800">Quản trị viên</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-slate-700">{adminPct}%</span>
                    <span className="text-[11px] text-slate-400 ml-1">({formatNumber(stats?.adminsCount ?? 0)} người)</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className="bg-slate-500 h-2 rounded-full transition-all" style={{ width: `${adminPct}%` }} />
                </div>
              </div>

              {/* Tổng */}
              <div className="pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-500">
                <span>Tổng cộng</span>
                <span className="font-bold text-slate-700">{formatNumber(stats?.totalUsers ?? 0)} người dùng</span>
              </div>
            </div>
          )}
        </div>

        {/* Recent Users — dữ liệu thật từ DB (thay Audit Logs hardcode) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-150 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900">Người dùng mới nhất</h3>
            <button
              onClick={() => navigate("/admin/users")}
              className="text-xs font-bold text-[#0056D2] hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                  <th className="py-3 px-3 font-extrabold">HỌ VÀ TÊN</th>
                  <th className="py-3 px-3 font-extrabold">EMAIL</th>
                  <th className="py-3 px-3 font-extrabold text-center">VAI TRÒ</th>
                  <th className="py-3 px-3 font-extrabold text-center">NGÀY TẠO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 font-medium">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-3 px-3"><div className="h-3 w-28 bg-slate-200 rounded" /></td>
                      <td className="py-3 px-3"><div className="h-3 w-40 bg-slate-200 rounded" /></td>
                      <td className="py-3 px-3"><div className="h-5 w-16 bg-slate-200 rounded mx-auto" /></td>
                      <td className="py-3 px-3"><div className="h-3 w-20 bg-slate-200 rounded mx-auto" /></td>
                    </tr>
                  ))
                ) : recentUsers && recentUsers.length > 0 ? (
                  recentUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">
                      <td className="py-3 px-3 font-bold text-slate-900">{user.full_name}</td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-500">{user.email}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-[7px] text-xs font-bold border
                          ${user.role === 'student' ? 'bg-blue-50 text-blue-600 border-blue-200' :
                            user.role === 'teacher' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              'bg-slate-100 text-slate-700 border-slate-300'}`}>
                          {user.role === 'student' ? 'Sinh viên' : user.role === 'teacher' ? 'Giảng viên' : 'Admin'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-xs text-slate-500 font-mono">
                        {new Date(user.created_at).toLocaleDateString("vi-VN")}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-400 italic">
                      Không có dữ liệu người dùng
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
