import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface SectionTab {
  label: string;
  href?: string;
  value: string;
  count?: number;
}

interface SectionTabsProps {
  tabs: SectionTab[];
  activeValue: string;
  onChange?: (value: string) => void;
  className?: string;
}

export function SectionTabs({ tabs, activeValue, onChange, className }: SectionTabsProps) {
  return (
    <div
      className={cn(
        "flex gap-5 overflow-x-auto border-b border-slate-200 px-0 scrollbar-none",
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.value === activeValue;
        const baseClass = cn(
          "inline-flex shrink-0 items-center gap-2 border-b-2 px-0 py-3 text-sm font-semibold transition-colors",
          isActive
            ? "border-slate-950 text-slate-950"
            : "border-transparent text-slate-500 hover:text-slate-900"
        );

        const content = (
          <>
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  "rounded-full border px-1.5 py-0.5 text-[10px] font-semibold",
                  isActive
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                )}
              >
                {tab.count}
              </span>
            )}
          </>
        );

        if (tab.href && !onChange) {
          return (
            <Link key={tab.value} to={tab.href} className={baseClass}>
              {content}
            </Link>
          );
        }

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange?.(tab.value)}
            className={baseClass}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
