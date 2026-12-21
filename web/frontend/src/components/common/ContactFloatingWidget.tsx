import { useState } from "react";
import { Sparkles, X, ExternalLink, Copy, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FloatingAIChatModal from "@/components/common/FloatingAIChatModal";

// Official High-Res Zalo Vector Logo
function ZaloIcon({ className = "w-7 h-7", size }: { className?: string; size?: number }) {
  const [imgError, setImgError] = useState(false);
  const style = size ? { width: size, height: size } : undefined;

  if (!imgError) {
    return (
      <img
        src="https://upload.wikimedia.org/wikipedia/commons/9/91/Icon_of_Zalo.svg"
        alt="Zalo"
        onError={() => setImgError(true)}
        className={`${className} object-contain select-none filter drop-shadow-xs`}
        style={style}
      />
    );
  }

  return (
    <svg viewBox="0 0 100 100" className={className} style={style} fill="none">
      <rect width="100" height="100" rx="30" fill="#0068FF" />
      <path
        d="M50 18C31.5 18 16.5 30 16.5 45C16.5 52.5 21.2 59 28.5 63.5L26.9 71C26.7 71.8 27.6 72.4 28.2 71.9L34.7 67.5C39.3 69.3 44.5 70.5 50 70.5C68.5 70.5 83.5 58.5 83.5 43.5C83.5 28.5 68.5 18 50 18Z"
        fill="white"
      />
      <text
        x="50"
        y="45"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#0068FF"
        fontSize="22"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        Zalo
      </text>
    </svg>
  );
}

// Official FontAwesome Facebook Brand Icon (White 'f' on blue background)
function FacebookIcon({ className = "w-6 h-6", size }: { className?: string; size?: number }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <svg
      viewBox="0 0 320 512"
      fill="currentColor"
      className={className}
      style={style}
    >
      <path d="M279.14 288l14.22-92.66h-88.91v-60.13c0-25.35 12.42-50.06 52.24-50.06h40.42V6.26S260.43 0 225.36 0c-73.22 0-121.08 44.38-121.08 124.72v70.62H22.89V288h81.39v224h100.17V288z" />
    </svg>
  );
}

// Chat AI Sparkles Avatar Icon with glowing online status badge
function ChatAIIcon({ className = "w-6 h-6", size }: { className?: string; size?: number }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <div className="relative flex items-center justify-center">
      <Sparkles className={className} style={style} />
      <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border border-white"></span>
      </span>
    </div>
  );
}

interface ContactItem {
  id: string;
  name: string;
  subtitle: string;
  icon: any;
  iconSize?: number;
  color: string;
  hoverBg: string;
  badgeBg: string;
  badgeText: string;
  link: string;
  value: string;
  isInternal?: boolean;
}

const CONTACTS: ContactItem[] = [
  {
    id: "zalo",
    name: "Chat Zalo Hỗ Trợ",
    subtitle: "Tư vấn khóa học & học phí (24/7)",
    icon: ZaloIcon,
    iconSize: 44,
    color: "bg-[#0068FF] text-white shadow-blue-500/25",
    hoverBg: "hover:bg-[#0056D2]",
    badgeBg: "bg-sky-50",
    badgeText: "text-[#0068FF]",
    link: "https://zalo.me/0988123456",
    value: "0988.123.456",
  },
  {
    id: "facebook",
    name: "Facebook Fanpage",
    subtitle: "Cộng đồng & Tin tức StudyHub",
    icon: FacebookIcon,
    iconSize: 26,
    color: "bg-[#1877F2] text-white shadow-blue-600/25",
    hoverBg: "hover:bg-[#1565C0]",
    badgeBg: "bg-blue-50",
    badgeText: "text-[#1877F2]",
    link: "https://facebook.com/studyhub",
    value: "facebook.com/studyhub",
  },
  {
    id: "chatai",
    name: "Trợ Lý Chat AI",
    subtitle: "Giải đáp thắc mắc bài học 24/7",
    icon: ChatAIIcon,
    iconSize: 26,
    color: "bg-gradient-to-tr from-[#0056D2] via-blue-600 to-indigo-600 text-white shadow-indigo-500/25",
    hoverBg: "hover:opacity-95",
    badgeBg: "bg-indigo-50",
    badgeText: "text-[#0056D2]",
    link: "#",
    value: "Trợ lý AI StudyHub",
    isInternal: true,
  },
];

