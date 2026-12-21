/**
 * PermissionsPage.tsx — Admin Permission Management System (Role-based permissions)
 */

import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import permissionApiService from "@/services/permission/permission.service";

// ── TYPES & CONSTANTS ────────────────────────────────────────────────────────

export type PermissionLevel = "none" | "view" | "edit" | "full" | "admin";
export type RoleType = "student" | "teacher" | "admin";

export interface LevelPillConfig {
  id: PermissionLevel;
  label: string;
  dotBg: string;
  activeClass: string;
}

// 5 Levels for CRUD Modules
export const CRUD_LEVELS_DESIGN: LevelPillConfig[] = [
  {
    id: "none",
    label: "Không truy cập",
    dotBg: "bg-slate-400",
    activeClass: "bg-blue-50/70 border-[#0056D2] text-[#0056D2]",
  },
  {
    id: "view",
    label: "Xem",
    dotBg: "bg-sky-500",
    activeClass: "bg-sky-50 border-sky-500 text-sky-700",
  },
  {
    id: "edit",
    label: "Thêm/Sửa",
    dotBg: "bg-emerald-500",
    activeClass: "bg-emerald-50 border-emerald-500 text-emerald-700",
  },
  {
    id: "full",
    label: "Thêm/Sửa/Xóa",
    dotBg: "bg-amber-500",
    activeClass: "bg-amber-50 border-amber-500 text-amber-800",
  },
  {
    id: "admin",
    label: "Quản trị",
    dotBg: "bg-purple-600",
    activeClass: "bg-purple-50 border-purple-500 text-purple-800",
  },
];

// 2 Levels for Non-CRUD Modules
export const NON_CRUD_LEVELS_DESIGN: LevelPillConfig[] = [
  {
    id: "none",
    label: "Không truy cập",
    dotBg: "bg-slate-400",
    activeClass: "bg-blue-50/70 border-[#0056D2] text-[#0056D2]",
  },
  {
    id: "admin",
    label: "Quản trị",
    dotBg: "bg-purple-600",
    activeClass: "bg-purple-50 border-purple-500 text-purple-800",
  },
];

export interface ModuleItem {
  key: string;
  name: string;
  path: string;
  hasCrud: boolean;
  portalScope: "teacher" | "admin" | "student";
  defaultLevels: Record<RoleType, PermissionLevel>;
}

export interface ModuleSection {
  title: string;
  modules: ModuleItem[];
}

export interface ModuleGroup {
  portalId: "teacher" | "admin" | "student";
  title: string;
  description: string;
  sections: ModuleSection[];
}

// ── EXACT MODULE GROUPS & SECTIONS ───────────────────────────────────────────

