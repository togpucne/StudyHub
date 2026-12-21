import { getAccessToken } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = (): Record<string, string> => {
  const token = getAccessToken() || localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export interface TeacherStats {
  totalCourses: number;
  totalSubjects: number;
  totalStudents: number;
  totalQuizzes: number;
  totalSubmissions?: number;
  completionRate: number;
}

export interface TeacherDashboardCourse {
  id: string;
  title: string;
  code: string;
  category: string;
  students: number;
  completedStudents?: number;
  progress: number;
  status: string;
  icon: string;
  iconColor: string;
}

export interface ActivityItem {
  id: string;
  user: string;
  action: string;
  target: string;
  score?: number;
  time: string;
  type: string;
}

export interface CreationProductivityPoint {
  month: string;
  quizzes: number;
  courses: number;
  total: number;
}

export interface FieldDistributionPoint {
  field: string;
  typeName?: string;
  typeKey?: string;
  count: number;
  color?: string;
}

export interface TeacherDashboardData {
  success: boolean;
  message?: string;
  stats: TeacherStats;
  courses: TeacherDashboardCourse[];
  recentActivities: ActivityItem[];
  charts: {
    creationProductivity: CreationProductivityPoint[];
    fieldDistribution: FieldDistributionPoint[];
  };
}

export const teacherDashboardService = {
  async getDashboardData(): Promise<TeacherDashboardData> {
    const res = await fetch(`${API_URL}/teacher/dashboard`, {
      method: "GET",
      headers: getHeaders()
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Không thể nạp dữ liệu bảng điều khiển giảng viên");
    }

    return data as TeacherDashboardData;
  }
};
