/**
 * ApiSecurityPage.tsx — Giám sát Bảo mật API (API Security Monitoring)
 * Thiết kế 100% khớp theo mẫu ảnh người dùng yêu cầu + Nút Khóa Mềm (Soft Lock) tài khoản:
 * - Header: Giám sát Bảo mật API + Subtitle + Nút LIVE MONITORING nhấp nháy xanh lá
 * - Thanh lọc: Theo ngày, Phương thức (Tất cả, GET, POST, PUT, DELETE, PATCH), Ô tìm kiếm, Nút Lọc, Nút Xóa lọc
 * - Bảng dữ liệu: Thời gian (Giờ / Ngày), Người dùng (Tên / Email / Badge Trạng thái Khóa mềm), Hành động (Badge Method / Route), IP Address, Status, Thao tác (Khóa Mềm & Xem Chi Tiết)
 * - Nút Khóa Mềm (Soft Lock): Cho phép Admin khóa quyền thao tác của tài khoản vi phạm (Người dùng vẫn có thể xem vãng lai).
 * - Miễn trừ Quản trị viên (Admin Protection): Tài khoản Admin không thể bị khóa mềm hoặc vô hiệu hóa.
 * - Modal Chi tiết: Xem đầy đủ JSON payload, Headers, User-Agent, Response time, Cảnh báo an ninh & Thao tác Khóa/Mở khóa mềm.
 */

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Filter,
  RefreshCw,
  X,
  ShieldAlert,
  ShieldCheck,
  Globe,
  AlertTriangle,
  Lock,
  Unlock,
  UserX,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

interface ApiLogItem {
  id: string;
  timestamp: string; // ISO String
  timeStr: string;   // e.g. 08:55:18
  dateStr: string;   // e.g. 01/06/2026
  userName: string;
  userEmail: string;
  userRole?: "student" | "teacher" | "admin";
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  actionTitle: string;
  routePath: string;
  ipAddresses: string[];
  statusCode: number;
  responseTime: string;
  userAgent: string;
  queryParams?: Record<string, string>;
  requestBody?: Record<string, unknown> | null;
  isAnomaly?: boolean;
  isLocked?: boolean; // True = Soft locked (Khóa mềm - xem vãng lai)
}

