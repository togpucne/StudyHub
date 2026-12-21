import { ChevronDown, ClipboardList, FileText, Layers, Lock, PenLine, PlayCircle } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Chapter, ChapterItem } from "@/types";
import { cn } from "@/lib/utils";

const itemIcons = {
  lesson: PlayCircle,
  flashcard: Layers,
  quiz: ClipboardList,
  document: FileText,
  assignment: PenLine,
};

interface ChapterNavSidebarProps {
  chapters: Chapter[];
  activePostId?: string;
  mobile?: boolean;
  onItemClick?: () => void;
  learnBase?: string;
}

export function ChapterNavSidebar({
  chapters,
  activePostId,
  mobile,
  onItemClick,
  learnBase,
}: ChapterNavSidebarProps) {
  const { courseId } = useParams();
  const location = useLocation();
  const isTeacher = location.pathname.startsWith("/teacher");
  const roleBase = isTeacher ? "/teacher" : "/student";
  const base = learnBase ?? `${roleBase}/courses/${courseId}/learn`;
  const [expanded, setExpanded] = useState<string[]>(
    chapters.filter((ch) =>
      ch.items.some((item) => item.id === activePostId)
    ).map((ch) => ch.id).length > 0
      ? chapters.filter((ch) => ch.items.some((item) => item.id === activePostId)).map((ch) => ch.id)
      : [chapters[0]?.id ?? ""]
  );

  const toggle = (id: string) => {
    setExpanded((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const getItemLink = (item: ChapterItem) => {
    const courseBase = `${roleBase}/courses/${courseId}`;
    if (item.type === "flashcard") return `${courseBase}/flashcards`;
    if (item.type === "quiz") return `${courseBase}/quizzes`;
    if (item.type === "document") return `${courseBase}/documents`;
    if (item.type === "assignment") return `${courseBase}/posts`;
    return `${base}/${item.id}`;
  };

  const getChapterProgress = (chapter: Chapter) => {
    const lessons = chapter.items.filter((i) => i.type === "lesson" && !i.locked);
    if (lessons.length === 0) return 0;
    const done = lessons.filter((i) => i.completed).length;
    return Math.round((done / lessons.length) * 100);
  };

  return (
    <div className={cn("flex flex-col", mobile ? "h-full" : "h-full min-h-0")}>
      <div className="border-b border-border px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Nội dung khóa học
        </p>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {chapters.map((chapter) => {
          const isOpen = expanded.includes(chapter.id);
          const progress = getChapterProgress(chapter);
          return (
            <div key={chapter.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggle(chapter.id)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-muted/50"
              >
                <span className="truncate pr-2">{chapter.title}</span>
                <div className="flex shrink-0 items-center gap-2">
                  {progress > 0 && (
                    <span className="text-[10px] font-medium text-emerald-600">{progress}%</span>
                  )}
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </div>
              </button>
              {isOpen && (
                <div className="ml-2 space-y-0.5 border-l-2 border-brand/20 pb-2 pl-2">
                  {chapter.items.map((item) => {
                    const Icon = itemIcons[item.type];
                    const isActive = activePostId === item.id;
                    const isLocked = item.locked;

                    if (isLocked) {
                      return (
                        <div
                          key={item.id}
                          className="flex cursor-not-allowed items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground/50"
                        >
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.title}</span>
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={item.id}
                        to={getItemLink(item)}
                        onClick={onItemClick}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all",
                          isActive
                            ? "border-l-2 border-brand bg-brand/10 font-semibold text-brand -ml-[2px] pl-[10px]"
                            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                          item.completed && !isActive && "text-emerald-600"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.title}</span>
                        {item.completed && (
                          <span className="ml-auto text-[10px] text-emerald-500">✓</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