export default function ContactFloatingWidget() {
  const navigate = useNavigate();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeModalItem, setActiveModalItem] = useState<ContactItem | null>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const handleCopy = (item: ContactItem) => {
    navigator.clipboard.writeText(item.value);
    setCopiedId(item.id);
    toast.success(`Đã sao chép ${item.name}: ${item.value}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <>
      {/* ── Floating AI Chat Mini Modal ── */}
      <FloatingAIChatModal isOpen={isAiModalOpen} onClose={() => setIsAiModalOpen(false)} />

      {/* ── Fixed Floating Circular Contact Widget (Positioned at Bottom Right) ── */}
      <div className="fixed right-4 sm:right-6 bottom-6 z-40 flex flex-col gap-3 items-end">
        {CONTACTS.map((item) => {
          const Icon = item.icon;
          const isHovered = hoveredId === item.id;

          return (
            <div
              key={item.id}
              className="relative flex items-center group"
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {/* Tooltip on Hover (Sliding out from left) */}
              <div
                className={`absolute right-full mr-3 whitespace-nowrap bg-white border border-slate-200/90 rounded-[7px] py-1.5 px-3 shadow-lg flex items-center gap-2.5 transition-all duration-200 pointer-events-none origin-right ${
                  isHovered
                    ? "opacity-100 scale-100 translate-x-0"
                    : "opacity-0 scale-95 translate-x-2"
                }`}
              >
                <div className="text-left space-y-0.5">
                  <p className="text-xs font-bold text-slate-900 leading-tight">{item.name}</p>
                  <p className="text-[10px] font-semibold text-slate-500">{item.subtitle}</p>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-[4px] border ${item.badgeBg} ${item.badgeText}`}
                >
                  {item.isInternal ? "Hỗ trợ AI" : "Liên hệ"}
                </span>
              </div>

              {/* Circular Contact Button */}
              <button
                type="button"
                data-ai-chat-button={item.id === "chatai" ? "true" : undefined}
                onClick={() => {
                  if (item.id === "chatai") {
                    setIsAiModalOpen((prev) => !prev);
                  } else if (item.isInternal) {
                    navigate(item.link);
                  } else if (item.link.startsWith("http") || item.link.startsWith("tel")) {
                    window.open(item.link, "_blank");
                  } else {
                    setActiveModalItem(item);
                  }
                }}
                className={`h-12 w-12 sm:h-13 sm:w-13 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer group-hover:scale-110 active:scale-95 border border-white/30 ${item.color} ${item.hoverBg} ${
                  item.id === "chatai" && isAiModalOpen ? "ring-3 ring-[#0056D2] ring-offset-2 scale-105" : ""
                }`}
                title={item.name}
              >
                <Icon size={item.iconSize || 25} className="transition-transform duration-200 group-hover:rotate-6" />
              </button>
            </div>
          );
        })}
      </div>

      {/* ── Quick Detail Modal if needed ── */}
      {activeModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[7px] border border-slate-200 max-w-sm w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`h-8 w-8 rounded-[7px] flex items-center justify-center ${activeModalItem.color}`}
                >
                  <activeModalItem.icon size={activeModalItem.id === 'zalo' ? 26 : 16} />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">{activeModalItem.name}</h3>
              </div>
              <button
                onClick={() => setActiveModalItem(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-[7px] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-[7px] p-3 text-center space-y-1">
              <p className="text-xs font-semibold text-slate-500">{activeModalItem.subtitle}</p>
              <p className="text-sm font-mono font-extrabold text-slate-900 select-all">
                {activeModalItem.value}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleCopy(activeModalItem)}
                className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-2 px-3 rounded-[7px] text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                {copiedId === activeModalItem.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                {copiedId === activeModalItem.id ? "Đã sao chép" : "Sao chép"}
              </button>
              <a
                href={activeModalItem.link}
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2 px-3 rounded-[7px] text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <ExternalLink size={14} /> Mở liên kết
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
