import { useState, useEffect } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
} from "lucide-react";

export interface LightboxMediaItem {
  url: string;
  type: "image" | "video" | string;
  name?: string;
}

interface ChatLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: LightboxMediaItem[];
  initialIndex?: number;
}

export default function ChatLightboxModal({
  isOpen,
  onClose,
  items,
  initialIndex = 0,
}: ChatLightboxModalProps) {
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const [scale, setScale] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setScale(1);
    setRotation(0);
  }, [initialIndex, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentIndex, items.length]);

  if (!isOpen || items.length === 0) return null;

  const currentItem = items[currentIndex] || items[0];
  const isImage =
    currentItem.type === "image" ||
    Boolean(currentItem.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i));
  const isVideo =
    currentItem.type === "video" ||
    Boolean(currentItem.url?.match(/\.(mp4|webm|ogg|mov)/i));

  const handlePrev = () => {
    setScale(1);
    setRotation(0);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
  };

  const handleNext = () => {
    setScale(1);
    setRotation(0);
    setCurrentIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
  };

  const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setScale((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  return (
    <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-fadeIn font-sans text-white select-none">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 truncate max-w-[60%]">
          <FileText className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="truncate">{currentItem.name || `Tệp ${currentIndex + 1}/${items.length}`}</span>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-3">
          {isImage && (
            <>
              <button
                onClick={handleZoomIn}
                className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                title="Phóng to (+)"
              >
                <ZoomIn className="w-5 h-5" />
              </button>
              <button
                onClick={handleZoomOut}
                className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                title="Thu nhỏ (-)"
              >
                <ZoomOut className="w-5 h-5" />
              </button>
              <button
                onClick={handleRotate}
                className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                title="Xoay 90°"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            </>
          )}

          <a
            href={currentItem.url}
            target="_blank"
            rel="noreferrer"
            download={currentItem.name || "download"}
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            title="Tải xuống"
          >
            <Download className="w-5 h-5" />
          </a>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors ml-2"
            title="Đóng (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main View Area */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden my-4">
        {/* Navigation Arrows */}
        {items.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              className="absolute left-2 sm:left-6 z-20 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/20 transition-all hover:scale-105"
              title="Xem ảnh trước (←)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-2 sm:right-6 z-20 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/20 transition-all hover:scale-105"
              title="Xem ảnh kế tiếp (→)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Media Container */}
        <div className="max-w-full max-h-full flex items-center justify-center transition-transform duration-200">
          {isImage ? (
            <img
              src={currentItem.url}
              alt={currentItem.name || "Media"}
              style={{
                transform: `scale(${scale}) rotate(${rotation}deg)`,
              }}
              className="max-w-[85vw] max-h-[75vh] object-contain rounded-lg shadow-2xl transition-transform duration-200"
            />
          ) : isVideo ? (
            <video
              src={currentItem.url}
              controls
              autoPlay
              className="max-w-[85vw] max-h-[75vh] rounded-lg shadow-2xl"
            />
          ) : (
            <div className="flex flex-col items-center gap-4 bg-slate-800/80 p-8 rounded-xl border border-white/10">
              <FileText className="w-16 h-16 text-blue-400" />
              <p className="text-sm font-semibold">{currentItem.name || "Tệp không hỗ trợ xem trước"}</p>
              <a
                href={currentItem.url}
                target="_blank"
                rel="noreferrer"
                download
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Tải về máy
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-center gap-2 text-xs text-slate-400 font-medium z-10">
        <span>
          {currentIndex + 1} / {items.length}
        </span>
      </div>
    </div>
  );
}
