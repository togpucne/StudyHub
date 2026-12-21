/**
 * AI Career Advisor & Proposal Service for StudyHub
 */

import type {
  AIRoadmapProposal,
  AICourseProposal,
  AIConversationSummary,
  StructuredRoadmapData,
  AICard,
} from '@/types/aiAdvisor.types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getAuthHeaders = (): Record<string, string> => {
  const token =
    localStorage.getItem('studyhub_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export interface StreamChatOptions {
  message: string;
  conversationId?: string | null;
  history?: Array<{ role: string; content: string }>;
  onToken: (token: string) => void;
  onToolCall?: (toolCall: { name: string; args: any }) => void;
  onCards?: (cards: AICard[]) => void;
  onStructuredData?: (data: { type: 'roadmap' | 'draft_proposal'; data: StructuredRoadmapData }) => void;
  onDone?: (result: { conversationId: string; content: string; cards?: AICard[]; structuredData?: any }) => void;
  onError?: (err: Error) => void;
}

export const aiAdvisorService = {
  /**
   * Stream chat with AI Career Advisor (SSE)
   */
  streamChat: async (options: StreamChatOptions): Promise<void> => {
    const {
      message,
      conversationId,
      history = [],
      onToken,
      onToolCall,
      onStructuredData,
      onDone,
      onError,
    } = options;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 90000); // 90s client timeout for multi-turn AI reasoning

    try {
      console.log('[AI Frontend] Sending message request...');
      const response = await fetch(`${API_URL}/ai-advisor/chat/stream`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          message,
          conversationId,
          history,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        clearTimeout(timeoutId);
        const errorText = await response.text();
        throw new Error(errorText || `Lỗi HTTP: ${response.status}`);
      }

      if (!response.body) {
        clearTimeout(timeoutId);
        throw new Error('ReadableStream không được hỗ trợ bởi trình duyệt.');
      }

      console.log('[AI Frontend] Stream connected, reading response tokens...');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      let currentEvent = 'message';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          console.log('[AI Frontend] Stream reading completed.');
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (trimmed.startsWith('event: ')) {
            currentEvent = trimmed.slice(7).trim();
            continue;
          }

          if (trimmed.startsWith('data: ')) {
            const dataStr = trimmed.slice(6);
            try {
              const parsed = JSON.parse(dataStr);

              switch (currentEvent) {
                case 'token':
                  if (parsed.token) onToken(parsed.token);
                  break;
                case 'tool_call':
                  if (onToolCall) onToolCall(parsed);
                  break;
                case 'cards':
                  if (options.onCards && Array.isArray(parsed.cards)) options.onCards(parsed.cards);
                  break;
                case 'structured_data':
                  if (onStructuredData) onStructuredData(parsed);
                  break;
                case 'done':
                  clearTimeout(timeoutId);
                  if (onDone) onDone(parsed);
                  break;
                case 'error':
                  clearTimeout(timeoutId);
                  if (onError) onError(new Error(parsed.message || 'Lỗi xử lý AI'));
                  return;
                default:
                  if (parsed.token) onToken(parsed.token);
                  break;
              }
            } catch {
              // Ignore non-json chunks
            }
          }
        }
      }
      clearTimeout(timeoutId);
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isTimeout = err.name === 'AbortError' || err.message?.includes('aborted');
      const finalError = isTimeout
        ? new Error('Xin lỗi, AI đang phản hồi quá lâu. Vui lòng thử lại.')
        : err;

      console.error('[AI Frontend] Stream error:', finalError);
      if (onError) {
        onError(finalError);
      }
    }
  },

  /**
   * Get Student AI Conversations
   */
  getConversations: async (): Promise<AIConversationSummary[]> => {
    try {
      const res = await fetch(`${API_URL}/ai-advisor/conversations`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data || [];
      }
    } catch (e) {
      console.warn('Could not load AI conversations:', e);
    }
    return [];
  },

  /**
   * Get Conversation Detail
   */
  getConversationDetail: async (id: string) => {
    const res = await fetch(`${API_URL}/ai-advisor/conversations/${id}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Không thể tải chi tiết hội thoại');
    const json = await res.json();
    return json.data;
  },

  /**
   * Delete Conversation
   */
  deleteConversation: async (id: string): Promise<boolean> => {
    const res = await fetch(`${API_URL}/ai-advisor/conversations/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return res.ok;
  },

  // ─────────────────────────────────────────────────────────
  // ADMIN ROADMAP PROPOSALS
  // ─────────────────────────────────────────────────────────

  getAdminProposals: async (status?: string, search?: string): Promise<AIRoadmapProposal[]> => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.append('status', status);
    if (search) params.append('search', search);

    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Không thể tải danh sách đề xuất lộ trình');
    const json = await res.json();
    return json.data || [];
  },

  approveRoadmapProposal: async (id: string, payload: any): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals/${id}/approve`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || 'Lỗi khi duyệt lộ trình');
    }
    return res.json();
  },

  rejectRoadmapProposal: async (id: string): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals/${id}/reject`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Lỗi khi từ chối đề xuất');
    return res.json();
  },

  updateRoadmapProposal: async (id: string, payload: Partial<AIRoadmapProposal>): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Lỗi khi cập nhật đề xuất');
    return res.json();
  },

  deleteRoadmapProposals: async (ids: string[]): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals/batch-delete`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || 'Lỗi khi xóa các đề xuất lộ trình');
    }
    return res.json();
  },

  deleteRoadmapProposal: async (id: string): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/admin/proposals/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || 'Lỗi khi xóa đề xuất lộ trình');
    }
    return res.json();
  },

  // ─────────────────────────────────────────────────────────
  // TEACHER COURSE PROPOSALS
  // ─────────────────────────────────────────────────────────

  getTeacherCourseProposals: async (
    status?: string,
    category?: string,
    search?: string
  ): Promise<AICourseProposal[]> => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.append('status', status);
    if (category) params.append('category', category);
    if (search) params.append('search', search);

    const res = await fetch(`${API_URL}/ai-advisor/teacher/course-proposals?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Không thể tải danh sách đề xuất khóa học');
    const json = await res.json();
    return json.data || [];
  },

  acceptCourseProposal: async (id: string, createdCourseId?: string): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/teacher/course-proposals/${id}/accept`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ createdCourseId }),
    });
    if (!res.ok) throw new Error('Lỗi khi nhận tạo khóa học');
    return res.json();
  },

  rejectCourseProposal: async (id: string): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/teacher/course-proposals/${id}/reject`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Lỗi khi từ chối đề xuất');
    return res.json();
  },

  deleteCourseProposals: async (ids: string[]): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/teacher/course-proposals/batch-delete`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || 'Lỗi khi xóa các đề xuất khóa học');
    }
    return res.json();
  },

  deleteCourseProposal: async (id: string): Promise<any> => {
    const res = await fetch(`${API_URL}/ai-advisor/teacher/course-proposals/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || 'Lỗi khi xóa đề xuất khóa học');
    }
    return res.json();
  },
};

export default aiAdvisorService;
