/**
 * roadmap.service.ts — Service quản lý Lộ trình Học tập (Kết nối MongoDB Atlas REST API & LocalStorage Fallback)
 */

import type { Roadmap } from "@/types/roadmap.types";
import { courseService } from "@/services/course/course.service";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const ROADMAP_STORAGE_KEY = "studyhub_admin_roadmaps_v2";

export interface RealDBCourseItem {
  id: string;
  title: string;
  fieldCategory: string;
}

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("studyhub_token") || localStorage.getItem("token");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

export const roadmapService = {
  // 🗄️ REST API GET /api/roadmaps (MongoDB Atlas)
  getRoadmapsAsync: async (): Promise<Roadmap[]> => {
    try {
      const res = await fetch(`${API_URL}/roadmaps`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          // Cache to localStorage for instant offline/sync access
          localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(json.data));
          return json.data;
        }
      }
    } catch (err) {
      console.warn("Lỗi khi kết nối MongoDB Atlas API /api/roadmaps, chuyển sang LocalStorage fallback:", err);
    }
    return roadmapService.getRoadmaps();
  },

  // 🗄️ REST API POST /api/roadmaps (MongoDB Atlas)
  createRoadmapAsync: async (payload: Partial<Roadmap>): Promise<Roadmap> => {
    try {
      const res = await fetch(`${API_URL}/roadmaps`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const newDoc = json.data;
          const current = roadmapService.getRoadmaps();
          const updated = [newDoc, ...current.filter((r) => r.id !== newDoc.id)];
          localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(updated));
          return newDoc;
        }
      }
    } catch (err) {
      console.warn("Lỗi khi gọi API POST /api/roadmaps:", err);
    }
    return roadmapService.createRoadmap(payload);
  },

  // 🗄️ REST API PUT /api/roadmaps/:id (MongoDB Atlas)
  updateRoadmapAsync: async (id: string, payload: Partial<Roadmap>): Promise<Roadmap> => {
    try {
      const res = await fetch(`${API_URL}/roadmaps/${id}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const updatedDoc = json.data;
          const current = roadmapService.getRoadmaps();
          const updatedList = current.map((r) => (r.id === id || (r as any)._id === id ? updatedDoc : r));
          localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(updatedList));
          return updatedDoc;
        }
      }
    } catch (err) {
      console.warn("Lỗi khi gọi API PUT /api/roadmaps/:id:", err);
    }
    return roadmapService.updateRoadmap(id, payload);
  },

  // 🗄️ REST API DELETE /api/roadmaps/:id (MongoDB Atlas)
  deleteRoadmapAsync: async (id: string): Promise<void> => {
    try {
      await fetch(`${API_URL}/roadmaps/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
    } catch (err) {
      console.warn("Lỗi khi gọi API DELETE /api/roadmaps/:id:", err);
    }
    roadmapService.deleteRoadmap(id);
  },

  // Synchronous Wrappers for backward compatibility
  getRoadmaps: (): Roadmap[] => {
    const raw = localStorage.getItem(ROADMAP_STORAGE_KEY);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const clean = parsed.filter(
            (r) =>
              r.title !== "Lộ trình Fullstack Web Developer 2026" &&
              r.title !== "Lộ trình Chuyên gia AI & Học máy (AI/ML Engineer)"
          );
          return clean;
        }
      } catch {}
    }
    return [];
  },

  getRoadmapById: (id: string): Roadmap | undefined => {
    const roadmaps = roadmapService.getRoadmaps();
    return roadmaps.find((r) => r.id === id || (r as any)._id === id);
  },

  createRoadmap: (payload: Partial<Roadmap>): Roadmap => {
    const roadmaps = roadmapService.getRoadmaps();
    const newRoadmap: Roadmap = {
      id: `rm-${Date.now()}`,
      title: payload.title || "Lộ trình mới",
      slug: (payload.title || "lo-trinh-moi").toLowerCase().replace(/\s+/g, "-"),
      targetRole: payload.targetRole || "Kỹ sư Phần mềm",
      minRequiredCourses: payload.minRequiredCourses || 1,
      description: payload.description || "",
      steps: payload.steps || [],
      status: payload.status || "published",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [newRoadmap, ...roadmaps];
    localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(updated));
    return newRoadmap;
  },

  updateRoadmap: (id: string, payload: Partial<Roadmap>): Roadmap => {
    const roadmaps = roadmapService.getRoadmaps();
    let updatedTarget: Roadmap | null = null;

    const updatedList = roadmaps.map((r) => {
      if (r.id === id || (r as any)._id === id) {
        updatedTarget = {
          ...r,
          ...payload,
          updatedAt: new Date().toISOString(),
        };
        return updatedTarget;
      }
      return r;
    });

    localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(updatedList));
    if (!updatedTarget) throw new Error("Không tìm thấy Lộ trình để cập nhật");
    return updatedTarget;
  },

  deleteRoadmap: (id: string): void => {
    const roadmaps = roadmapService.getRoadmaps();
    const filtered = roadmaps.filter((r) => r.id !== id && (r as any)._id !== id);
    localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(filtered));
  },

  fetchRealDatabaseCourses: async (): Promise<RealDBCourseItem[]> => {
    try {
      const realCourses = await courseService.getCourses();
      if (Array.isArray(realCourses) && realCourses.length > 0) {
        return realCourses.map((c: any) => ({
          id: c._id || c.id,
          title: c.title || "Khóa học chưa đặt tên",
          fieldCategory: c.category || "Lập trình Web",
        }));
      }
    } catch (err) {
      console.warn("Could not fetch real backend courses:", err);
    }

    return [
      { id: "c-git-1", title: "Quản lý Mã nguồn & Làm việc Nhóm với Git & GitHub", fieldCategory: "Git & GitHub" },
      { id: "c-web-1", title: "Lập trình Web Frontend với ReactJS & TypeScript", fieldCategory: "Lập trình Frontend" },
      { id: "c-web-2", title: "Lập trình Web Backend từ cơ bản đến nâng cao", fieldCategory: "Lập trình Backend" },
      { id: "c-web-3", title: "Thiết kế & Tối ưu Cơ sở Dữ liệu SQL & NoSQL", fieldCategory: "Cơ sở Dữ liệu" },
      { id: "c-web-4", title: "Kiến trúc Microservices & Tối ưu Hệ thống Web", fieldCategory: "DevOps & Cloud" },
    ];
  },
};
