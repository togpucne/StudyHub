const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export interface RubricLevel {
  label: string;
  score: number;
  description: string;
}

export interface RubricCriterion {
  title: string;
  description?: string;
  max_score: number;
  levels: RubricLevel[];
}

export interface TestCaseItem {
  id?: string;
  input: string;
  expected: string;
  score: number;
}

export interface CriteriaBreakdown {
  functional: number;
  test_cases: number;
  edge_cases: number;
  code_quality: number;
  requirements_met: number;
}

export interface QuizQuestionData {
  _id?: string;
  question_type?: "multiple_choice" | "fill_blank" | "essay" | "project";
  type?: string;
  content: string;
  question?: string;
  options?: string[];
  correct_answer: string;
  correctAnswer?: string | number;
  fill_blank_answer?: string;
  fillBlankAnswer?: string;
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard" | "Dễ" | "Trung bình" | "Khó";
  max_score?: number;
  grading_guide?: string;
  rubric?: RubricCriterion[];
  // Project fields
  project_description?: string;
  project_criteria?: string[];
  language?: string;
  solution_code?: string;
  sampleAnswer?: string;
  requirements?: string[];
  test_cases?: TestCaseItem[];
  testCases?: TestCaseItem[];
  criteria_breakdown?: CriteriaBreakdown;
  auto_run_tests?: boolean;
  ai_grading?: boolean;
  ai_feedback?: boolean;
  submission_methods?: string[];
}

export interface QuizData {
  _id?: string;
  title: string;
  project_code?: string;
  description?: string;
  quiz_type?: "multiple_choice" | "essay" | "project";
  course_id?: string | { _id: string; title: string; code: string };
  question_count: number;
  duration: number;
  duration_unit?: string;
  max_score?: number;
  difficulty?: string;
  language?: string;
  shuffle_questions: boolean;
  status: "open" | "closed";
  start_date?: string | null;
  end_date?: string | null;
  questions: QuizQuestionData[];
  created_by?: string | { _id: string; full_name: string };
  created_at?: string;
  updated_at?: string;
}

