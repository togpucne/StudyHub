import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { DailyTrendItem } from "../types";
import { TrendingUp, DollarSign, Calendar } from "lucide-react";

interface RevenueLineChartProps {
  data: DailyTrendItem[];
  compareEnabled: boolean;
}

function GoogleTrendsTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-[8px] p-3 shadow-xl text-xs space-y-2 min-w-[220px]">
      <div className="font-semibold text-slate-800 border-b border-slate-100 pb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-slate-600">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          Ngày: <strong className="text-slate-900">{label}</strong>
        </span>
      </div>

      <div className="space-y-2">
        {payload.map((entry: any, index: number) => {
          const isCurrent = entry.dataKey === "revenue";
          const formattedVal = new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND",
            maximumFractionDigits: 0,
          }).format(entry.value || 0);

          return (
            <div key={`item-${index}`} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0 shadow-xs"
                  style={{ backgroundColor: entry.color }}
                />
                <span className={`text-xs ${isCurrent ? "text-slate-800 font-semibold" : "text-slate-500 font-medium"}`}>
                  {entry.name}:
                </span>
              </div>
              <span className={`font-bold tabular-nums ${isCurrent ? "text-[#1A73E8]" : "text-slate-600"}`}>
                {formattedVal}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RevenueLineChart({ data, compareEnabled }: RevenueLineChartProps) {
  const totalRevenueMonth = data.reduce((sum, d) => sum + (d.revenue || 0), 0);
  const totalPrevRevenue = data.reduce((sum, d) => sum + (d.prevRevenue || 0), 0);

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#1A73E8]" />
            Biểu đồ Doanh thu theo ngày
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dòng tiền thực thu từ học viên mua khóa học (đối soát theo từng ngày với tháng trước)
          </p>
        </div>

        {/* Google Trends Style Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200/70 rounded-full">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1A73E8] shrink-0" />
            <span className="text-blue-900 font-medium">
              Tháng này: <strong className="font-bold">{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(totalRevenueMonth)}</strong>
            </span>
          </div>

          {compareEnabled && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-full">
              <span className="w-2.5 h-2.5 rounded-full bg-[#70757A] shrink-0" />
              <span className="text-slate-700 font-medium">
                Tháng trước: <strong className="font-bold">{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(totalPrevRevenue)}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Google Trends Line Chart */}
      <div className="w-full h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 15, left: 5, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              interval="preserveStartEnd"
              minTickGap={20}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v) => {
                if (v >= 1000000) return `${(v / 1000000).toFixed(1)}tr`;
                if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
                return `${v}`;
              }}
            />
            <Tooltip
              content={<GoogleTrendsTooltip />}
              cursor={{ stroke: "#94A3B8", strokeWidth: 1, strokeDasharray: "4 4" }}
            />

            {/* 1. Đường Doanh thu tháng này (Màu xanh biển Google Trends) */}
            <Line
              type="monotone"
              dataKey="revenue"
              name="Doanh thu tháng này"
              stroke="#1A73E8"
              strokeWidth={2.5}
              dot={false}
              activeDot={{
                r: 5.5,
                fill: "#1A73E8",
                stroke: "#FFFFFF",
                strokeWidth: 2,
              }}
            />

            {/* 2. Đường Doanh thu tháng trước (Màu xám Google Trends) */}
            {compareEnabled && (
              <Line
                type="monotone"
                dataKey="prevRevenue"
                name="Doanh thu tháng trước"
                stroke="#70757A"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{
                  r: 5,
                  fill: "#70757A",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span className="text-[11px] text-slate-400">Đơn vị: VNĐ • Dữ liệu thực tế từ hệ thống</span>
        <span className="text-[11px] font-semibold text-[#1A73E8] flex items-center gap-1">
          <DollarSign className="w-3.5 h-3.5" /> Tổng doanh thu tháng: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(totalRevenueMonth)}
        </span>
      </div>
    </div>
  );
}
