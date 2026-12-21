  import {
  Send,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  MessageSquare,
  X,
  Compass,
  ArrowRight,
  Loader2,
  Layers,
  Globe,
  Cpu,
  Terminal,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { aiAdvisorService } from '@/services/aiAdvisor/aiAdvisor.service';
import type { AIChatMessage, AIConversationSummary } from '@/types/aiAdvisor.types';
import { AIMarkdownMessage } from '@/components/common/AIMarkdownMessage';
import { AICardList } from './components/AICardList';
import { RoadmapCard } from './components/RoadmapCard';
import { AICourseProposalCard } from './components/AICourseProposalCard';

function groupConversationsByDate(conversations: AIConversationSummary[]) {
  const groups: { [key: string]: AIConversationSummary[] } = {
    'Hôm nay': [],
    'Hôm qua': [],
    '7 ngày qua': [],
  };

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;

  conversations.forEach((conv) => {
    const convTime = new Date(conv.updatedAt || conv.createdAt || Date.now()).getTime();
    if (convTime >= todayStart) {
      groups['Hôm nay'].push(conv);
    } else if (convTime >= yesterdayStart) {
      groups['Hôm qua'].push(conv);
    } else {
      groups['7 ngày qua'].push(conv);
    }
  });

  return groups;
}

const quickPrompts = [
  {
    icon: Globe,
    title: 'Lộ trình Frontend Web',
    prompt: 'Tôi muốn tìm lộ trình học để trở thành Frontend Developer',
    category: 'Giao diện & Web',
  },
  {
    icon: Layers,
    title: 'Lộ trình Fullstack Developer',
    prompt: 'Tư vấn cho tôi lộ trình trở thành Fullstack Web Developer',
    category: 'Toàn diện',
  },
  {
    icon: Cpu,
    title: 'Định hướng AI & Khoa học Dữ liệu',
    prompt: 'Tôi muốn học làm AI Engineer và Khoa học dữ liệu',
    category: 'Trí tuệ nhân tạo',
  },
  {
    icon: Terminal,
    title: 'Lộ trình Backend Developer',
    prompt: 'Lộ trình học Backend với Node.js và Golang từ cơ bản',
    category: 'Hệ thống & Server',
  },
  {
    icon: GraduationCap,
    title: 'Tìm giảng viên & Chuyên gia',
    prompt: 'Tìm cho tôi các giảng viên tiêu biểu và chuyên môn giảng dạy trên StudyHub',
    category: 'Giảng viên & Đào tạo',
  },
];

const INITIAL_MESSAGE: AIChatMessage = {
  id: 'msg-welcome',
  role: 'assistant',
  content: `Chào bạn! 😊 Rất vui được gặp bạn tại StudyHub!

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
  timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
};

export default function AIAssistantPage() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<AIConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversationTitle, setActiveConversationTitle] = useState<string>('Đoạn chat mới');
  const [messages, setMessages] = useState<AIChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);
  const [activeToolStatus, setActiveToolStatus] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const loadConversations = async (autoSelectFirst = false) => {
    try {
      const list = await aiAdvisorService.getConversations();
      setConversations(list);
      if (autoSelectFirst && list.length > 0) {
        selectConversation(list[0].id, list[0].title);
      }
    } catch (e) {
      console.warn('Could not load conversations:', e);
    }
  };

  useEffect(() => {
    loadConversations(true);
  }, []);

  const selectConversation = async (id: string, title?: string) => {
    setActiveConversationId(id);
    setActiveConversationTitle(title || 'Cuộc hội thoại');
    setSidebarOpen(false);
    setIsLoadingConversation(true);
    try {
      const data = await aiAdvisorService.getConversationDetail(id);
      if (data && Array.isArray(data.messages) && data.messages.length > 0) {
        setMessages(data.messages);
      } else {
        setMessages([INITIAL_MESSAGE]);
      }
    } catch {
      toast.error('Không thể tải đoạn chat cũ');
    } finally {
      setIsLoadingConversation(false);
    }
  };

  const startNewChat = () => {
    setActiveConversationId(null);
    setActiveConversationTitle('Đoạn chat mới');
    setMessages([INITIAL_MESSAGE]);
    setSidebarOpen(false);
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const success = await aiAdvisorService.deleteConversation(id);
      if (success) {
        toast.success('Đã xóa đoạn chat');
        const updated = conversations.filter((c) => c.id !== id);
        setConversations(updated);
        if (activeConversationId === id) {
          if (updated.length > 0) {
            selectConversation(updated[0].id, updated[0].title);
          } else {
            startNewChat();
          }
        }
      }
    } catch {
      toast.error('Lỗi khi xóa đoạn chat');
    }
  };

  const isChatEmpty =
    messages.length === 0 || (messages.length === 1 && messages[0].role === 'assistant');

  const scrollToBottom = (smooth = true) => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    }
  };

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, isLoading, activeToolStatus]);

  const sendMessage = async (textToSend?: string) => {
    const queryText = (textToSend || input).trim();
    if (!queryText || isLoading) return;

    const userMsgId = `msg-user-${Date.now()}`;
    const userMessage: AIChatMessage = {
      id: userMsgId,
      role: 'user',
      content: queryText,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    const aiMsgId = `msg-ai-${Date.now()}`;
    const initialAiMessage: AIChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      content: '',
      structuredData: null,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isStreaming: true,
    };

    const currentMessages = isChatEmpty ? [userMessage] : [...messages, userMessage];
    setMessages([...currentMessages, initialAiMessage]);
    setInput('');
    setIsLoading(true);
    setActiveToolStatus('Đang phân tích yêu cầu...');

    let accumulatedContent = '';
    let pendingCards: any[] = [];
    let pendingStructuredData: any = null;

    try {
      await aiAdvisorService.streamChat({
        message: queryText,
        conversationId: activeConversationId || null,
        history: currentMessages.map((m) => ({ role: m.role, content: m.content })),
        onToolCall: (toolCall) => {
          if (toolCall.name === 'search_roadmaps') {
            setActiveToolStatus(`🔍 Đang tìm kiếm lộ trình "${toolCall.args?.keyword || ''}"...`);
          } else if (toolCall.name === 'get_roadmap_detail') {
            setActiveToolStatus('📖 Đang tải chi tiết các khóa học trong lộ trình...');
          } else if (toolCall.name === 'search_courses') {
            setActiveToolStatus(`📚 Đang tra cứu khóa học kỹ năng "${toolCall.args?.keyword || ''}"...`);
          } else if (toolCall.name === 'search_flashcards') {
            setActiveToolStatus(`🗂️ Đang tìm kiếm bộ thẻ ghi nhớ flashcard...`);
          } else if (toolCall.name === 'draft_roadmap') {
            setActiveToolStatus('✨ Đang tổng hợp lộ trình gợi ý và ghi nhận nhu cầu...');
          } else if (toolCall.name === 'record_career_intent') {
            setActiveToolStatus('📊 Đang ghi nhận nhu cầu học tập...');
          }
        },
        onCards: (cards) => {
          // Buffer cards until full answer is done to prevent premature display
          pendingCards = cards;
        },
        onStructuredData: (structured) => {
          // Buffer structured data until full answer is done
          pendingStructuredData = structured;
        },
        onToken: (token) => {
          setActiveToolStatus(null);
          accumulatedContent += token;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId ? { ...m, content: accumulatedContent } : m
            )
          );
        },
        onDone: (result) => {
          setActiveToolStatus(null);
          setIsLoading(false);
          if (result.conversationId) {
            setActiveConversationId(result.conversationId);
          }
          const finalCards = result.cards && result.cards.length > 0 ? result.cards : pendingCards;
          const finalStructured = result.structuredData || pendingStructuredData;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId
                ? {
                  ...m,
                  content: accumulatedContent || result.content || '',
                  cards: finalCards && finalCards.length > 0 ? finalCards : undefined,
                  structuredData: finalStructured || null,
                  isStreaming: false,
                }
                : m
            )
          );
          // Refresh conversations in sidebar to get auto-title
          loadConversations(false);
        },
        onError: (err) => {
          console.error('AI Streaming Error:', err);
          setActiveToolStatus(null);
          setIsLoading(false);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiMsgId) return m;
              const hasCards = m.cards && m.cards.length > 0;
              const fallbackText = m.cards?.[0]?.type === 'flashcard'
                ? `Dưới đây là ${m.cards.length} bộ thẻ Flashcard ôn tập phù hợp trên StudyHub dành cho bạn:`
                : m.cards?.[0]?.type === 'course'
                ? `Dưới đây là các khóa học phù hợp được đề xuất từ hệ thống StudyHub:`
                : `Dưới đây là các tài nguyên học tập được tìm thấy trên hệ thống:`;

              return {
                ...m,
                content:
                  m.content ||
                  (hasCards
                    ? fallbackText
                    : 'Xin lỗi, mình đang gặp sự cố khi xử lý câu hỏi. Bạn thử lại sau nhé.'),
                isStreaming: false,
              };
            })
          );
        },
      });
    } catch (e: any) {
      console.error('[AIAssistantPage] sendMessage error:', e);
      setActiveToolStatus(null);
      toast.error('Lỗi khi gửi tin nhắn: ' + (e.message || ''));
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                content:
                  (m.content || '') +
                  '\n\n⚠️ *Xin lỗi, mình đang gặp sự cố khi xử lý câu hỏi. Bạn thử lại sau nhé.*',
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      setActiveToolStatus(null);
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m))
      );
    }
  };

  const copyToClipboard = (text: string, msgId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(msgId);
    toast.success('Đã sao chép nội dung vào bộ nhớ tạm!');
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const groupedConversations = groupConversationsByDate(conversations);

  return (
    <div className="w-full space-y-4 font-sans text-foreground">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight flex items-center gap-2">
            Chat AI
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 font-medium">
            Nhập mục tiêu nghề nghiệp của bạn. Trợ lý AI sẽ tra cứu dữ liệu khóa học chính thức trên StudyHub hoặc thiết kế lộ trình đề xuất tối ưu nhất.
          </p>
        </div>
      </div>

      <div className="w-full h-[calc(100vh-210px)] min-h-[600px] bg-card flex rounded-xl overflow-hidden border border-border shadow-xs font-sans relative">
        {/* ── LEFT SIDEBAR: History Sessions ────────────────────── */}
        <div
          className={cn(
            'w-72 shrink-0 border-r bg-card flex flex-col z-30 transition-all duration-200',
            sidebarOpen
              ? 'fixed inset-y-0 left-0 top-16 bg-card shadow-2xl z-50 md:static md:top-auto md:shadow-none'
              : 'hidden md:flex'
          )}
        >
          <div className="flex h-full flex-col p-4">
            {/* Top Button New Chat */}
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b">
              <Button
                onClick={startNewChat}
                variant="default"
                className="w-full justify-start gap-2 shadow-xs font-semibold bg-[#0056D2] hover:bg-[#00419E] text-white rounded-[7px] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Đoạn chat mới</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Session List Grouped by Date (Like ChatGPT) */}
            <div className="flex-1 overflow-y-auto py-2 space-y-3.5 scrollbar-thin">
              {Object.entries(groupedConversations).map(([groupTitle, items]) => {
                if (items.length === 0) return null;
                return (
                  <div key={groupTitle} className="space-y-1">
                    <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      <span>{groupTitle}</span>
                    </div>
                    {items.map((conv) => {
                      const isActive = conv.id === activeConversationId;
                      return (
                        <div
                          key={conv.id}
                          onClick={() => selectConversation(conv.id, conv.title)}
                          className={cn(
                            'group relative flex cursor-pointer items-center justify-between rounded-[7px] px-2.5 py-2 text-xs transition-all',
                            isActive
                              ? 'bg-[#0056D2]/10 font-bold text-[#0056D2] border border-[#0056D2]/25 shadow-2xs'
                              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <MessageSquare
                              className={cn(
                                'h-3.5 w-3.5 shrink-0',
                                isActive ? 'text-[#0056D2]' : 'text-slate-400 group-hover:text-slate-600'
                              )}
                            />
                            <span className="truncate">{conv.title}</span>
                          </div>
                          <button
                            onClick={(e) => deleteConversation(conv.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity rounded cursor-pointer"
                            title="Xóa đoạn chat này"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {conversations.length === 0 && (
                <div className="py-8 px-3 text-center text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-slate-600">Chưa có đoạn chat nào</p>
                  <p className="text-[11px] text-muted-foreground/80">
                    Bắt đầu hỏi AI để lưu lịch sử (lưu trữ trong 7 ngày gần nhất).
                  </p>
                </div>
              )}
            </div>

            {/* Sidebar Footer */}
            <div className="border-t pt-2.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>Lưu trữ & tự động xóa sau 7 ngày</span>
              </div>
            </div>
          </div>
        </div>

        {/* Backdrop for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── MAIN CHAT AREA ────────────────────────────────────── */}
        <div className="flex flex-1 flex-col h-full overflow-hidden bg-background">
          {/* Chat Topbar */}
          <div className="flex items-center justify-between border-b px-4 py-3 bg-card/50 backdrop-blur-xs shrink-0">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="md:hidden"
                onClick={() => setSidebarOpen(true)}
              >
                <MessageSquare className="h-4 w-4" />
              </Button>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 via-primary/10 to-transparent border border-primary/20 text-primary">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  StudyHub AI
                 
                </h2>
                <p className="text-xs text-muted-foreground truncate max-w-xs md:max-w-md">
                  {activeConversationTitle || 'Tư vấn lộ trình học tập'}
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={startNewChat}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Làm mới</span>
            </Button>
          </div>

          {/* Chat Message Stream Scrollview */}
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
            {isLoadingConversation ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs font-medium">Đang tải đoạn chat cũ...</span>
              </div>
            ) : (
              <>
                {/* Quick Prompts Hero (When empty) */}
                {isChatEmpty && (
                  <div className="mx-auto max-w-3xl py-6">
                    <div className="text-center mb-8">
                      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary to-violet-600 text-white shadow-xl shadow-primary/25">
                        <Compass className="h-7 w-7" />
                      </div>
                      <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                        Định hướng & Lộ trình Học tập AI
                      </h1>
                      <p className="mt-2 text-sm text-muted-foreground max-w-lg mx-auto">
                        Nhập mục tiêu nghề nghiệp của bạn. Trợ lý AI sẽ tra cứu dữ liệu khóa học chính thức trên StudyHub hoặc thiết kế lộ trình đề xuất tối ưu nhất.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {quickPrompts.map((item, idx) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={idx}
                            onClick={() => sendMessage(item.prompt)}
                            className="group flex flex-col justify-between rounded-2xl border border-border/60 bg-card/60 p-4 text-left transition-all hover:border-primary/40 hover:bg-card hover:shadow-lg hover:scale-[1.01] cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                <Icon className="h-5 w-5" />
                              </div>
                              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                                {item.category}
                              </span>
                            </div>
                            <div className="mt-3">
                              <h4 className="font-semibold text-foreground text-sm group-hover:text-primary transition-colors">
                                {item.title}
                              </h4>
                              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                                "{item.prompt}"
                              </p>
                            </div>
                            <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                              <span>Hỏi AI ngay</span>
                              <ArrowRight className="h-3 w-3" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Messages Sequence */}
                <div className="mx-auto max-w-3xl space-y-8 w-full">
                  {messages.map((message) => {
                    const isUser = message.role === 'user';

                    return (
                      <div key={message.id} className="w-full">
                        {isUser ? (
                          <div className="flex justify-end w-full">
                            <div className="bg-[#f4f4f4] dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-[22px] px-5 py-3 max-w-[85%] sm:max-w-[75%] text-[15px] leading-relaxed shadow-2xs font-normal">
                              <p className="whitespace-pre-wrap">{message.content}</p>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="flex gap-3.5 items-start w-full group rounded-[7px] bg-white p-3.5 sm:p-4 shadow-xs text-slate-900"
                            style={{ border: '1px solid black', borderRadius: '7px' }}
                          >
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0056D2] text-white font-bold shadow-xs mt-0.5">
                              <Sparkles className="h-3.5 w-3.5" />
                            </div>
                            <div className="flex-1 min-w-0 space-y-2.5">
                              {/* 1. Render Markdown content FIRST */}
                              {message.content ? (
                                <AIMarkdownMessage
                                  content={message.content}
                                  onNavigate={(path) => {
                                    const targetPath = path.replace(/^https?:\/\/[^\/]+/, '');
                                    navigate(targetPath);
                                  }}
                                  onCopyCode={(code) => copyToClipboard(code, 'code-' + Date.now())}
                                  size="md"
                                />
                              ) : message.isStreaming ? (
                                <div className="flex items-center gap-2.5 py-1 text-sm text-slate-500">
                                  <Loader2 className="h-4 w-4 animate-spin text-[#0056D2]" />
                                  <span className="font-medium text-xs">
                                    {activeToolStatus || 'Đang phản hồi...'}
                                  </span>
                                </div>
                              ) : null}

                              {/* 2. Render AI Course Proposal Card (Only when complete) */}
                              {!message.isStreaming && message.structuredData?.type === 'ai_course_proposal' && message.structuredData.data && (
                                <AICourseProposalCard
                                  proposal={message.structuredData.data}
                                  onAskMore={(q) => sendMessage(q)}
                                />
                              )}

                              {/* 3. Render Roadmap Card (Only when complete) */}
                              {!message.isStreaming &&
                                (message.structuredData?.type === 'roadmap' ||
                                  message.structuredData?.type === 'draft_proposal' ||
                                  (!message.structuredData?.type && message.structuredData?.data?.steps)) &&
                                message.structuredData?.data && (
                                  <RoadmapCard
                                    data={message.structuredData.data}
                                    onAskMore={(q) => sendMessage(q)}
                                  />
                                )}

                              {/* 4. Render Entity Cards List (Courses, Flashcards, Roadmaps, Quizzes, Certificates) */}
                              {!message.isStreaming && message.cards && message.cards.length > 0 && (
                                <AICardList
                                  cards={message.cards}
                                  onNavigate={(path) => {
                                    const targetPath = path.replace(/^https?:\/\/[^\/]+/, '');
                                    navigate(targetPath);
                                  }}
                                />
                              )}

                              {/* Bubble footer actions */}
                              {!message.isStreaming && message.content && (
                                <div className="flex items-center gap-3 pt-1 text-xs text-slate-400 opacity-80 group-hover:opacity-100 transition-opacity">
                                  <span>{message.timestamp}</span>
                                  <button
                                    onClick={() => copyToClipboard(message.content, message.id)}
                                    className="flex items-center gap-1 hover:text-slate-700 transition-colors cursor-pointer py-0.5 px-1.5 rounded hover:bg-slate-100"
                                    title="Sao chép nội dung"
                                  >
                                    {copiedMessageId === message.id ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        <span className="text-emerald-600 font-medium">Đã sao chép</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        <span>Sao chép</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                </div>
              </>
            )}
          </div>

          {/* Chat Input Bar */}
          <div className="border-t bg-card/80 backdrop-blur-md p-2.5 sm:p-3">
            <div className="mx-auto max-w-3xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="relative flex items-center gap-2 rounded-[7px] border border-slate-300 bg-white p-1.5 shadow-2xs focus-within:border-[#0056D2] focus-within:ring-1 focus-within:ring-[#0056D2]/20 transition-all"
                style={{ borderRadius: '7px' }}
              >
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  rows={1}
                  placeholder="Hỏi AI về khóa học, lộ trình, tìm giảng viên, chứng chỉ..."
                  className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-muted-foreground/70 focus:outline-hidden"
                />

                <Button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  size="icon"
                  className="h-8 w-8 shrink-0 rounded-[7px] bg-[#0056D2] text-white shadow-xs hover:bg-[#00419E] transition-all disabled:opacity-50 cursor-pointer"
                  style={{ borderRadius: '7px' }}
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </Button>
              </form>

             
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
