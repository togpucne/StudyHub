import React, { useRef, useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import type { FieldData } from "@/services/course/field.service";

interface CategoryCardsSliderProps {
  fields: FieldData[];
}

export default function CategoryCardsSlider({ fields }: CategoryCardsSliderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftBtn, setShowLeftBtn] = useState(false);
  const [showRightBtn, setShowRightBtn] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);
  const [hasMoved, setHasMoved] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setShowLeftBtn(scrollLeft > 4);
    setShowRightBtn(scrollLeft + clientWidth < scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;

    const handleResize = () => checkScroll();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [fields, checkScroll]);

  const handleScroll = () => {
    checkScroll();
  };

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.7, 300);
    el.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const el = scrollRef.current;
    if (!el) return;
    setIsDragging(true);
    setHasMoved(false);
    setStartX(e.pageX - el.offsetLeft);
    setScrollLeftState(el.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const el = scrollRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(walk) > 5) {
      setHasMoved(true);
    }
    el.scrollLeft = scrollLeftState - walk;
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if (hasMoved) {
      e.preventDefault();
    }
  };

  if (!fields || fields.length === 0) {
    return (
      <div className="rounded-[7px] bg-white border border-slate-200/80 p-6 text-slate-500 text-sm text-center">
        Đang tải lĩnh vực... hoặc không có lĩnh vực nào trong cơ sở dữ liệu.
      </div>
    );
  }

  return (
    <div className="relative group select-none">
      {/* Left Scroll Button */}
      {showLeftBtn && (
        <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center pl-1 pr-6 bg-gradient-to-r from-slate-50/90 via-slate-50/70 to-transparent pointer-events-none rounded-l-[7px]">
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-label="Cuộn sang trái"
            className="pointer-events-auto p-2 rounded-full bg-white border border-slate-200 shadow-md text-slate-700 hover:text-[#0056D2] hover:border-blue-300 hover:bg-blue-50/50 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Right Scroll Button */}
      {showRightBtn && (
        <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center pr-1 pl-6 bg-gradient-to-l from-slate-50/90 via-slate-50/70 to-transparent pointer-events-none rounded-r-[7px]">
          <button
            type="button"
            onClick={() => scroll("right")}
            aria-label="Cuộn sang phải"
            className="pointer-events-auto p-2 rounded-full bg-white border border-slate-200 shadow-md text-slate-700 hover:text-[#0056D2] hover:border-blue-300 hover:bg-blue-50/50 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Slider list */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className={`flex items-center gap-3 overflow-x-auto scroll-smooth py-1 px-0.5 ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {fields.map((field) => (
          <Link
            key={field._id || field.slug || field.name}
            to={`/student/courses?category=${encodeURIComponent(field.name)}`}
            onClick={handleCardClick}
            className="bg-white hover:bg-blue-50/50 border border-slate-200/80 hover:border-blue-300 rounded-[7px] p-3.5 flex flex-col items-center justify-center text-center transition-all duration-200 shadow-xs hover:shadow-sm group/card flex-shrink-0 w-36 sm:w-40 select-none"
          >
            <div className="h-10 w-10 rounded-[7px] bg-blue-50 text-[#0056D2] group-hover/card:bg-[#0056D2] group-hover/card:text-white flex items-center justify-center transition-colors mb-2">
              <Layers className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover/card:text-[#0056D2] transition-colors line-clamp-1 w-full truncate">
              {field.name}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5 w-full truncate">
              {field.courseCount != null ? `${field.courseCount} khóa học` : field.description || "Lĩnh vực"}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
