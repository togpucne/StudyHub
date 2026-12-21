import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";

const CHART_COLORS = ["#0056D2", "#8C7FFF", "#A89FFF", "#C4BFFF", "#E0DEFF"];

interface ChartProps {
  data: Record<string, unknown>[];
  className?: string;
}

export function ActivityChart({ data, className }: ChartProps) {
  return (
    <ResponsiveContainer width="100%" height={280} className={className}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorActivity" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#0056D2" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#0056D2" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "#64748B" }}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} />
        <Tooltip
          contentStyle={{
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.06)",
          }}
        />
        <Area
          type="monotone"
          dataKey="activity"
          stroke="#0056D2"
          strokeWidth={2}
          fill="url(#colorActivity)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function UsersChart({ data, className }: ChartProps) {
  return (
    <ResponsiveContainer width="100%" height={280} className={className}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "#64748B" }}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} />
        <Tooltip
          contentStyle={{
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.06)",
          }}
        />
        <Bar dataKey="users" fill="#0056D2" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface DonutChartProps {
  data: { name: string; value: number }[];
  className?: string;
}

export function DonutChart({ data, className }: DonutChartProps) {
  return (
    <ResponsiveContainer width="100%" height={240} className={className}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={4}
          dataKey="value"
        >
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

interface CircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  showText?: boolean;
}

export function CircularProgress({
  value,
  size = 120,
  strokeWidth = 8,
  className,
  showText = true,
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#0056D2"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      {showText && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center"
          style={{ width: size, height: size }}
        >
          <span className="text-2xl font-bold">{value}%</span>
          <span className="text-xs text-muted-foreground">Hoàn thành</span>
        </div>
      )}
    </div>
  );
}
