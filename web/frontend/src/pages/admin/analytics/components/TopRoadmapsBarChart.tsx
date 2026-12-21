import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { TopRoadmapItem } from "../types";
import { Compass } from "lucide-react";

interface TopRoadmapsBarChartProps {
  data: TopRoadmapItem[];
}

const ROADMAP_PALETTE = [
  "#0056D2", // Royal Blue
  "#7C3AED", // Violet
  "#0284C7", // Cyan / Ocean
  "#D97706", // Amber
  "#DB2777", // Rose / Pink
  "#059669", // Emerald
  "#4F46E5", // Indigo
  "#EA580C", // Orange
];

function CustomBarTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  const color = item.color || "#0056D2";

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3 shadow-lg text-xs space-y-1.5 max-w-xs">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <div className="font-bold text-slate-900 truncate">{item.title}</div>
      </div>
      <div className="text-slate-500 text-[11px]">Danh mục: {item.category}</div>
      <div className="pt-1.5 border-t border-slate-100 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: color }} />
            <span>Số học viên:</span>
          </div>
          <span className="font-bold" style={{ color }}>
            {item.learnersCount.toLocaleString("vi-VN")} sinh viên
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shrink-0" />
            <span>Tỷ lệ hoàn thành:</span>
          </div>
          <span className="font-bold text-emerald-600">{item.completionRate}%</span>
        </div>
      </div>
    </div>
  );
}

export function TopRoadmapsBarChart({ data }: TopRoadmapsBarChartProps) {
  // Sort descending by learnersCount
  const sortedData = [...data].sort((a, b) => b.learnersCount - a.learnersCount);

  // Shorten roadmap title for XAxis display
  const chartData = sortedData.map((item, index) => {
    let shortTitle = item.title;
    if (item.title.length > 16) {
      shortTitle = item.title.substring(0, 14) + "..";
    }
    return {
      ...item,
      color: ROADMAP_PALETTE[index % ROADMAP_PALETTE.length],
      shortTitle,
      rank: `#${index + 1}`,
    };
  });

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between h-full">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#0056D2]" />
            Top Lộ trình được săn đón nhất
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Xếp hạng theo số lượng sinh viên tham gia và tỷ lệ hoàn thành lộ trình
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-xs shrink-0 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[3px] bg-slate-400 inline-block" />
            <span className="text-slate-600 font-medium text-[11px]">Cột: Học viên</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-emerald-500 rounded-full inline-block" />
            <span className="text-slate-600 font-medium text-[11px]">Đường: % Hoàn thành</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 15, right: 15, left: -15, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            
            {/* Trục X: Tên lộ trình */}
            <XAxis
              dataKey="shortTitle"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#475569", fontWeight: 500 }}
              interval={0}
            />

            {/* Trục Y trái: Số sinh viên tham gia */}
            <YAxis
              yAxisId="left"
              orientation="left"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              allowDecimals={false}
              tickFormatter={(v) => `${v}`}
            />

            {/* Trục Y phải: Tỷ lệ hoàn thành (%) */}
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#10B981" }}
              tickFormatter={(v) => `${v}%`}
            />

            <Tooltip content={<CustomBarTooltip />} />

            {/* Cột đứng: Số học viên */}
            <Bar
              yAxisId="left"
              dataKey="learnersCount"
              name="Số học viên"
              barSize={36}
              radius={[6, 6, 0, 0]}
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>

            {/* Đường: Tỷ lệ hoàn thành % */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="completionRate"
              name="Tỷ lệ hoàn thành"
              stroke="#10B981"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#10B981", strokeWidth: 2, stroke: "#ffffff" }}
              activeDot={{ r: 6, fill: "#059669" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Note / Chú thích từng lộ trình bên dưới */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>Chú thích lộ trình:</span>
          <span>Trục trái: Học viên • Trục phải: % Hoàn thành</span>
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


