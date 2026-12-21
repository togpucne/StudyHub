import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
} from 'recharts';
import { AiDashboardConfig, AiKpiCard, AiChartConfig } from '../../types/aiAnalytics.types';

interface DynamicRechartsRendererProps {
  dashboardConfig: AiDashboardConfig;
}

// High-contrast corporate palette for clear visual distinction across bars & pie slices
const PALETTE = [
  '#0056D2', // Royal Blue (Primary)
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#E11D48', // Rose
  '#0891B2', // Cyan
  '#EA580C', // Orange
  '#4F46E5', // Indigo
];

function formatCurrency(val: any) {
  if (typeof val !== 'number') return val;
  return new Intl.NumberFormat('vi-VN').format(Math.round(val)) + ' ₫';
}

const CHART_METRIC_LABELS: Record<string, string> = {
  enrollments: 'Số học viên',
  enrollment: 'Số học viên',
  enrollmentcount: 'Số học viên',
  enrollmentscount: 'Số học viên',
  studentscount: 'Số học viên',
  studentcount: 'Số học viên',
  learnerscount: 'Số học viên',
  learnercount: 'Số học viên',
  totalstudents: 'Số học viên',
  revenue: 'Doanh thu (VNĐ)',
  totalrevenue: 'Doanh thu (VNĐ)',
  receivedamount: 'Doanh thu (VNĐ)',
  courserevenue: 'Doanh thu (VNĐ)',
  amount: 'Số tiền (VNĐ)',
  count: 'Số lượt',
  transactioncount: 'Số giao dịch',
  purchasecount: 'Số lượt mua',
  sales: 'Số lượt mua',
  orders: 'Số đơn hàng',
  coursescount: 'Số khóa học',
  totalcourses: 'Số khóa học',
  stepscount: 'Số khóa học trong lộ trình',
  certificatescount: 'Số chứng chỉ',
  certificatesissued: 'Số chứng chỉ',
  averagescore: 'Điểm trung bình',
  avgscore: 'Điểm trung bình',
  score: 'Điểm',
  completionrate: 'Tỷ lệ đạt (%)',
  passrate: 'Tỷ lệ đạt (%)',
  percentage: 'Tỷ trọng (%)',
  share: 'Tỷ trọng (%)',
  used_count: 'Lượt sử dụng',
  usedcount: 'Lượt sử dụng',
  redeemed: 'Lượt đổi',
  value: 'Giá trị',
};

function humanizeChartMetricName(raw?: string): string {
  if (!raw) return 'Giá trị';
  const trimmed = String(raw).trim();
  if (!trimmed) return 'Giá trị';
  const mapped = CHART_METRIC_LABELS[trimmed.toLowerCase()];
  return mapped || trimmed;
}

function CustomDynamicTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-[6px] p-3 shadow-md text-xs space-y-1.5 max-w-xs z-50">
      {label && <div className="font-bold text-slate-900 border-b border-slate-100 pb-1">{label}</div>}
      {payload.map((entry: any, index: number) => {
        const valueDisplay = typeof entry.value === 'number' && entry.value > 10000
          ? formatCurrency(entry.value)
          : entry.value?.toLocaleString('vi-VN');

        return (
          <div key={index} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill || '#0056D2' }} />
              <span>{humanizeChartMetricName(entry.name)}:</span>
            </span>
            <span className="font-bold text-slate-900">{valueDisplay}</span>
          </div>
        );
      })}
    </div>
  );
}

