import { io, Socket } from "socket.io-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (API_URL.startsWith("http")
    ? API_URL.replace(/\/api\/?$/, "")
    : typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:5000");

export interface ChatCourseOption {
  id: string;
  name: string;
  code?: string;
}

export interface MessageReaction {
  userId: string;
  emoji: string;
}

export interface PinnedMessage {
  id: string;
  text: string;
  type?: "text" | "image" | "video" | "file";
  attachments?: any[];
  senderName?: string;
  createdAt?: string;
}

export interface ChatConversation {
  id: string;
  studentId: string;
  student: string;
  avatar?: string;
  courseId: string;
  courseName: string;
  progress: number;
  lastMessage: string;
  time: string;
  unread: number;
  mine: boolean;
  online: boolean;
  is_online?: boolean;
  last_active_at?: string | null;
  pinnedMessages?: PinnedMessage[];
}

export interface ChatMessageItem {
  id: string;
  conversationId?: string;
  from: "student" | "teacher" | "admin";
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  type?: "text" | "image" | "video" | "file";
  text: string;
  attachments?: any[];
  reactions?: MessageReaction[];
  replyTo?: {
    id: string;
    text: string;
    type?: string;
    senderName?: string;
  } | null;
  time: string;
  isRead?: boolean;
  isRecalled?: boolean;
  deletedFor?: string[];
  createdAt?: string;
}

export interface MediaAggregateResult {
  pinnedMessages: PinnedMessage[];
  media: Array<{ id: string; url: string; name: string; type: "image" | "video"; senderName: string; createdAt: string }>;
  files: Array<{ id: string; url: string; name: string; type: string; senderName: string; createdAt: string }>;
  links: Array<{ id: string; url: string; senderName: string; createdAt: string }>;
}

import { getAccessToken } from "../apiClient";

const getAuthToken = (): string | null => {
  return getAccessToken() || localStorage.getItem("studyhub_token");
};

const getHeaders = (): HeadersInit => {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

let socketInstance: Socket | null = null;

export const initChatSocket = (userId: string): Socket => {
  const token = getAuthToken();
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      auth: { token },
      query: { userId, token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  } else if (!socketInstance.connected) {
    socketInstance.connect();
  }
  return socketInstance;
};

export const disconnectChatSocket = (): void => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};