// ── Mock Initial Security Logs ───────────────────────────────────────────
const INITIAL_LOGS: ApiLogItem[] = [
  {
    id: "log-1",
    timestamp: "2026-06-01T08:55:18.000Z",
    timeStr: "08:55:18",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "Giám sát hệ thống",
    routePath: "/server/index.php?act=quanly-logs",
    ipAddresses: ["14.186.146.30", "162.159.98.4", "10.27.173.133"],
    statusCode: 200,
    responseTime: "42ms",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    queryParams: { act: "quanly-logs", live: "1" },
    isLocked: false,
  },
  {
    id: "log-2",
    timestamp: "2026-06-01T08:54:31.000Z",
    timeStr: "08:54:31",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "Xem người dùng",
    routePath: "/server/api/nguoidung/list",
    ipAddresses: ["14.186.146.30", "172.68.211.69", "10.29.90.4"],
    statusCode: 200,
    responseTime: "38ms",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    queryParams: { page: "1", limit: "10" },
    isLocked: false,
  },
  {
    id: "log-3",
    timestamp: "2026-06-01T08:54:30.000Z",
    timeStr: "08:54:30",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "Quản lý người dùng",
    routePath: "/server/index.php?act=quanly-nguoidung",
    ipAddresses: ["14.186.146.30", "172.68.211.69", "10.29.90.4"],
    statusCode: 200,
    responseTime: "55ms",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    isLocked: false,
  },
  {
    id: "log-4",
    timestamp: "2026-06-01T08:52:56.000Z",
    timeStr: "08:52:56",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "API: Admin/goipremium?status=active",
    routePath: "/server/api/admin/goipremium?status=active",
    ipAddresses: ["14.186.146.30", "172.71.218.180", "10.29.90.4"],
    statusCode: 200,
    responseTime: "24ms",
    userAgent: "PostmanRuntime/7.39.0",
    queryParams: { status: "active" },
    isLocked: false,
  },
  {
    id: "log-5",
    timestamp: "2026-06-01T08:52:55.000Z",
    timeStr: "08:52:55",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "Quản lý: Goi Premium",
    routePath: "/server/index.php?act=quanly-goi-premium",
    ipAddresses: ["14.186.146.30", "172.69.176.78", "10.24.227.131"],
    statusCode: 200,
    responseTime: "61ms",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    isLocked: false,
  },
  {
    id: "log-6",
    timestamp: "2026-06-01T08:52:51.000Z",
    timeStr: "08:52:51",
    dateStr: "01/06/2026",
    userName: "Admin",
    userEmail: "admin@gmail.com",
    userRole: "admin",
    method: "GET",
    actionTitle: "Xem Bảng điều khiển",
    routePath: "/server/index.php?act=dashboard",
    ipAddresses: ["14.186.146.30", "172.71.218.181", "10.27.173.133"],
    statusCode: 200,
    responseTime: "18ms",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    isLocked: false,
  },
  {
    id: "log-7",
    timestamp: "2026-06-01T08:49:12.000Z",
    timeStr: "08:49:12",
    dateStr: "01/06/2026",
    userName: "Nguyễn Văn A",
    userEmail: "student1@studyhub.edu.vn",
    userRole: "student",
    method: "POST",
    actionTitle: "Đăng nhập hệ thống",
    routePath: "/server/api/auth/login",
    ipAddresses: ["113.161.42.18", "172.69.176.12"],
    statusCode: 200,
    responseTime: "115ms",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)",
    requestBody: { email: "student1@studyhub.edu.vn", device: "iPhone 15 Pro" },
    isLocked: false,
  },
  {
    id: "log-8",
    timestamp: "2026-06-01T08:45:04.000Z",
    timeStr: "08:45:04",
    dateStr: "01/06/2026",
    userName: "Unknown / Hacker",
    userEmail: "attacker@test-exploit.io",
    userRole: "student",
    method: "POST",
    actionTitle: "Thử nghiệm SQL Injection",
    routePath: "/server/api/auth/login?admin=true' OR 1=1--",
    ipAddresses: ["103.225.204.12", "198.51.100.44"],
    statusCode: 401,
    responseTime: "210ms",
    userAgent: "python-requests/2.31.0",
    isAnomaly: true,
    requestBody: { email: "admin' OR '1'='1", password: "xxxx" },
    isLocked: true, // Soft locked by default for suspicious attacker
  },
];

