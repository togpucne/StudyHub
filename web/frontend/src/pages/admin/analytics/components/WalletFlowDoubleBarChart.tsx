import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { WalletWeeklyFlowItem } from "../types";
import { Wallet } from "lucide-react";

interface WalletFlowDoubleBarChartProps {
  data?: WalletWeeklyFlowItem[];
}

function CustomWalletTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3 shadow-lg text-xs space-y-2 min-w-[180px]">
      <div className="font-bold text-slate-800 border-b border-slate-100 pb-1">
        {label}
      </div>
      {payload.map((entry: any, index: number) => (
        <div key={`entry-${index}`} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-slate-600">{entry.name}:</span>
          </div>
          <span className="font-bold text-slate-900">
            {new Intl.NumberFormat("vi-VN", {
              style: "currency",
              currency: "VND",
              maximumFractionDigits: 0,
            }).format(entry.value || 0)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function WalletFlowDoubleBarChart({ data = [] }: WalletFlowDoubleBarChartProps) {
  const flowData = Array.isArray(data) ? data : [];
  const totalDeposit = flowData.reduce((sum, item) => sum + (item.deposit || 0), 0);
  const totalWithdraw = flowData.reduce((sum, item) => sum + (item.withdraw || 0), 0);
  const netFlow = totalDeposit - totalWithdraw;

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#0056D2]" />
            Dòng tiền Nạp & Rút ví theo tuần
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            So sánh thanh khoản nạp ví học viên vs rút tiền của giảng viên & hoàn tiền
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-emerald-500 rounded-[3px] inline-block" />
            <span className="text-slate-600 font-medium">Nạp ví</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-rose-500 rounded-[3px] inline-block" />
            <span className="text-slate-600 font-medium">Rút ví</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[280px]">
        {flowData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={flowData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="week"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "#64748B" }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#64748B" }}
                tickFormatter={(v) => {
                  if (v >= 1000000) return `${(v / 1000000).toFixed(0)}tr`;
                  if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
                  return `${v}`;
                }}
              />
              <Tooltip content={<CustomWalletTooltip />} />
              <Bar dataKey="deposit" name="Nạp tiền" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="withdraw" name="Rút tiền" fill="#F43F5E" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            Chưa có dữ liệu dòng tiền ví trong kỳ này
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="p-2 rounded-[7px] bg-emerald-50/60 border border-emerald-100">
          <div className="text-[11px] text-slate-500">Tổng nạp</div>
          <div className="font-bold text-emerald-700">
            {new Intl.NumberFormat("vi-VN", { notation: "compact" }).format(totalDeposit)}đ
          </div>
        </div>
        <div className="p-2 rounded-[7px] bg-rose-50/60 border border-rose-100">
          <div className="text-[11px] text-slate-500">Tổng rút</div>
          <div className="font-bold text-rose-700">
            {new Intl.NumberFormat("vi-VN", { notation: "compact" }).format(totalWithdraw)}đ
          </div>
        </div>
        <div className="p-2 rounded-[7px] bg-blue-50/60 border border-blue-100">
          <div className="text-[11px] text-slate-500">Dòng tiền ròng</div>
          <div className="font-bold text-[#0056D2]">
            {netFlow >= 0 ? "+" : ""}{new Intl.NumberFormat("vi-VN", { notation: "compact" }).format(netFlow)}đ
          </div>
        </div>
      </div>
    </div>
  );
}

