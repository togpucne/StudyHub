import { useState, useEffect, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import type { CourseDetail } from "@/types";
import {
  Send,
  Loader2,
  Paperclip,
  Smile,
  X,
  FileText,
  Download,
  Image as ImageIcon,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  chatService,
  initChatSocket,
  ChatMessageItem,
} from "@/services/chat/chat.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";
import { toast } from "sonner";

const QUICK_EMOJIS = [
  "😀", "😂", "😍", "👍", "🔥", "🎉", "🚀", "📚",
  "💡", "👏", "🙏", "❤️", "💯", "🎓", "💻", "✨",
  "😊", "🥳", "🙌", "🎯", "✍️", "🏆", "🌟", "✅"
];

export default function CourseMembersPage() {
  const { course } = useOutletContext<{ course: CourseDetail }>();
  const { user } = useAuth();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [attachments, setAttachments] = useState<Array<{ url: string; name: string; type: string }>>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name?: string } | null>(null);
  const [imageRotation, setImageRotation] = useState(0);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Fetch real conversation & message thread for this student & course
  useEffect(() => {
    let isMounted = true;

    const loadChatThread = async () => {
      setLoading(true);
      try {
        const convs = await chatService.getConversations(course.id);
        if (convs && convs.length > 0) {
          const activeConv = convs.find((c) => c.courseId === course.id) || convs[0];
          if (isMounted) {
            setConversationId(activeConv.id);
            const res = await chatService.getMessages(activeConv.id);
            if (isMounted) setMessages(res.data || []);
            chatService.emitMessageRead(activeConv.id);
          }
        } else {
          const allConvs = await chatService.getConversations("all");
          if (allConvs && allConvs.length > 0 && isMounted) {
            setConversationId(allConvs[0].id);
            const res = await chatService.getMessages(allConvs[0].id);
            if (isMounted) setMessages(res.data || []);
            chatService.emitMessageRead(allConvs[0].id);
          }
        }
      } catch (err) {
        console.error("Lỗi khi tải kênh thảo luận:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadChatThread();

    return () => {
      isMounted = false;
    };
  }, [course.id]);

  // 2. Real-time Socket.IO listener
  useEffect(() => {
    const userId = user?.id || user?._id;
    if (!userId || !conversationId) return;

    const socket = initChatSocket(userId);
    chatService.joinConversation(conversationId);

    const handleConnect = () => {
      if (conversationId) {
        chatService.joinConversation(conversationId);
        chatService.getMessages(conversationId).then((res) => {
          if (res.data) setMessages(res.data);
        });
      }
    };

    const handleNewMessage = (newMsg: ChatMessageItem) => {
      const msgConvId = newMsg.conversationId || conversationId;
      if (msgConvId === conversationId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
        chatService.emitMessageRead(conversationId);
      }
    };

    const handleUserTyping = ({ conversationId: cId, userId: typingUserId, isTyping }: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (cId === conversationId && typingUserId !== userId) {
        setIsPartnerTyping(Boolean(isTyping));
      }
    };

    socket.on("connect", handleConnect);
    socket.on("new_message", handleNewMessage);
    socket.on("user_typing", handleUserTyping);

    return () => {
      chatService.leaveConversation(conversationId);
      socket.off("connect", handleConnect);
      socket.off("new_message", handleNewMessage);
      socket.off("user_typing", handleUserTyping);
    };
  }, [user, conversationId]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // File & Image Upload Handler (Cloudinary)
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, forceType?: "image" | "document") => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = forceType === "image" || file.type.startsWith("image/");

    setUploadingFile(true);
    toast.loading(`Đang tải ${isImage ? "ảnh" : "tệp"} lên Cloudinary...`, { id: "student-chat-upload" });

    try {
      let fileUrl = "";
      if (isImage) {
        fileUrl = await cloudinaryService.uploadImage(file);
      } else {
        // Try uploading raw file or fallback to DataURL
        try {
          fileUrl = await cloudinaryService.uploadImage(file);
        } catch {
          fileUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target?.result as string);
            reader.readAsDataURL(file);
          });
        }
      }

      const fileType = isImage ? "image" : "document";
      setAttachments((prev) => [
        ...prev,
        { url: fileUrl, name: file.name, type: fileType },
      ]);
      toast.success(`Đã tải ${isImage ? "ảnh" : "tệp"} đính kèm!`, { id: "student-chat-upload" });
    } catch (err: any) {
      console.error("File upload error:", err);
      toast.error(err.message || "Tải tệp thất bại", { id: "student-chat-upload" });
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const addEmoji = (emoji: string) => {
    setInputVal((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputVal(val);

    if (conversationId) {
      chatService.emitTyping(conversationId, true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        if (conversationId) chatService.emitTyping(conversationId, false);
      }, 2000);
    }
  };

  // 3. Send message handler
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputVal.trim() && attachments.length === 0) || sending) return;

    if (conversationId && typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      chatService.emitTyping(conversationId, false);
    }

    const textToSend = inputVal.trim();
    const currentAttachments = [...attachments];

    setInputVal("");
    setAttachments([]);
    setShowEmojiPicker(false);
    setSending(true);

    if (conversationId) {
      const created = await chatService.sendMessage(conversationId, textToSend, currentAttachments);
      setSending(false);

      if (created) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === created.id)) return prev;
          return [...prev, created];
        });
      } else {
        toast.error("Không thể gửi tin nhắn. Vui lòng thử lại!");
      }
    } else {
      const convs = await chatService.getConversations(course.id);
      if (convs && convs.length > 0) {
        const cId = convs[0].id;
        setConversationId(cId);
        const created = await chatService.sendMessage(cId, textToSend, currentAttachments);
        setSending(false);
        if (created) {
          setMessages((prev) => [...prev, created]);
        }
      } else {
        setSending(false);
        toast.error("Không thể kết nối với Giảng viên. Vui lòng thử lại sau!");
      }
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Q&A - Trao đổi với Giảng viên</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Kênh trò chuyện thời gian thực giữa Học viên và Giảng viên môn học: {course.title}
          </p>
        </div>
      </div>

      {/* ── Main Chat Container Card ── */}
      <div className="bg-[#F0F2F5] border border-slate-200 rounded-[7px] overflow-hidden shadow-2xs flex flex-col h-[600px] relative">
        {/* Chat Card Header Bar */}
        <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            {(course as any).instructorAvatar ? (
              <img
                src={(course as any).instructorAvatar}
                alt={course.instructor || (course as any).instructorName || "Giảng viên"}
                className="h-10 w-10 rounded-full object-cover border border-slate-200 shadow-2xs shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-extrabold text-sm shadow-2xs shrink-0">
                {(course.instructor || (course as any).instructorName || "G").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {course.instructor || (course as any).instructorName || "Giảng viên môn học"}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Giảng viên phụ trách • {course.title}
              </p>
            </div>
          </div>
        </div>

        {/* Messages Feed Area */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-3 bg-slate-50/50">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#0056D2]" />
              <span className="text-xs">Đang tải cuộc trò chuyện...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-20 text-xs text-slate-400">
              Chưa có tin nhắn nào. Bạn hãy gửi câu hỏi cho giảng viên nhé!
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.from === "student" || (user && m.senderId === (user.id || user._id));
              const hasAttachments = m.attachments && m.attachments.length > 0;

              return (
                <div key={m.id} className={`flex items-end gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}>
                  {/* Incoming Teacher Avatar */}
                  {!isMe && (
                    <div className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mb-1 overflow-hidden border border-slate-200">
                      {m.senderAvatar || (course as any).instructorAvatar ? (
                        <img src={m.senderAvatar || (course as any).instructorAvatar} alt={m.senderName || course.instructor} className="w-full h-full object-cover" />
                      ) : (
                        <span>{(course.instructor || (course as any).instructorName || "G").charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                  )}

                  <div className={`max-w-[75%] sm:max-w-[65%] space-y-1 flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                    {!isMe && (
                      <span className="text-[10px] font-extrabold text-slate-500 block px-1">
                        {m.senderName || course.instructor} (Giảng viên)
                      </span>
                    )}

                    {/* Render attachments */}
                    {hasAttachments && (
                      <div className="space-y-1.5 w-full">
                        {m.attachments!.map((att, idx) => (
                          <div key={idx} className="overflow-hidden rounded-[7px]">
                            {att.type === "image" || att.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewImage({ url: att.url, name: att.name });
                                  setImageRotation(0);
                                }}
                                className="block group text-left cursor-pointer"
                              >
                                <img
                                  src={att.url}
                                  alt={att.name || "Hình ảnh đính kèm"}
                                  className="max-w-[280px] max-h-[220px] object-cover rounded-[7px] border border-slate-200 shadow-2xs hover:opacity-95 transition-opacity"
                                />
                              </button>
                            ) : (
                              <a
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                download={att.name}
                                className="flex items-center gap-3 p-3 rounded-[7px] border border-slate-200 bg-white text-slate-800 hover:border-blue-400 transition-all shadow-2xs"
                              >
                                <div className="h-9 w-9 rounded-[7px] bg-blue-50 text-[#0056D2] flex items-center justify-center font-bold text-xs shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-bold text-xs leading-snug">{att.name || "Tệp đính kèm"}</p>
                                  <p className="text-[10px] text-slate-400 font-normal">Nhấn để tải xuống</p>
                                </div>
                                <Download className="w-4 h-4 shrink-0 text-slate-400 ml-1" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Text bubble - Clean White Card with Border */}
                    {m.text && m.text.trim() !== "" && (m.text !== "Đã gửi tệp đính kèm" || !hasAttachments) && (
                      <div className="bg-white border border-slate-200 rounded-[7px] p-3 sm:p-3.5 text-xs text-slate-900 shadow-2xs font-medium leading-relaxed max-w-full">
                        <p>{m.text}</p>
                        <span className="text-[10px] block mt-1 text-right text-slate-400 font-semibold">
                          {m.time}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Outgoing Student Avatar */}
                  {isMe && (
                    <div className="h-8 w-8 rounded-full bg-[#0056D2] text-white flex items-center justify-center font-bold text-xs shrink-0 mb-1 overflow-hidden border border-blue-200 shadow-2xs">
                      {user?.avatar ? (
                        <img src={user.avatar} alt={user.name || "Sinh viên"} className="w-full h-full object-cover" />
                      ) : (
                        <span>{user?.name ? user.name.charAt(0).toUpperCase() : "SV"}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Emoji Popover */}
        {showEmojiPicker && (
          <div className="absolute bottom-16 left-6 z-50 bg-white border border-slate-200 p-3 rounded-2xl shadow-xl w-[280px]">
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-700">Biểu cảm & Emotion</span>
              <button type="button" onClick={() => setShowEmojiPicker(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5 max-h-[160px] overflow-y-auto">
              {QUICK_EMOJIS.map((emoji, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => addEmoji(emoji)}
                  className="h-8 w-8 rounded-lg hover:bg-slate-100 text-lg flex items-center justify-center transition-transform hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Typing Indicator Bar */}
        {isPartnerTyping && (
          <div className="px-4 py-1.5 text-xs text-slate-500 italic bg-white flex items-center gap-2 border-t border-slate-100">
            <div className="flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 bg-[#0056D2] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
            <span>Giảng viên đang soạn tin...</span>
          </div>
        )}

        {/* Pending Attachments Preview Bar */}
        {attachments.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-100/90 border-t border-slate-200 flex items-center gap-3 overflow-x-auto">
            <span className="text-[11px] font-extrabold text-slate-500 shrink-0">Đính kèm ({attachments.length}):</span>
            {attachments.map((att, idx) => (
              <div key={idx} className="relative group shrink-0">
                {att.type === "image" ? (
                  <div className="relative h-12 w-12 rounded-[7px] overflow-hidden border border-slate-300 shadow-2xs">
                    <img src={att.url} alt={att.name} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 hover:bg-rose-600 transition-colors"
                      title="Xóa ảnh"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-[7px] border border-slate-200 text-xs text-slate-800 shadow-2xs">
                    <FileText className="w-4 h-4 text-[#0056D2]" />
                    <span className="truncate max-w-[140px] font-bold">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 ml-1"
                      title="Xóa tệp"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Input Bar (Messenger Style) */}
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex gap-2 items-center">
          {/* File Input (Documents) */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => handleFileSelect(e, "document")}
            accept=".pdf,.doc,.docx,.zip,.txt,.rar,.xlsx"
            className="hidden"
          />
          {/* Image Input (Images) */}
          <input
            type="file"
            ref={imageInputRef}
            onChange={(e) => handleFileSelect(e, "image")}
            accept="image/*"
            className="hidden"
          />

          <div className="flex items-center gap-0.5 shrink-0 text-slate-500">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={uploadingFile}
              className="p-2 rounded-[7px] hover:bg-slate-100 hover:text-[#0056D2] transition-colors cursor-pointer"
              title="Gửi hình ảnh"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              className="p-2 rounded-[7px] hover:bg-slate-100 hover:text-[#0056D2] transition-colors cursor-pointer"
              title="Đính kèm tệp / tài liệu"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="p-2 rounded-[7px] hover:bg-slate-100 hover:text-[#0056D2] transition-colors cursor-pointer"
              title="Thêm biểu cảm"
            >
              <Smile className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            placeholder={`Nhập tin nhắn tới ${course.instructor || (course as any).instructorName || "Giảng viên"}...`}
            value={inputVal}
            onChange={handleInputChange}
            className="flex-1 h-10 rounded-[7px] border border-slate-200 bg-slate-50 px-4 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0056D2] transition-all font-medium"
          />

          <button
            type="submit"
            disabled={(!inputVal.trim() && attachments.length === 0) || sending || uploadingFile}
            className="px-4.5 h-10 bg-[#0056D2] hover:bg-[#0043A4] disabled:opacity-50 text-white rounded-[7px] text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs shrink-0"
          >
            {sending || uploadingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Gửi</span>
          </button>
        </form>
      </div>

      {/* ── Image Lightbox Modal with Control Bar (Rotate, Download, Close) ── */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[99999] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200 select-none"
          onClick={() => setPreviewImage(null)}
        >
          {/* Top Right Floating Toolbar (Matching Screenshot) */}
          <div
            className="absolute top-4 right-4 sm:top-6 sm:right-8 flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 rounded-[7px] p-1.5 shadow-2xl z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setImageRotation((r) => (r - 90) % 360)}
              className="p-2 rounded-[7px] text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Xoay trái 90°"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setImageRotation((r) => (r + 90) % 360)}
              className="p-2 rounded-[7px] text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Xoay phải 90°"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <a
              href={previewImage.url}
              download={previewImage.name || "studyhub_image"}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-[7px] text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Tải ảnh về máy"
            >
              <Download className="w-4 h-4" />
            </a>
            <div className="w-[1px] h-4 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="p-2 rounded-[7px] text-slate-300 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Đóng (ESC)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Main Displayed Image with Dynamic Rotation */}
          <div
            className="relative max-w-5xl max-h-[85vh] flex items-center justify-center p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImage.url}
              alt={previewImage.name || "Hình ảnh"}
              className="max-w-full max-h-[80vh] object-contain rounded-[7px] shadow-2xl transition-transform duration-300"
              style={{ transform: `rotate(${imageRotation}deg)` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Retain placeholders for other layout routes
export function CourseDiscussionPage() {
  return (
    <div className="max-w-3xl mx-auto p-4">
      <div className="border border-slate-300 rounded-lg p-6 text-center bg-white">
        <p className="text-xs font-bold text-slate-500">Mục Hỏi đáp & Thảo luận đang được phát triển.</p>
      </div>
    </div>
  );
}

export function CourseAIPage() {
  return (
    <div className="max-w-3xl mx-auto p-4">
      <div className="border border-slate-300 rounded-lg p-6 text-center bg-white">
        <p className="text-xs font-bold text-slate-500">Trợ lý học tập AI Assistant đang bảo trì.</p>
      </div>
    </div>
  );
}
