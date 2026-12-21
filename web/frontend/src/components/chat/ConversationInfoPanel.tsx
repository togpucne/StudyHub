import { useState, useEffect } from "react";
import {
  X,
  Pin,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  Download,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  chatService,
  initChatSocket,
  MediaAggregateResult,
} from "@/services/chat/chat.service";
import { toast } from "sonner";

interface ConversationInfoPanelProps {
  isOpen: boolean;
  onClose: () => void;
  conversationId: string;
  partnerName: string;
  partnerAvatar?: string;
  onJumpToMessage?: (messageId: string) => void;
  onOpenLightbox?: (mediaItems: Array<{ url: string; type: string; name?: string }>, index: number) => void;
  onUnpinMessage?: (messageId: string) => void;
}

export default function ConversationInfoPanel({
  isOpen,
  onClose,
  conversationId,
  partnerName,
  partnerAvatar,
  onJumpToMessage,
  onOpenLightbox,
  onUnpinMessage,
}: ConversationInfoPanelProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<MediaAggregateResult | null>(null);
  const [activeTab, setActiveTab] = useState<"pinned" | "media" | "files" | "links">("pinned");

  const fetchData = async () => {
    if (!conversationId) return;
    setLoading(true);
    try {
      const result = await chatService.getConversationMedia(conversationId);
      setData(result);
    } catch (err) {
      console.error("Lỗi tải thông tin hội thoại:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && conversationId) {
      fetchData();

      const socket = initChatSocket("");
      const handleUpdate = () => {
        fetchData();
      };

      socket.on("new_message", handleUpdate);
      socket.on("message_pinned", handleUpdate);
      socket.on("message_unpinned", handleUpdate);
      socket.on("message_recalled", handleUpdate);

      return () => {
        socket.off("new_message", handleUpdate);
        socket.off("message_pinned", handleUpdate);
        socket.off("message_unpinned", handleUpdate);
        socket.off("message_recalled", handleUpdate);
      };
    }
  }, [isOpen, conversationId]);

  if (!isOpen) return null;

  const handleUnpin = async (msgId: string) => {
    try {
      await chatService.unpinMessage(conversationId, msgId);
      toast.success("Đã bỏ ghim tin nhắn");
      if (onUnpinMessage) onUnpinMessage(msgId);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Bỏ ghim thất bại");
    }
  };

  return (
    <div className="w-[320px] sm:w-[360px] shrink-0 border-l border-slate-200 bg-white flex flex-col h-full font-sans text-slate-800 shadow-lg z-20 animate-slideLeft">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <h3 className="text-sm font-extrabold text-slate-900">Thông tin hội thoại</h3>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Partner Info Summary */}
      <div className="p-5 border-b border-slate-100 flex flex-col items-center text-center bg-white">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-lg font-bold overflow-hidden shadow-xs mb-2">
          {partnerAvatar ? (
            <img src={partnerAvatar} alt={partnerName} className="w-full h-full object-cover" />
          ) : (
            partnerName.split(" ").slice(-1)[0][0]
          )}
        </div>
        <h4 className="text-sm font-extrabold text-slate-900">{partnerName}</h4>
        <span className="text-xs text-slate-400 font-medium mt-0.5">Trò chuyện trực tiếp</span>
      </div>

      {/* Section Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50 p-1 gap-1">
        {[
          { k: "pinned", label: "Ghim", count: data?.pinnedMessages.length || 0 },
          { k: "media", label: "Ảnh/Video", count: data?.media.length || 0 },
          { k: "files", label: "File", count: data?.files.length || 0 },
          { k: "links", label: "Link", count: data?.links.length || 0 },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setActiveTab(t.k as any)}
            className={`flex-1 py-1.5 rounded-[7px] text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
              activeTab === t.k
                ? "bg-white text-[#0056D2] shadow-2xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <span>{t.label}</span>
            {t.count > 0 && (
              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-semibold">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0056D2]" />
            <span className="text-xs">Đang tải thông tin...</span>
          </div>
        ) : (
          <>
            {/* PINNED MESSAGES TAB */}
            {activeTab === "pinned" && (
              <div className="space-y-2">
                {(!data?.pinnedMessages || data.pinnedMessages.length === 0) ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    Chưa có tin nhắn nào được ghim
                  </div>
                ) : (
                  data.pinnedMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3 bg-blue-50/50 border border-blue-100 rounded-[7px] flex items-start justify-between gap-2 group hover:bg-blue-50 transition-colors cursor-pointer"
                      onClick={() => onJumpToMessage && onJumpToMessage(msg.id)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs text-blue-700 font-bold mb-1">
                          <Pin className="w-3.5 h-3.5 shrink-0 fill-blue-600" />
                          <span className="truncate">{msg.senderName || "Người dùng"}</span>
                        </div>
                        <p className="text-xs text-slate-800 line-clamp-2 leading-relaxed font-medium">
                          {msg.text || (msg.attachments?.length ? "[Tệp đính kèm]" : "")}
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUnpin(msg.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                        title="Bỏ ghim"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* MEDIA (IMAGES & VIDEOS) TAB */}
            {activeTab === "media" && (
              <div>
                {(!data?.media || data.media.length === 0) ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    Chưa có hình ảnh/video nào
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {data.media.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() =>
                          onOpenLightbox &&
                          onOpenLightbox(
                            data.media.map((m) => ({ url: m.url, type: m.type, name: m.name })),
                            idx
                          )
                        }
                        className="aspect-square rounded-[7px] overflow-hidden border border-slate-200 group relative hover:opacity-90 transition-opacity bg-slate-100"
                      >
                        {item.type === "image" ? (
                          <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <video src={item.url} className="w-full h-full object-cover" />
                        )}
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <ImageIcon className="w-5 h-5 text-white" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* FILES TAB */}
            {activeTab === "files" && (
              <div className="space-y-2">
                {(!data?.files || data.files.length === 0) ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    Chưa có tệp tài liệu nào
                  </div>
                ) : (
                  data.files.map((file, idx) => (
                    <a
                      key={idx}
                      href={file.url}
                      target="_blank"
                      rel="noreferrer"
                      download={file.name}
                      className="p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-400 transition-all flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{file.name}</p>
                        <span className="text-[10px] text-slate-400 font-medium">{file.senderName}</span>
                      </div>
                      <Download className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                    </a>
                  ))
                )}
              </div>
            )}

            {/* LINKS TAB */}
            {activeTab === "links" && (
              <div className="space-y-2">
                {(!data?.links || data.links.length === 0) ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    Chưa có đường dẫn liên kết nào
                  </div>
                ) : (
                  data.links.map((link, idx) => (
                    <a
                      key={idx}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-[7px] border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-400 transition-all flex items-center gap-2.5 group"
                    >
                      <ExternalLink className="w-4 h-4 text-blue-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-blue-600 truncate underline">{link.url}</p>
                        <span className="text-[10px] text-slate-400 font-medium">{link.senderName}</span>
                      </div>
                    </a>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
