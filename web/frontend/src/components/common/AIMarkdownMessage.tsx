import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { ArrowRight, Copy, Check } from "lucide-react";

export interface AIMarkdownMessageProps {
  content: string;
  onNavigate?: (href: string) => void;
  onCopyCode?: (code: string) => void;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Standard CommonMark pre-pass:
 * Keeps text 100% intact, fixes only safe markdown block structures (headings & bullets glued without newlines).
 */
function normalizeMarkdownContent(text: string): string {
  if (!text) return "";
  let clean = text;

  // 0. Safety guard: If raw JSON leaked to frontend, extract the actual message
  const trimmed = clean.trim();
  if (
    (trimmed.startsWith("{") && (trimmed.includes('"message"') || trimmed.includes('"intent"'))) ||
    trimmed.startsWith("```json") ||
    (trimmed.startsWith("```") && (trimmed.includes('"response_type"') || trimmed.includes('"parentGoal"')))
  ) {
    try {
      const codeBlockMatch = trimmed.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
      if (codeBlockMatch && codeBlockMatch[1]) {
        const parsed = JSON.parse(codeBlockMatch[1]);
        if (parsed && typeof parsed.message === "string") {
          clean = parsed.message;
        }
      } else {
        const jsonStart = trimmed.indexOf("{");
        const jsonEnd = trimmed.lastIndexOf("}");
        if (jsonStart !== -1 && jsonEnd > jsonStart) {
          const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1));
          if (parsed && typeof parsed.message === "string") {
            clean = parsed.message;
          }
        }
      }
    } catch {
      const msgRegex = /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/s;
      const match = msgRegex.exec(trimmed);
      if (match && match[1]) {
        try {
          clean = JSON.parse(`"${match[1]}"`);
        } catch {}
      }
    }
  }

  clean = clean.replace(/\r\n/g, "\n");

  // 1. Unescape literal string escaped newlines: \n -> actual newline
  clean = clean.replace(/\\n/g, "\n");

  // 2. Remove HTML <br> tags -> replace with newline
  clean = clean.replace(/<br\s*\/?>/gi, "\n");

  // 3. Remove thematic break lines (---, ***, ___)
  clean = clean.replace(/^(\s*[-*_]\s*){3,}$/gm, "");

  // 4. Normalize Unicode bullets (•, ⁃, ◦) at start of lines to standard Markdown "- "
  clean = clean.replace(/^[ \t]*[•⁃◦][ \t]+/gm, "- ");

  // 5. Ensure headings that start on a newline have a blank line before them so CommonMark recognizes block start:
  // e.g. "Previous line\n# Heading" -> "Previous line\n\n# Heading"
  // Note: Only match when #{1,6} is on a newline, NEVER in the middle of text (to preserve C#, F#, #1, etc.)
  clean = clean.replace(/([^\n])\n(#{1,6}[ \t]+)/g, "$1\n\n$2");

  // 7. Fix list items (- , •, 1. ) glued directly after a colon on the same line (e.g. "gồm:- mục 1")
  clean = clean.replace(/([:：])[ \t]*([•⁃◦]|-(?!\S))[ \t]+/g, "$1\n- ");
  clean = clean.replace(/([:：])[ \t]*(\d+\.)[ \t]+/g, "$1\n$2 ");

  // 8. Collapse 3 or more newlines into exactly 1 blank line (\n\n) and trim
  clean = clean.replace(/\n{3,}/g, "\n\n").trim();

  return clean;
}

/**
 * Detects if a list item contains an actionable resource link (Course, Roadmap, Quiz, Flashcard)
 * and renders a polished interactive card instead of a raw bullet point.
 */
function parseResourceItem(children: any): {
  title: string;
  href: string;
  subtitle: string;
  buttonText: string;
} | null {
  const texts: string[] = [];

  function findLink(child: any): { href: string; title: string } | null {
    if (!child) return null;
    if (typeof child === "string") {
      texts.push(child);
      return null;
    }
    if (Array.isArray(child)) {
      for (const c of child) {
        const res = findLink(c);
        if (res) return res;
      }
      return null;
    }
    if (child && typeof child === "object" && "props" in child && child.props) {
      if (child.props.href) {
        const linkHref = String(child.props.href);
        let linkTitle = "";
        if (typeof child.props.children === "string") {
          linkTitle = child.props.children;
        } else if (Array.isArray(child.props.children)) {
          linkTitle = child.props.children
            .map((c: any) => (typeof c === "string" ? c : ""))
            .join("");
        }
        return { href: linkHref, title: linkTitle };
      }
      if (child.props.children) {
        return findLink(child.props.children);
      }
    }
    return null;
  }

  const linkTarget = findLink(children);
  if (!linkTarget) return null;

  if (
    linkTarget.href.includes("/courses") ||
    linkTarget.href.includes("/quizzes") ||
    linkTarget.href.includes("/flashcards") ||
    linkTarget.href.includes("/roadmap")
  ) {
    const subtitle = texts
      .join(" ")
      .replace(/^[\s\-–—:•]+/, "")
      .replace(/^[()]+|[()]+$/g, "")
      .trim();

    let buttonText = "Xem chi tiết";
    if (linkTarget.href.includes("/courses")) buttonText = "Xem khóa học";
    else if (linkTarget.href.includes("/quizzes")) buttonText = "Làm bài thi";
    else if (linkTarget.href.includes("/flashcards")) buttonText = "Ôn tập thẻ";
    else if (linkTarget.href.includes("/roadmap")) buttonText = "Xem lộ trình";

    return {
      title: linkTarget.title || "Khóa học",
      href: linkTarget.href,
      subtitle,
      buttonText,
    };
  }

  return null;
}

export function AIMarkdownMessage({
  content,
  onNavigate,
  onCopyCode,
  size = "sm",
  className = "",
}: AIMarkdownMessageProps) {
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  if (!content) return null;

  const normalized = normalizeMarkdownContent(content);
  const isSmall = size === "sm";

  return (
    <div
      className={`ai-markdown-message font-normal text-slate-800 leading-relaxed antialiased break-words ${
        isSmall ? "text-xs" : "text-sm sm:text-[15px]"
      } ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          hr: () => null,
          h1: ({ children }) => (
            <h1
              className={`font-semibold text-slate-900 mt-3 mb-1.5 leading-snug tracking-tight ${
                isSmall ? "text-sm" : "text-lg sm:text-xl"
              }`}
            >
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className={`font-semibold text-slate-900 mt-3 mb-1.5 leading-snug tracking-tight ${
                isSmall ? "text-[13px]" : "text-base sm:text-lg"
              }`}
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              className={`font-semibold text-slate-900 mt-2.5 mb-1 leading-snug ${
                isSmall ? "text-xs" : "text-sm sm:text-base"
              }`}
            >
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4
              className={`font-semibold text-slate-900 mt-2 mb-1 ${
                isSmall ? "text-[11px]" : "text-xs sm:text-sm"
              }`}
            >
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="mb-2 last:mb-0 leading-relaxed text-slate-800 font-normal break-words">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="my-2 pl-5 list-disc space-y-1 text-slate-800 marker:text-slate-500 font-normal">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 pl-5 list-decimal space-y-1 text-slate-800 marker:text-slate-500 font-normal">
              {children}
            </ol>
          ),
          li: ({ children }) => {
            const resourceItem = parseResourceItem(children);
            if (resourceItem) {
              return (
                <li className="list-none -ml-5 my-2 font-normal">
                  <div
                    className="w-full rounded-[7px] border border-slate-200 bg-white p-2.5 sm:p-3 transition-all hover:border-[#0056D2] hover:shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 group"
                    style={{ borderRadius: "7px" }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h4 className="font-semibold text-xs sm:text-sm text-slate-900 group-hover:text-[#0056D2] transition-colors leading-snug">
                        {resourceItem.title}
                      </h4>
                      {resourceItem.subtitle && (
                        <p className="text-[11px] sm:text-xs text-slate-500 font-normal">
                          {resourceItem.subtitle}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (onNavigate) {
                          onNavigate(resourceItem.href);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-[6px] bg-[#0056D2] hover:bg-[#00419E] text-white px-2.5 py-1 text-xs font-semibold transition-all shadow-2xs shrink-0 cursor-pointer w-fit"
                      style={{ borderRadius: "6px" }}
                    >
                      <span>{resourceItem.buttonText}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              );
            }
            return (
              <li className="leading-relaxed font-normal text-slate-800 pl-0.5 [&>p]:m-0 [&>p]:inline">
                {children}
              </li>
            );
          },
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-950 inline">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic text-slate-800">{children}</em>
          ),
          a: ({ href, children, ...props }: any) => {
            const isInternal =
              href &&
              (href.startsWith("/") ||
                href.startsWith("http://localhost") ||
                href.includes("/student/"));

            return (
              <a
                href={href}
                onClick={(e) => {
                  if (isInternal && onNavigate) {
                    e.preventDefault();
                    onNavigate(href);
                  }
                }}
                className="inline-flex items-center gap-0.5 font-bold text-[#0056D2] hover:text-[#00419E] hover:underline bg-blue-50/80 hover:bg-blue-100 border border-blue-200/60 px-1.5 py-0.5 rounded-[5px] transition-all cursor-pointer"
                {...props}
              >
                <span>{children}</span>
                <span className="text-[10px] opacity-70">↗</span>
              </a>
            );
          },
          code: ({ inline, className: codeClassName, children, ...props }: any) => {
            const codeString = String(children).replace(/\n$/, "");
            const hasLang = /language-(\w+)/.test(codeClassName || "");
            const isMultiline = codeString.includes("\n");
            const isInline = inline ?? (!hasLang && !isMultiline);

            if (
              codeClassName?.includes("language-quiz_json") ||
              codeClassName?.includes("language-flashcard_json") ||
              codeClassName?.includes("language-course_json") ||
              codeClassName?.includes("quiz_json") ||
              codeClassName?.includes("flashcard_json") ||
              codeClassName?.includes("course_json") ||
              codeString.includes('"response_type"') ||
              codeString.includes('"parentGoal"') ||
              codeString.includes('"studentLevel"')
            ) {
              return null;
            }

            if (isInline) {
              return (
                <code
                  className="bg-slate-100 text-indigo-700 font-mono px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium inline"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            const handleCopy = () => {
              if (onCopyCode) {
                onCopyCode(codeString);
              } else {
                navigator.clipboard.writeText(codeString);
              }
              setCopiedCodeId(codeString);
              setTimeout(() => setCopiedCodeId(null), 2000);
            };

            const isCopied = copiedCodeId === codeString;

            return (
              <div className="relative group my-2.5 rounded-[6px] overflow-hidden border border-slate-800 shadow-2xs font-normal">
                <div className="flex items-center justify-between bg-slate-950 px-3 py-1.5 text-[11px] text-slate-400 font-mono">
                  <span className="text-[10px] uppercase tracking-wider font-semibold">Code</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400 text-[10px]">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span className="text-[10px]">Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 p-3 overflow-x-auto font-mono text-[11px] leading-relaxed">
                  <code>{children}</code>
                </pre>
              </div>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-[#0056D2] pl-3 py-1 my-2.5 text-slate-700 bg-blue-50/50 rounded-r-[4px] font-normal italic">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2.5 rounded-[6px] border border-slate-200 shadow-2xs font-normal">
              <table className="min-w-full text-xs text-left divide-y divide-slate-200 text-slate-800">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100 text-slate-800 font-semibold">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-1.5 font-bold border-b border-slate-200 text-slate-900">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-1.5 border-b border-slate-100 text-slate-700">
              {children}
            </td>
          ),
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}

export default AIMarkdownMessage;

