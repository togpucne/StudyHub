import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface HierarchyBreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function HierarchyBreadcrumb({ items, className }: HierarchyBreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("flex flex-wrap items-center gap-1 text-sm text-muted-foreground", className)}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-1 min-w-0">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50" />}
            {item.href && !isLast ? (
              <Link
                to={item.href}
                className="truncate hover:text-foreground transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={cn(
                  "truncate",
                  isLast && "font-medium text-foreground"
                )}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
