import { apiClient } from "@/services/apiClient";
import { MonthlyExamData } from "./monthlyExam.service";

export interface EventFieldItem {
  _id?: string;
  fieldId?: string;
  name: string;
  slug?: string;
  description?: string;
  totalExams?: number;
  submittedExams?: number;
  approvedExams?: number;
  status?: string;
}

export interface ExamEventData {
  _id?: string;
  id?: string;
  name: string;
  type: "Tháng" | "Quý" | "Năm";
  month?: string;
  period: string;
  fields?: EventFieldItem[];
  field?: string;
  duration?: number;
  teacherDeadline: string;
  studentStart: string;
  studentEnd: string;
  note?: string;
  rewardCoinTop1?: number;
  rewardsDistributed?: boolean;
  rewardsDistributedAt?: string;
  status?: string;
  rawStatus?: string;
  totalExams?: number;
  submittedExams?: number;
  approvedExams?: number;
  exams?: MonthlyExamData[];
  createdAt?: string;
  deleted_at?: string | null;
  attemptCount?: number;
  canEditAll?: boolean;
  canExtend?: boolean;
  canDelete?: boolean;
  canCancel?: boolean;
}

export interface CreateExamEventResult {
  event?: ExamEventData;
  exams?: any[];
  data?: ExamEventData;
  success: boolean;
  message?: string;
  errors?: string[];
}

export const examEventService = {
  async getExamEvents(params?: { type?: string; month?: string; status?: string; search?: string }): Promise<ExamEventData[]> {
    try {
      const query = new URLSearchParams();
      if (params?.type) query.append("type", params.type);
      if (params?.month) query.append("month", params.month);
      if (params?.status) query.append("status", params.status);
      if (params?.search) query.append("search", params.search);

      const res = await apiClient<{ success: boolean; data: ExamEventData[] }>(`/exam-events?${query.toString()}`);
      return res.data || [];
    } catch {
      return [];
    }
  },

  async getExamEventById(id: string): Promise<ExamEventData | null> {
    try {
      const res = await apiClient<{ success: boolean; data: ExamEventData }>(`/exam-events/${id}`);
      return res.data || null;
    } catch {
      return null;
    }
  },

  async createExamEvent(payload: Partial<ExamEventData>): Promise<CreateExamEventResult> {
    const res = await apiClient<CreateExamEventResult>("/exam-events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res;
  },

  async updateExamEvent(id: string, payload: Partial<ExamEventData>): Promise<{ success: boolean; data?: ExamEventData; message?: string; errors?: string[] }> {
    const res = await apiClient<{ success: boolean; data?: ExamEventData; message?: string; errors?: string[] }>(`/exam-events/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return res;
  },

  async cancelExamEvent(id: string): Promise<{ success: boolean; data?: ExamEventData; message?: string }> {
    const res = await apiClient<{ success: boolean; data?: ExamEventData; message?: string }>(`/exam-events/${id}/cancel`, {
      method: "POST",
    });
    return res;
  },

  async addFieldsToEvent(id: string, fields: Array<{ name: string; fieldId?: string; description?: string }>): Promise<ExamEventData | null> {
    try {
      const res = await apiClient<{ success: boolean; data: ExamEventData }>(`/exam-events/${id}/fields`, {
        method: "POST",
        body: JSON.stringify({ fields }),
      });
      return res.data || null;
    } catch {
      return null;
    }
  },

  async getLeaderboardRankings(params?: { field?: string; fieldId?: string; eventId?: string }): Promise<{
    hasApprovedExam: boolean;
    exam: any;
    event?: any;
    count: number;
    rows: any[];
    myRank: number | null;
    hasSubmitted: boolean;
    myAttempt: any;
  }> {
    try {
      const query = new URLSearchParams();
      if (params?.field) query.append("field", params.field);
      if (params?.fieldId) query.append("fieldId", params.fieldId);
      if (params?.eventId) query.append("eventId", params.eventId);

      const res = await apiClient<{ success: boolean; data: any }>(`/exam-events/leaderboard?${query.toString()}`);
      return res.data || {
        hasApprovedExam: false,
        exam: null,
        count: 0,
        rows: [],
        myRank: null,
        hasSubmitted: false,
        myAttempt: null,
      };
    } catch {
      return {
        hasApprovedExam: false,
        exam: null,
        count: 0,
        rows: [],
        myRank: null,
        hasSubmitted: false,
        myAttempt: null,
      };
    }
  },

  async getStudentChallengeExam(examId: string): Promise<{
    success: boolean;
    alreadySubmitted?: boolean;
    data?: any;
    attempt?: any;
    message?: string;
  }> {
    const res = await apiClient<{
      success: boolean;
      alreadySubmitted?: boolean;
      data?: any;
      attempt?: any;
      message?: string;
    }>(`/exam-events/challenge/${examId}`);
    return res;
  },

  async submitStudentChallengeAttempt(
    examId: string,
    payload: { answers: any; duration_taken: number }
  ): Promise<{ success: boolean; data?: any; message?: string }> {
    const res = await apiClient<{ success: boolean; data?: any; message?: string }>(
      `/exam-events/challenge/${examId}/submit`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    return res;
  },

  async deleteExamEvent(id: string): Promise<{ success: boolean; message?: string }> {
    const res = await apiClient<{ success: boolean; message: string }>(`/exam-events/${id}`, {
      method: "DELETE",
    });
    return { success: res.success, message: res.message };
  },
};

