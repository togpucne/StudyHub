import type { LessonPost, LessonSection } from "@/types";
import { cn } from "@/lib/utils";

// Convert raw Markdown syntax (### H3, **bold**, *italic*, > blockquote, ![img](src)) into clean HTML
function parseMarkdownToHtml(markdown: string): string {
  if (!markdown) return "";

  // If already contains HTML tags, return directly
  if (/<(h1|h2|h3|div|span|p|ul|ol|table|blockquote|pre|code|u|strong|em|img)/i.test(markdown)) {
    return markdown;
  }

  let html = markdown
    // Headers
    .replace(/^### (.*$)/gim, '<h3 className="text-lg font-bold text-slate-900 mt-6 mb-2">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 className="text-xl font-extrabold text-slate-900 mt-8 mb-3 pb-2 border-b border-slate-100">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 className="text-2xl font-extrabold text-slate-900 mt-8 mb-4">$1</h1>')

    // Images ![alt](url)
    .replace(/!\[(.*?)\]\((.*?)\)/gim, '<img src="$2" alt="$1" className="my-4 rounded-2xl max-w-full h-auto border border-slate-200 shadow-sm" />')

    // Blockquotes > quote
    .replace(/^\> (.*$)/gim, '<blockquote className="my-4 border-l-4 border-[#0056D2] bg-blue-50/70 p-4 rounded-r-2xl text-xs font-semibold text-slate-700">$1</blockquote>')

    // Bold **text** or __text__
    .replace(/\*\*(.*?)\*\*/g, '<strong className="font-extrabold text-slate-900">$1</strong>')
    .replace(/__(.*?)__/g, '<strong className="font-extrabold text-slate-900">$1</strong>')

    // Italic *text* or _text_
    .replace(/\*(.*?)\*/g, '<em className="italic text-slate-800">$1</em>')

    // Inline code `code`
    .replace(/`([^`]+)`/g, '<code className="bg-slate-100 text-[#0056D2] font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200">$1</code>')

    // Bullet lists - item
    .replace(/^\- (.*$)/gim, '<li className="ml-4 list-disc text-sm text-slate-700 leading-relaxed">$1</li>')

    // Paragraph breaks
    .replace(/\n\n/g, '</p><p className="my-3 text-sm leading-relaxed text-slate-700">');

  return `<p className="my-3 text-sm leading-relaxed text-slate-700">${html}</p>`;
}

function renderParagraphs(text: string) {
  const parsedHtml = parseMarkdownToHtml(text);
  return (
    <div
      className="lesson-prose space-y-3"
      dangerouslySetInnerHTML={{ __html: parsedHtml }}
    />
  );
}

function renderSection(section: LessonSection) {
  return (
    <section key={section.id} className="scroll-mt-24 space-y-3" id={section.id}>
      {section.heading && (
        <h2 className="text-xl font-extrabold text-slate-900 border-b border-slate-100 pb-2">{section.heading}</h2>
      )}
      {renderParagraphs(section.content)}
      {section.table && (
        <pre className="my-4 rounded-xl bg-slate-900 text-slate-100 p-4 text-xs font-mono overflow-x-auto">
          {section.table}
        </pre>
      )}
      {section.codeBlock && (
        <pre className="my-4 rounded-xl bg-slate-950 text-emerald-400 p-4 text-xs font-mono overflow-x-auto border border-slate-800 shadow-inner">
          <code>{section.codeBlock}</code>
        </pre>
      )}
    </section>
  );
}

interface LessonProseProps {
  post: Pick<LessonPost, "title" | "content" | "sections" | "codeBlock">;
  showTitle?: boolean;
  className?: string;
}

export function LessonProse({ post, showTitle = true, className }: LessonProseProps) {
  return (
    <article className={cn("min-w-0 space-y-4", className)}>
      {showTitle && (
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight mb-4">
          {post.title}
        </h1>
      )}
      {post.sections ? (
        <div className="space-y-4">{post.sections.map(renderSection)}</div>
      ) : (
        <>
          {renderParagraphs(post.content)}
          {post.codeBlock && (
            <pre className="mt-4 rounded-xl bg-slate-950 text-emerald-400 p-4 text-xs font-mono overflow-x-auto border border-slate-800 shadow-inner">
              <code>{post.codeBlock}</code>
            </pre>
          )}
        </>
      )}
    </article>
  );
}
