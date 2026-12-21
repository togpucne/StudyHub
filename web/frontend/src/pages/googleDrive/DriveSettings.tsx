/**
 * DriveSettings.tsx — Admin Google Drive Storage Configuration
 * Giao diện basic, sạch sẽ, định dạng chuẩn 100% giống trang Teacher, User Management & Categories (Navy Blue #0056D2, Slate Gray, White, Dark Slate text).
 * Ít icon rườm rà, tập trung vào cấu hình tài khoản & duyệt kho tài liệu.
 */

import { useEffect, useState, useCallback } from "react";
import { Plus, RefreshCw, Folder, FileText, Download, Trash2, Loader2, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface DriveSetting {
  _id: string;
  googleEmail: string;
  rootFolderId?: string;
  rootFolderName?: string;
  rootFolderUrl?: string;
  isActive: boolean;
  createdAt: string;
}

interface DriveFileItem {
  id: string;
  name: string;
  type: "file" | "folder";
  modified?: string;
  size?: string | null;
  link?: string;
}

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function DriveSettings() {
  const [settings, setSettings] = useState<DriveSetting[]>([]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const getToken = () => localStorage.getItem("token") || localStorage.getItem("studyhub_token") || "";

  const authHeaders = () => ({
    Authorization: `Bearer ${getToken()}`,
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/drive/settings`, {
        headers: authHeaders(),
      });
      const data: { success: boolean; settings?: DriveSetting[] } = await res.json();
      setSettings(data.settings || []);

      const active = (data.settings || []).find((s: DriveSetting) => s.isActive);
      if (active) {
        loadFiles();
      } else {
        setFiles([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFiles = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/drive/files`, {
        headers: authHeaders(),
      });
      const data: { success: boolean; files?: DriveFileItem[] } = await res.json();
      setFiles(data.success && data.files ? data.files : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleConnect = () => {
    const token = getToken();
    window.location.href = `${API_BASE}/admin/drive/connect?token=${encodeURIComponent(token)}`;
  };

  const handleActivate = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`${API_BASE}/admin/drive/settings/${id}/activate`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data: { success: boolean; message?: string } = await res.json();
      if (data.success) {
        toast.success(data.message || "Đã chuyển đổi tài khoản Google Drive thành công!");
        await loadSettings();
      } else {
        toast.error(data.message || "Không thể chuyển đổi tài khoản.");
      }
    } catch (e) {
      toast.error("Lỗi kết nối khi chuyển đổi tài khoản.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn gỡ liên kết tài khoản này?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`${API_BASE}/admin/drive/settings/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data: { success: boolean; message?: string } = await res.json();
      if (data.success) {
        toast.success(data.message || "Đã gỡ liên kết tài khoản thành công.");
        await loadSettings();
      } else {
        toast.error(data.message || "Không thể gỡ tài khoản.");
      }
    } catch (e) {
      toast.error("Lỗi mạng khi gỡ liên kết.");
    } finally {
      setBusyId(null);
    }
  };

  const activeAccount = settings.find((s) => s.isActive);

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header (Format chuẩn giống bên Teacher) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Kho tài liệu
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý tài khoản kết nối Google Drive dùng lưu trữ dữ liệu hệ thống StudyHub.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleConnect}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" /> Thêm tài khoản Google
          </button>
        </div>
      </div>

      {/* ── Connected Accounts Cards Grid ── */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400 gap-2 bg-white rounded-[7px] border border-slate-200/80">
          <Loader2 className="h-5 w-5 animate-spin text-[#0056D2]" />
          <span className="text-xs font-bold">Đang tải danh sách tài khoản Google Drive...</span>
        </div>
      ) : settings.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-[7px] border border-dashed border-slate-200 p-8 space-y-2">
          <p className="text-sm font-bold text-slate-800">Chưa kết nối tài khoản Google Drive nào</p>
          <p className="text-xs text-slate-500">
            Nhấn nút <strong>"+ Thêm tài khoản Google"</strong> ở trên để bắt đầu liên kết.
          </p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3 pt-1 scroll-smooth scrollbar-thin scrollbar-thumb-slate-200 hover:scrollbar-thumb-slate-300">
          {settings.map((s) => (
            <div
              key={s._id}
              onClick={() => !s.isActive && handleActivate(s._id)}
              className={`bg-white border rounded-[7px] p-4 flex flex-col justify-between shadow-2xs transition-all relative shrink-0 w-full sm:w-[calc(50%-8px)] lg:w-[calc(25%-12px)] min-w-[260px] ${s.isActive
                  ? "border-[#0056D2] ring-1 ring-[#0056D2]/20"
                  : "border-slate-200/80 cursor-pointer hover:border-slate-300 hover:shadow-md"
                } ${busyId === s._id ? "opacity-50 pointer-events-none" : ""}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-[7px] flex items-center justify-center font-bold text-sm shrink-0 ${s.isActive ? "bg-blue-50 text-[#0056D2]" : "bg-slate-100 text-slate-600"
                        }`}
                    >
                      {s.googleEmail?.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate" title={s.googleEmail}>
                        {s.googleEmail}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">ID: #{s._id.slice(-6)}</div>
                    </div>
                  </div>

                  {s.isActive ? (
                    <span className="inline-block px-3 py-1 rounded-[7px] text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                      Hoạt động
                    </span>
                  ) : (
                    <span className="inline-block px-3 py-1 rounded-[7px] text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                      Kích hoạt
                    </span>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200/60 rounded-[7px] p-3 text-xs mb-3 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Thư mục gốc:</span>
                    <a
                      href={s.rootFolderUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#0056D2] font-bold hover:underline truncate max-w-[130px] flex items-center gap-1"
                    >
                      <span>{s.rootFolderName || "StudyHub"}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Ngày kết nối:</span>
                    <span className="text-slate-700 font-bold">
                      {new Date(s.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(s._id);
                  }}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] px-3 py-1 transition-colors cursor-pointer"
                >
                  Gỡ liên kết
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── File & Folder Explorer (Format chuẩn giống bên Teacher) ── */}
      {activeAccount && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-150">
            <span className="text-sm font-extrabold text-slate-900">
              Dữ liệu thư mục Google Drive đang sử dụng
            </span>
            <span className="inline-block px-3 py-1 rounded-[7px] text-xs font-bold bg-blue-50 text-[#0056D2] border border-blue-100">
              {activeAccount.googleEmail}
            </span>
          </div>

          {/* Root Folder Banner */}
          <div className="flex items-center gap-3 bg-blue-50/60 border border-blue-100 rounded-[7px] p-3.5 text-xs">
            <Folder className="h-5 w-5 text-[#0056D2] shrink-0" />
            <div>
              <div className="font-bold text-slate-900">{activeAccount.rootFolderName || "StudyHub"}</div>
              <div className="text-[11px] text-slate-500 font-mono">ID: {activeAccount.rootFolderId}</div>
            </div>
          </div>

          {/* File Table */}
          {files.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-8 font-medium">Thư mục trống.</div>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                    <th className="py-3.5 px-4 font-extrabold">TÊN TỆP / THƯ MỤC</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-40 hidden sm:table-cell">KÍCH THƯỚC</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-40 hidden md:table-cell">CẬP NHẬT</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-24">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 font-medium">
                  {files.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {f.type === "folder" ? (
                            <Folder className="h-4 w-4 text-[#0056D2] shrink-0" />
                          ) : (
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            {f.link ? (
                              <a
                                href={f.link}
                                target="_blank"
                                rel="noreferrer"
                                className="font-bold text-slate-900 text-xs hover:text-[#0056D2] transition-colors truncate block"
                              >
                                {f.name}
                              </a>
                            ) : (
                              <span className="font-bold text-slate-900 text-xs truncate block">{f.name}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center hidden sm:table-cell text-slate-500 font-mono text-xs">
                        {f.size || "—"}
                      </td>

                      <td className="py-3.5 px-4 text-center hidden md:table-cell text-slate-500 font-medium text-xs whitespace-nowrap">
                        {f.modified ? new Date(f.modified).toLocaleString("vi-VN") : "—"}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {f.type !== "folder" ? (
                          <a
                            href={`${API_BASE}/admin/drive/download/${f.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#0056D2] hover:bg-blue-50 transition-colors"
                            title="Tải xuống"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}