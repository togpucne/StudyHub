import { apiClient } from "@/services/apiClient";
import { RubricCriterion } from "@/services/quiz/quiz.service";

export interface QuestionItem {
  n: number;
  d: "easy" | "medium" | "hard";
  t: "single" | "multi" | "tf" | "essay";
  topic: string;
  q: string;
  o: string[];
  a: number[];
  ex?: string;
  grading_guide?: string;
  rubric?: RubricCriterion[];
  max_score?: number;
  answerText?: string;
}

export interface MatrixConfig {
  total: number;
  easy: number;
  medium: number;
  hard: number;
  single: number;
  multi: number;
  tf: number;
  essay: number;
}

export interface HistoryItem {
  t: string;
  who: string;
  ev: string;
  tone?: "blue" | "green" | "amber" | "red" | "gray";
}

export interface MonthlyExamData {
  _id?: string;
  id?: string;
  eventId?: string;
  fieldId?: string;
  teacher?: string;
  teacherName: string;
  field: string;
  course: string;
  courseId?: string;
  month: string;
  deadline: string;
  duration: number;
  passScore: number;
  examType?: "trắc nghiệm" | "tự luận" | "project";
  note?: string;
  matrix: MatrixConfig;
  status: "assigned" | "drafting" | "pending" | "revise" | "approved" | "rejected" | "overdue";
  submittedAt?: string;
  reviseNote?: string;
  questions: QuestionItem[];
  flags?: Record<number, boolean>;
  comments?: Record<number, Array<{ text: string; author: string; createdAt: string }>>;
  history: HistoryItem[];
}

export const monthlyExamService = {
  async getMonthlyExams(params?: { eventId?: string; fieldId?: string; month?: string; field?: string; status?: string; search?: string }): Promise<MonthlyExamData[]> {
    try {
      const query = new URLSearchParams();
      if (params?.eventId) query.append("eventId", params.eventId);
      if (params?.fieldId) query.append("fieldId", params.fieldId);
      if (params?.month) query.append("month", params.month);
      if (params?.field) query.append("field", params.field);
      if (params?.status) query.append("status", params.status);
      if (params?.search) query.append("search", params.search);

      const res = await apiClient<{ success: boolean; data: MonthlyExamData[] }>(`/monthly-exams?${query.toString()}`);
      return res.data || [];
    } catch {
      return [];
    }
  },

  async createMonthlyExam(payload: Partial<MonthlyExamData>): Promise<MonthlyExamData> {
    const res = await apiClient<{ success: boolean; data: MonthlyExamData }>("/monthly-exams", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updateMonthlyExam(id: string, payload: Partial<MonthlyExamData>): Promise<MonthlyExamData> {
    const res = await apiClient<{ success: boolean; data: MonthlyExamData }>(`/monthly-exams/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async submitMonthlyExam(id: string, questions: QuestionItem[]): Promise<MonthlyExamData> {
    const res = await apiClient<{ success: boolean; data: MonthlyExamData }>(`/monthly-exams/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ questions }),
    });
    return res.data;
  },

  async reviewMonthlyExam(id: string, action: "approve" | "revise" | "reject", reviseNote?: string, flags?: any, comments?: any): Promise<MonthlyExamData> {
    const res = await apiClient<{ success: boolean; data: MonthlyExamData }>(`/monthly-exams/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ action, reviseNote, flags, comments }),
    });
    return res.data;
  },

  async deleteMonthlyExam(id: string): Promise<boolean> {
    const res = await apiClient<{ success: boolean; message: string }>(`/monthly-exams/${id}`, {
      method: "DELETE",
    });
    return res.success;
  }
};
