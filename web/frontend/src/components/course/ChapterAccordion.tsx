import { CheckCircle2, ChevronRight } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Chapter } from "@/types";
import { cn } from "@/lib/utils";

interface ChapterAccordionProps {
  chapters: Chapter[];
  activePostId?: string;
}

export function ChapterAccordion({ chapters }: ChapterAccordionProps) {
  const { courseId } = useParams();
  const location = useLocation();
  const roleBase = location.pathname.startsWith("/teacher") ? "/teacher" : "/student";

  return (
    <div className="space-y-1">
      {chapters.map((chapter, index) => {
        // Link to the first post/item of the chapter, or the chapter's ID directly
        const targetPostId = chapter.items[0]?.id ?? `post-ch-${index + 1}`;
        const href = `${roleBase}/courses/${courseId}/posts/${targetPostId}`;
        const isActive = location.pathname.includes(`/posts/${targetPostId}`) || (index === 0 && (location.pathname.endsWith("/posts") || location.pathname.endsWith("/posts/")));

        return (
          <Link
            key={chapter.id}
            to={href}
            className={cn(
              "flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all group",
              isActive
                ? "bg-blue-50 text-[#0056D2] border border-blue-100/80 shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-1">
              <div
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold transition-colors",
                  isActive ? "bg-[#0056D2] text-white" : "bg-slate-100 text-slate-500 group-hover:bg-blue-100 group-hover:text-[#0056D2]"
                )}
              >
                {index + 1}
              </div>
              <span className="truncate text-left leading-tight">{chapter.title}</span>
            </div>

            {isActive ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0056D2]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            )}
          </Link>
        );
      })}
    </div>
  );
}