export const DynamicRechartsRenderer: React.FC<DynamicRechartsRendererProps> = ({ dashboardConfig }) => {
  const { kpiCards = [], charts = [] } = dashboardConfig || {};

  if (kpiCards.length === 0 && charts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 font-sans">
      {/* ── 1. KPI Cards Grid ────────────────────────────────────────── */}
      {kpiCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((kpi: AiKpiCard, idx: number) => {
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200/80 rounded-[7px] p-4 sm:p-5 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                  <span>{kpi.title}</span>
                  {kpi.growthRate && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                      {kpi.growthRate}
                    </span>
                  )}
                </div>

                <div className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {kpi.formattedValue}
                </div>

                {kpi.description && (
                  <p className="text-xs text-slate-400 line-clamp-1">{kpi.description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── 2. Dynamic Charts Grid ──────────────────────────────────── */}
      {charts.length > 0 && (
        <div className={`grid grid-cols-1 ${charts.length > 1 ? 'lg:grid-cols-2' : ''} gap-6 bg-slate-50/40 p-2 sm:p-3 rounded-[7px] border border-slate-200/40`}>
          {charts.map((chart: AiChartConfig, idx: number) => {
            const rawData = Array.isArray(chart.data) ? chart.data : [];

            // 1. Robust X-Axis key detection
            const candidateXKey = chart.xAxisKey || chart.xKey || chart.xAxis;
            let detectedXKey = 'name';
            if (candidateXKey && rawData.length > 0 && rawData[0][candidateXKey] !== undefined) {
              detectedXKey = candidateXKey;
            } else if (rawData.length > 0) {
              const matchedX = ['courseTitle', 'title', 'name', 'label', 'date', 'month', 'category', '_id'].find(
                (k) => rawData[0][k] !== undefined
              );
              detectedXKey = matchedX || candidateXKey || 'name';
            } else {
              detectedXKey = candidateXKey || 'name';
            }

            // 2. Robust Y-Axis key detection
            const primaryYKeyObj = Array.isArray(chart.yKeys) && chart.yKeys.length > 0 ? chart.yKeys[0] : null;
            const candidateYKey = chart.yAxisKey || chart.yKey || (typeof primaryYKeyObj === 'string' ? primaryYKeyObj : primaryYKeyObj?.key);
            let detectedYKey = 'value';

            if (candidateYKey && rawData.length > 0 && (typeof rawData[0][candidateYKey] === 'number' || !isNaN(Number(rawData[0][candidateYKey])))) {
              detectedYKey = candidateYKey;
            } else if (rawData.length > 0) {
              const preferredY = ['revenue', 'totalRevenue', 'amount', 'receivedAmount', 'total', 'count', 'sales', 'studentCount', 'value'].find(
                (k) => rawData[0][k] !== undefined && (typeof rawData[0][k] === 'number' || !isNaN(Number(rawData[0][k])))
              );
              const numericKeys = Object.keys(rawData[0]).filter(
                (k) => k !== detectedXKey && (typeof rawData[0][k] === 'number' || !isNaN(Number(rawData[0][k])))
              );
              detectedYKey = preferredY || numericKeys[0] || candidateYKey || 'value';
            } else {
              detectedYKey = candidateYKey || 'value';
            }

            // 3. Normalize data rows to guarantee numeric Y values and aliases
            const chartData = rawData.map((row: any) => {
              const clean = { ...row };
              if (clean[detectedYKey] !== undefined && typeof clean[detectedYKey] !== 'number') {
                const parsed = Number(clean[detectedYKey]);
                if (!isNaN(parsed)) clean[detectedYKey] = parsed;
              }
              if (clean.value === undefined && clean[detectedYKey] !== undefined) {
                clean.value = clean[detectedYKey];
              }
              if (clean.name === undefined && clean[detectedXKey] !== undefined) {
                clean.name = clean[detectedXKey];
              }
              return clean;
            });

            const xAxisKey = detectedXKey;
            const yAxisKey = detectedYKey;
            const ySeriesLabel = humanizeChartMetricName(
              primaryYKeyObj && typeof primaryYKeyObj === 'object' && primaryYKeyObj.name
                ? primaryYKeyObj.name
                : yAxisKey
            );

            return (
              <div
                key={chart.id || idx}
                className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between h-full"
              >
                <div className="mb-3">
                  <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                    {chart.title}
                  </h2>
                  {chart.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{chart.description}</p>
                  )}
                </div>

                <div className="w-full h-[320px] pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    {chart.type === 'bar' ? (
                      <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                          dataKey={xAxisKey}
                          height={60}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickLine={false}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          tickFormatter={(v) => (typeof v === 'string' && v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#64748B' }}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                        />
                        <Tooltip content={<CustomDynamicTooltip />} />
                        <Bar dataKey={yAxisKey} name={ySeriesLabel} radius={[4, 4, 0, 0]} maxBarSize={45}>
                          {chartData.map((_, i) => (
                            <Cell key={`cell-${i}`} fill={PALETTE[i % PALETTE.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    ) : chart.type === 'line' ? (
                      <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 15 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey={xAxisKey} tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={false} />
                        <Tooltip content={<CustomDynamicTooltip />} />
                        <Line
                          type="monotone"
                          dataKey={yAxisKey}
                          name={ySeriesLabel}
                          stroke="#0056D2"
                          strokeWidth={2.5}
                          dot={{ r: 3, fill: '#0056D2' }}
                          activeDot={{ r: 5 }}
                        />
                      </LineChart>
                    ) : chart.type === 'area' ? (
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 15 }}>
                        <defs>
                          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0056D2" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#0056D2" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey={xAxisKey} tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={false} />
                        <Tooltip content={<CustomDynamicTooltip />} />
                        <Area
                          type="monotone"
                          dataKey={yAxisKey}
                          name={ySeriesLabel}
                          stroke="#0056D2"
                          fillOpacity={1}
                          fill="url(#areaGradient)"
                        />
                      </AreaChart>
                    ) : (
                      <PieChart>
                        <Tooltip content={<CustomDynamicTooltip />} />
                        <Legend
                          iconType="circle"
                          iconSize={9}
                          wrapperStyle={{ fontSize: '11px', paddingTop: '12px' }}
                          formatter={(value) => <span className="text-slate-700 font-medium">{value}</span>}
                        />
                        <Pie
                          data={chartData}
                          dataKey={yAxisKey}
                          nameKey={xAxisKey}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {chartData.map((_, i) => (
                            <Cell key={`pie-cell-${i}`} fill={PALETTE[i % PALETTE.length]} stroke="#FFFFFF" strokeWidth={2} />
                          ))}
                        </Pie>
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DynamicRechartsRenderer;
