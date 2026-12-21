import { useState, useEffect, useMemo, useRef } from "react";
import {
  Search,
  ChevronDown,
  Paperclip,
  MessageSquare,
  Loader2,
  RefreshCw,
  Smile,
  X,
  FileText,
  Download,
  Image as ImageIcon,
  Pin,
  Reply,
  Info,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  chatService,
  initChatSocket,
  ChatConversation,
  ChatMessageItem,
  ChatCourseOption,
  PinnedMessage,
  MessageReaction,
} from "@/services/chat/chat.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";
import { toast } from "sonner";
import { formatOnlineStatus, renderTextWithLinks } from "@/lib/utils";
import ChatLightboxModal, { LightboxMediaItem } from "@/components/chat/ChatLightboxModal";
import ConversationInfoPanel from "@/components/chat/ConversationInfoPanel";

const QUICK_EMOJIS = [
  "😀", "😂", "😍", "👍", "🔥", "🎉", "🚀", "📚",
  "💡", "👏", "🙏", "❤️", "💯", "🎓", "💻", "✨",
  "😊", "🥳", "🙌", "🎯", "✍️", "🏆", "🌟", "✅"
];

const QUICK_REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];

// Global in-memory cache for instant tab switching
let teacherChatCoursesCache: ChatCourseOption[] | null = null;
let teacherConversationsCache: ChatConversation[] | null = null;
let teacherActiveIdCache: string | null = null;
let teacherMessagesCache: Record<string, ChatMessageItem[]> = {};

