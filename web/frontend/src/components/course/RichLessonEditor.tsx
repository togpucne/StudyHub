import { useState } from "react";
import {
  Bold,
  Code,
  Eye,
  Edit3,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Plus,
  Quote,
  Trash2,
  Underline,
  Paperclip
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FileAttachmentCard } from "@/components/course/FileAttachmentCard";
import type { Attachment } from "@/types";

interface RichLessonEditorProps {
  lessonTitle: string;
  onLessonTitleChange: (newTitle: string) => void;
  content: string;
  onContentChange: (newContent: string) => void;
  attachments: Attachment[];
  onAttachmentsChange: (newAttachments: Attachment[]) => void;
}

export function RichLessonEditor({
  lessonTitle,
  onLessonTitleChange,
  content,
  onContentChange,
  attachments,
  onAttachmentsChange
}: RichLessonEditorProps) {
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [textColor, setTextColor] = useState("#1E293B");
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState<"pdf" | "word" | "excel" | "pptx" | "code" | "zip">("pdf");

  // Helper to insert markdown/HTML formatting at current position or append
  const insertFormatting = (prefix: string, suffix: string = "", defaultText: string = "") => {
    const formatted = `${prefix}${defaultText}${suffix}`;
    onContentChange(content ? `${content}\n${formatted}` : formatted);
  };

  const handleAddAttachment = () => {
    if (!newDocName.trim()) return;
    const newAtt: Attachment = {
      id: `att_${Date.now()}`,
      name: newDocName.trim(),
      type: newDocType,
      size: "2.4 MB"
    };
    onAttachmentsChange([...attachments, newAtt]);
    setNewDocName("");
  };

  const handleRemoveAttachment = (id: string) => {
    onAttachmentsChange(attachments.filter((a) => a.id !== id));
  };

  return (
    <div className="rounded-2xl border bg-card overflow-hidden shadow-sm flex flex-col min-h-[550px]">
      {/* EDITOR HEADER & VIEW MODE TOGGLE */}
      <div className="p-4 border-b bg-muted/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex-1 max-w-xl">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
            Tên bài học
          </label>
          <Input
            value={lessonTitle}
            onChange={(e) => onLessonTitleChange(e.target.value)}
            placeholder="Nhập tên bài học (VD: 1. Khái niệm và Cấu trúc dữ liệu)..."
            className="font-semibold text-base bg-background h-10"
          />
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-center bg-background border p-1 rounded-xl">
          <Button
            type="button"
            size="sm"
            variant={viewMode === "edit" ? "default" : "ghost"}
            onClick={() => setViewMode("edit")}
            className="h-8 text-xs font-medium gap-1.5"
          >
            <Edit3 className="h-3.5 w-3.5" /> Soạn thảo
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "preview" ? "default" : "ghost"}
            onClick={() => setViewMode("preview")}
            className="h-8 text-xs font-medium gap-1.5"
          >
            <Eye className="h-3.5 w-3.5" /> Xem trước HTML
          </Button>
        </div>
      </div>

      {/* RICH TEXT FORMATTING TOOLBAR (EDIT MODE) */}
      {viewMode === "edit" && (
        <div className="p-2 border-b bg-muted/10 flex flex-wrap items-center gap-1 text-xs">
          {/* Headings */}
          <div className="flex items-center gap-0.5 border-r pr-2 mr-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Heading 1"
              onClick={() => insertFormatting("\n# ", "", "Tiêu đề lớn H1")}
            >
              <Heading1 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Heading 2"
              onClick={() => insertFormatting("\n## ", "", "Tiêu đề vừa H2")}
            >
              <Heading2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Heading 3"
              onClick={() => insertFormatting("\n### ", "", "Tiêu đề nhỏ H3")}
            >
              <Heading3 className="h-4 w-4" />
            </Button>
          </div>

          {/* Text Styling */}
          <div className="flex items-center gap-0.5 border-r pr-2 mr-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="In đậm (Bold)"
              onClick={() => insertFormatting("**", "**", "chữ in đậm")}
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="In nghiêng (Italic)"
              onClick={() => insertFormatting("*", "*", "chữ in nghiêng")}
            >
              <Italic className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Gạch chân (Underline)"
              onClick={() => insertFormatting("<u>", "</u>", "chữ gạch chân")}
            >
              <Underline className="h-4 w-4" />
            </Button>
          </div>

          {/* Color Picker */}
          <div className="flex items-center gap-1 border-r pr-2 mr-1">
            <span className="text-[11px] font-medium text-muted-foreground">Màu chữ:</span>
            <input
              type="color"
              value={textColor}
              onChange={(e) => {
                setTextColor(e.target.value);
                insertFormatting(`<span style="color: ${e.target.value}">`, `</span>`, "văn bản màu");
              }}
              className="h-6 w-6 rounded cursor-pointer border p-0.5"
              title="Chọn màu chữ"
            />
          </div>

          {/* Lists */}
          <div className="flex items-center gap-0.5 border-r pr-2 mr-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Danh sách dấu chấm"
              onClick={() => insertFormatting("\n- ", "", "Mục danh sách 1\n- Mục danh sách 2")}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Danh sách số"
              onClick={() => insertFormatting("\n1. ", "", "Bước thứ nhất\n2. Bước thứ hai")}
            >
              <ListOrdered className="h-4 w-4" />
            </Button>
          </div>

          {/* Special Blocks */}
          <div className="flex items-center gap-0.5 border-r pr-2 mr-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Khối mã nguồn (Code Block)"
              onClick={() => insertFormatting("\n```javascript\n", "\n```", "// Viết code ở đây\nconsole.log('Hello World');")}
            >
              <Code className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Trích dẫn (Quote)"
              onClick={() => insertFormatting("\n> ", "", "Đây là đoạn trích dẫn quan trọng.")}
            >
              <Quote className="h-4 w-4" />
            </Button>
          </div>

          {/* Quick Insert Callout Templates */}
          <div className="flex items-center gap-1.5 ml-auto">
            <Badge
              variant="outline"
              className="cursor-pointer bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200 text-[10px]"
              onClick={() =>
                insertFormatting(
                  '\n<div style="background:#EFF6FF; border-left:4px solid #3B82F6; padding:12px 16px; border-radius:8px; margin:12px 0;">\n<strong>💡 Ghi chú quan trọng:</strong> ',
                  "\n</div>\n"
                )
              }
            >
              + Hộp Ghi chú
            </Badge>
            <Badge
              variant="outline"
              className="cursor-pointer bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-200 text-[10px]"
              onClick={() =>
                insertFormatting(
                  '\n<div style="background:#FFFBEB; border-left:4px solid #F59E0B; padding:12px 16px; border-radius:8px; margin:12px 0;">\n<strong>⚠️ Lưu ý:</strong> ',
                  "\n</div>\n"
                )
              }
            >
              + Hộp Cảnh báo
            </Badge>
          </div>
        </div>
      )}

      {/* CONTENT AREA */}
      <div className="flex-1 p-4 overflow-y-auto">
        {viewMode === "edit" ? (
          <textarea
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            placeholder="Nhập nội dung bài giảng tại đây... Bạn có thể sử dụng các nút định dạng ở trên hoặc viết HTML/Markdown tự do..."
            className="w-full min-h-[320px] font-mono text-sm border-0 focus:outline-none bg-transparent resize-y leading-relaxed"
          />
        ) : (
          /* LIVE PREVIEW MODE (RENDER HTML / MARKDOWN CONTENT LIKE FUNDAML BLOG) */
          <div className="prose prose-slate max-w-none space-y-4 text-sm leading-relaxed p-2">
            <h1 className="text-2xl font-bold text-slate-900 border-b pb-2">
              {lessonTitle || "Chưa có tên bài học"}
            </h1>
            <p className="text-xs text-muted-foreground italic">
              Đăng bởi Giảng viên · {new Date().toLocaleDateString("vi-VN")}
            </p>

            {content ? (
              <div
                className="space-y-3 preview-content"
                dangerouslySetInnerHTML={{
                  __html: formatContentToHTML(content)
                }}
              />
            ) : (
              <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl">
                Chưa có nội dung bài giảng. Hãy chuyển sang tab <strong>Soạn thảo</strong> để nhập nội dung.
              </div>
            )}
          </div>
        )}
      </div>

      {/* ATTACHED DOCUMENTS SECTION FOR THIS LESSON */}
      <div className="p-4 border-t bg-muted/20 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Paperclip className="h-4 w-4 text-brand" />
            Tài liệu đính kèm bài học này ({attachments.length} file)
          </span>
        </div>

        {/* ADD ATTACHMENT FORM */}
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="Tên tài liệu đính kèm (VD: Slide_Bai_Giang_Ch1.pdf)..."
            value={newDocName}
            onChange={(e) => setNewDocName(e.target.value)}
            className="h-8 text-xs flex-1 bg-background"
          />
          <select
            className="h-8 rounded-md border text-xs bg-background px-2"
            value={newDocType}
            onChange={(e) => setNewDocType(e.target.value as any)}
          >
            <option value="pdf">PDF File</option>
            <option value="pptx">Slide PPTX</option>
            <option value="word">Word DOCX</option>
            <option value="excel">Excel XLSX</option>
            <option value="code">Mã nguồn (Code)</option>
            <option value="zip">File nén ZIP</option>
          </select>
          <Button type="button" size="sm" onClick={handleAddAttachment} className="h-8 text-xs shrink-0">
            <Plus className="h-3.5 w-3.5 mr-1" /> Thêm file
          </Button>
        </div>

        {/* ATTACHMENT CARDS LIST */}
        <div className="grid sm:grid-cols-2 gap-2 pt-1">
          {attachments.map((att) => (
            <div key={att.id} className="relative group">
              <FileAttachmentCard attachment={att} />
              <button
                type="button"
                className="absolute top-2 right-2 p-1 rounded bg-white/90 text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleRemoveAttachment(att.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Convert simple markdown/HTML tags to formatted HTML string for live preview
function formatContentToHTML(text: string): string {
  if (!text) return "";

  // If text already contains custom HTML tags like div, span, h1-h3, return as is
  if (/<(h1|h2|h3|div|span|p|ul|ol|table|blockquote|pre|code)/i.test(text)) {
    return text;
  }

  // Basic markdown formatting converter
  let html = text
    .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold text-slate-900 mt-4 mb-2">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="text-lg font-bold text-slate-800 mt-3 mb-2">$1</h2>')
    .replace(/^### (.*$)/gim, '<h3 class="text-base font-semibold text-slate-700 mt-2 mb-1">$1</h3>')
    .replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-brand pl-4 italic text-slate-600 my-2">$1</blockquote>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/```([\s\S]*?)```/g, '<pre class="bg-slate-900 text-slate-100 p-3 rounded-xl text-xs overflow-x-auto my-3"><code>$1</code></pre>')
    .replace(/\n\n/g, "</p><p className='my-2'>");

  return `<p className="my-2">${html}</p>`;
}
