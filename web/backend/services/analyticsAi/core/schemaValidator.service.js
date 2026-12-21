/**
 * Dashboard Recharts JSON Schema Validator
 * Enforces structure for dynamic rendering, separates raw numeric values from display strings,
 * and guarantees zero arbitrary code execution on Frontend.
 */

export const ALLOWED_CHART_TYPES = new Set(['bar', 'line', 'pie', 'area']);

export class DashboardValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DashboardValidationError';
  }
}

export function validateDashboardConfig(rawConfig, fallbackMetrics = null) {
  if (!rawConfig || typeof rawConfig !== 'object') {
    rawConfig = {};
  }

  const validatedKpiCards = [];
  const candidateCards = rawConfig.kpiCards || rawConfig.kpis || rawConfig.cards || [];

  if (Array.isArray(candidateCards)) {
    for (const card of candidateCards) {
      if (!card || typeof card !== 'object') continue;

      const rawNum = typeof card.rawValue === 'number' ? card.rawValue : (parseFloat(card.value) || 0);
      const formattedStr = String(card.formattedValue || card.value || rawNum);

      const growthBadge = card.growthRate || card.changePercentage;

      validatedKpiCards.push({
        id: String(card.id || `kpi-${validatedKpiCards.length + 1}`),
        title: String(card.title || 'Chỉ số'),
        rawValue: rawNum,
        formattedValue: formattedStr,
        changePercentage: growthBadge ? String(growthBadge) : undefined,
        growthRate: growthBadge ? String(growthBadge) : undefined,
        trend: ['up', 'down', 'neutral'].includes(card.trend) ? card.trend : 'neutral',
        description: card.description ? String(card.description) : undefined,
      });
    }
  }

  // If no cards were parsed from LLM, generate deterministic cards from fallback metrics
  if (validatedKpiCards.length === 0 && fallbackMetrics) {
    validatedKpiCards.push({
      id: 'kpi-1',
      title: 'Tổng doanh thu',
      rawValue: fallbackMetrics.totalRevenue || 0,
      formattedValue: fallbackMetrics.formattedTotalRevenue || '0 ₫',
      trend: 'neutral',
    });
    validatedKpiCards.push({
      id: 'kpi-2',
      title: 'Tổng giao dịch',
      rawValue: fallbackMetrics.totalTransactions || 0,
      formattedValue: `${fallbackMetrics.totalTransactions || 0} đơn`,
      trend: 'neutral',
    });
  }

  const validatedCharts = [];
  const candidateCharts = rawConfig.charts || rawConfig.visualizations || [];

  if (Array.isArray(candidateCharts)) {
    for (const chart of candidateCharts) {
      if (!chart || typeof chart !== 'object') continue;

      const type = String(chart.type || 'bar').toLowerCase();
      if (!ALLOWED_CHART_TYPES.has(type)) {
        continue;
      }

      const xKey = String(chart.xKey || chart.xAxis || chart.xAxisKey || 'name');
      const data = Array.isArray(chart.data) ? chart.data.map((item) => {
        const cleanRow = {};
        for (const [k, v] of Object.entries(item || {})) {
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            cleanRow[k] = v;
          }
        }
        // Normalize name and value aliases for 100% Recharts rendering compatibility
        if (cleanRow[xKey] !== undefined && cleanRow.name === undefined) {
          cleanRow.name = cleanRow[xKey];
        }
        if (cleanRow.courseTitle && !cleanRow.name) {
          cleanRow.name = cleanRow.courseTitle;
        }
        if (cleanRow.revenue !== undefined && cleanRow.value === undefined) {
          cleanRow.value = cleanRow.revenue;
        }
        return cleanRow;
      }) : [];

      const yKeys = [];
      const candidateYKeys = chart.yKeys || chart.yAxis || (chart.yAxisKey ? [chart.yAxisKey] : []) || [];
      if (Array.isArray(candidateYKeys)) {
        for (const yk of candidateYKeys) {
          if (!yk) continue;
          if (typeof yk === 'string') {
            yKeys.push({ key: yk, name: yk, color: '#0056D2' });
          } else if (typeof yk === 'object') {
            yKeys.push({
              key: String(yk.key || 'value'),
              name: String(yk.name || yk.key || 'Giá trị'),
              color: String(yk.color || '#0056D2'),
            });
          }
        }
      }

      if (yKeys.length === 0 && data.length > 0) {
        const candidateKeys = Object.keys(data[0]).filter((k) => k !== xKey && typeof data[0][k] === 'number');
        for (const ck of candidateKeys) {
          yKeys.push({ key: ck, name: ck, color: '#0056D2' });
        }
      }

      const primaryYKey = yKeys[0]?.key || (data.length > 0 && typeof data[0].revenue === 'number' ? 'revenue' : 'value');

      validatedCharts.push({
        id: String(chart.id || `chart-${validatedCharts.length + 1}`),
        type,
        title: String(chart.title || 'Biểu đồ thống kê'),
        xKey,
        xAxisKey: xKey,
        yKey: primaryYKey,
        yAxisKey: primaryYKey,
        yKeys,
        data,
      });
    }
  }

  // If no charts were parsed from LLM, generate deterministic course chart from fallback metrics if available
  if (validatedCharts.length === 0 && fallbackMetrics?.byCourse && fallbackMetrics.byCourse.length > 0) {
    validatedCharts.push({
      id: 'chart-1',
      type: 'bar',
      title: 'Doanh thu theo khóa học',
      xKey: 'courseTitle',
      xAxisKey: 'courseTitle',
      yKey: 'revenue',
      yAxisKey: 'revenue',
      yKeys: [{ key: 'revenue', name: 'Doanh thu (VNĐ)', color: '#7A1D2E' }],
      data: fallbackMetrics.byCourse.slice(0, 7),
    });
  }

  return {
    kpiCards: validatedKpiCards,
    charts: validatedCharts,
    isValid: true,
  };
}

export default {
  validateDashboardConfig,
  ALLOWED_CHART_TYPES,
};

