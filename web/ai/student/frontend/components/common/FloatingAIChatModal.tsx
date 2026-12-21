import { useState, useEffect, useRef } from "react";
import { X, Send, Sparkles, Maximize2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { aiAdvisorService } from "@/services/aiAdvisor/aiAdvisor.service";
import { AIMarkdownMessage } from "@/components/common/AIMarkdownMessage";
import { AICardList } from "@/pages/ai/components/AICardList";
import type { AICard } from "@/types/aiAdvisor.types";

export interface AIChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  timestamp: string;
  isStreaming?: boolean;
  cards?: AICard[];
  structuredData?: any;
}

interface FloatingAIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}


export default function FloatingAIChatModal({ isOpen, onClose }: FloatingAIChatModalProps) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      id: "welcome-1",
      sender: "ai",
      text: `Chào bạn! 😊 Rất vui được gặp bạn tại StudyHub!

Tôi có thể hỗ trợ bạn những việc sau:

🔎 **Tra cứu khóa học**
Tìm khóa học theo kỹ năng, công nghệ trong cơ sở dữ liệu...

📚 **Tư vấn lộ trình học tập**
Định hướng nghề nghiệp và thiết kế lộ trình phát triển tối ưu...

👨‍🏫 **Tìm giảng viên & Chuyên gia**
Tra cứu thông tin giảng viên, học vị, lĩnh vực chuyên môn và các khóa học phụ trách...

📝 **Ôn tập Flashcard**
Tìm bộ thẻ ghi nhớ kiến thức trọng tâm...

🎓 **Đề thi trắc nghiệm**
Tra cứu bài kiểm tra và luyện thi...

🏆 **Chứng chỉ**
Xem thông tin chứng chỉ và điều kiện nhận...

Bạn muốn bắt đầu với nội dung nào?`,
      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeToolStatus, setActiveToolStatus] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = (smooth = true) => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom(true);
    }
  }, [messages, isLoading, activeToolStatus, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (target.closest('[data-ai-chat-button="true"]')) {
          return;
        }
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // HÀM GỬI RESQUEST CỦA STUDENT 
  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || isLoading) return;

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    };

    const aiMsgId = `ai-${Date.now()}`;
    const initialAiMsg: AIChatMessage = {
      id: aiMsgId,
      sender: "ai",
      text: "",
      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      isStreaming: true,
    };

    const currentHistory = messages.map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.text,
    }));

    setMessages((prev) => [...prev, userMsg, initialAiMsg]);
    if (!textToSend) setInputText("");
    setIsLoading(true);
    setActiveToolStatus("Trợ lý AI đang suy nghĩ...");

    let accumulatedText = "";
    let pendingCards: any[] = [];
    let pendingStructuredData: any = null;

    try {
      await aiAdvisorService.streamChat({
        message: query,
        history: currentHistory,
        onToolCall: (toolCall: any) => {
          if (toolCall.statusText) {
            setActiveToolStatus(toolCall.statusText);
          } else if (toolCall.name === "get_student_profile") {
            setActiveToolStatus("📊 Đang xem tiến độ học tập của bạn...");
          } else if (toolCall.name === "search_courses") {
            setActiveToolStatus(`📚 Đang tìm kiếm khóa học "${toolCall.args?.keyword || toolCall.args?.skill || ""}"...`);
          } else if (toolCall.name === "get_approved_roadmap" || toolCall.name === "search_roadmaps") {
            setActiveToolStatus(`🗺️ Đang tra cứu lộ trình chính thức cho "${toolCall.args?.goal || toolCall.args?.keyword || ""}"...`);
          } else if (toolCall.name === "propose_roadmap" || toolCall.name === "draft_roadmap") {
            setActiveToolStatus(`✨ Đang gửi đề xuất lộ trình "${toolCall.args?.title || ""}" tới Ban Quản Trị...`);
          } else if (toolCall.name === "get_course_detail") {
            setActiveToolStatus("📖 Đang lấy chi tiết khóa học...");
          } else if (toolCall.name === "get_instructor_info" || toolCall.name === "search_instructors") {
            setActiveToolStatus("👨‍🏫 Đang tra cứu giảng viên...");
          } else if (toolCall.name === "get_certificate_info" || toolCall.name === "search_certificates") {
            setActiveToolStatus("🏆 Đang tra cứu thông tin chứng chỉ...");
          } else if (toolCall.name === "get_flashcards" || toolCall.name === "search_flashcards") {
            setActiveToolStatus("🗂️ Đang tìm bộ thẻ Flashcard ôn tập...");
          } else {
            setActiveToolStatus("⚡ AI Agent đang làm việc...");
          }
        },
        onCards: (cards) => {
          pendingCards = cards;
        },
        onStructuredData: (structured: any) => {
          pendingStructuredData = structured?.data || structured;
        },
        onToken: (token) => {
          setActiveToolStatus(null);
          accumulatedText += token;
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, text: accumulatedText } : m))
          );
        },
        onError: (err) => {
          console.error("[FloatingAIChatModal] stream error:", err);
          setActiveToolStatus(null);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiMsgId) return m;
              const cardsToUse = m.cards && m.cards.length > 0 ? m.cards : pendingCards;
              const hasCards = cardsToUse && cardsToUse.length > 0;
              const defaultCardText =
                cardsToUse?.[0]?.type === "flashcard"
                  ? `Dưới đây là ${cardsToUse.length} bộ thẻ Flashcard ôn tập phù hợp trên StudyHub dành cho bạn:`
                  : cardsToUse?.[0]?.type === "course"
                  ? `Dưới đây là các khóa học phù hợp được đề xuất từ hệ thống StudyHub:`
                  : `Dưới đây là các tài nguyên học tập được tìm thấy trên hệ thống:`;

              return {
                ...m,
                text:
                  m.text ||
                  (hasCards
                    ? defaultCardText
                    : "Xin lỗi, mình đang gặp sự cố khi xử lý câu hỏi. Bạn thử lại sau nhé."),
                cards: cardsToUse,
                structuredData: pendingStructuredData,
                isStreaming: false,
              };
            })
          );
        },
        onDone: (result) => {
          setActiveToolStatus(null);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiMsgId) return m;
              const cardsToUse = (result?.cards && result.cards.length > 0) ? result.cards : pendingCards;
              const hasCards = cardsToUse && cardsToUse.length > 0;
              const defaultCardText =
                cardsToUse?.[0]?.type === "flashcard"
                  ? `Dưới đây là ${cardsToUse.length} bộ thẻ Flashcard ôn tập phù hợp trên StudyHub dành cho bạn:`
                  : cardsToUse?.[0]?.type === "course"
                  ? `Dưới đây là các khóa học phù hợp được đề xuất từ hệ thống StudyHub:`
                  : `Dưới đây là các tài nguyên học tập được tìm thấy trên hệ thống:`;

              return {
                ...m,
                text: accumulatedText || result?.content || m.text || (hasCards ? defaultCardText : "Tôi đã hoàn thành câu trả lời."),
                cards: cardsToUse,
                structuredData: result?.structuredData || pendingStructuredData,
                isStreaming: false,
              };
            })
          );
        },
      });
    } catch (err) {
      console.error("[FloatingAIChatModal] catch error:", err);
      setActiveToolStatus(null);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== aiMsgId) return m;
          const hasCards = m.cards && m.cards.length > 0;
          return {
            ...m,
            text:
              m.text ||
              (hasCards
                ? `Dưới đây là các tài nguyên học tập phù hợp trên hệ thống StudyHub:`
                : "Xin lỗi, mình đang gặp sự cố khi xử lý câu hỏi. Bạn thử lại sau nhé."),
            isStreaming: false,
          };
        })
      );
    } finally {
      setIsLoading(false);
      setActiveToolStatus(null);
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m))
      );
    }
  };

  return (
    <div
      ref={modalRef}
      className="fixed bottom-6 right-3 sm:right-22 md:right-24 z-50 w-[calc(100vw-1.5rem)] sm:w-[420px] h-[560px] max-h-[calc(100vh-2.5rem)] bg-white rounded-[7px] border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200 font-sans"
    >
      {/* ── Minimalist Header (border-radius 7px) ── */}
      <div className="bg-[#1E2A32] text-white px-4 py-3 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-[7px] bg-gradient-to-tr from-[#0056D2] via-indigo-600 to-purple-600 flex items-center justify-center text-white shrink-0 shadow-md">
            <Sparkles size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold tracking-tight">Trợ Lý AI StudyHub</h3>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
            </div>
            <p className="text-[10px] text-slate-300 font-medium">AI Agent đọc dữ liệu MongoDB 24/7</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onClose();
              navigate("/student/ai");
            }}
            className="text-slate-400 hover:text-white p-1 rounded-[7px] hover:bg-white/10 transition-colors cursor-pointer"
            title="Mở toàn màn hình / Chế độ Lộ trình chuyên sâu"
          >
            <Maximize2 size={15} />
          </button>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-[7px] hover:bg-white/10 transition-colors cursor-pointer"
            title="Đóng cửa sổ"
          >
            <X size={16} />
          </button>
        </div>
      </div>


      {/* ── Chat Messages Stream ── */}
      <div ref={chatScrollRef} className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-slate-50/50 text-xs">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`rounded-[7px] p-3 text-xs leading-relaxed shadow-2xs ${
                msg.sender === "user"
                  ? "bg-[#0056D2] text-white font-medium max-w-[85%]"
                  : "bg-white text-slate-800 border border-slate-200 w-full"
              }`}
            >
              {msg.text ? (
                msg.sender === "user" ? (
                  <p className="whitespace-pre-wrap leading-relaxed text-xs">{msg.text}</p>
                ) : (
                  <AIMarkdownMessage
                    content={msg.text}
                    onNavigate={(href) => {
                      onClose();
                      const targetPath = href.replace(/^https?:\/\/[^\/]+/, '');
                      navigate(targetPath);
                    }}
                    size="sm"
                  />
                )
              ) : msg.isStreaming || isLoading ? (
                <div className="flex items-center gap-2 text-[#0056D2] py-1">
                  <Sparkles size={13} className="text-[#0056D2] animate-spin shrink-0" />
                  <span className="font-medium text-[11px] animate-pulse">
                    {activeToolStatus || "Đang phản hồi..."}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">Không có nội dung phản hồi.</p>
              )}

              {/* Entity Cards (Course, Flashcard, Roadmap, Quiz, Certificate) */}
              {!msg.isStreaming && msg.cards && msg.cards.length > 0 && (
                <AICardList
                  cards={msg.cards}
                  onNavigate={(href) => {
                    onClose();
                    const targetPath = href.replace(/^https?:\/\/[^\/]+/, "");
                    navigate(targetPath);
                  }}
                />
              )}

              {/* Structured Roadmap Card if present with real steps */}
              {!msg.isStreaming && msg.structuredData && ((msg.structuredData.steps && msg.structuredData.steps.length > 0) || (msg.structuredData.items && msg.structuredData.items.length > 0)) && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 bg-slate-50 border border-slate-200 rounded-[7px] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-[4px] border border-blue-100 uppercase">
                      {msg.structuredData.is_official ? "Lộ trình chính thức" : "Lộ trình AI Gợi ý"}
                    </span>
                    <button
                      onClick={() => {
                        onClose();
                        const rId = msg.structuredData.roadmap_id || msg.structuredData.id;
                        if (msg.structuredData.is_official && rId) {
                          try {
                            window.dispatchEvent(
                              new CustomEvent("studyhub_select_roadmap", {
                                detail: { id: rId, title: msg.structuredData.title },
                              })
                            );
                          } catch {}
                          navigate(`/student/roadmap?id=${rId}`);
                        } else {
                          navigate("/student/ai");
                        }
                      }}
                      className="text-[10px] font-bold text-[#0056D2] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      Xem toàn bộ →
                    </button>
                  </div>
                  <h4 className="font-bold text-slate-900 text-xs">{msg.structuredData.title}</h4>
                  <p className="text-[10px] text-slate-600 line-clamp-2">{msg.structuredData.description}</p>
                  <div className="text-[10px] text-slate-500 font-medium pt-1 border-t border-slate-200/60 flex items-center justify-between">
                    <span>{(msg.structuredData.steps?.length || msg.structuredData.items?.length || 0)} bước học tập</span>
                    <button
                      onClick={() => {
                        onClose();
                        const rId = msg.structuredData.roadmap_id || msg.structuredData.id;
                        if (msg.structuredData.is_official && rId) {
                          try {
                            window.dispatchEvent(
                              new CustomEvent("studyhub_select_roadmap", {
                                detail: { id: rId, title: msg.structuredData.title },
                              })
                            );
                          } catch {}
                          navigate(`/student/roadmap?id=${rId}`);
                        } else {
                          navigate("/student/ai");
                        }
                      }}
                      className="px-2 py-0.5 bg-[#0056D2] hover:bg-[#00419E] text-white rounded-[5px] text-[10px] font-bold cursor-pointer transition-colors"
                    >
                      Mở Lộ trình
                    </button>
                  </div>
                </div>
              )}
            </div>
            <span className="text-[9px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
          </div>
        ))}
      </div>

      {/* ── Input Bar ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Hỏi AI về khóa học, lộ trình, giảng viên, chứng chỉ..."
          disabled={isLoading}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-[7px] px-3 py-2 text-xs text-slate-900 outline-none focus:bg-white focus:border-[#0056D2] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isLoading}
          className={`p-2 rounded-[7px] text-white transition-colors cursor-pointer shadow-xs ${
            inputText.trim() && !isLoading
              ? "bg-[#0056D2] hover:bg-[#00419E]"
              : "bg-slate-200 text-slate-400 cursor-not-allowed"
          }`}
          title="Gửi câu hỏi"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
