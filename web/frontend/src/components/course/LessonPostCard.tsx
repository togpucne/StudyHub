import { Bookmark, Highlighter, StickyNote } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FileAttachmentGrid } from "@/components/course/FileAttachmentCard";
import type { LessonPost, LessonSection } from "@/types";
import { formatRelativeTime, getInitials } from "@/lib/utils";

interface LessonPostCardProps {
  post: LessonPost;
  courseId: string;
  expanded?: boolean;
}

function renderParagraphs(text: string) {
  if (/<(h1|h2|h3|div|span|p|ul|ol|table|blockquote|pre|code|u|strong|em)/i.test(text)) {
    return (
      <div
        className="prose prose-slate max-w-none space-y-3 leading-[1.8] text-[15px] text-foreground/90"
        dangerouslySetInnerHTML={{ __html: text }}
      />
    );
  }

  return text.split("\n\n").map((para, i) => (
    <p key={i} className="text-muted-foreground leading-[1.8] mb-4 text-[15px]">
      {para}
    </p>
  ));
}

function renderSection(section: LessonSection) {
  return (
    <section key={section.id} className="scroll-mt-24" id={section.id}>
      {section.heading && (
        <h3 className="text-lg font-bold text-foreground mt-8 mb-4 pb-2 border-b">
          {section.heading}
        </h3>
      )}
      {renderParagraphs(section.content)}
      {section.table && (
        <pre className="my-4 rounded-xl bg-muted/60 border p-4 text-xs sm:text-sm overflow-x-auto font-mono leading-relaxed text-foreground/80">
          {section.table}
        </pre>
      )}
      {section.codeBlock && (
        <pre className="my-4 rounded-xl bg-[#1e1e2e] text-[#cdd6f4] p-4 text-xs sm:text-sm overflow-x-auto font-mono leading-relaxed">
          <code>{section.codeBlock}</code>
        </pre>
      )}
    </section>
  );
}

export function LessonPostCard({ post, courseId, expanded = false }: LessonPostCardProps) {
  const [saved, setSaved] = useState(post.bookmarked ?? false);
  const [noted, setNoted] = useState(false);

  const isAnnouncement = post.postType === "announcement";

  const body = (
    <article className="rounded-2xl border bg-card overflow-hidden shadow-card">
      {isAnnouncement && (
        <div className="px-6 py-2 bg-amber-50 border-b border-amber-100 text-xs font-semibold text-amber-700 uppercase tracking-wider">
          📢 Thông báo từ giảng viên
        </div>
      )}

      <div className="p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <Avatar className="h-10 w-10">
            <AvatarImage src={post.authorAvatar} />
            <AvatarFallback>{getInitials(post.author)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-semibold">{post.author}</p>
            <p className="text-xs text-muted-foreground">{formatRelativeTime(post.publishedAt)}</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold mb-6 tracking-tight">{post.title}</h2>

        {post.sections ? (
          <div>{post.sections.map(renderSection)}</div>
        ) : (
          <>
            {renderParagraphs(post.content)}
            {post.codeBlock && (
              <pre className="mt-4 rounded-xl bg-[#1e1e2e] text-[#cdd6f4] p-4 text-sm overflow-x-auto font-mono leading-relaxed">
                <code>{post.codeBlock}</code>
              </pre>
            )}
          </>
        )}

        {post.attachments.length > 0 && (
          <div className="mt-8 pt-6 border-t">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Tài liệu đính kèm
            </p>
            <FileAttachmentGrid attachments={post.attachments} />
          </div>
        )}
      </div>

      {/* Student tools — bookmark & notes only, no comments */}
      <div className="px-6 py-3 border-t bg-muted/20 flex items-center gap-2">
        <button
          onClick={() => setSaved(!saved)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
            saved ? "text-brand bg-brand/10" : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
          {saved ? "Đã lưu" : "Lưu bài"}
        </button>
        <button
          onClick={() => setNoted(!noted)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
            noted ? "text-amber-600 bg-amber-50" : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <StickyNote className="h-4 w-4" />
          Ghi chú
        </button>
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-muted transition-colors">
          <Highlighter className="h-4 w-4" />
          Đánh dấu
        </button>
      </div>

      {noted && expanded && (
        <div className="px-6 pb-6">
          <textarea
            className="w-full min-h-[100px] rounded-xl border bg-background p-4 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand/30"
            placeholder="Ghi chú cá nhân của bạn (chỉ bạn thấy)..."
          />
        </div>
      )}
    </article>
  );

  if (expanded) return body;

  return (
    <Link to={`/student/courses/${courseId}/posts/${post.id}`} className="block hover:opacity-[0.98] transition-opacity">
      {body}
    </Link>
  );
}
