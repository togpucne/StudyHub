import { getAccessToken, apiClient } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = (): Record<string, string> => {
  const token = getAccessToken() || localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdminUser {
  _id:        string;
  full_name:  string;
  email:      string;
  phone?:     string | null;
  avatar?:    string | null;
  role:       "student" | "teacher" | "admin";
  status:     boolean;        // true = Active, false = Locked
  created_at: string;
  updated_at?: string;
  last_login?: string | null;
}

export interface UserQueryParams {
  page?:   number;
  limit?:  number;
  search?: string;
  role?:   string;
  status?: string;
}

export interface PaginatedUsersResponse {
  users:      AdminUser[];
  total:      number;
  page:       number;
  limit:      number;
  totalPages: number;
}

export interface CreateUserPayload {
  full_name: string;
  email:     string;
  password:  string;
  phone?:    string;
  role:      "student" | "teacher" | "admin";
  status?:   boolean;
  avatar?:   string;
}

export interface UpdateUserPayload {
  full_name?: string;
  phone?:     string;
  role?:      "student" | "teacher" | "admin";
  status?:    boolean;
  password?:  string;
  avatar?:    string;
}

// ─── API Service ──────────────────────────────────────────────────────────────

export const adminUserService = {

  /** GET /api/admin/users — paginated list from MongoDB */
  async getUsers(params: UserQueryParams = {}): Promise<PaginatedUsersResponse> {
    const qs = new URLSearchParams();
    if (params.page)                qs.append("page",   String(params.page));
    if (params.limit)               qs.append("limit",  String(params.limit));
    if (params.search?.trim())      qs.append("search", params.search.trim());
    if (params.role && params.role !== "all")   qs.append("role",   params.role);
    if (params.status && params.status !== "all") qs.append("status", params.status);

    try {
      const data = await apiClient<PaginatedUsersResponse>(`/admin/users?${qs.toString()}`);
      return data;
    } catch (err: any) {
      if (err.status === 401 || err.status === 403) {
        throw new Error(err.message || "Vui lòng đăng nhập lại với quyền quản trị viên");
      }
      console.warn("adminUserService.getUsers error:", err);
      return {
        users: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      };
    }
  },

  /** POST /api/admin/users — create a real MongoDB document */
  async createUser(payload: CreateUserPayload): Promise<{ message: string; user: AdminUser }> {
    return await apiClient<{ message: string; user: AdminUser }>("/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /** PUT /api/admin/users/:id — update a real MongoDB document */
  async updateUser(id: string, payload: UpdateUserPayload): Promise<{ message: string; user: AdminUser }> {
    return await apiClient<{ message: string; user: AdminUser }>(`/admin/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  /** DELETE /api/admin/users/:id — soft-delete: sets status=false in MongoDB */
  async softDelete(id: string): Promise<{ message: string; user: AdminUser }> {
    return await apiClient<{ message: string; user: AdminUser }>(`/admin/users/${id}`, {
      method: "DELETE",
    });
  },

  /** PATCH /api/admin/users/:id/status — toggle Active ↔ Locked in MongoDB */
  async toggleStatus(id: string, status: boolean): Promise<{ message: string; user: AdminUser }> {
    return await apiClient<{ message: string; user: AdminUser }>(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  }
};

export const userService = {
  /** POST /api/users/heartbeat - Update is_online = true & last_active_at = now */
  async sendHeartbeat(): Promise<boolean> {
    try {
      const res = await fetch(`${API_URL}/users/heartbeat`, {
        method: "POST",
        headers: getHeaders(),
      });
      return res.ok;
    } catch (err) {
      console.warn("sendHeartbeat failed:", err);
      return false;
    }
  },

  /** POST /api/users/offline - Set is_online = false on window unload via beacon */
  sendOfflineBeacon(): boolean {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token) return false;
      const url = `${API_URL}/users/offline`;
      if (navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ token })], { type: "application/json" });
        return navigator.sendBeacon(url, blob);
      } else {
        fetch(url, {
          method: "POST",
          headers: getHeaders(),
          keepalive: true,
        }).catch(() => {});
        return true;
      }
    } catch (err) {
      return false;
    }
  },
};