export default function TeacherChatPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<ChatCourseOption[]>(() => teacherChatCoursesCache || []);
  const [conversations, setConversations] = useState<ChatConversation[]>(() => teacherConversationsCache || []);
  const [activeId, setActiveId] = useState<string | null>(() => teacherActiveIdCache || (teacherConversationsCache && teacherConversationsCache[0] ? teacherConversationsCache[0].id : null));
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => (teacherActiveIdCache && teacherMessagesCache[teacherActiveIdCache]) ? teacherMessagesCache[teacherActiveIdCache] : []);

  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [tab, setTab] = useState<"all" | "unread">("all");

  const [inputText, setInputText] = useState<string>("");
  const [attachments, setAttachments] = useState<Array<{ url: string; name: string; type: string }>>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [uploadingFile, setUploadingFile] = useState<boolean>(false);

  const [loadingConversations, setLoadingConversations] = useState<boolean>(() => teacherConversationsCache === null);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);

  const [isPartnerTyping, setIsPartnerTyping] = useState<boolean>(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // New Features States
  const [replyToMsg, setReplyToMsg] = useState<ChatMessageItem | null>(null);
  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessage[]>([]);
  const [showInfoPanel, setShowInfoPanel] = useState<boolean>(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<string | null>(null);

  // Lightbox Modal State
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [lightboxItems, setLightboxItems] = useState<LightboxMediaItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageItemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isInitialMountedRef = useRef<boolean>(false);

  // 1. Fetch courses & initial conversations in parallel
  const loadInitialData = async () => {
    const isSilent = teacherConversationsCache !== null;
    if (!isSilent) setLoadingConversations(true);
    try {
      const [courseList, convList] = await Promise.all([
        chatService.getTeacherCourses(),
        chatService.getConversations(courseFilter, tab === "unread", query),
      ]);
      teacherChatCoursesCache = courseList;
      setCourses(courseList);

      teacherConversationsCache = convList;
      setConversations(convList);

      if (convList.length > 0 && !activeId) {
        const nextId = teacherActiveIdCache || convList[0].id;
        setActiveId(nextId);
        teacherActiveIdCache = nextId;
      }
      isInitialMountedRef.current = true;
    } catch (error) {
      console.error("Lỗi khi tải dữ liệu chat:", error);
      toast.error("Không thể kết nối đến máy chủ nhắn tin");
    } finally {
      setLoadingConversations(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // 2. Refresh conversation list on filter changes
  useEffect(() => {
    if (!isInitialMountedRef.current) return;
    const fetchFiltered = async () => {
      const convList = await chatService.getConversations(courseFilter, tab === "unread", query);
      teacherConversationsCache = convList;
      setConversations(convList);
      if (convList.length > 0) {
        if (!convList.some((c) => c.id === activeId)) {
          const nextId = convList[0].id;
          setActiveId(nextId);
          teacherActiveIdCache = nextId;
        }
      } else {
        setActiveId(null);
        teacherActiveIdCache = null;
      }
    };
    fetchFiltered();
  }, [courseFilter, tab, query]);

  // 3. Fetch messages when active conversation changes
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      setPinnedMessages([]);
      setIsPartnerTyping(false);
      setReplyToMsg(null);
      return;
    }
    teacherActiveIdCache = activeId;
    setIsPartnerTyping(false);
    setReplyToMsg(null);

    const activeConv = conversations.find((c) => c.id === activeId);
    if (activeConv && activeConv.pinnedMessages) {
      setPinnedMessages(activeConv.pinnedMessages);
    }

    const fetchMsg = async () => {
      const cached = teacherMessagesCache[activeId];
      if (cached) {
        setMessages(cached);
        setLoadingMessages(false);
      } else {
        setLoadingMessages(true);
      }
      try {
        const res = await chatService.getMessages(activeId);
        const msgList = res.data || [];
        teacherMessagesCache[activeId] = msgList;
        setMessages(msgList);
        chatService.emitMessageRead(activeId);

        const mediaRes = await chatService.getConversationMedia(activeId);
        if (mediaRes && mediaRes.pinnedMessages) {
          setPinnedMessages(mediaRes.pinnedMessages);
        }
      } catch (err) {
        console.error("Lỗi tải tin nhắn:", err);
      } finally {
        setLoadingMessages(false);
      }

      setConversations((prev) => {
        const updated = prev.map((c) => (c.id === activeId ? { ...c, unread: 0 } : c));
        teacherConversationsCache = updated;
        return updated;
      });
      window.dispatchEvent(new CustomEvent("chat_unread_updated"));
    };
    fetchMsg();
  }, [activeId]);

  // 4. Socket.IO Real-time updates
  useEffect(() => {
    const userId = user?.id || user?._id;
    if (!userId) return;
    const socket = initChatSocket(userId);

    if (activeId) {
      chatService.joinConversation(activeId);
    }

    const handleConnect = () => {
      if (activeId) {
        chatService.joinConversation(activeId);
        chatService.getMessages(activeId).then((res) => {
          if (res.data) setMessages(res.data);
        });
      }
      chatService.getConversations(courseFilter, tab === "unread", query).then((list) => {
        setConversations(list);
      });
    };

    const handleNewMessage = (newMsg: ChatMessageItem) => {
      const msgConvId = newMsg.conversationId || activeId;

      if (msgConvId === activeId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          const updated = [...prev, newMsg];
          if (activeId) teacherMessagesCache[activeId] = updated;
          return updated;
        });
        if (activeId) chatService.emitMessageRead(activeId);

        // Scroll container to bottom smoothly
        setTimeout(() => {
          if (messagesContainerRef.current) {
            messagesContainerRef.current.scrollTo({
              top: messagesContainerRef.current.scrollHeight,
              behavior: "smooth",
            });
          }
        }, 50);
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === msgConvId) {
            const isCurrentActive = c.id === activeId;
            return {
              ...c,
              lastMessage: newMsg.text || (newMsg.type === "image" ? "[Hình ảnh]" : newMsg.type === "video" ? "[Video]" : "[Tệp đính kèm]"),
              time: newMsg.time,
              unread: isCurrentActive ? 0 : c.unread + 1,
              mine: newMsg.from === "teacher" || newMsg.senderId === userId,
            };
          }
          return c;
        })
      );
      window.dispatchEvent(new CustomEvent("chat_unread_updated"));
    };

    const handleMessageReacted = (data: { messageId: string; conversationId: string; reactions: MessageReaction[] }) => {
      if (data.conversationId === activeId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === data.messageId ? { ...m, reactions: data.reactions } : m))
        );
      }
    };

    const handleMessagePinned = (data: { conversationId: string; pinnedMessages: PinnedMessage[] }) => {
      if (data.conversationId === activeId) {
        setPinnedMessages(data.pinnedMessages || []);
      }
    };

    const handleMessageUnpinned = (data: { conversationId: string; pinnedMessages: PinnedMessage[] }) => {
      if (data.conversationId === activeId) {
        setPinnedMessages(data.pinnedMessages || []);
      }
    };

    const handleConversationUpdated = (data: { conversationId: string; lastMessage?: string; time?: string; unread?: number }) => {
      if (data && data.conversationId) {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === data.conversationId) {
              const isCurrentActive = c.id === activeId;
              return {
                ...c,
                ...(data.lastMessage !== undefined ? { lastMessage: data.lastMessage } : {}),
                ...(data.time !== undefined ? { time: data.time } : {}),
                unread: isCurrentActive ? 0 : (data.unread !== undefined ? data.unread : c.unread),
              };
            }
            return c;
          })
        );
      }
    };

    const handleUserTyping = ({ conversationId, userId: typingUserId, isTyping }: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (conversationId === activeId && typingUserId !== userId) {
        setIsPartnerTyping(Boolean(isTyping));
      }
    };

    const handleUserStatus = ({ userId: uId, online }: { userId: string; online: boolean }) => {
      setConversations((prev) =>
        prev.map((c) => (c.studentId === uId ? { ...c, online, is_online: online } : c))
      );
    };

    const handleMessageRecalled = (data: { messageId: string; conversationId: string; isRecalled: boolean; text: string; pinnedMessages?: PinnedMessage[] }) => {
      if (data.conversationId === activeId) {
        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.id === data.messageId
              ? {
                  ...m,
                  isRecalled: true,
                  text: "Tin nhắn đã được thu hồi",
                  attachments: [],
                  type: "text" as const,
                  reactions: [],
                }
              : m
          );
          if (activeId) teacherMessagesCache[activeId] = updated;
          return updated;
        });
        if (data.pinnedMessages) {
          setPinnedMessages(data.pinnedMessages);
        }
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === data.conversationId
            ? {
                ...c,
                lastMessage: "Tin nhắn đã được thu hồi",
              }
            : c
        )
      );
    };

    socket.on("connect", handleConnect);
    socket.on("new_message", handleNewMessage);
    socket.on("message_reacted", handleMessageReacted);
    socket.on("message_pinned", handleMessagePinned);
    socket.on("message_unpinned", handleMessageUnpinned);
    socket.on("message_recalled", handleMessageRecalled);
    socket.on("conversation_updated", handleConversationUpdated);
    socket.on("user_typing", handleUserTyping);
    socket.on("user_status", handleUserStatus);

    return () => {
      if (activeId) {
        chatService.leaveConversation(activeId);
      }
      socket.off("connect", handleConnect);
      socket.off("new_message", handleNewMessage);
      socket.off("message_reacted", handleMessageReacted);
      socket.off("message_pinned", handleMessagePinned);
      socket.off("message_unpinned", handleMessageUnpinned);
      socket.off("message_recalled", handleMessageRecalled);
      socket.off("conversation_updated", handleConversationUpdated);
      socket.off("user_typing", handleUserTyping);
      socket.off("user_status", handleUserStatus);
    };
  }, [user, activeId, courseFilter, tab, query]);

  // Controlled container scroll to bottom on initial message load
  useEffect(() => {
    if (!loadingMessages && messages.length > 0) {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
      }
    }
  }, [loadingMessages, activeId]);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeId) || null;
  }, [conversations, activeId]);

  // Handle jump scroll to target message strictly inside container
  const scrollToMessage = (msgId: string) => {
    const element = messageItemRefs.current[msgId];
    const container = messagesContainerRef.current;
    if (element && container) {
      const elementRect = element.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const offset = elementRect.top - containerRect.top + container.scrollTop;
      container.scrollTo({
        top: offset - 40,
        behavior: "smooth",
      });
      setHighlightedMessageId(msgId);
      setTimeout(() => setHighlightedMessageId(null), 2500);
    } else {
      toast.info("Tin nhắn không nằm trong góc nhìn hiện tại");
    }
  };

  // Quick Reaction handler
  const handleReact = async (msgId: string, emoji: string) => {
    setActiveReactionPickerMsgId(null);
    try {
      const result = await chatService.reactMessage(msgId, emoji);
      if (result) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, reactions: result.reactions } : m))
        );
      }
    } catch (err) {
      console.error("React error:", err);
    }
  };

  // Pin message handler
  const handlePin = async (msgId: string) => {
    if (!activeId) return;
    try {
      const pinned = await chatService.pinMessage(activeId, msgId);
      if (pinned) {
        setPinnedMessages(pinned);
        toast.success("Đã ghim tin nhắn thành công!");
      }
    } catch (err: any) {
      toast.error(err.message || "Ghim tin nhắn thất bại");
    }
  };

  // Unpin message handler
  const handleUnpin = async (msgId: string) => {
    if (!activeId) return;
    try {
      const pinned = await chatService.unpinMessage(activeId, msgId);
      if (pinned) {
        setPinnedMessages(pinned);
        toast.success("Đã bỏ ghim tin nhắn");
      }
    } catch (err: any) {
      toast.error(err.message || "Bỏ ghim thất bại");
    }
  };

  // Confirm Recall Modal State
  const [confirmRecallMsgId, setConfirmRecallMsgId] = useState<string | null>(null);

  // Recall message handler (both sides)
  const handleRecall = async (msgId: string) => {
    setConfirmRecallMsgId(null);
    try {
      await chatService.recallMessage(msgId);
      toast.success("Đã thu hồi tin nhắn");
      setMessages((prev) => {
        const updated = prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                isRecalled: true,
                text: "Tin nhắn đã được thu hồi",
                attachments: [],
                type: "text" as const,
                reactions: [],
              }
            : m
        );
        if (activeId) teacherMessagesCache[activeId] = updated;
        return updated;
      });
    } catch (err: any) {
      toast.error(err.message || "Thu hồi tin nhắn thất bại");
    }
  };

  // Delete message for me handler (local user only)
  const handleDeleteForMe = async (msgId: string) => {
    try {
      await chatService.deleteMessageForMe(msgId);
      toast.success("Đã xóa tin nhắn ở phía bạn");
      setMessages((prev) => {
        const updated = prev.filter((m) => m.id !== msgId);
        if (activeId) teacherMessagesCache[activeId] = updated;
        return updated;
      });
    } catch (err: any) {
      toast.error(err.message || "Xóa tin nhắn thất bại");
    }
  };

  // File Upload Handler (Cloudinary)
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    toast.loading("Đang tải tệp lên...", { id: "chat-file-upload" });

    try {
      let fileUrl = "";
      if (file.type.startsWith("image/")) {
        fileUrl = await cloudinaryService.uploadImage(file);
      } else {
        fileUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target?.result as string);
          reader.readAsDataURL(file);
        });
      }

      const fileType = file.type.startsWith("image/") ? "image" : "document";
      setAttachments((prev) => [
        ...prev,
        { url: fileUrl, name: file.name, type: fileType },
      ]);
      toast.success("Đã tải tệp đính kèm thành công!", { id: "chat-file-upload" });
    } catch (err: any) {
      console.error("File upload error:", err);
      toast.error(err.message || "Tải tệp thất bại", { id: "chat-file-upload" });
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const addEmoji = (emoji: string) => {
    setInputText((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  // Debounced Typing Emitter
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputText(val);

    if (activeId) {
      chatService.emitTyping(activeId, true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        if (activeId) chatService.emitTyping(activeId, false);
      }, 2000);
    }
  };

  // Send Message handler
  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && attachments.length === 0) || !activeId || sending) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (activeId) chatService.emitTyping(activeId, false);

    const textToSend = inputText.trim();
    const currentAttachments = [...attachments];
    const replyIdToSend = replyToMsg ? replyToMsg.id : undefined;

    setInputText("");
    setAttachments([]);
    setReplyToMsg(null);
    setShowEmojiPicker(false);
    setSending(true);

    const created = await chatService.sendMessage(activeId, textToSend, currentAttachments, replyIdToSend);
    setSending(false);

    if (created) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === created.id)) return prev;
        const updated = [...prev, created];
        if (activeId) teacherMessagesCache[activeId] = updated;
        return updated;
      });

      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeId
            ? {
                ...c,
                lastMessage:
                  created.text ||
                  (created.type === "image"
                    ? "[Hình ảnh]"
                    : created.type === "video"
                    ? "[Video]"
                    : created.attachments?.[0]?.name
                    ? `[Tệp: ${created.attachments[0].name}]`
                    : "[Tệp đính kèm]"),
                time: created.time,
                mine: true,
              }
            : c
        )
      );

      // Scroll container mượt xuống cuối sau khi append tin nhắn mới
      setTimeout(() => {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTo({
            top: messagesContainerRef.current.scrollHeight,
            behavior: "smooth",
          });
        }
      }, 50);
    } else {
      toast.error("Không thể gửi tin nhắn. Vui lòng thử lại.");
    }
  };

  // Open Lightbox
  const handleOpenLightbox = (mediaItems: Array<{ url: string; type: string; name?: string }>, index: number) => {
    setLightboxItems(mediaItems);
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <div className="w-full space-y-4 font-sans text-slate-800">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Trò chuyện
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Tương tác, hỗ trợ giải đáp thắc mắc và trao đổi trực tiếp với học viên trong các khóa học.
          </p>
        </div>
      </div>

      <div className="w-full h-[calc(100vh-190px)] min-h-[580px] bg-white flex rounded-[7px] overflow-hidden border border-slate-200 shadow-2xs font-sans text-slate-800 relative">
        {/* ---------- LEFT: Conversation List ---------- */}
        <div className="w-[320px] sm:w-[340px] flex-shrink-0 border-r border-slate-200 flex flex-col bg-white">
          <div className="p-4 border-b border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Danh sách hội thoại
              </h2>
              <button
                onClick={loadInitialData}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                title="Làm mới"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Search box */}
            <div className="relative mb-2.5">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm học viên..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-[7px] outline-none focus:border-[#0056D2] focus:bg-white text-slate-800 transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Course filter dropdown */}
            <div className="relative mb-3">
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="w-full appearance-none pl-3 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-[7px] outline-none focus:border-[#0056D2] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <option value="all">Tất cả khóa học</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>

            {/* Tabs: Tất cả / Chưa đọc */}
            <div className="flex gap-1 bg-slate-100 p-1 rounded-[7px]">
              {[
                { k: "all", label: "Tất cả" },
                { k: "unread", label: "Chưa đọc" },
              ].map((t) => (
                <button
                  key={t.k}
                  onClick={() => setTab(t.k as "all" | "unread")}
                  className={`flex-1 py-1.5 rounded-[7px] text-xs font-semibold transition-all ${
                    tab === t.k
                      ? "bg-white text-[#0056D2] shadow-2xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
            {loadingConversations ? (
              <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#0056D2]" />
                <span className="text-xs">Đang tải cuộc trò chuyện...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="text-center text-xs text-slate-400 py-16 px-6">
                Chưa có cuộc trò chuyện nào với học viên
              </div>
            ) : (
              conversations.map((c) => {
                const isActive = activeId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left px-4 py-3 flex gap-3 transition-colors ${
                      isActive
                        ? "bg-blue-50/70 border-l-4 border-[#0056D2]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    {/* Student Avatar */}
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-700 text-xs font-bold border border-slate-200 overflow-hidden">
                        {c.avatar ? (
                          <img src={c.avatar} alt={c.student} className="w-full h-full object-cover" />
                        ) : (
                          c.student.split(" ").slice(-1)[0][0]
                        )}
                      </div>
                      {(c.is_online ?? c.online) && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                      )}
                    </div>

                    {/* Student Info & Last Message */}
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            c.unread
                              ? "font-bold text-slate-900"
                              : "font-semibold text-slate-800"
                          }`}
                        >
                          {c.student}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p
                          className={`text-xs truncate ${
                            c.unread ? "text-slate-900 font-medium" : "text-slate-500"
                          }`}
                        >
                          {c.lastMessage}
                        </p>
                        {c.unread > 0 && (
                          <span className="shrink-0 h-5 min-w-[20px] px-1.5 rounded-[7px] bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-2xs">
                            {c.unread > 5 ? "+5" : c.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ---------- RIGHT: Thread & Messages ---------- */}
        {activeConversation ? (
          <div className="flex-1 flex flex-col min-w-0 bg-white relative">
            {/* Header */}
            <div className="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 shadow-2xs z-10">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold overflow-hidden shadow-xs">
                    {activeConversation.avatar ? (
                      <img src={activeConversation.avatar} alt={activeConversation.student} className="w-full h-full object-cover" />
                    ) : (
                      activeConversation.student.split(" ").slice(-1)[0][0]
                    )}
                  </div>
                  {(activeConversation.is_online ?? activeConversation.online) && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {activeConversation.student}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs truncate mt-0.5">
                    <span className={`font-medium ${(activeConversation.is_online ?? activeConversation.online) ? 'text-emerald-600 font-semibold' : 'text-slate-500'}`}>
                      {formatOnlineStatus(activeConversation.is_online ?? activeConversation.online, activeConversation.last_active_at)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowInfoPanel(!showInfoPanel)}
                  className={`p-2 rounded-xl transition-colors ${
                    showInfoPanel
                      ? "bg-blue-50 text-[#0056D2]"
                      : "hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                  }`}
                  title="Thông tin hội thoại"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* PINNED MESSAGES CAROUSEL BANNER */}
            {pinnedMessages.length > 0 && (
              <div className="bg-blue-50/80 border-b border-blue-100 px-6 py-2 flex items-center justify-between text-xs text-blue-900 shrink-0 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
                  <Pin className="w-3.5 h-3.5 text-blue-600 fill-blue-600 shrink-0" />
                  <span className="font-bold text-blue-700 shrink-0">Tin nhắn đã ghim:</span>
                  <div className="flex items-center gap-3 overflow-x-auto">
                    {pinnedMessages.map((pMsg) => (
                      <button
                        key={pMsg.id}
                        onClick={() => scrollToMessage(pMsg.id)}
                        className="truncate max-w-[200px] hover:underline font-medium text-slate-800 flex items-center gap-1 bg-white/70 px-2 py-0.5 rounded-[5px] border border-blue-200"
                      >
                        <span className="font-bold text-blue-600">{pMsg.senderName || "User"}:</span>
                        <span className="truncate">{pMsg.text || "[Tệp]"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Message Stream */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-[#F8FAFC]">
              {loadingMessages ? (
                <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0056D2]" />
                  <span className="text-xs">Đang tải hội thoại...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-20 text-xs text-slate-400">Chưa có tin nhắn nào trong hội thoại này</div>
              ) : (
                messages.map((m) => {
                  const isTeacher = m.from === "teacher";
                  const hasAttachments = m.attachments && m.attachments.length > 0;
                  const isPinned = pinnedMessages.some((p) => p.id === m.id);
                  const isHighlighted = highlightedMessageId === m.id;

                  const mediaItems: LightboxMediaItem[] = (m.attachments || []).map((att) => ({
                    url: att.url,
                    name: att.name,
                    type: att.type || (att.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) ? "image" : "file"),
                  }));

                  return (
                    <div
                      key={m.id}
                      ref={(el) => (messageItemRefs.current[m.id] = el)}
                      className={`flex ${isTeacher ? "justify-end" : "justify-start"} group relative transition-all my-1 ${
                        isHighlighted ? "ring-2 ring-blue-500 rounded-lg p-1 bg-blue-50/50" : ""
                      }`}
                    >
                      <div
                        className={`relative max-w-[70%] sm:max-w-[60%] ${
                          isTeacher ? "items-end" : "items-start"
                        } flex flex-col space-y-1.5`}
                      >
                        {/* RECALLED MESSAGE BUBBLE */}
                        {m.isRecalled ? (
                          <div className="px-3.5 py-2 text-xs italic text-slate-500 bg-slate-100 border border-slate-200 rounded-[7px] select-none flex items-center gap-1.5 font-medium">
                            <RotateCcw className="w-3.5 h-3.5 opacity-60 shrink-0" />
                            <span>Tin nhắn đã được thu hồi</span>
                          </div>
                        ) : (
                          <>
                            {/* ZALO STYLE ACTION TOOLBAR ON HOVER */}
                            <div
                              className={`absolute top-1/2 -translate-y-1/2 ${
                                isTeacher ? "right-full mr-2.5" : "left-full ml-2.5"
                              } opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-150 bg-white border border-slate-200 shadow-md rounded-full px-1.5 py-1 flex items-center gap-1 z-30 shrink-0`}
                            >
                              {/* Quick Reactions Trigger Button */}
                              <div className="relative">
                                <button
                                  onClick={() =>
                                    setActiveReactionPickerMsgId(
                                      activeReactionPickerMsgId === m.id ? null : m.id
                                    )
                                  }
                                  className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-500 hover:text-amber-500 flex items-center justify-center transition-colors"
                                  title="Thả cảm xúc"
                                >
                                  <Smile className="w-4 h-4" />
                                </button>

                                {/* Quick Reactions Popup */}
                                {activeReactionPickerMsgId === m.id && (
                                  <div
                                    className={`absolute bottom-full mb-2 ${
                                      isTeacher ? "right-0" : "left-0"
                                    } bg-white border border-slate-200 shadow-xl rounded-full px-2 py-1 flex items-center gap-1 z-50 animate-fadeIn`}
                                  >
                                    {QUICK_REACTION_EMOJIS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        onClick={() => handleReact(m.id, emoji)}
                                        className="w-7 h-7 flex items-center justify-center hover:scale-125 transition-transform text-base"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Reply Button */}
                              <button
                                onClick={() => setReplyToMsg(m)}
                                className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-500 hover:text-blue-600 flex items-center justify-center transition-colors"
                                title="Trả lời tin nhắn"
                              >
                                <Reply className="w-4 h-4" />
                              </button>

                              {/* Pin Button */}
                              <button
                                onClick={() => (isPinned ? handleUnpin(m.id) : handlePin(m.id))}
                                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                                  isPinned
                                    ? "bg-blue-100 text-blue-700"
                                    : "hover:bg-slate-100 text-slate-500 hover:text-blue-600"
                                }`}
                                title={isPinned ? "Bỏ ghim" : "Ghim tin nhắn"}
                              >
                                <Pin className="w-4 h-4" />
                              </button>

                              {/* Recall Button - ONLY for sender's own message */}
                              {isTeacher && (
                                <button
                                  onClick={() => setConfirmRecallMsgId(m.id)}
                                  className="w-7 h-7 rounded-full hover:bg-amber-50 text-slate-500 hover:text-amber-600 flex items-center justify-center transition-colors"
                                  title="Thu hồi tin nhắn (Cả 2 phía)"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Delete for me Button - available for ALL messages */}
                              <button
                                onClick={() => handleDeleteForMe(m.id)}
                                className="w-7 h-7 rounded-full hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center transition-colors"
                                title="Xóa chỉ ở phía tôi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* QUOTED REPLY PREVIEW IN BUBBLE */}
                            {m.replyTo && (
                              <div
                                onClick={() => scrollToMessage(m.replyTo!.id)}
                                className="p-2 rounded-[7px] bg-slate-100 border-l-4 border-blue-500 text-xs text-slate-700 cursor-pointer hover:bg-slate-200 transition-colors w-full font-medium"
                              >
                                <span className="font-bold text-blue-600 block text-[11px]">
                                  {m.replyTo.senderName || "Người dùng"}
                                </span>
                                <span className="line-clamp-1 italic text-slate-600">
                                  {m.replyTo.text || "[Tệp đính kèm]"}
                                </span>
                              </div>
                            )}

                            {/* Attachments rendering */}
                            {hasAttachments && (
                              <div className="space-y-1.5 w-full">
                                {m.attachments!.map((att, idx) => (
                                  <div key={idx} className="overflow-hidden rounded-[7px]">
                                    {att.type === "image" || att.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) ? (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenLightbox(mediaItems, idx)}
                                        className="block group text-left w-full"
                                      >
                                        <img
                                          src={att.url}
                                          alt={att.name || "Hình ảnh"}
                                          className="max-w-[260px] max-h-[220px] object-cover rounded-[7px] border border-slate-200 shadow-2xs hover:opacity-90 transition-opacity"
                                        />
                                      </button>
                                    ) : (
                                      <a
                                        href={att.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        download={att.name}
                                        className={`flex items-center gap-2.5 p-3 rounded-[7px] border text-xs font-semibold transition-all ${
                                          isTeacher
                                            ? "bg-[#0056D2] text-white border-[#0056D2] hover:bg-[#0042a3]"
                                            : "bg-white border-slate-200 text-slate-800 hover:border-blue-400"
                                        }`}
                                      >
                                        <FileText className="w-4 h-4 shrink-0 text-blue-400" />
                                        <span className="truncate flex-1 max-w-[180px]">{att.name || "Tệp đính kèm"}</span>
                                        <Download className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                      </a>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Text bubble */}
                            {Boolean(
                              m.text &&
                                m.text.trim() !== "" &&
                                m.text !== "[Hình ảnh]" &&
                                m.text !== "[Video]" &&
                                !m.text.startsWith("[Tệp:") &&
                                m.text !== "Đã gửi tệp đính kèm"
                            ) && (
                              <div
                                className={`px-4 py-2.5 text-xs sm:text-[13px] leading-relaxed rounded-[7px] relative ${
                                  isTeacher
                                    ? "bg-[#0056D2] text-white shadow-2xs"
                                    : "bg-white border border-slate-200 text-slate-800 shadow-2xs font-medium"
                                }`}
                              >
                                {renderTextWithLinks(m.text, isTeacher)}
                              </div>
                            )}
                          </>
                        )}

                        {/* REACTIONS BADGE BELOW BUBBLE */}
                        {m.reactions && m.reactions.length > 0 && (
                          <div className="flex gap-1 items-center bg-white border border-slate-200 shadow-2xs px-2 py-0.5 rounded-full text-xs shrink-0">
                            {Array.from(new Set(m.reactions.map((r) => r.emoji))).map((emoji) => (
                              <span key={emoji}>{emoji}</span>
                            ))}
                            <span className="text-[10px] font-extrabold text-slate-600 ml-0.5">
                              {m.reactions.length}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-1 text-[10px] text-slate-400 px-1">
                          {isPinned && <Pin className="w-3 h-3 text-blue-500 fill-blue-500" />}
                          <span>{m.time}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Emoji Popover */}
            {showEmojiPicker && (
              <div className="absolute bottom-16 left-6 z-50 bg-white border border-slate-200 p-3 rounded-[7px] shadow-xl w-[280px]">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-700">Biểu cảm & Emotion</span>
                  <button onClick={() => setShowEmojiPicker(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5 max-h-[160px] overflow-y-auto">
                  {QUICK_EMOJIS.map((emoji, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => addEmoji(emoji)}
                      className="h-8 w-8 rounded-[7px] hover:bg-slate-100 text-lg flex items-center justify-center transition-transform hover:scale-110"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Typing Indicator Bar */}
            {isPartnerTyping && (
              <div className="px-6 py-1.5 text-xs text-slate-500 italic bg-[#F8FAFC] flex items-center gap-2 border-t border-slate-100">
                <div className="flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
                <span>Học viên đang soạn tin...</span>
              </div>
            )}

            {/* QUOTE REPLY BAR PREVIEW IN COMPOSER */}
            {replyToMsg && (
              <div className="px-5 py-2 bg-blue-50 border-t border-blue-200 flex items-center justify-between text-xs text-slate-800">
                <div className="flex items-center gap-2 truncate">
                  <Reply className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="font-bold text-blue-700 shrink-0">Trả lời {replyToMsg.senderName || "User"}:</span>
                  <span className="truncate italic text-slate-600">{replyToMsg.text || "[Tệp đính kèm]"}</span>
                </div>
                <button
                  onClick={() => setReplyToMsg(null)}
                  className="p-1 rounded hover:bg-blue-100 text-slate-400 hover:text-slate-700 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Pending Attachments Bar */}
            {attachments.length > 0 && (
              <div className="px-5 py-2 bg-slate-100 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-bold text-slate-500 shrink-0">Tệp chuẩn bị gửi:</span>
                {attachments.map((att, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-[7px] border border-slate-200 text-xs text-slate-800 shrink-0">
                    {att.type === "image" ? <ImageIcon className="w-3.5 h-3.5 text-blue-500" /> : <FileText className="w-3.5 h-3.5 text-emerald-500" />}
                    <span className="truncate max-w-[120px] font-medium">{att.name}</span>
                    <button type="button" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-500">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Composer Footer Input */}
            <form
              onSubmit={handleSend}
              className="px-5 py-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
            >
              {/* File Attachment input */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*,.pdf,.doc,.docx,.zip,.txt"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                className="p-2 rounded-[7px] hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
                title="Đính kèm tệp / hình ảnh"
              >
                {uploadingFile ? <Loader2 className="w-4 h-4 animate-spin text-[#0056D2]" /> : <Paperclip className="w-4 h-4" />}
              </button>

              {/* Emoji toggle */}
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="p-2 rounded-[7px] hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
                title="Thêm cảm xúc (Emoji)"
              >
                <Smile className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={handleInputChange}
                placeholder={`Nhắn tin cho ${activeConversation.student.split(" ").slice(-1)[0]}...`}
                className="flex-1 px-4 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:border-[#0056D2] rounded-[7px] outline-none focus:bg-white text-slate-800 transition-all placeholder:text-slate-400 font-medium"
              />

              <button
                type="submit"
                disabled={(!inputText.trim() && attachments.length === 0) || sending || uploadingFile}
                className="px-4 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0042a3] disabled:opacity-50 text-white text-xs font-bold shrink-0 transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Gửi"}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center bg-slate-50/50">
            <MessageSquare className="w-12 h-12 stroke-[1.5] mb-3 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">Chọn một cuộc trò chuyện để bắt đầu nhắn tin</p>
          </div>
        )}

        {/* CONVERSATION INFO PANEL SLIDE-OVER */}
        {activeConversation && showInfoPanel && (
          <ConversationInfoPanel
            isOpen={showInfoPanel}
            onClose={() => setShowInfoPanel(false)}
            conversationId={activeId!}
            partnerName={activeConversation.student}
            partnerAvatar={activeConversation.avatar}
            onJumpToMessage={scrollToMessage}
            onOpenLightbox={handleOpenLightbox}
            onUnpinMessage={handleUnpin}
          />
        )}
      </div>

      {/* LIGHTBOX MODAL VIEWER */}
      <ChatLightboxModal
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        items={lightboxItems}
        initialIndex={lightboxIndex}
      />

      {/* CONFIRM RECALL MODAL */}
      {confirmRecallMsgId && (
        <div className="fixed inset-0 z-[999] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-fadeIn">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl border border-slate-200 text-slate-800">
            <div className="flex items-center gap-2.5 text-amber-600 font-extrabold mb-2">
              <RotateCcw className="w-5 h-5 shrink-0" />
              <h4 className="text-sm">Xác nhận thu hồi tin nhắn</h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5 font-medium">
              Bạn có chắc chắn muốn thu hồi tin nhắn này? Nội dung tin nhắn sẽ bị ẩn đối với tất cả mọi người trong cuộc trò chuyện.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRecallMsgId(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => handleRecall(confirmRecallMsgId)}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Thu hồi</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
