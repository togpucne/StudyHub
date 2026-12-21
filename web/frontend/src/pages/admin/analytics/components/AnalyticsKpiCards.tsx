import {
  UserPlus,
  Activity,
  DollarSign,
  CreditCard,
  GraduationCap,
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import { KpiCardData } from "../types";

interface AnalyticsKpiCardsProps {
  kpis: KpiCardData[];
  compareEnabled: boolean;
}

const getKpiIcon = (id: string) => {
  switch (id) {
    case "new_users":
      return {
        icon: UserPlus,
        bg: "bg-blue-50",
        color: "text-[#0056D2]",
        border: "border-blue-100",
      };
    case "active_users":
      return {
        icon: Activity,
        bg: "bg-indigo-50",
        color: "text-indigo-600",
        border: "border-indigo-100",
      };
    case "revenue":
      return {
        icon: DollarSign,
        bg: "bg-emerald-50",
        color: "text-emerald-600",
        border: "border-emerald-100",
      };
    case "transactions":
      return {
        icon: CreditCard,
        bg: "bg-amber-50",
        color: "text-amber-600",
        border: "border-amber-100",
      };
    case "completion_rate":
      return {
        icon: GraduationCap,
        bg: "bg-purple-50",
        color: "text-purple-600",
        border: "border-purple-100",
      };
    case "certificates_issued":
      return {
        icon: Award,
        bg: "bg-rose-50",
        color: "text-rose-600",
        border: "border-rose-100",
      };
    default:
      return {
        icon: Activity,
        bg: "bg-slate-50",
        color: "text-slate-600",
        border: "border-slate-100",
      };
  }
};

const formatValue = (kpi: KpiCardData): string => {
  if (kpi.isCurrency) {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(kpi.value);
  }
  return `${kpi.value.toLocaleString("vi-VN")}${kpi.unit || ""}`;
};

export function AnalyticsKpiCards({ kpis, compareEnabled }: AnalyticsKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {kpis.map((kpi) => {
        const theme = getKpiIcon(kpi.id);
        const Icon = theme.icon;
        const isPositive = kpi.changePercent > 0;
        const isNeutral = kpi.changePercent === 0;

        return (
          <div
            key={kpi.id}
            className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
          >
            {/* Header: Title & Icon */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="text-xs font-semibold text-slate-500 line-clamp-1">
                  {kpi.label}
                </span>
                <div className="text-2xl font-black text-slate-900 tracking-tight flex items-baseline gap-1">
                  <span>{formatValue(kpi)}</span>
                  {kpi.suffix && (
                    <span className="text-xs font-medium text-slate-500">{kpi.suffix}</span>
                  )}
                </div>
              </div>

              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] border ${theme.bg} ${theme.color} ${theme.border} shadow-2xs`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>

            {/* Footer: Comparison & Description */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-1">
              {compareEnabled ? (
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 font-bold">
                    {isPositive ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <TrendingUp className="h-3.5 w-3.5" />
                        +{kpi.changePercent}%
                      </span>
                    ) : isNeutral ? (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Minus className="h-3.5 w-3.5" />
                        0%
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-500">
                        <TrendingDown className="h-3.5 w-3.5" />
                        {kpi.changePercent}%
                      </span>
                    )}
                    <span className="font-normal text-slate-400 text-[11px]">so với tháng trước</span>
                  </div>

                  <span className="text-[11px] text-slate-400">
                    Tháng trước:{" "}
                    {kpi.isCurrency
                      ? new Intl.NumberFormat("vi-VN", {
                          notation: "compact",
                          compactDisplay: "short",
                        }).format(kpi.prevValue) + "đ"
                      : `${kpi.prevValue.toLocaleString("vi-VN")}${kpi.unit || ""}`}
                  </span>
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 line-clamp-1">
                  {kpi.description}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
