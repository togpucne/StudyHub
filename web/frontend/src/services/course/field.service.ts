import { apiClient } from "@/services/apiClient";

export interface FieldData {
  _id?: string;
  name: string;
  description?: string;
  slug?: string;
  icon?: string;
  isActive?: boolean;
  courseCount?: number;
  created_at?: string;
  updated_at?: string;
}

export const fieldService = {
  async getFields(): Promise<FieldData[]> {
    const data = await apiClient<{ data: FieldData[] }>("/student/fields");
    return data.data || [];
  }
};
