import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { DailyTrendItem } from "../types";

interface RevenueUsersLineChartProps {
  data: DailyTrendItem[];
  compareEnabled: boolean;
}

// Custom tooltip for line chart
function CustomChartTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3.5 shadow-lg text-xs space-y-2 min-w-[200px]">
      <div className="font-bold text-slate-800 border-b border-slate-100 pb-1.5 flex items-center justify-between">
        <span>Ngày: {label}</span>
      </div>

      <div className="space-y-1.5">
        {payload.map((entry: any, index: number) => {
          const isRevenue = entry.dataKey.toLowerCase().includes("revenue");
          const formattedVal = isRevenue
            ? new Intl.NumberFormat("vi-VN", {
                style: "currency",
                currency: "VND",
                maximumFractionDigits: 0,
              }).format(entry.value)
            : `${entry.value.toLocaleString("vi-VN")} người`;

          return (
            <div key={`item-${index}`} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="text-slate-600">{entry.name}:</span>
              </div>
              <span className="font-bold text-slate-900">{formattedVal}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RevenueUsersLineChart({ data, compareEnabled }: RevenueUsersLineChartProps) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Xu hướng Người dùng mới & Doanh thu theo ngày
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tương quan giữa tăng trưởng số lượng học viên và dòng tiền thực thu
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-[#0056D2] rounded-full inline-block" />
            <span className="text-slate-600 font-medium">Người dùng mới</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-emerald-500 rounded-full inline-block" />
            <span className="text-slate-600 font-medium">Doanh thu</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: "#64748B" }}
            />
            
            {/* Trục Y trái: Số người dùng mới */}
            <YAxis
              yAxisId="left"
              orientation="left"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v) => `${v}`}
            />

            {/* Trục Y phải: Doanh thu (VNĐ thu gọn) */}
            <YAxis
              yAxisId="right"
              orientation="right"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v) => {
                if (v >= 1000000) return `${(v / 1000000).toFixed(0)}tr`;
                if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
                return `${v}`;
              }}
            />

            <Tooltip content={<CustomChartTooltip />} />

            {/* Dữ liệu kỳ hiện tại */}
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="newUsers"
              name="Người dùng mới"
              stroke="#0056D2"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#0056D2", strokeWidth: 1, stroke: "#fff" }}
              activeDot={{ r: 5 }}
            />

            <Line
              yAxisId="right"
              type="monotone"
              dataKey="revenue"
              name="Doanh thu"
              stroke="#10B981"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#10B981", strokeWidth: 1, stroke: "#fff" }}
              activeDot={{ r: 5 }}
            />

            {/* Nếu bật so sánh tháng trước */}
            {compareEnabled && (
              <>
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="prevNewUsers"
                  name="Người dùng (tháng trước)"
                  stroke="#93C5FD"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="prevRevenue"
                  name="Doanh thu (tháng trước)"
                  stroke="#A7F3D0"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
