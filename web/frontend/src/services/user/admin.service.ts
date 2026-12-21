import { getAccessToken } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = (): Record<string, string> => {
  const token = getAccessToken() || localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdminDashboardStats {
  totalUsers: number;
  studentsCount: number;
  teachersCount: number;
  adminsCount: number;
  userGrowth: number;

  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  courseGrowth: number;

  totalRevenue: number;
  revenueThisMonth: number;
  revenueGrowth: number;

  todayVisits: number;
  onlineNow: number;
  dailyGrowth: number;
}

export interface AdminDriveInfo {
  isConnected: boolean;
  email: string;
  rootFolderName: string;
  usedGB: number;
  totalGB: number;
  usedPercent: number;
  pdfGB: number;
  videoGB: number;
  backupGB: number;
  fileCount: number;
}

export interface AdminRecentUser {
  id: string;
  full_name: string;
  email: string;
  role: "student" | "teacher" | "admin";
  created_at: string;
}

export interface AdminDashboardData {
  stats: AdminDashboardStats;
  driveInfo: AdminDriveInfo | null;
  recentUsers: AdminRecentUser[];
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const adminService = {
  getDashboard: async (): Promise<AdminDashboardData> => {
    const res = await fetch(`${API_URL}/admin/dashboard`, {
      headers: getHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Lỗi khi tải dữ liệu tổng quan");
    }
    const data = await res.json();
    return {
      stats: data.stats,
      driveInfo: data.driveInfo ?? null,
      recentUsers: data.recentUsers ?? [],
    };
  },
};