export const quizService = {
  // Quiz CRUD
  async getQuizzes(): Promise<QuizData[]> {
    const res = await fetch(`${API_URL}/teacher/quizzes`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch quizzes");
    return data.data || [];
  },

  async getQuizById(id: string): Promise<QuizData> {
    const res = await fetch(`${API_URL}/teacher/quizzes/${id}`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch quiz");
    return data.data;
  },

  async createQuiz(payload: Partial<QuizData>): Promise<QuizData> {
    const res = await fetch(`${API_URL}/teacher/quizzes`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create quiz");
    return data.data;
  },

  async updateQuiz(id: string, payload: Partial<QuizData>): Promise<QuizData> {
    const res = await fetch(`${API_URL}/teacher/quizzes/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update quiz");
    return data.data;
  },

  async deleteQuiz(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_URL}/teacher/quizzes/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    let data: any = { success: res.ok, message: "" };
    try {
      const text = await res.text();
      if (text && text.trim()) {
        data = JSON.parse(text);
      }
    } catch {
      // Bỏ qua lỗi parse nếu response trả về rỗng (204 No Content hoặc empty body)
    }
    if (!res.ok) {
      throw new Error(data?.message || `Lỗi khi xóa bài thi (Mã: ${res.status})`);
    }
    return data;
  },

  async importFile(
    quizId: string,
    file: File
  ): Promise<{ data: QuizData; added: number; skipped: number; message: string }> {
    const token = localStorage.getItem("studyhub_token");
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_URL}/teacher/quizzes/${quizId}/import-file`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to import file");
    return data;
  },

  async parseFile(
    file: File
  ): Promise<{ success: boolean; data: QuizQuestionData[]; count: number }> {
    const token = localStorage.getItem("studyhub_token");
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_URL}/teacher/quizzes/parse-file`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to parse file");
    return data;
  }
};

export interface QuizAttemptApiData {
  _id?: string;
  quiz_id: string | { _id: string; title: string; duration: number; question_count: number };
  student_id: string;
  course_id?: string;
  answers: Record<number, number | string>;
  flagged_questions?: Record<number, boolean>;
  time_left?: number;
  status: "in_progress" | "submitted";
  score?: number;
  correct_count?: number;
  total_questions?: number;
  duration_taken?: number;
  submitted_at?: string;
  created_at?: string;
  updated_at?: string;
}

export const quizAttemptService = {
  // Get all attempts for current student from MongoDB
  async getMyAttempts(courseId?: string): Promise<QuizAttemptApiData[]> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token) return [];
      const url = courseId
        ? `${API_URL}/student/quizzes/my-attempts?course_id=${encodeURIComponent(courseId)}`
        : `${API_URL}/student/quizzes/my-attempts`;
      const res = await fetch(url, { headers: getHeaders() });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch (e) {
      console.warn("Could not fetch quiz attempts from backend:", e);
      return [];
    }
  },

  // Get active in-progress draft from MongoDB
  async getDraft(quizId: string, courseId?: string): Promise<QuizAttemptApiData | null> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token || !quizId) return null;
      const url = courseId 
        ? `${API_URL}/student/quizzes/${quizId}/draft?course_id=${encodeURIComponent(courseId)}`
        : `${API_URL}/student/quizzes/${quizId}/draft`;
      const res = await fetch(url, {
        headers: getHeaders()
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch (e) {
      console.warn("Could not fetch draft from backend:", e);
      return null;
    }
  },

  // Save active in-progress draft to MongoDB
  async saveDraft(
    quizId: string,
    payload: {
      course_id?: string;
      answers: Record<number, number | string>;
      flagged_questions?: Record<number, boolean>;
      time_left: number;
      total_questions?: number;
    }
  ): Promise<QuizAttemptApiData | null> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token || !quizId) return null;
      const res = await fetch(`${API_URL}/student/quizzes/${quizId}/draft`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch (e) {
      console.warn("Could not save draft to backend:", e);
      return null;
    }
  },

  // Delete draft from MongoDB
  async deleteDraft(quizId: string, courseId?: string): Promise<void> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token || !quizId) return;
      const url = courseId 
        ? `${API_URL}/student/quizzes/${quizId}/draft?course_id=${encodeURIComponent(courseId)}`
        : `${API_URL}/student/quizzes/${quizId}/draft`;
      await fetch(url, {
        method: "DELETE",
        headers: getHeaders()
      });
    } catch (e) {
      console.warn("Could not delete draft from backend:", e);
    }
  },

  // Submit attempt to MongoDB
  async submitAttempt(
    quizId: string,
    payload: {
      course_id?: string;
      answers: Record<number, number | string>;
      score: number;
      correct_count: number;
      total_questions: number;
      duration_taken?: number;
    }
  ): Promise<QuizAttemptApiData | null> {
    try {
      const token = localStorage.getItem("studyhub_token");
      if (!token || !quizId) return null;
      const res = await fetch(`${API_URL}/student/quizzes/${quizId}/submit`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch (e) {
      console.warn("Could not submit quiz attempt to backend:", e);
      return null;
    }
  }
};

export interface QuizDraft {
  courseId: string;
  quizId: string;
  answers: Record<number, number | string>;
  flaggedQuestions: Record<number, boolean>;
  timeLeft: number;
  totalQuestions: number;
  answeredCount: number;
  lastSavedAt: string;
  quizTitle?: string;
}

const STORAGE_PREFIX = "studyhub_quiz_draft_";

// Helper to get current userId for isolation between accounts
const getCurrentUserId = (): string => {
  try {
    const raw = localStorage.getItem("studyhub_user");
    if (raw) {
      const user = JSON.parse(raw);
      return user._id || user.id || user.email || "anonymous";
    }
  } catch {
    // ignore
  }
  return "anonymous";
};

export const quizDraftService = {
  getStorageKey(courseId: string, quizId: string): string {
    const uid = getCurrentUserId();
    return `${STORAGE_PREFIX}${uid}_${courseId}_${quizId}`;
  },

  saveDraft(courseId: string, quizId: string, draft: Partial<QuizDraft>): void {
    if (!courseId || !quizId) return;
    try {
      const existing = this.getDraft(courseId, quizId) || ({} as Partial<QuizDraft>);
      const updated: QuizDraft = {
        courseId,
        quizId,
        answers: draft.answers !== undefined ? draft.answers : existing.answers || {},
        flaggedQuestions:
          draft.flaggedQuestions !== undefined
            ? draft.flaggedQuestions
            : existing.flaggedQuestions || {},
        timeLeft: draft.timeLeft !== undefined ? draft.timeLeft : existing.timeLeft || 1800,
        totalQuestions:
          draft.totalQuestions !== undefined
            ? draft.totalQuestions
            : existing.totalQuestions || 10,
        answeredCount:
          draft.answers !== undefined
            ? Object.keys(draft.answers).length
            : existing.answeredCount || 0,
        lastSavedAt: new Date().toISOString(),
        quizTitle: draft.quizTitle || existing.quizTitle || "Bài kiểm tra"
      };
      localStorage.setItem(this.getStorageKey(courseId, quizId), JSON.stringify(updated));

      // Sync to MongoDB in background
      quizAttemptService.saveDraft(quizId, {
        course_id: courseId !== "default" ? courseId : undefined,
        answers: updated.answers,
        flagged_questions: updated.flaggedQuestions,
        time_left: updated.timeLeft,
        total_questions: updated.totalQuestions
      });
    } catch (e) {
      console.warn("Failed to save quiz draft to localStorage:", e);
    }
  },

  getDraft(courseId: string, quizId: string): QuizDraft | null {
    if (!quizId) return null;
    try {
      if (courseId) {
        const raw = localStorage.getItem(this.getStorageKey(courseId, quizId));
        if (raw) return JSON.parse(raw) as QuizDraft;
      }
      const defaultRaw = localStorage.getItem(this.getStorageKey("default", quizId));
      if (defaultRaw) return JSON.parse(defaultRaw) as QuizDraft;

      return null;
    } catch (e) {
      console.warn("Failed to read quiz draft from localStorage:", e);
      return null;
    }
  },

  removeDraft(courseId: string, quizId: string): void {
    if (!quizId) return;
    try {
      if (courseId) {
        localStorage.removeItem(this.getStorageKey(courseId, quizId));
      }
      localStorage.removeItem(this.getStorageKey("default", quizId));
      
      // Delete draft in MongoDB
      quizAttemptService.deleteDraft(quizId, courseId);
    } catch (e) {
      console.warn("Failed to delete quiz draft from localStorage:", e);
    }
  },

  hasDraft(courseId: string, quizId: string): boolean {
    const draft = this.getDraft(courseId, quizId);
    return !!draft && draft.timeLeft > 0;
  }
};

export interface QuizCompletionRecord {
  courseId: string;
  quizId: string;
  score: number;
  highestScore: number;
  correctCount: number;
  totalQuestions: number;
  completedAt: string;
}

const COMPLETION_PREFIX = "studyhub_quiz_completed_";

export const quizCompletionService = {
  getStorageKey(courseId: string, quizId: string): string {
    const uid = getCurrentUserId();
    return `${COMPLETION_PREFIX}${uid}_${courseId}_${quizId}`;
  },

  saveResult(
    courseId: string,
    quizId: string,
    score: number,
    correctCount: number,
    totalQuestions: number,
    answers?: Record<number, number | string>,
    durationTaken?: number
  ): QuizCompletionRecord | null {
    if (!quizId) return null;
    const cid = courseId || "default";
    try {
      const existing = this.getResult(cid, quizId);
      const highestScore = existing ? Math.max(existing.highestScore || 0, score) : score;
      const record: QuizCompletionRecord = {
        courseId: cid,
        quizId,
        score,
        highestScore,
        correctCount,
        totalQuestions,
        completedAt: new Date().toISOString()
      };
      localStorage.setItem(this.getStorageKey(cid, quizId), JSON.stringify(record));

      // Sync attempt submission to MongoDB
      quizAttemptService.submitAttempt(quizId, {
        course_id: cid !== "default" ? cid : undefined,
        answers: answers || {},
        score,
        correct_count: correctCount,
        total_questions: totalQuestions,
        duration_taken: durationTaken || 0
      });

      return record;
    } catch (e) {
      console.warn("Failed to save quiz completion to localStorage:", e);
      return null;
    }
  },

  getResult(courseId: string, quizId: string): QuizCompletionRecord | null {
    if (!quizId) return null;
    try {
      if (courseId) {
        const raw = localStorage.getItem(this.getStorageKey(courseId, quizId));
        if (raw) return JSON.parse(raw) as QuizCompletionRecord;
      }
      const defaultRaw = localStorage.getItem(this.getStorageKey("default", quizId));
      if (defaultRaw) return JSON.parse(defaultRaw) as QuizCompletionRecord;

      return null;
    } catch (e) {
      console.warn("Failed to read quiz completion from localStorage:", e);
      return null;
    }
  },

  getHighestScore(courseId: string, quizId: string): number | null {
    const res = this.getResult(courseId, quizId);
    return res ? res.highestScore : null;
  },

  isCompleted(courseId: string, quizId: string): boolean {
    return !!this.getResult(courseId, quizId);
  }
};





