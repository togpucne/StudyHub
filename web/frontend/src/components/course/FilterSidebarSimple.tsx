import { useState, useMemo, useEffect } from "react";
import { Star, X } from "lucide-react";

export interface FilterState {
  priceMax: number;
  minRating: number | null;
  languages: string[];
  instructor: string | null;
  certifiedOnly: boolean;
  certifiedOption: "all" | "certified" | "uncertified";
}

const DEFAULT_FILTERS: FilterState = {
  priceMax: 2000000,
  minRating: null,
  languages: [],
  instructor: null,
  certifiedOnly: false,
  certifiedOption: "all",
};

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <div className="border-b border-slate-100 py-3.5 last:border-b-0">
      <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-800">{title}</p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: () => void;
}

function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 accent-slate-900 cursor-pointer"
      />
      {label}
    </label>
  );
}

interface FilterSidebarSimpleProps {
  instructors?: string[];
  maxPrice?: number;
  onChange?: (filters: FilterState) => void;
}

export default function FilterSidebarSimple({
  instructors = [],
  maxPrice = 2000000,
  onChange = () => {},
}: FilterSidebarSimpleProps) {
  const [filters, setFilters] = useState<FilterState>({
    ...DEFAULT_FILTERS,
    priceMax: maxPrice,
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      priceMax: Math.max(prev.priceMax, maxPrice),
    }));
  }, [maxPrice]);

  function update(patch: Partial<FilterState>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    onChange(next);
  }

  function toggleLanguage(lang: string) {
    const next = filters.languages.includes(lang)
      ? filters.languages.filter((l) => l !== lang)
      : [...filters.languages, lang];
    update({ languages: next });
  }

  function resetFilters() {
    const reset = { ...DEFAULT_FILTERS, priceMax: maxPrice };
    setFilters(reset);
    onChange(reset);
  }

  const activeCount = useMemo(() => {
    let n = 0;
    if (filters.priceMax < maxPrice) n += 1;
    if (filters.minRating !== null) n += 1;
    if (filters.languages.length) n += filters.languages.length;
    if (filters.instructor) n += 1;
    if (filters.certifiedOption && filters.certifiedOption !== "all") n += 1;
    else if (filters.certifiedOnly) n += 1;
    return n;
  }, [filters, maxPrice]);

  return (
    <aside className="w-full rounded-[7px] border border-slate-200/90 bg-white p-4 shadow-2xs space-y-1">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">Bộ lọc</h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="flex items-center gap-1 text-[11px] font-bold text-[#0056D2] hover:underline cursor-pointer"
          >
            <X size={12} /> Xóa lọc ({activeCount})
          </button>
        )}
      </div>

      {/* Khoảng giá */}
      <Section title="Khoảng giá">
        <input
          type="range"
          min={0}
          max={maxPrice}
          step={maxPrice > 5000000 ? 100000 : 50000}
          value={filters.priceMax}
          onChange={(e) => update({ priceMax: Number(e.target.value) })}
          className="w-full accent-slate-900 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] font-semibold text-slate-500 mt-1">
          <span>0đ</span>
          <span className="font-bold text-slate-900">
            {filters.priceMax >= maxPrice ? `Tối đa (${filters.priceMax.toLocaleString("vi-VN")}đ)` : `${filters.priceMax.toLocaleString("vi-VN")}đ`}
          </span>
        </div>
      </Section>

      {/* Đánh giá */}
      <Section title="Đánh giá">
        {[4.5, 4.0, 3.5, 3.0, 2.0, 1.0].map((star) => {
          const fullStars = Math.floor(star);
          const hasHalf = star % 1 !== 0;

          return (
            <label
              key={star}
              className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              <input
                type="radio"
                name="rating"
                checked={filters.minRating === star}
                onChange={() => update({ minRating: filters.minRating === star ? null : star })}
                className="h-4 w-4 accent-slate-900 cursor-pointer"
              />
              <div className="flex items-center gap-1.5">
                <span className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => {
                    if (i < fullStars) {
                      return <Star key={i} size={13} className="fill-amber-400 text-amber-400" />;
                    }
                    if (i === fullStars && hasHalf) {
                      return (
                        <div key={i} className="relative w-[13px] h-[13px]">
                          <Star size={13} className="text-slate-200 fill-slate-200" />
                          <div className="absolute inset-0 overflow-hidden w-[50%]">
                            <Star size={13} className="fill-amber-400 text-amber-400" />
                          </div>
                        </div>
                      );
                    }
                    return <Star key={i} size={13} className="text-slate-200 fill-slate-200" />;
                  })}
                </span>
                <span className="font-semibold text-slate-700">{star.toFixed(1).replace(".", ",")} trở lên</span>
              </div>
            </label>
          );
        })}
      </Section>

      {/* Ngôn ngữ giảng dạy */}
      <Section title="Ngôn ngữ giảng dạy">
        {["Tiếng Việt", "Tiếng Anh"].map((lang) => (
          <Checkbox
            key={lang}
            label={lang}
            checked={filters.languages.includes(lang)}
            onChange={() => toggleLanguage(lang)}
          />
        ))}
      </Section>

      {/* Giảng viên */}
      <Section title="Giảng viên">
        <select
          value={filters.instructor ?? ""}
          onChange={(e) => update({ instructor: e.target.value || null })}
          className="w-full rounded-[7px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] cursor-pointer"
        >
          <option value="">Tất cả</option>
          {instructors.map((ins) => (
            <option key={ins} value={ins}>
              {ins}
            </option>
          ))}
        </select>
      </Section>

      {/* Chứng nhận */}
      <Section title="Chứng nhận">
        <div className="space-y-2">
          {[
            { id: "all", label: "Tất cả" },
            { id: "certified", label: "Có chứng nhận hoàn thành" },
            { id: "uncertified", label: "Không có chứng nhận" },
          ].map((opt) => (
            <label
              key={opt.id}
              className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
            >
              <input
                type="radio"
                name="certifiedOption"
                checked={(filters.certifiedOption || (filters.certifiedOnly ? "certified" : "all")) === opt.id}
                onChange={() => update({ certifiedOption: opt.id as any, certifiedOnly: opt.id === "certified" })}
                className="h-4 w-4 accent-slate-900 cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </Section>
    </aside>
  );
}
