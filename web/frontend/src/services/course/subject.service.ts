import { getAccessToken } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = getAccessToken() || localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export interface SubjectData {
  _id?: string;
  name: string;
  code: string;
  description: string;
  thumbnail?: string;
  status: boolean;
  questionBankCount?: number;
  courseCount?: number;
  created_by?: {
    _id: string;
    full_name: string;
    email: string;
  };
  created_at?: string;
  updated_at?: string;
}

export const subjectService = {
  async getSubjects(): Promise<SubjectData[]> {
    const res = await fetch(`${API_URL}/teacher/subjects`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch subjects");
    return data.data || [];
  },

  async getSubjectById(id: string): Promise<SubjectData> {
    const res = await fetch(`${API_URL}/teacher/subjects/${id}`, {
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch subject");
    return data.data;
  },

  async createSubject(payload: Partial<SubjectData>): Promise<SubjectData> {
    const res = await fetch(`${API_URL}/teacher/subjects`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create subject");
    return data.data;
  },

  async updateSubject(id: string, payload: Partial<SubjectData>): Promise<SubjectData> {
    const res = await fetch(`${API_URL}/teacher/subjects/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update subject");
    return data.data;
  },

  async deleteSubject(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_URL}/teacher/subjects/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to delete subject");
    return data;
  }
};
