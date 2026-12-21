import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { PermissionLevel, RoleType } from "@/pages/admin/PermissionsPage";
import permissionApiService from "@/services/permission/permission.service";

export interface EffectivePermission {
  level: PermissionLevel;
  canAccess: boolean; // level !== "none"
  canAdd: boolean;    // ["edit", "full", "admin"].includes(level)
  canEdit: boolean;   // ["edit", "full", "admin"].includes(level)
  canDelete: boolean; // ["full", "admin"].includes(level)
  isAdmin: boolean;   // level === "admin"
  isLoading: boolean; // true while permissions map is fetching from backend
}

// Module key mapping by path
const PATH_TO_MODULE_KEY: Record<string, string> = {
  "/teacher/overview": "t_overview",
  "/teacher/courses": "t_courses",
  "/teacher/question-bank": "t_bank",
  "/teacher/questions": "t_bank",
  "/teacher/flashcards": "t_flashcards",
  "/teacher/exams": "t_exams",
  "/teacher/monthly-exams": "t_exams",
  "/teacher/quizzes": "t_exams",
  "/teacher/challenges": "t_exams",
  "/teacher/learning-results": "t_exams",
  "/teacher/chat": "t_chat",
  "/teacher/certification": "t_cert",
  "/teacher/certificates": "t_cert",
  "/teacher/wallet": "t_wallet",
  "/teacher/revenue": "t_wallet",
  "/teacher/statistics": "t_stats",
  "/teacher/stats": "t_stats",
  "/teacher/analytics": "t_stats",
  "/teacher/fields": "t_fields",
  "/teacher/subjects": "t_fields",
  "/teacher/profile": "t_profile",

  "/student/courses": "s_courses",
  "/student/my-courses": "s_my_courses",
  "/student/flashcards": "s_flashcards",
  "/student/fields": "s_fields",
  "/student/favorites": "s_favorites",
  "/student/wishlist": "s_favorites",
  "/student/badges": "s_badges",

  "/admin/overview": "a_overview",
  "/admin/users": "a_users",
  "/admin/permissions": "a_perm",
  "/admin/fields": "a_fields",
  "/admin/monthly-exams": "a_overview",
  "/admin/certificates": "a_certs",
  "/admin/roadmaps": "a_roadmaps",
  "/admin/promotions": "a_promotions",
  "/admin/vouchers": "a_vouchers",
  "/admin/security": "a_security",
  "/admin/logs": "a_security",
  "/admin/documents": "a_docs",
  "/admin/settings/drive": "a_docs",
  "/admin/wallet-stats": "a_wallet_stats",
  "/admin/wallet": "a_wallet_stats",
  "/admin/cashflow": "a_wallet_stats",
  "/admin/analytics": "a_wallet_stats",
};

export function getModuleKeyByPath(path: string): string | null {
  if (path === "/teacher" || path === "/teacher/") return "t_overview";
  if (path === "/student" || path === "/student/") return "s_courses";
  if (path === "/admin" || path === "/admin/") return "a_overview";

  for (const keyPath in PATH_TO_MODULE_KEY) {
    if (path.startsWith(keyPath)) {
      return PATH_TO_MODULE_KEY[keyPath];
    }
  }
  return null;
}

// Global cached API permissions to prevent redundant network requests
let globalApiPermissionsMap: Record<string, PermissionLevel> | null = null;
let pendingFetchPromise: Promise<Record<string, PermissionLevel>> | null = null;

export function resetPermissionCache() {
  globalApiPermissionsMap = null;
  pendingFetchPromise = null;
}

export async function fetchUserApiPermissions(): Promise<Record<string, PermissionLevel>> {
  const token = localStorage.getItem("studyhub_token");
  if (!token) {
    globalApiPermissionsMap = null;
    return {};
  }
  if (globalApiPermissionsMap) {
    return globalApiPermissionsMap;
  }
  if (pendingFetchPromise) {
    return pendingFetchPromise;
  }
  pendingFetchPromise = (async () => {
    try {
      const map = await permissionApiService.getMyPermissions();
      globalApiPermissionsMap = map;
      return map;
    } catch {
      return globalApiPermissionsMap || {};
    } finally {
      pendingFetchPromise = null;
    }
  })();
  return pendingFetchPromise;
}