export default function ApiSecurityPage() {
  const [logs, setLogs] = useState<ApiLogItem[]>(INITIAL_LOGS);
  const [isLive, setIsLive] = useState(true);

  // ── Filters State ──
  const [dateFilter, setDateFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State
  const [selectedLog, setSelectedLog] = useState<ApiLogItem | null>(null);

  // ── Soft Lock Toggle Handler (Protects Admin accounts) ─────────────────
  const handleToggleSoftLock = (targetLog: ApiLogItem) => {
    const isAdmin =
      targetLog.userRole === "admin" ||
      targetLog.userName === "Admin" ||
      targetLog.userEmail.toLowerCase().includes("admin");

    if (isAdmin) {
      toast.error("Không thể khóa mềm tài khoản Quản trị viên (Admin)!", {
        description: "Tài khoản Admin được hệ thống bảo vệ miễn trừ khóa.",
      });
      return;
    }

    const email = targetLog.userEmail;
    setLogs((prev) =>
      prev.map((log) => {
        if (log.userEmail === email) {
          const nextLocked = !log.isLocked;
          toast.success(
            nextLocked
              ? `Đã khóa mềm tài khoản ${email}. Tài khoản bị chặn thao tác nhưng vẫn xem được vãng lai.`
              : `Đã mở khóa tài khoản ${email} thành công!`,
            { id: `lock-${email}` }
          );
          return { ...log, isLocked: nextLocked };
        }
        return log;
      })
    );

    if (selectedLog && selectedLog.userEmail === email) {
      setSelectedLog((prev) => (prev ? { ...prev, isLocked: !prev.isLocked } : null));
    }
  };

  // ── Live Stream Logs Simulation ──────────────────────────────────────
  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      const actions = [
        { method: "GET", title: "Xem danh sách khóa học", path: "/server/api/courses" },
        { method: "POST", title: "Cập nhật tiến độ bài học", path: "/server/api/lessons/progress" },
        { method: "GET", title: "Giám sát hệ thống", path: "/server/index.php?act=quanly-logs" },
        { method: "PUT", title: "Chỉnh sửa thông tin cá nhân", path: "/server/api/user/profile" },
      ] as const;

      const randomAct = actions[Math.floor(Math.random() * actions.length)];
      const now = new Date();
      const timeStr = now.toTimeString().split(" ")[0];
      const dateStr = now.toLocaleDateString("en-GB");

      const newLog: ApiLogItem = {
        id: `log-${Date.now()}`,
        timestamp: now.toISOString(),
        timeStr,
        dateStr,
        userName: "Admin",
        userEmail: "admin@gmail.com",
        userRole: "admin",
        method: randomAct.method,
        actionTitle: randomAct.title,
        routePath: randomAct.path,
        ipAddresses: ["14.186.146.30", "162.159.98.4", "10.27.173.133"],
        statusCode: 200,
        responseTime: `${Math.floor(Math.random() * 40) + 15}ms`,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0",
        isLocked: false,
      };

      setLogs((prev) => [newLog, ...prev.slice(0, 49)]); // Keep last 50
    }, 8000);

    return () => clearInterval(interval);
  }, [isLive]);

  // ── Filter Processing ────────────────────────────────────────────────
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // Date Filter
      if (dateFilter) {
        const [y, m, d] = dateFilter.split("-");
        const formattedInputDate = `${d}/${m}/${y}`;
        if (log.dateStr !== formattedInputDate) return false;
      }

      // Method Filter
      if (methodFilter !== "all" && log.method !== methodFilter) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = log.userName.toLowerCase().includes(q);
        const matchEmail = log.userEmail.toLowerCase().includes(q);
        const matchAction = log.actionTitle.toLowerCase().includes(q);
        const matchPath = log.routePath.toLowerCase().includes(q);
        const matchIp = log.ipAddresses.some((ip) => ip.includes(q));

        if (!matchName && !matchEmail && !matchAction && !matchPath && !matchIp) {
          return false;
        }
      }

      return true;
    });
  }, [logs, dateFilter, methodFilter, searchQuery]);

  const handleClearFilters = () => {
    setDateFilter("");
    setMethodFilter("all");
    setSearchQuery("");
  };

  // Helper for Method Badge styling
  const renderMethodBadge = (method: ApiLogItem["method"]) => {
    switch (method) {
      case "GET":
        return (
          <span className="inline-block px-2 py-0.5 rounded-[7px] text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase shrink-0">
            GET
          </span>
        );
      case "POST":
        return (
          <span className="inline-block px-2 py-0.5 rounded-[7px] text-[11px] font-extrabold bg-blue-50 text-[#0056D2] border border-blue-200 uppercase shrink-0">
            POST
          </span>
        );
      case "PUT":
      case "PATCH":
        return (
          <span className="inline-block px-2 py-0.5 rounded-[7px] text-[11px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200 uppercase shrink-0">
            {method}
          </span>
        );
      case "DELETE":
        return (
          <span className="inline-block px-2 py-0.5 rounded-[7px] text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 uppercase shrink-0">
            DELETE
          </span>
        );
    }
  };

  // Helper for Status Badge styling
  const renderStatusPill = (status: number) => {
    if (status >= 200 && status < 300) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-[7px] text-xs font-extrabold bg-emerald-50 text-emerald-600 border border-emerald-300">
          {status}
        </span>
      );
    } else if (status >= 400 && status < 500) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-[7px] text-xs font-extrabold bg-amber-50 text-amber-600 border border-amber-300">
          {status}
        </span>
      );
    } else {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-[7px] text-xs font-extrabold bg-rose-50 text-rose-600 border border-rose-300">
          {status}
        </span>
      );
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Giám sát Bảo mật API
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi mọi yêu cầu hệ thống, phát hiện hành vi bất thường và khóa mềm tài khoản vi phạm (Trừ Admin).
          </p>
        </div>


      </div>

      {/* ── Main Content Card (Thanh bộ lọc + Bảng Dữ liệu Log) ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">

        {/* ── Filter Bar ── */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-slate-50/60 p-4 rounded-[7px] border border-slate-200/60">

          {/* THEO NGÀY */}
          <div className="sm:col-span-3 space-y-1">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
              THEO NGÀY
            </label>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all cursor-pointer"
            />
          </div>

          {/* PHƯƠNG THỨC */}
          <div className="sm:col-span-3 space-y-1">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
              PHƯƠNG THỨC
            </label>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all cursor-pointer"
            >
              <option value="all">Tất cả</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
              <option value="PATCH">PATCH</option>
            </select>
          </div>

          {/* TÌM KIẾM */}
          <div className="sm:col-span-4 space-y-1">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
              TÌM KIẾM
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tên, Email hoặc Hành động..."
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-3 pr-8 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Nút Lọc & Xóa Lọc */}
          <div className="sm:col-span-2 flex items-center gap-2">
            <button
              onClick={() => { }}
              className="flex-1 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2 px-3 rounded-[7px] text-xs shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Lọc</span>
            </button>
            {(dateFilter || methodFilter !== "all" || searchQuery) && (
              <button
                onClick={handleClearFilters}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold py-2 px-3 rounded-[7px] text-xs transition-all cursor-pointer whitespace-nowrap"
              >
                Xóa lọc
              </button>
            )}
          </div>
        </div>

        {/* ── Security Audit Logs Table ── */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <th className="py-3.5 px-4 w-32 font-extrabold">THỜI GIAN</th>
                <th className="py-3.5 px-4 min-w-[180px] font-extrabold">NGƯỜI DÙNG</th>
                <th className="py-3.5 px-4 min-w-[280px] font-extrabold">HÀNH ĐỘNG</th>
                <th className="py-3.5 px-4 min-w-[170px] font-extrabold hidden md:table-cell">IP ADDRESS</th>
                <th className="py-3.5 px-4 text-center w-24 font-extrabold">STATUS</th>
                <th className="py-3.5 px-4 text-center w-36 font-extrabold">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 font-medium">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 bg-slate-50/50">
                    <p className="text-sm font-bold text-slate-800">Không tìm thấy nhật ký yêu cầu phù hợp</p>
                    <p className="text-xs text-slate-500 mt-1">Hãy thay đổi từ khóa hoặc điều kiện bộ lọc.</p>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isAdminUser =
                    log.userRole === "admin" ||
                    log.userName === "Admin" ||
                    log.userEmail.toLowerCase().includes("admin");

                  return (
                    <tr
                      key={log.id}
                      className={`hover:bg-slate-50/70 transition-colors border-b border-slate-100 ${log.isAnomaly ? "bg-rose-50/30" : ""
                        }`}
                    >
                      {/* THỜI GIAN */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-extrabold text-slate-900 text-xs">{log.timeStr}</div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">{log.dateStr}</div>
                      </td>

                      {/* NGƯỜI DÙNG */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 text-xs">{log.userName}</span>
                          {isAdminUser ? (
                            <span className="px-1.5 py-0.5 bg-blue-100 text-[#0056D2] text-[10px] font-extrabold rounded-[5px] border border-blue-200 shrink-0 inline-flex items-center gap-0.5">
                              <ShieldCheck className="w-3 h-3" /> Admin
                            </span>
                          ) : log.isLocked ? (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-extrabold rounded-[5px] border border-rose-200 shrink-0">
                              Khóa mềm
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">{log.userEmail}</div>
                      </td>

                      {/* HÀNH ĐỘNG */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          {renderMethodBadge(log.method)}
                          <span className="font-bold text-slate-900 text-xs">{log.actionTitle}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5 truncate max-w-md">
                          {log.routePath}
                        </div>
                      </td>

                      {/* IP ADDRESS */}
                      <td className="py-3.5 px-4 hidden md:table-cell">
                        <div className="space-y-0.5 font-mono text-[11px] text-slate-500">
                          {log.ipAddresses.map((ip, idx) => (
                            <div key={idx} className="truncate">
                              {ip}
                              {idx < log.ipAddresses.length - 1 && ","}
                            </div>
                          ))}
                        </div>
                      </td>

                      {/* STATUS */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {renderStatusPill(log.statusCode)}
                      </td>

                      {/* THAO TÁC: Nút Khóa Mềm & Xem Chi Tiết */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Nút Khóa Mềm / Mở khóa (Miễn trừ Admin) */}
                          {isAdminUser ? (
                            <span
                              title="Tài khoản Quản trị viên (Admin) được hệ thống bảo vệ miễn trừ khóa"
                              className="px-2.5 py-1 bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold rounded-[7px] inline-flex items-center gap-1 cursor-not-allowed select-none"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0056D2]" />
                              <span className="hidden lg:inline">Bảo vệ</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => handleToggleSoftLock(log)}
                              title={log.isLocked ? "Mở khóa tài khoản" : "Khóa mềm tài khoản (chỉ xem vãng lai)"}
                              className={`p-1.5 rounded-[7px] border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${log.isLocked
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                  : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                }`}
                            >
                              {log.isLocked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5 shrink-0" />
                                  <span className="hidden lg:inline text-[11px]">Mở khóa</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5 shrink-0" />
                                  <span className="hidden lg:inline text-[11px]">Khóa mềm</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Nút Xem Chi Tiết Log */}
                          <button
                            onClick={() => setSelectedLog(log)}
                            title="Xem chi tiết yêu cầu"
                            className="p-1.5 rounded-[7px] bg-blue-50 hover:bg-blue-100 text-[#0056D2] border border-blue-100 transition-all cursor-pointer"
                          >
                            <Search className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between pt-1 text-xs text-slate-500 font-medium">
          <div>
            Hiển thị <span className="font-bold text-slate-800">{filteredLogs.length}</span> / tổng cộng <span className="font-bold text-slate-800">{logs.length}</span> nhật ký yêu cầu
          </div>
          {isLive && (
            <div className="flex items-center gap-1.5 text-emerald-600 text-[11px] font-bold">
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>Đang cập nhật trực tiếp...</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal Chi tiết Nhật ký API (Detail Modal - Phủ toàn màn hình kể cả Navbar) ── */}
      {selectedLog &&
        createPortal(
          <div
            onClick={() => setSelectedLog(null)}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] shadow-2xl w-full max-w-xl border border-slate-200 overflow-hidden space-y-0 cursor-default"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center gap-2">
                  {selectedLog.isAnomaly ? (
                    <ShieldAlert className="h-5 w-5 text-rose-600" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-[#0056D2]" />
                  )}
                  <h3 className="text-base font-extrabold text-slate-900">Chi tiết Yêu cầu API & Bảo mật</h3>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="h-8 w-8 flex items-center justify-center rounded-[7px] hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">

                {/* Anomaly Banner if any */}
                {selectedLog.isAnomaly && (
                  <div className="flex items-center gap-2.5 p-3.5 bg-rose-50 border border-rose-200 rounded-[7px] text-rose-800 text-xs font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>Cảnh báo An ninh: Yêu cầu chứa cú pháp bất thường hoặc truy cập thất bại!</span>
                  </div>
                )}

                {/* Soft Lock Security Controls Banner inside Modal */}
                {selectedLog.userRole === "admin" ||
                  selectedLog.userName === "Admin" ||
                  selectedLog.userEmail.toLowerCase().includes("admin") ? (
                  <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-[7px] text-[#0056D2] text-xs font-bold flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[#0056D2]" />
                    <div>
                      <span className="block font-extrabold">TÀI KHOẢN QUẢN TRỊ VIÊN (ADMIN)</span>
                      <span className="text-[11px] font-normal text-slate-600">
                        Tài khoản Quản trị viên được hệ thống bảo vệ tối cao, không thể bị khóa mềm hoặc vô hiệu hóa.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className={`p-4 rounded-[7px] border flex items-center justify-between gap-3 ${selectedLog.isLocked
                      ? "bg-rose-50 border-rose-200 text-rose-900"
                      : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}>
                    <div className="space-y-0.5">
                      <div className="text-xs font-extrabold flex items-center gap-1.5">
                        {selectedLog.isLocked ? (
                          <>
                            <UserX className="h-4 w-4 text-rose-600 shrink-0" />
                            <span>Trạng thái: TÀI KHOẢN ĐÃ BỊ KHÓA MỀM</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>Trạng thái: TÀI KHOẢN HOẠT ĐỘNG BÌNH THƯỜNG</span>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">
                        {selectedLog.isLocked
                          ? "Người dùng này bị chặn gửi dữ liệu & thao tác hệ thống, nhưng vẫn xem được nội dung dạng khách vãng lai."
                          : "Người dùng có đầy đủ quyền thao tác bình thường theo vai trò."}
                      </p>
                    </div>

                    <button
                      onClick={() => handleToggleSoftLock(selectedLog)}
                      className={`px-3 py-1.5 rounded-[7px] text-xs font-extrabold shadow-2xs transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${selectedLog.isLocked
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-rose-600 hover:bg-rose-700 text-white"
                        }`}
                    >
                      {selectedLog.isLocked ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          <span>Mở khóa</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>Khóa mềm</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Overview Grid */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-[7px] border border-slate-200/60">
                  <div>
                    <span className="text-slate-400 font-medium block">Người dùng</span>
                    <span className="font-bold text-slate-900">{selectedLog.userName}</span>
                    <span className="block font-mono text-[11px] text-slate-500">{selectedLog.userEmail}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Thời điểm</span>
                    <span className="font-bold text-slate-900">{selectedLog.timeStr}</span>
                    <span className="block font-mono text-[11px] text-slate-500">{selectedLog.dateStr}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Trạng thái (Status)</span>
                    <div className="mt-1">{renderStatusPill(selectedLog.statusCode)}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Thời gian phản hồi</span>
                    <span className="font-bold text-slate-900">{selectedLog.responseTime}</span>
                  </div>
                </div>

                {/* Endpoint Path & Method */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Đường dẫn Endpoint</label>
                  <div className="flex items-center gap-2 p-3 bg-slate-900 text-slate-100 rounded-[7px] font-mono text-xs overflow-x-auto">
                    {renderMethodBadge(selectedLog.method)}
                    <span className="text-emerald-400">{selectedLog.routePath}</span>
                  </div>
                </div>

                {/* IP Addresses List */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Địa chỉ IP truy cập</label>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] font-mono text-xs text-slate-700 space-y-1">
                    {selectedLog.ipAddresses.map((ip, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{ip}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Query Parameters / Request Body if exists */}
                {selectedLog.queryParams && (
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">Tham số Truy vấn (Query Params)</label>
                    <pre className="p-3 bg-slate-900 text-blue-300 rounded-[7px] font-mono text-[11px] overflow-x-auto">
                      {JSON.stringify(selectedLog.queryParams, null, 2)}
                    </pre>
                  </div>
                )}

                {selectedLog.requestBody && (
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">Nội dung Yêu cầu (Request Body)</label>
                    <pre className="p-3 bg-slate-900 text-emerald-300 rounded-[7px] font-mono text-[11px] overflow-x-auto">
                      {JSON.stringify(selectedLog.requestBody, null, 2)}
                    </pre>
                  </div>
                )}

                {/* User Agent */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Thiết bị & Trình duyệt (User Agent)</label>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] text-[11px] font-mono text-slate-600 break-all">
                    {selectedLog.userAgent}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end px-6 py-4 border-t border-slate-100 bg-slate-50">
                <button
                  onClick={() => setSelectedLog(null)}
                  className="px-5 py-2 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold text-xs rounded-[7px] shadow-2xs transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
