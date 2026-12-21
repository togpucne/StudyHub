import { apiClient } from "../apiClient";

export type PermissionLevel = "none" | "view" | "edit" | "full" | "admin";

export interface MyPermissionsResponse {
  success: boolean;
  userId: string;
  role: string;
  permissions: Record<string, PermissionLevel>;
}

export interface RoleMatrixItem {
  key: string;
  name: string;
  group: string;
  path: string;
  hasCrud: boolean;
  allowedLevels: PermissionLevel[];
  portalScope: "student" | "teacher" | "admin";
  currentLevel: PermissionLevel;
}

export interface RoleMatrixResponse {
  success: boolean;
  role: string;
  matrix: RoleMatrixItem[];
}

export interface UserPermissionDetails {
  resourceKey: string;
  name: string;
  group: string;
  roleDefaultLevel: PermissionLevel;
  overrideLevel: PermissionLevel | null;
  isOverridden: boolean;
  effectiveLevel: PermissionLevel;
}

export interface UserPermissionsResponse {
  success: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  permissions: UserPermissionDetails[];
}

export const permissionApiService = {
  /**
   * Fetch current user's effective permission map
   */
  async getMyPermissions(): Promise<Record<string, PermissionLevel>> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token) return {};
      const res = await apiClient<MyPermissionsResponse>("/me/permissions");
      return res.permissions || {};
    } catch (err) {
      console.warn("Failed to fetch my permissions:", err);
      return {};
    }
  },

  /**
   * Fetch role matrix for admin management screen
   */
  async getRoleMatrix(role: string = "teacher"): Promise<RoleMatrixItem[]> {
    const res = await apiClient<RoleMatrixResponse>(`/admin/permissions/matrix?role=${role}`);
    return res.matrix || [];
  },

  /**
   * Update role default permission level
   */
  async updateRolePermission(role: string, resourceKey: string, level: PermissionLevel) {
    return apiClient("/admin/permissions/role", {
      method: "PUT",
      body: JSON.stringify({ role, resourceKey, level }),
    });
  },

  /**
   * Fetch specific user's permissions and overrides
   */
  async getUserPermissions(userId: string): Promise<UserPermissionsResponse> {
    return apiClient<UserPermissionsResponse>(`/admin/permissions/user/${userId}`);
  },

  /**
   * Update user-specific override
   */
  async updateUserOverride(userId: string, resourceKey: string, level: PermissionLevel) {
    return apiClient(`/admin/permissions/user/${userId}`, {
      method: "PUT",
      body: JSON.stringify({ resourceKey, level }),
    });
  },

  /**
   * Remove user override
   */
  async deleteUserOverride(userId: string, resourceKey: string) {
    return apiClient(`/admin/permissions/user/${userId}/${resourceKey}`, {
      method: "DELETE",
    });
  },
};

export default permissionApiService;