export const EXACT_MODULE_GROUPS: ModuleGroup[] = [
  {
    portalId: "teacher",
    title: "Giảng viên (Teacher)",
    description: "Các chức năng phân hệ Giảng viên.",
    sections: [
      {
        title: "GIẢNG DẠY",
        modules: [
          {
            key: "t_overview",
            name: "Tổng quan",
            path: "/teacher/overview",
            hasCrud: false,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "admin", admin: "admin" },
          },
          {
            key: "t_courses",
            name: "Khóa học",
            path: "/teacher/courses",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "full", admin: "admin" },
          },
          {
            key: "t_bank",
            name: "Ngân hàng câu hỏi",
            path: "/teacher/question-bank",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "full", admin: "admin" },
          },
          {
            key: "t_flashcards",
            name: "Thẻ ghi",
            path: "/teacher/flashcards",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "full", admin: "admin" },
          },
          {
            key: "t_exams",
            name: "Đề thi",
            path: "/teacher/exams",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "full", admin: "admin" },
          },
          {
            key: "t_chat",
            name: "Trò chuyện",
            path: "/teacher/chat",
            hasCrud: false,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "admin", admin: "admin" },
          },
          {
            key: "t_cert",
            name: "Chứng nhận",
            path: "/teacher/certification",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "admin", admin: "admin" },
          },
          {
            key: "t_stats",
            name: "Thống kê",
            path: "/teacher/statistics",
            hasCrud: false,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
        ],
      },
      {
        title: "TÀI KHOẢN",
        modules: [
          {
            key: "t_wallet",
            name: "Ví doanh thu",
            path: "/teacher/wallet",
            hasCrud: false,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "admin", admin: "admin" },
          },
          {
            key: "t_profile",
            name: "Hồ sơ cá nhân",
            path: "/teacher/profile",
            hasCrud: false,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "admin", admin: "admin" },
          },
        ],
      },
      {
        title: "CẤU HÌNH",
        modules: [
          {
            key: "t_fields",
            name: "Lĩnh vực",
            path: "/teacher/fields",
            hasCrud: true,
            portalScope: "teacher",
            defaultLevels: { student: "none", teacher: "full", admin: "admin" },
          },
        ],
      },
    ],
  },
  {
    portalId: "student",
    title: "Sinh viên (Student)",
    description: "Các chức năng phân hệ Sinh viên.",
    sections: [
      {
        title: "HỌC TẬP",
        modules: [
          {
            key: "s_courses",
            name: "Khóa học",
            path: "/student/courses",
            hasCrud: false,
            portalScope: "student",
            defaultLevels: { student: "admin", teacher: "admin", admin: "admin" },
          },
          {
            key: "s_my_courses",
            name: "Khóa học của tôi",
            path: "/student/my-courses",
            hasCrud: false,
            portalScope: "student",
            defaultLevels: { student: "admin", teacher: "admin", admin: "admin" },
          },
          {
            key: "s_flashcards",
            name: "Thẻ ghi",
            path: "/student/flashcards",
            hasCrud: true,
            portalScope: "student",
            defaultLevels: { student: "edit", teacher: "edit", admin: "admin" },
          },
          {
            key: "s_fields",
            name: "Lĩnh vực",
            path: "/student/fields",
            hasCrud: false,
            portalScope: "student",
            defaultLevels: { student: "admin", teacher: "admin", admin: "admin" },
          },
          {
            key: "s_favorites",
            name: "Khóa học yêu thích",
            path: "/student/favorites",
            hasCrud: false,
            portalScope: "student",
            defaultLevels: { student: "admin", teacher: "admin", admin: "admin" },
          },
          {
            key: "s_badges",
            name: "Huy hiệu",
            path: "/student/badges",
            hasCrud: false,
            portalScope: "student",
            defaultLevels: { student: "admin", teacher: "admin", admin: "admin" },
          },
        ],
      },
    ],
  },
  {
    portalId: "admin",
    title: "Quản trị viên (Admin)",
    description: "Các chức năng phân hệ Quản trị viên.",
    sections: [
      {
        title: "QUẢN TRỊ HỆ THỐNG",
        modules: [
          {
            key: "a_overview",
            name: "Tổng quan",
            path: "/admin/overview",
            hasCrud: false,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_users",
            name: "Người dùng",
            path: "/admin/users",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_perm",
            name: "Phân quyền",
            path: "/admin/permissions",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_fields",
            name: "Lĩnh vực",
            path: "/admin/fields",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_certs",
            name: "Chứng chỉ",
            path: "/admin/certificates",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_roadmaps",
            name: "Lộ trình",
            path: "/admin/roadmaps",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_promotions",
            name: "Khuyến mãi",
            path: "/admin/promotions",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_vouchers",
            name: "Khuyến mãi",
            path: "/admin/vouchers",
            hasCrud: true,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_security",
            name: "Bảo mật",
            path: "/admin/security",
            hasCrud: false,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_docs",
            name: "Kho tài liệu",
            path: "/admin/documents",
            hasCrud: false,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
          {
            key: "a_wallet_stats",
            name: "Ví & Thống kê",
            path: "/admin/wallet-stats",
            hasCrud: false,
            portalScope: "admin",
            defaultLevels: { student: "none", teacher: "none", admin: "admin" },
          },
        ],
      },
    ],
  },
];

const ALL_MODULES = EXACT_MODULE_GROUPS.flatMap((g) =>
  g.sections.flatMap((s) => s.modules)
);

export interface RoleInfo {
  name: string;
  description: string;
}

export const DISPLAY_ROLES: RoleType[] = ["student", "teacher"];

export const INITIAL_ROLES: Record<"student" | "teacher", RoleInfo> = {
  student: {
    name: "Sinh viên (Student)",
    description: "Xem khóa học, lĩnh vực, khóa học yêu thích & làm thẻ ghi.",
  },
  teacher: {
    name: "Giảng viên (Teacher)",
    description: "Quản lý khóa học, đề thi, ngân hàng câu hỏi, ví doanh thu.",
  },
};

function buildDefaultRoleMatrix(role: RoleType): Record<string, PermissionLevel> {
  const matrix: Record<string, PermissionLevel> = {};
  ALL_MODULES.forEach((mod) => {
    matrix[mod.key] = mod.defaultLevels[role] || "none";
  });
  return matrix;
}

