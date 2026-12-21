const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

import { RubricCriterion } from "../quiz/quiz.service";

export interface QuestionBankData {
  _id?: string;
  subject_id?: string | { _id: string; name: string; code: string };
  field_id: string | { _id: string; name: string };
  course_id?: string | { _id: string; title: string };
  title: string;
  description: string;
  status: boolean;
  bank_type?: "multiple_choice" | "essay" | "project";
  questionCount?: number;
  questionTypes?: string[];
  created_by?: {
    _id: string;
    full_name: string;
    email: string;
  };
  created_at?: string;
  updated_at?: string;
}

export interface QuestionData {
  _id?: string;
  bank_id: string | { _id: string; title: string };
  question_type: "multiple_choice" | "fill_blank" | "essay" | "project";
  content: string;
  options: string[];
  correct_answer: string;
  explanation?: string;
  difficulty: "easy" | "medium" | "hard";
  status: boolean;
  max_score?: number;
  grading_guide?: string;
  rubric?: RubricCriterion[];
  project_description?: string;
  project_criteria?: string[];
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export const questionBankService = {
  // Question Bank CRUD
  async getQuestionBanks(): Promise<QuestionBankData[]> {
    const res = await fetch(`${API_URL}/teacher/question-banks`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch question banks");
    return data.data || [];
  },

  async getQuestionBankById(id: string): Promise<QuestionBankData> {
    const res = await fetch(`${API_URL}/teacher/question-banks/${id}`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch question bank");
    return data.data;
  },

  async createQuestionBank(payload: Partial<QuestionBankData>): Promise<QuestionBankData> {
    const res = await fetch(`${API_URL}/teacher/question-banks`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create question bank");
    return data.data;
  },

  async updateQuestionBank(id: string, payload: Partial<QuestionBankData>): Promise<QuestionBankData> {
    const res = await fetch(`${API_URL}/teacher/question-banks/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update question bank");
    return data.data;
  },

  async deleteQuestionBank(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_URL}/teacher/question-banks/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to delete question bank");
    return data;
  },

  // Questions CRUD
  async getQuestions(bankId?: string): Promise<QuestionData[]> {
    const url = bankId 
      ? `${API_URL}/teacher/questions?bank_id=${bankId}`
      : `${API_URL}/teacher/questions`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch questions");
    return data.data || [];
  },

  async createQuestion(payload: Partial<QuestionData>): Promise<QuestionData> {
    const res = await fetch(`${API_URL}/teacher/questions`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create question");
    return data.data;
  },

  async updateQuestion(id: string, payload: Partial<QuestionData>): Promise<QuestionData> {
    const res = await fetch(`${API_URL}/teacher/questions/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update question");
    return data.data;
  },

  async deleteQuestion(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_URL}/teacher/questions/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to delete question");
    return data;
  },

  async importFile(
    bankId: string,
    file: File
  ): Promise<{ added: number; skipped: number; message: string }> {
    const token = localStorage.getItem("studyhub_token");
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_URL}/teacher/question-banks/${bankId}/import-file`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to import file");
    return data;
  }
};

