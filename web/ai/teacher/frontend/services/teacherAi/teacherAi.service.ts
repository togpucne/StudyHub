import { apiClient } from "@/services/apiClient";

export interface TeacherAiDocument {
  _id: string;
  name: string;
  mime: string;
  size: number;
  hash: string;
  charCount?: number;
  createdAt: string;
}

export interface TeacherAiMessage {
  _id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
}

export interface TeacherAiConversation {
  _id: string;
  teacher: string;
  title: string;
  documents: TeacherAiDocument[];
  messages: TeacherAiMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SendMessageResponse {
  success: boolean;
  data: {
    userMessage: TeacherAiMessage;
    aiMessage: TeacherAiMessage;
    remainingDailyMessages: number;
  };
}

export const teacherAiService = {
  /**
   * Get all conversations for current teacher
   */
  async getConversations(): Promise<TeacherAiConversation[]> {
    const res = await apiClient<{ success: boolean; data: TeacherAiConversation[] }>(
      "/teacher/ai/conversations"
    );
    return res.data || [];
  },

  /**
   * Get specific conversation by ID
   */
  async getConversation(id: string): Promise<TeacherAiConversation> {
    const res = await apiClient<{ success: boolean; data: TeacherAiConversation }>(
      `/teacher/ai/conversations/${id}`
    );
    return res.data;
  },

  /**
   * Create a new conversation
   */
  async createConversation(title?: string): Promise<TeacherAiConversation> {
    const res = await apiClient<{ success: boolean; data: TeacherAiConversation }>(
      "/teacher/ai/conversations",
      {
        method: "POST",
        body: JSON.stringify({ title }),
      }
    );
    return res.data;
  },

  /**
   * Delete a conversation by ID
   */
  async deleteConversation(
    id: string
  ): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(
      `/teacher/ai/conversations/${id}`,
      {
        method: "DELETE",
      }
    );
  },

  /**
   * Upload document to a conversation (PDF, DOCX, XLSX - Max 10MB)
   */
  async uploadDocument(
    conversationId: string,
    file: File
  ): Promise<{ success: boolean; message: string; data: TeacherAiDocument }> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiClient<{
      success: boolean;
      message: string;
      data: TeacherAiDocument;
    }>(`/teacher/ai/conversations/${conversationId}/documents`, {
      method: "POST",
      body: formData,
    });
    return res;
  },

  /**
   * Delete a document from a conversation
   */
  async deleteDocument(
    conversationId: string,
    documentId: string
  ): Promise<{ success: boolean; message: string; data?: { removedDocId: string } }> {
    const res = await apiClient<{
      success: boolean;
      message: string;
      data?: { removedDocId: string };
    }>(`/teacher/ai/conversations/${conversationId}/documents/${documentId}`, {
      method: "DELETE",
    });
    return res;
  },

  /**
   * Send a question to AI in this conversation
   */
  async sendMessage(
    conversationId: string,
    content: string
  ): Promise<SendMessageResponse> {
    const res = await apiClient<SendMessageResponse>(
      `/teacher/ai/conversations/${conversationId}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      }
    );
    return res;
  },
};

export default teacherAiService;