export default function PermissionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeRole, setActiveRoleState] = useState<RoleType>(() => {
    const paramRole = searchParams.get("role");
    if (paramRole === "student" || paramRole === "teacher") return paramRole as RoleType;
    const storedRole = localStorage.getItem("studyhub_perm_active_role");
    if (storedRole === "student" || storedRole === "teacher") return storedRole as RoleType;
    return "student";
  });

  const setActiveRole = (role: RoleType) => {
    setActiveRoleState(role);
    localStorage.setItem("studyhub_perm_active_role", role);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("role", role);
        return next;
      },
      { replace: true }
    );
  };

  const [roleMatrices, setRoleMatrices] = useState<Record<RoleType, Record<string, PermissionLevel>>>(() => {
    const saved = localStorage.getItem("studyhub_exact_labels_role_matrices_v5");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {
      student: buildDefaultRoleMatrix("student"),
      teacher: buildDefaultRoleMatrix("teacher"),
      admin: buildDefaultRoleMatrix("admin"),
    };
  });

  React.useEffect(() => {
    if (!localStorage.getItem("studyhub_exact_labels_role_matrices_v5")) {
      localStorage.setItem("studyhub_exact_labels_role_matrices_v5", JSON.stringify(roleMatrices));
    }
  }, []);

  const saveRoleMatrices = (updated: Record<RoleType, Record<string, PermissionLevel>>) => {
    setRoleMatrices(updated);
    localStorage.setItem("studyhub_exact_labels_role_matrices_v5", JSON.stringify(updated));
    localStorage.setItem("studyhub_noicon_role_matrices_v4", JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("permission_update"));
  };

  // Fetch role matrix from backend API on role change
  React.useEffect(() => {
    let isMounted = true;
    permissionApiService
      .getRoleMatrix(activeRole)
      .then((matrix) => {
        if (!isMounted || !matrix || matrix.length === 0) return;
        const newMap: Record<string, PermissionLevel> = {};
        matrix.forEach((item) => {
          newMap[item.key] = item.currentLevel;
        });
        setRoleMatrices((prev) => ({
          ...prev,
          [activeRole]: {
            ...prev[activeRole],
            ...newMap,
          },
        }));
      })
      .catch((err) => {
        console.warn("Could not fetch remote role matrix, using local state:", err);
      });
    return () => {
      isMounted = false;
    };
  }, [activeRole]);

  const handleRoleMatrixChange = async (modKey: string, newLevel: PermissionLevel) => {
    const updated = {
      ...roleMatrices,
      [activeRole]: {
        ...roleMatrices[activeRole],
        [modKey]: newLevel,
      },
    };
    saveRoleMatrices(updated);

    try {
      await permissionApiService.updateRolePermission(activeRole, modKey, newLevel);
      toast.success(`Đã lưu quyền '${newLevel}' cho module '${modKey}' thành công!`);
    } catch (err: any) {
      console.error("Failed to update role permission on server:", err);
      toast.error(err.message || "Không thể đồng bộ quyền lên máy chủ");
    }
  };

  return (
    <div className="w-full space-y-6 font-sans text-slate-800 pb-20">
      {/* ── TOP HEADER ── */}
      <div className="border-b border-slate-200/80 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Phân quyền hệ thống
        </h1>
        <p className="text-xs text-slate-500 mt-0.5 font-medium truncate">
          Quản lý phân quyền mặc định theo vai trò của người dùng.
        </p>
      </div>

      {/* ── ROLE SELECTION & PERMISSION MATRIX ── */}
      <div className="space-y-5">
        {/* Role Sub-Selector Pills */}
        <div className="flex items-center gap-2">
          {DISPLAY_ROLES.map((rKey) => {
            const rInfo = INITIAL_ROLES[rKey as "student" | "teacher"];
            if (!rInfo) return null;
            const isActive = activeRole === rKey;
            return (
              <button
                key={rKey}
                onClick={() => setActiveRole(rKey)}
                className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border ${
                  isActive
                    ? "bg-[#0056D2] text-white border-[#0056D2]"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {rInfo.name}
              </button>
            );
          })}
        </div>

        {/* Module List Sections */}
        <div className="space-y-6">
          {EXACT_MODULE_GROUPS.filter((g) => g.portalId === activeRole).map(
            (group) => (
              <div key={group.portalId} className="space-y-6">
                {group.sections.map((sec) => (
                  <div key={sec.title} className="space-y-2">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                      {sec.title}
                    </div>
                    <div className="space-y-2">
                      {sec.modules.map((mod) => {
                        const availableLevels = mod.hasCrud
                          ? CRUD_LEVELS_DESIGN
                          : NON_CRUD_LEVELS_DESIGN;

                        return (
                          <div
                            key={mod.key}
                            className="bg-white rounded-[7px] border border-slate-200/80 p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition hover:border-slate-300"
                          >
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4 className="text-sm font-bold text-slate-900">
                                    {mod.name}
                                  </h4>
                                </div>
                                <div className="text-xs text-slate-400 mt-0.5 font-normal">
                                  {mod.path}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {availableLevels.map((lv) => {
                                const currentLevel = roleMatrices[activeRole]?.[mod.key] || "none";
                                const isSelected = currentLevel === lv.id;

                                return (
                                  <button
                                    key={lv.id}
                                    onClick={() => handleRoleMatrixChange(mod.key, lv.id)}
                                    className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold border transition cursor-pointer ${isSelected
                                      ? `${lv.activeClass} font-bold shadow-2xs`
                                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                                      }`}
                                  >
                                    {lv.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
