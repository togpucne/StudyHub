import { useRef, useEffect, useCallback } from "react";
import { parseArticleContent } from "@/lib/articleRenderer";
import {
    Bold,
    Italic,
    Underline,
    List,
    ListOrdered,
    Code2,
    Undo2,
    Redo2,
    Link as LinkIcon,
    RemoveFormatting,
} from "lucide-react";

interface RichTextEditorProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
    className?: string;
    minHeight?: string;
}

const BLOCK_FORMATS = [
    { label: "Paragraph", value: "p" },
    { label: "Tiêu đề 1 (H1)", value: "h1" },
    { label: "Tiêu đề 2 (H2)", value: "h2" },
    { label: "Tiêu đề 3 (H3)", value: "h3" },
    { label: "Tiêu đề 4 (H4)", value: "h4" },
    { label: "Tiêu đề 5 (H5)", value: "h5" },
];

export default function RichTextEditor({
    value,
    onChange,
    placeholder = "Nhập nội dung...",
    className = "",
    minHeight = "min-h-[300px]",
}: RichTextEditorProps) {
    const editorRef = useRef<HTMLDivElement>(null);

    // Sync external value -> editor innerHTML (avoiding cursor reset when unchanged)
    useEffect(() => {
        if (editorRef.current) {
            const formatted = parseArticleContent(value || "");
            if (editorRef.current.innerHTML !== formatted && editorRef.current.innerHTML !== value) {
                editorRef.current.innerHTML = formatted;
                if (formatted !== value) {
                    onChange(formatted);
                }
            }
        }
    }, [value, onChange]);

    const exec = useCallback(
        (command: string, arg?: string) => {
            editorRef.current?.focus();
            document.execCommand(command, false, arg);
            if (editorRef.current) {
                onChange(editorRef.current.innerHTML);
            }
        },
        [onChange]
    );

    const handleInput = () => {
        if (editorRef.current) {
            onChange(editorRef.current.innerHTML);
        }
    };

    const handleInsertLink = () => {
        editorRef.current?.focus();
        const selection = window.getSelection();
        const selectedText = selection ? selection.toString() : "";

        const inputUrl = prompt(
            "Nhập đường dẫn URL (ví dụ: https://example.com):",
            "https://"
        );
        if (!inputUrl || inputUrl.trim() === "" || inputUrl.trim() === "https://")
            return;

        let linkUrl = inputUrl.trim();
        if (!/^https?:\/\//i.test(linkUrl)) {
            linkUrl = "https://" + linkUrl;
        }

        if (!selectedText) {
            document.execCommand(
                "insertHTML",
                false,
                `<a href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="text-[#0056D2] underline hover:text-blue-800">${linkUrl}</a>`
            );
        } else {
            document.execCommand("createLink", false, linkUrl);
        }

        if (editorRef.current) {
            onChange(editorRef.current.innerHTML);
        }
    };

    // Helper to count words from raw HTML text content
    const getTextContent = (html: string) => {
        const tmp = document.createElement("DIV");
        tmp.innerHTML = html || "";
        return tmp.textContent || tmp.innerText || "";
    };

    const textContent = getTextContent(value);
    const wordCount = textContent.trim() ? textContent.trim().split(/\s+/).filter(Boolean).length : 0;

    return (
        <div
            style={{ resize: "vertical" }}
            className={`flex flex-col resize-y overflow-auto border border-slate-200 rounded-2xl bg-white focus-within:border-[#0056D2] focus-within:ring-1 focus-within:ring-[#0056D2]/30 transition-all ${minHeight} ${className}`}
        >
            {/* Toolbar */}
            <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600 font-medium select-none shrink-0">
                <div className="flex items-center gap-1 flex-wrap">
                    {/* Paragraph / Block select */}
                    <select
                        onChange={(e) => exec("formatBlock", e.target.value)}
                        defaultValue="p"
                        className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none cursor-pointer hover:bg-slate-100"
                        title="Định dạng đoạn văn"
                    >
                        {BLOCK_FORMATS.map((f) => (
                            <option key={f.value} value={f.value}>
                                {f.label}
                            </option>
                        ))}
                    </select>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    {/* Text Style: Bold, Italic, Underline */}
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("bold")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="In đậm (Bold)"
                    >
                        <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("italic")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="In nghiêng (Italic)"
                    >
                        <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("underline")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Gạch chân (Underline)"
                    >
                        <Underline className="h-3.5 w-3.5" />
                    </button>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    {/* Lists & Code */}
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("insertUnorderedList")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Danh sách chấm"
                    >
                        <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("insertOrderedList")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Danh sách số"
                    >
                        <ListOrdered className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("formatBlock", "pre")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Khối mã (Code)"
                    >
                        <Code2 className="h-3.5 w-3.5" />
                    </button>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    {/* Link Insertion */}
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleInsertLink}
                        className="p-1.5 hover:bg-slate-200 rounded text-[#0056D2] hover:text-blue-800 transition-colors flex items-center gap-1 font-semibold cursor-pointer"
                        title="Gắn đường dẫn (Link)"
                    >
                        <LinkIcon className="h-3.5 w-3.5" />
                    </button>

                    {/* Clear Formatting */}
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("removeFormat")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1 text-[11px] font-extrabold cursor-pointer"
                        title="Xóa định dạng"
                    >
                        <RemoveFormatting className="h-3.5 w-3.5" />
                        <span>Tx</span>
                    </button>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    {/* Undo / Redo */}
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("undo")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Hoàn tác (Undo)"
                    >
                        <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec("redo")}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Làm lại (Redo)"
                    >
                        <Redo2 className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {/* Editable Area */}
            <div
                ref={editorRef}
                contentEditable
                onInput={handleInput}
                data-placeholder={placeholder}
                className="flex-1 min-h-[200px] overflow-y-auto p-3.5 text-xs sm:text-sm text-slate-800 leading-relaxed outline-none [&_pre]:bg-slate-100 [&_pre]:rounded-lg [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#0056D2] [&_a]:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_table]:w-full [&_table]:border-collapse [&_table]:my-2 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_td]:border [&_td]:border-slate-200 [&_td]:px-2.5 [&_td]:py-1.5 [&_p]:my-1.5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#0056D2] [&_blockquote]:bg-blue-50/50 [&_blockquote]:p-2.5 [&_blockquote]:my-2 [&_blockquote]:italic empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 empty:before:pointer-events-none"
                suppressContentEditableWarning
            />

            {/* Footer Word Count */}
            <div className="px-4 py-1.5 border-t border-slate-100 text-right text-[11px] text-slate-400 font-semibold bg-slate-50/50 shrink-0">
                {wordCount} từ
            </div>
        </div>
    );
}