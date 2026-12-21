import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatRelativeTime(date: string | Date) {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return formatDate(date);
}

export function getInitials(name?: string) {
  if (!name || typeof name !== "string") return "U";
  return name
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";
}

export function formatOnlineStatus(isOnline?: boolean, lastActiveAt?: string | Date | null): string {
  if (isOnline) {
    return "Đang hoạt động";
  }
  if (!lastActiveAt) {
    return "Chưa từng hoạt động";
  }
  const now = new Date();
  const then = new Date(lastActiveAt);
  if (isNaN(then.getTime())) {
    return "Chưa từng hoạt động";
  }
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Hoạt động vừa xong";
  if (diffMins < 60) return `Hoạt động ${diffMins} phút trước`;
  if (diffHours < 24) return `Hoạt động ${diffHours} giờ trước`;
  if (diffDays < 30) return `Hoạt động ${diffDays} ngày trước`;
  return `Hoạt động ${formatDate(lastActiveAt)}`;
}

export const URL_REGEX = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/gi;

/**
 * Extract clean URLs from text string
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text || typeof text !== "string") return [];
  const matches = text.match(URL_REGEX);
  if (!matches) return [];

  const urls: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;!?)]+$/, "");
    if (clean && !clean.startsWith("data:")) {
      const fullUrl = clean.toLowerCase().startsWith("www.") ? `https://${clean}` : clean;
      urls.push(fullUrl);
    }
  }
  return urls;
}

/**
 * Render text with clickable links
 */
export function renderTextWithLinks(text: string, isMine: boolean): React.ReactNode {
  if (!text) return null;

  const tokens = text.split(/(\s+)/);

  return React.createElement(
    "span",
    { className: "whitespace-pre-wrap break-words" },
    tokens.map((token, idx) => {
      const match = token.match(/^(https?:\/\/[^\s]+|www\.[^\s]+)$/i);
      if (match) {
        const rawUrl = match[0];
        const cleanUrl = rawUrl.replace(/[.,;!?)]+$/, "");
        const trailingPunctuation = rawUrl.slice(cleanUrl.length);
        const href = cleanUrl.toLowerCase().startsWith("www.") ? `https://${cleanUrl}` : cleanUrl;

        return React.createElement(
          React.Fragment,
          { key: idx },
          React.createElement(
            "a",
            {
              href: href,
              target: "_blank",
              rel: "noopener noreferrer",
              onClick: (e: React.MouseEvent) => e.stopPropagation(),
              className: `break-all font-semibold underline underline-offset-2 transition-colors ${
                isMine
                  ? "text-sky-200 hover:text-white"
                  : "text-blue-600 hover:text-blue-800"
              }`,
            },
            cleanUrl
          ),
          trailingPunctuation
        );
      }

      return React.createElement(React.Fragment, { key: idx }, token);
    })
  );
}