export function getEffectivePermission(
  user: any,
  moduleKeyOrPath: string,
  apiMap?: Record<string, PermissionLevel> | null
): EffectivePermission {
  const activeMap = apiMap !== undefined ? apiMap : globalApiPermissionsMap;
  const isLoading = !!user && activeMap === null;

  let moduleKey = moduleKeyOrPath;
  if (moduleKeyOrPath.startsWith("/")) {
    const mapped = getModuleKeyByPath(moduleKeyOrPath);
    if (!mapped) {
      return {
        level: "full",
        canAccess: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
        isAdmin: false,
        isLoading,
      };
    }
    moduleKey = mapped;
  }

  if (!user) {
    return {
      level: "none",
      canAccess: false,
      canAdd: false,
      canEdit: false,
      canDelete: false,
      isAdmin: false,
      isLoading: false,
    };
  }

  let computedLevel: PermissionLevel | null = null;

  // 1. First preference: Check API response from backend database
  if (activeMap && activeMap[moduleKey] !== undefined) {
    computedLevel = activeMap[moduleKey];
  }

  // 2. Second preference: Fallback to localStorage / role defaults if API map not loaded yet
  if (!computedLevel && activeMap) {
    const roleMatricesRaw =
      localStorage.getItem("studyhub_exact_labels_role_matrices_v5") ||
      localStorage.getItem("studyhub_noicon_role_matrices_v4");

    let roleMatrices: Record<string, Record<string, PermissionLevel>> = {};
    try {
      if (roleMatricesRaw) roleMatrices = JSON.parse(roleMatricesRaw);
    } catch {}

    let targetRole: RoleType = (user.role as RoleType) || "student";
    if (moduleKey.startsWith("s_")) {
      targetRole = "student";
    } else if (moduleKey.startsWith("t_") && user.role !== "admin") {
      targetRole = "teacher";
    }

    if (roleMatrices[targetRole] && roleMatrices[targetRole][moduleKey] !== undefined) {
      computedLevel = roleMatrices[targetRole][moduleKey];
    }
  }

  // Default fallback if still unresolved
  if (!computedLevel) {
    if (moduleKey.startsWith("s_")) {
      computedLevel = moduleKey === "s_flashcards" ? "edit" : "admin";
    } else if (user.role === "admin") {
      computedLevel = "admin";
    } else if (user.role === "teacher") {
      computedLevel = "full";
    } else {
      computedLevel = "none";
    }
  }

  const canAccess = computedLevel !== "none";
  const canAdd = ["edit", "full", "admin"].includes(computedLevel);
  const canEdit = ["edit", "full", "admin"].includes(computedLevel);
  const canDelete = ["full", "admin"].includes(computedLevel);
  const isAdmin = computedLevel === "admin";

  return {
    level: computedLevel,
    canAccess,
    canAdd,
    canEdit,
    canDelete,
    isAdmin,
    isLoading,
  };
}

export function usePermission(moduleKeyOrPath: string): EffectivePermission {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [apiMap, setApiMap] = useState<Record<string, PermissionLevel> | null>(() => globalApiPermissionsMap);

  useEffect(() => {
    let isMounted = true;

    if (!user) {
      setApiMap(null);
      return;
    }

    fetchUserApiPermissions().then((map) => {
      if (isMounted) {
        setApiMap(map);
      }
    });

    const handleUpdate = () => {
      const storedToken = localStorage.getItem("studyhub_token");
      const storedUser = localStorage.getItem("studyhub_user");
      if (!storedToken || !storedUser) {
        resetPermissionCache();
        if (isMounted) setApiMap(null);
        return;
      }
      resetPermissionCache();
      fetchUserApiPermissions().then((map) => {
        if (isMounted) {
          setApiMap(map);
        }
      });
    };

    window.addEventListener("storage", handleUpdate);
    window.addEventListener("permission_update", handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("permission_update", handleUpdate);
    };
  }, [user]);

  // Compute dynamically based on current user & active map
  const effective = getEffectivePermission(user, moduleKeyOrPath, apiMap);

  // If auth is still checking or if logged-in user is waiting for initial permissions map:
  if (isAuthLoading || (user && apiMap === null)) {
    if (user?.role === "admin") {
      return {
        level: "admin",
        canAccess: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
        isAdmin: true,
        isLoading: false,
      };
    }

    return {
      ...effective,
      isLoading: true,
    };
  }

  // Admin users are superusers: ALWAYS granted admin access unless explicitly configured to 'none' in database
  if (user?.role === "admin" && !effective.canAccess) {
    const activeKey = getModuleKeyByPath(moduleKeyOrPath) || moduleKeyOrPath;
    const isExplicitlyDenied = apiMap && apiMap[activeKey] === "none";
    if (!isExplicitlyDenied) {
      return {
        level: "admin",
        canAccess: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
        isAdmin: true,
        isLoading: false,
      };
    }
  }

  return effective;
}
