/**
 * UserManagement.tsx — Admin User Management Page
 * Giao diện basic, sạch sẽ, chuẩn mực giống trang Teacher Management (dùng màu Xanh biển #0056D2, Xám, Trắng, Đen).
 * Ít icon rườm rà, tập trung vào trải nghiệm người dùng tối giản & hiệu quả.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import {
  Search, Plus, RefreshCw, X, ChevronDown,
  AlertTriangle, CheckCircle, LogIn, Eye, EyeOff, Shield,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight
} from "lucide-react";

import ApiSecurityPage from "@/pages/admin/ApiSecurityPage";
import { Pagination } from "@/components/ui/pagination";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils";
import {
  adminUserService,
  AdminUser,
  CreateUserPayload,
  UpdateUserPayload
} from "@/services/user/user.service";

type Role = "student" | "teacher" | "admin";

const ROLE_CFG = {
  student: { label: "Sinh viên", cls: "bg-blue-50 text-[#0056D2] border border-blue-100 font-bold whitespace-nowrap" },
  teacher: { label: "Giảng viên", cls: "bg-slate-100 text-slate-700 border border-slate-200 font-bold whitespace-nowrap" },
  admin: { label: "Admin", cls: "bg-[#0056D2] text-white border border-[#00419E] font-bold whitespace-nowrap" },
} as const;

const AUTH_MESSAGES = [
  "token không hợp lệ", "token không hợp lệ hoặc đã hết hạn",
  "vui lòng đăng nhập", "unauthorized", "unauthenticated",
  "truy cập bị từ chối"
];
const isAuthError = (msg: string) =>
  AUTH_MESSAGES.some(kw => msg.toLowerCase().includes(kw));

type ToastState = { type: "ok" | "err"; text: string };
function Toast({ t, onClose }: { t: ToastState; onClose: () => void }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[7px] border shadow-xs text-xs font-bold
      ${t.type === "ok" ? "bg-emerald-50 text-emerald-800 border-emerald-200"
        : "bg-rose-50 text-rose-800 border-rose-200"}`}
    >
      <span className="flex items-center gap-2">
        {t.type === "ok"
          ? <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
          : <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />}
        {t.text}
      </span>
      <button onClick={onClose} className="opacity-60 hover:opacity-100 cursor-pointer"><X className="h-4 w-4" /></button>
    </div>
  );
}

function AuthErrorPanel({ onRelogin }: { onRelogin: () => void }) {
  return (
    <div className="bg-white border border-slate-200 rounded-[7px] p-12 text-center space-y-4 shadow-2xs">
      <div className="h-12 w-12 rounded-[7px] bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
        <LogIn className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-slate-900">Phiên đăng nhập đã hết hạn</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Vui lòng đăng nhập lại tài khoản Quản trị viên để tiếp tục.
        </p>
      </div>
      <button
        onClick={onRelogin}
        className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs transition-all cursor-pointer inline-flex items-center gap-2"
      >
        <LogIn className="h-4 w-4" /> Đăng nhập lại
      </button>
    </div>
  );
}

export default function UserManagementPage() {
  const navigate = useNavigate();

  // ── Table data ─────────────────────────────────────────────────────────────
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const LIMIT = 10;

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  // ── Filters ────────────────────────────────────────────────────────────────
  const [roleTab, setRoleTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearch = (val: string) => {
    setSearch(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setPage(1), 400);
  };

  // ── Toast ──────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = (text: string, type: "ok" | "err" = "ok") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Form modal (Add / Edit) ────────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const emptyForm = { full_name: "", email: "", password: "", phone: "", role: "student" as Role, status: true };
  const [form, setForm] = useState(emptyForm);
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // ── Confirm modal (lock / unlock) ──────────────────────────────────────────
  const [confirm, setConfirm] = useState<{
    open: boolean; user: AdminUser | null; action: "lock" | "unlock" | null
  }>({ open: false, user: null, action: null });
  const [actioning, setActioning] = useState(false);

  // ── Fetch Users ────────────────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    setNeedLogin(false);
    try {
      const res = await adminUserService.getUsers({
        page, limit: LIMIT, search, role: roleTab, status: statusFilter,
      });
      setUsers(res.users ?? []);
      setTotal(res.total ?? 0);
      setTotalPages(res.totalPages ?? 1);
    } catch (err: any) {
      const msg: string = err.message || "Không thể kết nối đến API";
      if (isAuthError(msg)) {
        setNeedLogin(true);
      } else {
        setApiError(msg);
      }
      setUsers([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleTab, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── Open Modals ────────────────────────────────────────────────────────────
  const openAdd = () => {
    setEditTarget(null); setForm(emptyForm); setFormErr(""); setFormOpen(true);
  };
  const openEdit = (u: AdminUser) => {
    setEditTarget(u);
    setForm({
      full_name: u.full_name, email: u.email, password: "",
      phone: u.phone || "", role: u.role, status: u.status
    });
    setFormErr(""); setShowPassword(false); setFormOpen(true);
  };

  // ── Submit form ────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr("");
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!editTarget && !passwordRegex.test(form.password)) {
      return setFormErr("Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.");
    }
    if (editTarget && form.password && !passwordRegex.test(form.password)) {
      return setFormErr("Mật khẩu cập nhật phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.");
    }
    if (form.phone.trim() && !/^[0-9+\-\s]{9,15}$/.test(form.phone.trim())) {
      return setFormErr("Số điện thoại không hợp lệ (9–15 chữ số).");
    }

    setSaving(true);
    try {
      if (editTarget) {
        const p: UpdateUserPayload = {
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || undefined,
          role: form.role, status: form.status,
        };
        if (form.password) p.password = form.password;
        await adminUserService.updateUser(editTarget._id, p);
        showToast("Cập nhật thông tin thành công!");
      } else {
        const p: CreateUserPayload = {
          full_name: form.full_name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          phone: form.phone.trim() || undefined,
          role: form.role, status: form.status,
        };
        await adminUserService.createUser(p);
        showToast("Thêm người dùng mới thành công!");
      }
      setFormOpen(false);
      fetchUsers();
    } catch (err: any) {
      setFormErr(err.message || "Đã xảy ra lỗi. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  // ── Lock / Unlock Action ──────────────────────────────────────────────────
  const executeAction = async () => {
    if (!confirm.user || !confirm.action) return;
    setActioning(true);
    try {
      if (confirm.action === "lock") {
        await adminUserService.softDelete(confirm.user._id);
        showToast(`Đã khóa tài khoản "${confirm.user.full_name}".`);
      } else {
        await adminUserService.toggleStatus(confirm.user._id, true);
        showToast(`Đã mở khóa tài khoản "${confirm.user.full_name}".`);
      }
      setConfirm({ open: false, user: null, action: null });
      fetchUsers();
    } catch (err: any) {
      showToast(err.message || "Thao tác thất bại.", "err");
    } finally {
      setActioning(false);
    }
  };

  const handleRelogin = () => navigate("/login");

  return (
    <div className="space-y-6 font-sans pb-16">

      {/* Toast */}
      {toast && <Toast t={toast} onClose={() => setToast(null)} />}

      {/* ── Top Page Header (Format chuẩn giống bên Teacher) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Người dùng
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý danh sách sinh viên, giảng viên và quản trị viên trong toàn bộ hệ thống StudyHub.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={openAdd}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Thêm người dùng
          </button>
        </div>
      </div>

      {/* ── Auth error: token invalid — show re-login panel ─────────────── */}
      {needLogin ? (
        <AuthErrorPanel onRelogin={handleRelogin} />
      ) : (
        /* ── Main Content Card (Format giống bên Teacher) ── */
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">

          {/* ── Search & Filters Bar (Single Row) ── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">

              {/* Search Input */}
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm tên người dùng, email..."
                  value={search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* Role Dropdown Filter */}
              <div className="relative">
                <select
                  value={roleTab}
                  onChange={(e) => { setRoleTab(e.target.value); setPage(1); }}
                  className="appearance-none text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-[7px] pl-3 pr-8 py-2 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all cursor-pointer hover:bg-slate-50"
                >
                  <option value="all">Tất cả vai trò</option>
                  <option value="student">Sinh viên</option>
                  <option value="teacher">Giảng viên</option>
                  <option value="admin">Quản trị viên</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              </div>

              {/* Status Filter */}
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                  className="appearance-none text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-[7px] pl-3 pr-8 py-2 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all cursor-pointer hover:bg-slate-50"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="active">Đang hoạt động</option>
                  <option value="locked">Đã bị khóa</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              </div>

              {/* Reset Filter Button */}
              {(roleTab !== "all" || statusFilter !== "all" || search) && (
                <button
                  onClick={() => { setRoleTab("all"); setStatusFilter("all"); setSearch(""); setPage(1); }}
                  className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] cursor-pointer transition-colors"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>

          {/* Generic API Error */}
          {apiError && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-[7px] text-rose-700 text-xs font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span><strong>Lỗi:</strong> {apiError}</span>
            </div>
          )}

          {/* ── User Table (Format 100% giống bên Teacher) ── */}
          <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                  <th className="py-3.5 px-4 font-extrabold">NGƯỜI DÙNG</th>
                  <th className="py-3.5 px-4 font-extrabold hidden md:table-cell">EMAIL</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-32">VAI TRÒ</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-32">TRẠNG THÁI</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-36 hidden lg:table-cell">NGÀY THAM GIA</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-36">THAO TÁC</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-150 font-medium">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={7} className="py-4 px-4">
                        <div className="h-4 bg-slate-100 rounded-full animate-pulse w-full" />
                      </td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-4 text-center">
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-800">Không tìm thấy người dùng phù hợp</h4>
                        <p className="text-xs text-slate-500">Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  users.map((u, idx) => {
                    const cfg = ROLE_CFG[u.role] ?? ROLE_CFG.student;
                    return (
                      <tr key={u._id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">

                        {/* STT */}
                        <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                          {(page - 1) * LIMIT + idx + 1}
                        </td>

                        {/* User Avatar + Full Name */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9 border border-slate-200 shrink-0">
                              <AvatarImage src={u.avatar ?? undefined} alt={u.full_name} />
                              <AvatarFallback className="bg-blue-50 text-[#0056D2] text-xs font-bold">
                                {getInitials(u.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-sm truncate">{u.full_name}</div>
                              <div className="text-xs text-slate-500 font-mono md:hidden truncate">{u.email}</div>
                              {u.phone && <div className="text-[11px] text-slate-400 font-mono">{u.phone}</div>}
                            </div>
                          </div>
                        </td>

                        {/* Email */}
                        <td className="py-3.5 px-4 hidden md:table-cell">
                          <span className="text-slate-600 font-mono text-xs">{u.email}</span>
                        </td>

                        {/* Role Badge */}
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-[7px] text-xs ${cfg.cls}`}>
                            {cfg.label}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          {u.status ? (
                            <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-[7px] text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                              Hoạt động
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-[7px] text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                              Đã khóa
                            </span>
                          )}
                        </td>

                        {/* Joined Date */}
                        <td className="py-3.5 px-4 text-center hidden lg:table-cell text-slate-500 font-medium text-xs whitespace-nowrap">
                          {u.created_at ? new Date(u.created_at).toLocaleDateString("vi-VN") : "—"}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-center">
                          {u.role === "admin" ? (
                            <span className="inline-block px-3 py-1.5 rounded-[7px] text-xs font-bold border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed select-none">
                              Bảo vệ
                            </span>
                          ) : (
                            <div className="flex items-center justify-center gap-2">
                              {/* Edit Button */}
                              <button
                                onClick={() => openEdit(u)}
                                className="inline-flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold px-3 py-1 rounded-[7px] transition-all cursor-pointer"
                              >
                                Sửa
                              </button>

                              {/* Lock / Unlock Button */}
                              {u.status ? (
                                <button
                                  onClick={() => setConfirm({ open: true, user: u, action: "lock" })}
                                  className="inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold px-3 py-1 rounded-[7px] transition-all cursor-pointer"
                                >
                                  Khóa
                                </button>
                              ) : (
                                <button
                                  onClick={() => setConfirm({ open: true, user: u, action: "unlock" })}
                                  className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold px-3 py-1 rounded-[7px] transition-all cursor-pointer"
                                >
                                  Mở khóa
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* ── Table Footer & Pagination (Format chuẩn 100% giống Teacher) ── */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-500 font-medium">
              Hiển thị{" "}
              <span className="font-bold text-slate-800">
                {total > 0 ? (page - 1) * LIMIT + 1 : 0} - {Math.min(page * LIMIT, total)}
              </span>{" "}
              / <span className="font-bold text-slate-800">{total}</span> người dùng
            </p>
            {total > 0 && (
              <div className="flex items-center gap-1">
                {/* First page << */}
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  title="Trang đầu"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>

                {/* Previous page < */}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  title="Trang trước"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {/* Page numbers with intelligent ellipsis */}
                {(() => {
                  let pageNumbers: (number | string)[] = [];
                  if (totalPages <= 5) {
                    pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);
                  } else if (page <= 3) {
                    pageNumbers = [1, 2, 3, 4, "...", totalPages];
                  } else if (page >= totalPages - 2) {
                    pageNumbers = [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
                  } else {
                    pageNumbers = [1, "...", page - 1, page, page + 1, "...", totalPages];
                  }

                  return pageNumbers.map((item, idx) => {
                    if (item === "...") {
                      return (
                        <span key={`dots-${idx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
                          ...
                        </span>
                      );
                    }
                    const pageNum = item as number;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPage(pageNum)}
                        className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition-all cursor-pointer ${page === pageNum
                          ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs font-bold"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                      >
                        {pageNum}
                      </button>
                    );
                  });
                })()}

                {/* Next page > */}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  title="Trang sau"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                {/* Last page >> */}
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page === totalPages}
                  title="Trang cuối"
                  className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ Modal: Add / Edit User ══ Portal ════════════════════════════════ */}
      {formOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-[7px] shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="text-base font-extrabold text-slate-900">
                {editTarget ? "Cập nhật thông tin người dùng" : "Thêm người dùng mới"}
              </h2>
              <button
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-600 rounded-lg p-1 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formErr && (
                <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{formErr}</span>
                </div>
              )}

              {/* Full name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full bg-white border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email <span className="text-rose-500">*</span>
                  {editTarget && <span className="ml-1 font-normal text-slate-400">(không thể thay đổi)</span>}
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  disabled={!!editTarget}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="user@studyhub.edu.vn"
                  className="w-full bg-slate-50 border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 disabled:opacity-60 font-medium focus:outline-none"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {editTarget ? "Mật khẩu mới (bỏ trống = giữ nguyên)" : <span>Mật khẩu <span className="text-rose-500">*</span></span>}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={editTarget ? "Nhập để đổi mật khẩu..." : "Ví dụ: Pass@123"}
                    className="w-full bg-white border border-slate-200 rounded-[7px] pl-3.5 pr-10 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Mật khẩu tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
                </p>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại <span className="font-normal text-slate-400">(không bắt buộc)</span>
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Ví dụ: 0987654321"
                  className="w-full bg-white border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium"
                />
              </div>

              {/* Role + Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Vai trò <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                    className="w-full bg-white border border-slate-200 rounded-[7px] px-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none cursor-pointer"
                  >
                    <option value="student">Sinh viên</option>
                    <option value="teacher">Giảng viên</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Trạng thái</label>
                  <select
                    value={form.status ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, status: e.target.value === "true" })}
                    className="w-full bg-white border border-slate-200 rounded-[7px] px-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none cursor-pointer"
                  >
                    <option value="true">Hoạt động</option>
                    <option value="false">Bị khóa</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-bold bg-[#0056D2] hover:bg-[#0046b0] text-white rounded-[7px] shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Đang lưu..." : editTarget ? "Lưu thay đổi" : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ══ Modal: Confirm Lock / Unlock ══ Portal ══════════════════════════ */}
      {confirm.open && confirm.user && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-[7px] shadow-2xl w-full max-w-md p-6 border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className={`h-10 w-10 rounded-[7px] flex items-center justify-center shrink-0 ${confirm.action === "unlock" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {confirm.action === "unlock" ? "Mở khóa tài khoản?" : "Xác nhận khóa tài khoản?"}
                </h3>
                <p className="text-xs text-slate-500">Yêu cầu quyền Quản trị viên</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn{" "}
              <strong className="text-slate-900">
                {confirm.action === "unlock" ? "kích hoạt lại" : "vô hiệu hóa / khóa"}
              </strong>{" "}
              tài khoản của{" "}
              <span className="font-bold text-[#0056D2]">{confirm.user.full_name}</span>{" "}
              ({confirm.user.email})?
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirm({ open: false, user: null, action: null })}
                disabled={actioning}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={executeAction}
                disabled={actioning}
                className={`px-5 py-2 text-xs font-bold text-white rounded-[7px] shadow-xs transition-all cursor-pointer ${confirm.action === "unlock"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
                  }`}
              >
                {actioning ? "Đang xử lý..." : confirm.action === "unlock" ? "Xác nhận mở khóa" : "Xác nhận khóa"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}

// ── Preserved exports for listview.tsx ───────────────────────────────────────

export function AdminLogsPage() {
  return <ApiSecurityPage />;
}

export function AdminSettingsPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Cài đặt hệ thống</h1>
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 space-y-4 shadow-2xs">
        {[
          { label: "Tên hệ thống", value: "StudyHub" },
          { label: "Mô tả", value: "AI-Powered Learning Management System" },
          { label: "Phiên bản", value: "1.0.0" },
          { label: "Ngôn ngữ mặc định", value: "Tiếng Việt" },
        ].map((f) => (
          <div key={f.label} className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">{f.label}</label>
            <input defaultValue={f.value} className="w-full bg-white border border-slate-200 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-medium" />
          </div>
        ))}
        <button className="mt-2 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs shadow-xs transition-all cursor-pointer">
          Lưu cài đặt
        </button>
      </div>
    </div>
  );
}