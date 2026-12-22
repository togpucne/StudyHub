import type { CourseDetail } from "@/types";
import { addTeacherCourse, courseDetailsMap } from "@/data/courseContent";

import { getAccessToken } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = getAccessToken() || localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export interface CreateCoursePayload {
  title: string;
  code?: string;
  description?: string;
  category?: string;
  duration?: string;
  isPrivate?: boolean;
  inviteCode?: string;
  icon?: string;
  iconColor?: string;
  chapters?: Array<{
    id: string;
    title: string;
    order: number;
    items: Array<{
      id: string;
      title: string;
      type: "lesson" | "flashcard" | "quiz" | "document" | "assignment";
      completed?: boolean;
      locked?: boolean;
    }>;
  }>;
  posts?: Array<any>;
  documents?: Array<any>;
  quizzes?: Array<any>;
  flashcards?: Array<any>;
  members?: Array<any>;
  discussions?: Array<any>;
}

export const courseService = {
  async getCourses(): Promise<any[]> {
    try {
      const res = await fetch(`${API_URL}/teacher/courses`, {
        headers: getHeaders()
      });
      if (!res.ok) throw new Error("Failed to fetch courses");
      const data = await res.json();
      return data.data || [];
    } catch (err) {
      console.warn("Backend not available, using local store:", err);
      return Object.values(courseDetailsMap);
    }
  },

  async createCourse(payload: CreateCoursePayload): Promise<CourseDetail> {
    try {
      const res = await fetch(`${API_URL}/teacher/courses`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success && data.data) {
        const backendCourse = data.data;
        const formatted: CourseDetail = {
          id: backendCourse._id || backendCourse.id || `course-${Date.now()}`,
          title: backendCourse.title,
          description: backendCourse.description || "",
          instructor: backendCourse.created_by?.full_name || "Giảng viên",
          icon: backendCourse.icon || "KH",
          iconColor: backendCourse.iconColor || "#0056D2",
          thumbnail: "",
          progress: 0,
          totalLessons: backendCourse.chapters?.reduce((acc: number, ch: any) => acc + (ch.items?.length || 0), 0) || 0,
          completedLessons: 0,
          category: backendCourse.category || "Chung",
          students: backendCourse.members?.length || 1,
          duration: backendCourse.duration || "8 tuần",
          status: "active",
          isPrivate: backendCourse.isPrivate ?? true,
          inviteCode: backendCourse.inviteCode || "STUDY2026",
          chapters: backendCourse.chapters || [],
          posts: backendCourse.posts || [],
          members: backendCourse.members || [],
          schedule: [],
        };
        addTeacherCourse(formatted);
        return formatted;
      }
    } catch (err) {
      console.warn("Saving course locally fallback:", err);
    }

    // Fallback local creation
    const courseId = payload.code ? payload.code.toLowerCase().replace(/[^a-z0-9]/g, "-") : `course-${Date.now()}`;
    const formatted: CourseDetail = {
      id: courseId,
      title: payload.title,
      description: payload.description || "",
      instructor: "Giảng viên",
      icon: payload.icon || payload.title.slice(0, 2).toUpperCase(),
      iconColor: payload.iconColor || "#0056D2",
      thumbnail: "",
      progress: 0,
      totalLessons: payload.chapters?.reduce((acc, ch) => acc + (ch.items?.length || 0), 0) || 0,
      completedLessons: 0,
      category: payload.category || "Chung",
      students: payload.members?.length || 1,
      duration: payload.duration || "8 tuần",
      status: "active",
      isPrivate: payload.isPrivate ?? true,
      inviteCode: payload.inviteCode || "STUDY2026",
      chapters: payload.chapters || [],
      posts: payload.posts || [],
      members: payload.members || [
        { id: "t1", name: "Giảng viên", avatar: "/default-avatar.svg", role: "teacher" }
      ],
      schedule: [],
    };
    addTeacherCourse(formatted);
    return formatted;
  },

  async getCourseById(id: string): Promise<any> {
    try {
      let res = await fetch(`${API_URL}/courses/${id}`, {
        headers: getHeaders()
      });
      if (!res.ok) {
        res = await fetch(`${API_URL}/student/courses/${id}/landing`, {
          headers: getHeaders()
        });
      }
      if (!res.ok) {
        res = await fetch(`${API_URL}/teacher/courses/${id}`, {
          headers: getHeaders()
        });
      }
      const data = await res.json();
      if (res.ok && data.data) return data.data;
    } catch (err) {
      console.warn("getCourseById fallback:", err);
    }
    return courseDetailsMap[id];
  },

  async updateCourse(id: string, payload: Partial<CreateCoursePayload>): Promise<any> {
    try {
      const res = await fetch(`${API_URL}/teacher/courses/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.data) return data.data;
    } catch (err) {
      console.warn("updateCourse fallback:", err);
    }
    if (courseDetailsMap[id]) {
      Object.assign(courseDetailsMap[id], payload);
    }
    return courseDetailsMap[id];
  },

  async deleteCourse(id: string): Promise<{ success: boolean; message: string }> {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/teacher/courses/${id}`, {
        method: "DELETE",
        headers: getHeaders()
      });
    } catch (err) {
      console.warn("deleteCourse fallback:", err);
      delete courseDetailsMap[id];
      return { success: true, message: "Đã xóa khóa học" };
    }

    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success !== false) {
      delete courseDetailsMap[id];
      return data;
    }

    throw new Error(data?.message || "Không thể xóa khóa học!");
  }
};
