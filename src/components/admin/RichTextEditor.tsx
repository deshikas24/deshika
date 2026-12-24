import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Pilcrow, Quote, Underline } from "lucide-react";
import { PAGE_TAGS } from "@/lib/pages";

export function cleanHtml(html: string) {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: PAGE_TAGS, ALLOWED_ATTR: ["href", "target", "rel"], ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|\/)/i });
}

/** Simple editor: bold/italic/underline, headings, lists, quotes and links. Output is cleaned on every change. */
export function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = cleanHtml(value); }, [value]);
  const run = (cmd: string, arg?: string) => { ref.current?.focus(); document.execCommand(cmd, false, arg); onChange(cleanHtml(ref.current?.innerHTML ?? "")); };
  const tools = [
    { label: "Bold", icon: Bold, act: () => run("bold") },
    { label: "Italic", icon: Italic, act: () => run("italic") },
    { label: "Underline", icon: Underline, act: () => run("underline") },
    { label: "Heading", icon: Heading2, act: () => run("formatBlock", "h2") },
    { label: "Subheading", icon: Heading3, act: () => run("formatBlock", "h3") },
    { label: "Paragraph", icon: Pilcrow, act: () => run("formatBlock", "p") },
    { label: "Bullet list", icon: List, act: () => run("insertUnorderedList") },
    { label: "Numbered list", icon: ListOrdered, act: () => run("insertOrderedList") },
    { label: "Quote", icon: Quote, act: () => run("formatBlock", "blockquote") },
    { label: "Link", icon: Link2, act: () => { const url = window.prompt("Link address (https://…)"); if (url && /^(https?:|mailto:|tel:|\/)/i.test(url)) run("createLink", url); } },
  ];
  return <div className="overflow-hidden rounded-lg border border-input focus-within:ring-2 focus-within:ring-ring">
    <div className="flex flex-wrap gap-1 border-b bg-muted/40 p-1.5" role="toolbar" aria-label="Formatting">
      {tools.map((t) => <button key={t.label} type="button" title={t.label} aria-label={t.label} onMouseDown={(e) => e.preventDefault()} onClick={t.act} className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-background"><t.icon className="h-4 w-4" /></button>)}
    </div>
    <div ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Page content"
      className="cms-content min-h-[320px] bg-background p-4 text-sm outline-none"
      onInput={(e) => onChange(cleanHtml(e.currentTarget.innerHTML))} />
  </div>;
}
