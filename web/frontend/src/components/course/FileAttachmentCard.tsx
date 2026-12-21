import {
  FileSpreadsheet,
  FileText,
  FileType,
  Film,
  Image,
  Archive,
  Code2,
  Download,
} from "lucide-react";
import type { Attachment, AttachmentType } from "@/types";
import { cn } from "@/lib/utils";

const typeConfig: Record<
  AttachmentType,
  { icon: typeof FileText; color: string; bg: string; label: string }
> = {
  pdf: { icon: FileText, color: "text-red-500", bg: "bg-red-50", label: "PDF" },
  word: { icon: FileType, color: "text-blue-600", bg: "bg-blue-50", label: "Word" },
  excel: { icon: FileSpreadsheet, color: "text-emerald-600", bg: "bg-emerald-50", label: "Excel" },
  pptx: { icon: FileText, color: "text-orange-500", bg: "bg-orange-50", label: "PPTX" },
  video: { icon: Film, color: "text-[#0056D2]", bg: "bg-blue-50", label: "Video" },
  image: { icon: Image, color: "text-pink-500", bg: "bg-pink-50", label: "Image" },
  zip: { icon: Archive, color: "text-amber-600", bg: "bg-amber-50", label: "ZIP" },
  code: { icon: Code2, color: "text-slate-600", bg: "bg-slate-50", label: "Code" },
};

interface FileAttachmentCardProps {
  attachment: Attachment;
  className?: string;
}

export function FileAttachmentCard({ attachment, className }: FileAttachmentCardProps) {
  const config = typeConfig[attachment.type];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl border bg-card hover:shadow-card-hover transition-all duration-200 group",
        className
      )}
    >
      <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg shrink-0", config.bg)}>
        <Icon className={cn("h-5 w-5", config.color)} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate group-hover:text-brand transition-colors">
          {attachment.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {config.label} · {attachment.size}
        </p>
      </div>
      <button className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted transition-colors shrink-0">
        <Download className="h-4 w-4 text-muted-foreground" />
      </button>
    </div>
  );
}

export function FileAttachmentGrid({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) return null;
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {attachments.map((a) => (
        <FileAttachmentCard key={a.id} attachment={a} />
      ))}
    </div>
  );
}
