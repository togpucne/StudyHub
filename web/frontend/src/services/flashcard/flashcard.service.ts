/**
 * Student Flashcard Service
 * Features full offline/online hybrid support with Quizlet-style mock data fallback
 */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const STORAGE_FLASHCARDS_KEY = "studyhub_student_flashcard_sets_v2";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export interface Flashcard {
  id?: string;
  _id?: string;
  front: string;
  back: string;
  image?: string | null;
  order_no?: number;
}

export interface FlashcardSetData {
  id?: string;
  _id?: string;
  title: string;
  description: string;
  visibility: "public" | "private" | "course";
  source?: "manual" | "import" | "ai";
  course_id?: string | null;
  total_cards?: number;
  total_views?: number;
  total_learns?: number;
  created_at?: string;
  updated_at?: string;
  cards?: Flashcard[];
  subject?: string;
  owner_id?: {
    _id: string;
    full_name: string;
    avatar?: string;
    role: string;
  };
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem("studyhub_user");
    if (!raw) return null;
    const u = JSON.parse(raw);
    return {
      ...u,
      full_name: u.full_name || u.name || "Học viên",
    };
  } catch {
    return null;
  }
}

const MOCK_SET_IDS = ["set-1", "set-2", "set-3", "set-4", "set-5", "set-6"];
const MOCK_OWNER_NAMES = ["Sasha_Lukashevic", "John_Dev", "NgocAnh18206", "Quizlette_Expert"];

