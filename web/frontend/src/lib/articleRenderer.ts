/**
 * Utility for parsing and rendering article lecture content (HTML, Markdown, or custom syntax).
 * Ensures consistency across Teacher Editor preview, Course Management, and Student Viewer.
 */

export function parseArticleContent(raw?: string): string {
  if (!raw || !raw.trim()) return "";
  let text = raw.trim();

  // 1. Normalize custom formatting syntax if present (e.g. '''bold''' or '''text''')
  text = text.replace(/'''(.*?)'''/g, '<strong>$1</strong>');

  // 2. If content is already rich HTML (contains multiple standard HTML block tags like <p>, <h1>, <div>, <table>), return directly
  const hasHtmlBlocks = /<(h[1-6]|table|blockquote|pre|ul|ol|p)[^>]*>/i.test(text);
  const hasMarkdownMarkers = /(^|\n)#{1,6}\s+|(\*\*|__|\|[-:]+\|)/m.test(text);

  // If it's already HTML and has no unparsed markdown headers/tables, keep it
  if (hasHtmlBlocks && !hasMarkdownMarkers) {
    return text;
  }

  // 3. Otherwise, parse Markdown syntax to clean HTML
  let html = text.replace(/\r\n/g, "\n");

  // Code blocks ```lang ... ```
  html = html.replace(/```([\s\S]*?)```/g, (_match, p1) => {
    const cleanedCode = p1.replace(/^(javascript|js|html|css|typescript|ts|python|json|csharp|cs|sql|php)\n/i, "");
    return `<pre class="my-4 rounded-xl bg-slate-900 text-slate-100 p-4 text-xs font-mono overflow-x-auto border border-slate-800"><code>${cleanedCode.trim()}</code></pre>`;
  });

  // Markdown Tables: | Col 1 | Col 2 | \n |---|---| \n | Val 1 | Val 2 |
  html = html.replace(/((?:\|[^\n]+\|\n?)+)/g, (tableBlock) => {
    const lines = tableBlock.trim().split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return tableBlock;
    // Check if line 1 or 2 is separator |---|
    const sepIdx = lines.findIndex((l) => /^\|(?:\s*[-:]+[-| :]*)\|$/.test(l));
    if (sepIdx === -1) return tableBlock;

    const parseRow = (line: string) =>
      line.split("|").slice(1, -1).map((c) => c.trim());

    const headerLines = lines.slice(0, sepIdx);
    const bodyLines = lines.slice(sepIdx + 1);

    const thead = headerLines.length > 0
      ? `<thead class="bg-slate-100">${headerLines.map((hLine) => `<tr class="border-b border-slate-200">${parseRow(hLine).map((h) => `<th class="px-3 py-2 border border-slate-200 font-bold text-left text-slate-800 text-xs">${h}</th>`).join("")}</tr>`).join("")}</thead>`
      : "";

    const tbody = `<tbody>${bodyLines.map((bLine) => `<tr class="border-b border-slate-100 hover:bg-slate-50/60">${parseRow(bLine).map((c) => `<td class="px-3 py-2 border border-slate-200 text-slate-700 text-xs">${c}</td>`).join("")}</tr>`).join("")}</tbody>`;

    return `<div class="overflow-x-auto my-4"><table class="w-full border-collapse border border-slate-200 rounded-[7px] text-xs">${thead}${tbody}</table></div>`;
  });

  // Headers (# H1, ## H2, ### H3, #### H4) - match only at line start
  html = html
    .replace(/^#### (.*$)/gim, '<h4 class="text-base font-bold text-slate-900 mt-4 mb-2">$1</h4>')
    .replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold text-slate-900 mt-5 mb-2">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-extrabold text-slate-900 mt-6 mb-3 pb-1 border-b border-slate-200">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-black text-slate-900 mt-7 mb-4 pb-2 border-b border-slate-200">$1</h1>');

  // Bold **text** or __text__
  html = html
    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-extrabold text-slate-900">$1</strong>')
    .replace(/__(.*?)__/g, '<strong class="font-extrabold text-slate-900">$1</strong>');

  // Italic *text* or _text_
  html = html.replace(/\*(.*?)\*/g, '<em class="italic text-slate-800">$1</em>');

  // Inline code `code`
  html = html.replace(/`([^`]+)`/g, '<code class="bg-slate-100 text-[#0056D2] font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200 font-bold">$1</code>');

  // Blockquotes > quote
  html = html.replace(/^\> (.*$)/gim, '<blockquote class="my-3 border-l-4 border-[#0056D2] bg-blue-50/60 p-3.5 rounded-r-xl italic text-slate-800">$1</blockquote>');

  // Bullet lists (- item or * item)
  html = html.replace(/^[\-\*] (.*$)/gim, '<li class="ml-4 list-disc text-slate-700 leading-relaxed">$1</li>');

  // Wrap lists into <ul> if <li> exist
  if (/<li/i.test(html)) {
    html = html.replace(/(<li[\s\S]*?<\/li>(?:\s*<li[\s\S]*?<\/li>)*)/gi, '<ul class="list-disc pl-5 my-3 space-y-1">$1</ul>');
  }

  // Handle double newline paragraph splits
  const blocks = html.split(/\n\n+/);
  html = blocks
    .map((b) => {
      const trimmed = b.trim();
      if (!trimmed) return "";
      if (/^<(h1|h2|h3|h4|h5|h6|ul|ol|pre|blockquote|div|table)/i.test(trimmed)) {
        return trimmed;
      }
      // Replace remaining single newlines with <br /> within paragraph
      const withBr = trimmed.replace(/\n/g, "<br />");
      return `<p class="my-2.5 leading-relaxed text-slate-700 font-normal">${withBr}</p>`;
    })
    .join("\n");

  return html;
}