export const chatService = {
  /**
   * Join a room for a specific conversation
   */
  joinConversation(conversationId: string): void {
    if (socketInstance && conversationId) {
      socketInstance.emit("join_conversation", conversationId);
    }
  },

  /**
   * Leave a conversation room
   */
  leaveConversation(conversationId: string): void {
    if (socketInstance && conversationId) {
      socketInstance.emit("leave_conversation", conversationId);
    }
  },

  /**
   * Emit typing indicator status
   */
  emitTyping(conversationId: string, isTyping: boolean): void {
    if (socketInstance && conversationId) {
      socketInstance.emit("typing", { conversationId, isTyping });
    }
  },

  /**
   * Emit message read status
   */
  emitMessageRead(conversationId: string): void {
    if (socketInstance && conversationId) {
      socketInstance.emit("message_read", { conversationId });
    }
  },

  /**
   * Get courses taught by the teacher
   */
  async getTeacherCourses(): Promise<ChatCourseOption[]> {
    try {
      const res = await fetch(`${API_URL}/chat/courses`, {
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Không thể lấy danh sách khóa học");
      return json.data || [];
    } catch (err) {
      console.error("getTeacherCourses error:", err);
      return [];
    }
  },

  /**
   * Get conversations for logged in teacher
   */
  async getConversations(
    courseFilter: string = "all",
    unreadOnly: boolean = false,
    query: string = ""
  ): Promise<ChatConversation[]> {
    try {
      const params = new URLSearchParams();
      if (courseFilter && courseFilter !== "all") params.append("courseId", courseFilter);
      if (unreadOnly) params.append("unread", "true");
      if (query.trim()) params.append("query", query.trim());

      const res = await fetch(`${API_URL}/chat/conversations?${params.toString()}`, {
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Không thể lấy danh sách cuộc trò chuyện");
      return json.data || [];
    } catch (err) {
      console.error("getConversations error:", err);
      return [];
    }
  },

  /**
   * Get message history for an active conversation (with optional pagination)
   */
  async getMessages(
    conversationId: string,
    page?: number,
    limit?: number
  ): Promise<{ data: ChatMessageItem[]; pagination?: any }> {
    try {
      const params = new URLSearchParams();
      if (page) params.append("page", page.toString());
      if (limit) params.append("limit", limit.toString());

      const url = `${API_URL}/chat/conversations/${conversationId}/messages${
        params.toString() ? `?${params.toString()}` : ""
      }`;

      const res = await fetch(url, {
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Không thể lấy lịch sử tin nhắn");
      
      return {
        data: json.data || [],
        pagination: json.pagination || null,
      };
    } catch (err) {
      console.error("getMessages error:", err);
      return { data: [] };
    }
  },

  /**
   * Send a message to an active conversation (supports replyToMessageId)
   */
  async sendMessage(
    conversationId: string,
    text: string,
    attachments?: any[],
    replyToMessageId?: string
  ): Promise<ChatMessageItem | null> {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/send`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ conversationId, text, attachments, replyToMessageId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Gửi tin nhắn thất bại");
      return json.data;
    } catch (err) {
      console.error("sendMessage error:", err);
      return null;
    }
  },

  /**
   * React to a message with emoji
   */
  async reactMessage(messageId: string, emoji: string): Promise<{ messageId: string; reactions: MessageReaction[] } | null> {
    try {
      const res = await fetch(`${API_URL}/chat/messages/${messageId}/react`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ emoji }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Thả cảm xúc thất bại");
      return json.data;
    } catch (err) {
      console.error("reactMessage error:", err);
      return null;
    }
  },

  /**
   * Pin a message in conversation
   */
  async pinMessage(conversationId: string, messageId: string): Promise<PinnedMessage[] | null> {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${conversationId}/pin`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ messageId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Ghim tin nhắn thất bại");
      return json.data;
    } catch (err: any) {
      console.error("pinMessage error:", err);
      throw err;
    }
  },

  /**
   * Unpin a message in conversation
   */
  async unpinMessage(conversationId: string, messageId: string): Promise<PinnedMessage[] | null> {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${conversationId}/pin/${messageId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Bỏ ghim tin nhắn thất bại");
      return json.data;
    } catch (err: any) {
      console.error("unpinMessage error:", err);
      throw err;
    }
  },

  /**
   * Get Media, Files, Links and Pinned Messages for Conversation Info panel
   */
  async getConversationMedia(conversationId: string): Promise<MediaAggregateResult | null> {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${conversationId}/media`, {
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Lấy thông tin hội thoại thất bại");
      return json.data;
    } catch (err) {
      console.error("getConversationMedia error:", err);
      return null;
    }
  },

  /**
   * Open or create conversation with a teacher/student after checking enrollment
   */
  async openConversation(partnerId: string): Promise<{ conversationId?: string; message?: string } | null> {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/open`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ partnerId, teacherId: partnerId }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Không thể khởi tạo cuộc trò chuyện");
      }
      return json.data || {};
    } catch (err: any) {
      console.error("openConversation error:", err);
      throw err;
    }
  },
  /**
   * Recall a message sent by logged-in user (both sides)
   */
  async recallMessage(messageId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_URL}/chat/messages/${messageId}/recall`, {
        method: "PATCH",
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Thu hồi tin nhắn thất bại");
      return true;
    } catch (err: any) {
      console.error("recallMessage error:", err);
      throw err;
    }
  },

  /**
   * Delete a message for current user only
   */
  async deleteMessageForMe(messageId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_URL}/chat/messages/${messageId}/delete-for-me`, {
        method: "PATCH",
        headers: getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Xóa tin nhắn thất bại");
      return true;
    } catch (err: any) {
      console.error("deleteMessageForMe error:", err);
      throw err;
    }
  },
};


