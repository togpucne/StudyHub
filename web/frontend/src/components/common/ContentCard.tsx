import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ContentCardProps {
  children: ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
  hover?: boolean;
}

const paddingMap = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function ContentCard({
  children,
  className,
  padding = "md",
  hover = false,
}: ContentCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/60 bg-card shadow-saas",
        paddingMap[padding],
        hover && "transition-shadow duration-300 hover:shadow-saas-hover",
        className
      )}
    >
      {children}
    </div>
  );
}