function getStoredSets(): FlashcardSetData[] {
  try {
    const raw = localStorage.getItem(STORAGE_FLASHCARDS_KEY);
    if (!raw) {
      return [];
    }
    const sets: FlashcardSetData[] = JSON.parse(raw);
    const currentUser = getCurrentUser();

    const cleaned = sets
      .filter(
        (s) =>
          !MOCK_SET_IDS.includes(s.id || s._id || "") &&
          !MOCK_OWNER_NAMES.includes(s.owner_id?.full_name || "")
      )
      .map((s) => {
        if (!s.owner_id?.full_name || s.owner_id.full_name === "Sinh viên") {
          return {
            ...s,
            owner_id: {
              _id: s.owner_id?._id || currentUser?._id || currentUser?.id || "u-student",
              full_name: currentUser?.full_name || currentUser?.name || "Học viên",
              avatar: (s.owner_id?.avatar && !s.owner_id.avatar.includes("dicebear")) ? s.owner_id.avatar : ((currentUser?.avatar && !currentUser.avatar.includes("dicebear")) ? currentUser.avatar : "/account_first.svg"),
              role: s.owner_id?.role || currentUser?.role || "student",
            },
          };
        }
        return s;
      });

    if (cleaned.length !== sets.length || JSON.stringify(cleaned) !== raw) {
      saveStoredSets(cleaned);
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveStoredSets(sets: FlashcardSetData[]): void {
  try {
    localStorage.setItem(STORAGE_FLASHCARDS_KEY, JSON.stringify(sets));
  } catch (e) {
    console.error("Failed to save flashcards to storage:", e);
  }
}

export const flashcardService = {
  // Get list of sets
  async getSets(params: {
    search?: string;
    my_only?: boolean;
    visibility?: string;
    course_id?: string;
    subject?: string;
    include_teacher?: boolean;
  } = {}): Promise<FlashcardSetData[]> {
    try {
      const query = new URLSearchParams();
      if (params.search) query.append("search", params.search);
      if (params.my_only) query.append("my_only", "true");
      if (params.visibility) query.append("visibility", params.visibility);
      if (params.course_id) query.append("course_id", params.course_id);

      const res = await fetch(`${API_URL}/student/flashcards?${query.toString()}`, {
        headers: getHeaders(),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.data && Array.isArray(data.data)) {
          let apiSets: FlashcardSetData[] = data.data;
          const user = getCurrentUser();
          const isStudent = !user || user?.role === "student" || user?.role !== "teacher";
          if (isStudent && !params.include_teacher) {
            apiSets = apiSets.filter((s) => {
              const role = s.owner_id?.role?.toLowerCase();
              if (role === "teacher" || role === "admin") return false;
              if (s.owner_id?.full_name === "Nguyễn Giáo Viên") return false;
              if (s.owner_id?.full_name?.toLowerCase().includes("giảng viên")) return false;
              if (s.owner_id?.full_name?.toLowerCase().includes("admin")) return false;
              return role === "student" || !role;
            });
          }
          return apiSets;
        }
      }
    } catch (e) {
      console.warn("Backend API endpoint unreachable, falling back to stored sets:", e);
    }

    // Fallback logic
    let sets = getStoredSets();

    if (params.search) {
      const q = params.search.toLowerCase();
      sets = sets.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          (s.subject && s.subject.toLowerCase().includes(q))
      );
    }

    if (params.my_only) {
      const user = getCurrentUser();
      const userName = user?.full_name;
      const userId = user?._id || user?.id;

      sets = sets.filter((s) => {
        if (userId && (s.owner_id?._id === userId || (s.owner_id as any)?.id === userId)) return true;
        if (userName && s.owner_id?.full_name === userName) return true;
        return false;
      });
    }

    if (params.subject && params.subject !== "Tất cả môn" && params.subject !== "Tất cả") {
      sets = sets.filter((s) => s.subject === params.subject);
    }

    const user = getCurrentUser();
    const isStudent = !user || user?.role === "student" || user?.role !== "teacher";
    if (isStudent && !params.include_teacher) {
      sets = sets.filter((s) => {
        const role = s.owner_id?.role?.toLowerCase();
        if (role === "teacher" || role === "admin") return false;
        if (s.owner_id?.full_name === "Nguyễn Giáo Viên") return false;
        if (s.owner_id?.full_name?.toLowerCase().includes("giảng viên")) return false;
        if (s.owner_id?.full_name?.toLowerCase().includes("admin")) return false;
        return role === "student" || !role;
      });
    }

    return sets;
  },

  // Get details + cards of a specific set
  async getSetById(id: string): Promise<{ set: FlashcardSetData; cards: Flashcard[] }> {
    try {
      const res = await fetch(`${API_URL}/student/flashcards/${id}`, {
        headers: getHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) return data.data;
      }
    } catch (e) {
      console.warn("Backend API getSetById unreachable, using fallback:", e);
    }

    const sets = getStoredSets();
    const cleanId = (id || "").trim().toLowerCase();
    const found = sets.find(
      (s) =>
        s.id === id ||
        s._id === id ||
        (s.title && s.title.trim().toLowerCase() === cleanId) ||
        (s.id && String(s.id).toLowerCase() === cleanId) ||
        (s._id && String(s._id).toLowerCase() === cleanId)
    ) || sets[0];
    return {
      set: found,
      cards: found.cards || [
        { id: "c1", front: "Khái niệm chính", back: "Nội dung giải thích chi tiết" },
      ],
    };
  },

  // Create a new flashcard set
  // Create a new flashcard set
  async createSet(payload: {
    title: string;
    description?: string;
    visibility: "public" | "private" | "course";
    source?: "manual" | "import" | "ai";
    course_id?: string | null;
    subject?: string;
    cards: Flashcard[];
  }): Promise<{ set: FlashcardSetData; cards: Flashcard[] }> {
    const newId = `set-${Date.now()}`;
    const newSet: FlashcardSetData = {
      id: newId,
      _id: newId,
      title: payload.title,
      description: payload.description || "",
      visibility: payload.visibility,
      source: payload.source || "manual",
      course_id: payload.course_id || null,
      subject: payload.subject || "Khác",
      total_cards: payload.cards.length,
      total_views: 1,
      total_learns: 0,
      created_at: new Date().toISOString().split("T")[0],
      owner_id: {
        _id: getCurrentUser()?._id || getCurrentUser()?.id || "u-student",
        full_name: getCurrentUser()?.full_name || "Sinh viên",
        avatar: (getCurrentUser()?.avatar && !getCurrentUser()?.avatar.includes("dicebear")) ? getCurrentUser()?.avatar : "/account_first.svg",
        role: getCurrentUser()?.role || "student",
      },
      cards: payload.cards,
    };

    try {
      const res = await fetch(`${API_URL}/student/flashcards`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) return data.data;
      }
    } catch (e) {
      console.warn("Backend API createSet unreachable, saving locally:", e);
    }

    const sets = getStoredSets();
    const updatedSets = [newSet, ...sets];
    saveStoredSets(updatedSets);

    return { set: newSet, cards: payload.cards };
  },

  // Update set
  async updateSet(
    id: string,
    payload: Partial<FlashcardSetData>
  ): Promise<FlashcardSetData> {
    try {
      const res = await fetch(`${API_URL}/student/flashcards/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) return data.data;
      }
    } catch (e) {
      console.warn("Backend API updateSet unreachable, updating locally:", e);
    }

    const sets = getStoredSets();
    const updated = sets.map((s) => {
      if (s.id === id || s._id === id || s.title?.trim().toLowerCase() === id.trim().toLowerCase()) {
        return {
          ...s,
          ...payload,
          total_cards: payload.cards ? payload.cards.length : (payload.total_cards || s.total_cards),
          cards: payload.cards || s.cards,
        };
      }
      return s;
    });

    saveStoredSets(updated);
    return updated.find((s) => s.id === id || s._id === id) || sets[0];
  },

  // Explicitly link a flashcard set to a courseId in database & local storage
  async attachFlashcardToCourse(flashcardKey: string, courseId: string): Promise<boolean> {
    if (!flashcardKey || !courseId) return false;
    const cleanKey = flashcardKey.trim().toLowerCase();

    try {
      const res = await fetch(`${API_URL}/student/flashcards/${flashcardKey}/attach-course`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ course_id: courseId }),
      });
      if (res.ok) return true;
    } catch {
      // ignore
    }

    const sets = getStoredSets();
    let updatedCount = 0;
    const updated = sets.map((s) => {
      const sId = String(s._id || s.id || "").trim().toLowerCase();
      const sTitle = String(s.title || "").trim().toLowerCase();

      if (sId === cleanKey || sTitle === cleanKey) {
        updatedCount++;
        const existingIds = Array.isArray((s as any).course_ids) ? (s as any).course_ids : [];
        const combinedIds = Array.from(new Set([...existingIds, courseId, s.course_id].filter(Boolean)));
        return {
          ...s,
          course_id: courseId,
          course_ids: combinedIds,
          visibility: "course" as const,
        };
      }
      return s;
    });

    if (updatedCount > 0) {
      saveStoredSets(updated);
    }
    return true;
  },

  // Delete set
  async deleteSet(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_URL}/student/flashcards/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      if (res.ok) {
        const sets = getStoredSets();
        const filtered = sets.filter((s) => s.id !== id && s._id !== id);
        saveStoredSets(filtered);
        return true;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Lỗi khi xóa bộ thẻ (${res.status})`);
    } catch (e: any) {
      if (e.message && !e.message.includes("Failed to fetch") && !e.message.includes("NetworkError")) {
        throw e;
      }
      console.warn("Backend API deleteSet unreachable, deleting locally:", e);
      const sets = getStoredSets();
      const filtered = sets.filter((s) => s.id !== id && s._id !== id);
      saveStoredSets(filtered);
      return true;
    }
  },

  // Increment learn count
  async incrementLearns(id: string): Promise<boolean> {
    try {
      await fetch(`${API_URL}/student/flashcards/${id}/learn`, {
        method: "POST",
        headers: getHeaders(),
      });
    } catch {}
    return true;
  },
};
