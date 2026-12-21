import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { TopFieldItem } from "../types";
import { Layers } from "lucide-react";

interface TopFieldsPieChartProps {
  data: TopFieldItem[];
}

function CustomPieTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload as TopFieldItem;

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3 shadow-lg text-xs space-y-1.5 min-w-[170px]">
      <div className="font-bold text-slate-800 flex items-center gap-1.5">
        <span
          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="text-slate-600 flex justify-between">
        <span>Số học viên:</span>
        <span className="font-bold text-slate-900">{item.learnersCount} học viên</span>
      </div>
      <div className="text-slate-600 flex justify-between">
        <span>Tỷ lệ tham gia:</span>
        <span className="font-bold text-[#0056D2]">{item.percentage}%</span>
      </div>
    </div>
  );
}

export function TopFieldsPieChart({ data }: TopFieldsPieChartProps) {
  const totalLearners = data.reduce((sum, f) => sum + (f.learnersCount || 0), 0);
  const pieData = data.filter((d) => (d.learnersCount || 0) > 0);
  const chartData = pieData.length > 0 ? pieData : data.filter((d) => (d.coursesCount || 0) > 0);

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between h-full">
      <div className="flex flex-col gap-1 mb-2">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#0056D2]" />
          Lĩnh vực được học nhiều nhất
        </h2>
        <p className="text-xs text-slate-500">
          Tỷ lệ học viên (role student) theo từng lĩnh vực chuyên môn đào tạo từ hệ thống
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 my-auto py-2">
        {/* Donut Chart */}
        <div className="w-full sm:w-[45%] h-[260px] relative flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.length > 0 ? chartData : [{ name: "Chưa có dữ liệu", learnersCount: 1, color: "#E2E8F0" }]}
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={100}
                paddingAngle={chartData.length > 1 ? 3 : 0}
                dataKey="learnersCount"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomPieTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {/* Inner Center Label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
            <span className="text-2xl font-black text-slate-900">{totalLearners}</span>
            <span className="text-[11px] text-slate-500 font-semibold">Học viên</span>
          </div>
        </div>

        {/* Full 10 Fields List (Scrollable) */}
        <div className="w-full sm:w-[55%] max-h-[260px] overflow-y-auto pr-1.5 space-y-1.5 text-xs scrollbar-thin">
          {data.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between text-slate-700 bg-slate-50/90 px-3 py-1.5 rounded-[7px] border border-slate-100/90 shadow-2xs hover:bg-slate-100/80 transition-colors"
              title={`${item.name}: ${item.learnersCount} học viên (${item.coursesCount || 0} khóa học)`}
            >
              <div className="flex items-center gap-2 truncate max-w-[155px]">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-semibold text-slate-800 truncate text-[11.5px]">{item.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10.5px] text-slate-400 font-medium">({item.learnersCount} HV)</span>
                <span className="font-bold text-slate-900 text-[11.5px] min-w-[36px] text-right">{item.percentage}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span className="text-[11px]">Tổng số lĩnh vực: {data.length}</span>
        <span className="text-[11px] text-slate-600 font-medium">Tổng học viên: {totalLearners}</span>
      </div>
    </div>
  );
}
