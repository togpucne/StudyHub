/**
 * ThemeToggle.tsx — Nút chuyển đổi Chế độ Sáng / Tối
 * Đã bỏ màu vàng (amber), sử dụng đơn sắc (trắng/xám) đồng bộ hoàn toàn với các icon Header.
 */

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSun } from "@fortawesome/free-solid-svg-icons";
import { faMoon } from "@fortawesome/free-regular-svg-icons";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      title={theme === "dark" ? "Chuyển sang Chế độ Sáng" : "Chuyển sang Chế độ Tối"}
      aria-label="Đổi chế độ sáng tối"
      className={cn(
        "relative flex h-9 w-9 items-center justify-center rounded-lg border-0 bg-transparent text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0056D2] dark:hover:text-white transition-colors cursor-pointer outline-none shrink-0",
        className
      )}
    >
      {theme === "dark" ? (
        <FontAwesomeIcon icon={faSun} className="h-[18px] w-[18px] text-white" />
      ) : (
        <FontAwesomeIcon icon={faMoon} className="h-[18px] w-[18px] text-slate-700 dark:text-white" />
      )}
    </button>
  );
}
