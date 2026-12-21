import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { TopCourseItem } from "../types";
import { BookOpen } from "lucide-react";

interface TopCoursesBarChartProps {
  data: TopCourseItem[];
}

const COURSE_PALETTE = [
  "#0056D2", // Royal Blue
  "#7C3AED", // Violet
  "#0284C7", // Cyan / Ocean
  "#D97706", // Amber
  "#DB2777", // Rose / Pink
  "#059669", // Emerald
  "#4F46E5", // Indigo
  "#EA580C", // Orange
];

function CustomCourseTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  const color = item.color || "#0056D2";

  const formattedRevenue = new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(item.revenue || 0);

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3 shadow-lg text-xs space-y-1.5 max-w-xs">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <div className="font-bold text-slate-900 truncate">{item.title}</div>
      </div>
      <div className="text-slate-500 text-[11px]">Lĩnh vực: {item.category}</div>
      <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-4">
        <span className="text-slate-600">Số lượt mua:</span>
        <span className="font-bold" style={{ color }}>
          {item.purchaseCount.toLocaleString("vi-VN")} lượt
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600">Doanh thu tạo ra:</span>
        <span className="font-bold text-emerald-600">{formattedRevenue}</span>
      </div>
    </div>
  );
}

export function TopCoursesBarChart({ data }: TopCoursesBarChartProps) {
  const sortedData = [...data].sort((a, b) => b.purchaseCount - a.purchaseCount);

  const chartData = sortedData.map((item, index) => ({
    ...item,
    color: COURSE_PALETTE[index % COURSE_PALETTE.length],
    shortTitle: item.title.length > 22 ? item.title.substring(0, 20) + "..." : item.title,
    rank: `#${index + 1}`,
  }));

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0056D2]" />
            Top Khóa học được mua nhiều nhất
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Xếp hạng theo số lượt học viên thanh toán và doanh thu thực tế
          </p>
        </div>
      </div>

      <div className="w-full h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v) => `${v.toLocaleString("vi-VN")}`}
            />
            <YAxis
              type="category"
              dataKey="shortTitle"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
              width={160}
            />
            <Tooltip content={<CustomCourseTooltip />} />
            <Bar dataKey="purchaseCount" radius={[0, 6, 6, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Note / Chú thích theo từng khóa học bên dưới */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>Chú thích khóa học:</span>
          <span>Đơn vị: Lượt mua</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs">
          {chartData.map((item, index) => (
            <div key={item.id || index} className="flex items-center gap-1.5 text-[11px]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                style={{ backgroundColor: item.color }}
              />
              <span
                className="truncate max-w-[130px] text-slate-700 font-medium hover:text-slate-900 transition-colors"
                title={item.title}
              >
                {item.title}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

