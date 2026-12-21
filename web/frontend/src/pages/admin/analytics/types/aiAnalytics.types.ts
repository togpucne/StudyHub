export type AiReportStatus = 'completed' | 'completed_with_warnings' | 'failed';

export type AiReportState =
  | 'idle'
  | 'classifying'
  | 'researching'
  | 'analyzing'
  | 'validating'
  | 'executing'
  | 'visualizing'
  | 'generating_insights'
  | 'completed'
  | 'completed_with_warnings'
  | 'failed';

export interface AiKpiCard {
  title: string;
  rawValue: number;
  formattedValue: string;
  trend?: 'up' | 'down' | 'neutral';
  growthRate?: string;
  description?: string;
}

export interface AiChartConfig {
  id: string;
  title: string;
  type: 'bar' | 'line' | 'pie' | 'area';
  xAxisKey?: string;
  yAxisKey?: string;
  xKey?: string;
  yKey?: string;
  xAxis?: string;
  yKeys?: any[];
  data: Record<string, any>[];
  description?: string;
}

export interface AiDashboardConfig {
  kpiCards: AiKpiCard[];
  charts: AiChartConfig[];
}

export interface AiKeyFinding {
  finding: string;
  evidenceMetric: string;
  evidenceValue: string;
  evidenceSource: string;
  significance: string;
}

export interface AiInsights {
  executiveSummary: string;
  keyFindings: AiKeyFinding[];
  actionableRecommendations: string[];
}

export interface AgentExecutionLog {
  agent: string;
  status: 'success' | 'warning' | 'failed' | 'skipped';
  durationMs: number;
  error?: string | null;
  endTime?: string;
}

export interface AiReport {
  _id: string;
  adminId: string;
  query: string;
  level: number;
  state: AiReportState;
  status: AiReportStatus;
  analysisPlan?: any;
  pipeline?: any[];
  queryData?: any[];
  verifiedMetrics?: {
    collection?: string;
    totalRevenue?: number;
    formattedTotalRevenue?: string;
    totalTransactions?: number;
    averageOrderValue?: number;
    formattedAOV?: string;
    byCourse?: any[];
    comparePeriod?: {
      totalRevenue?: number;
      formattedTotalRevenue?: string;
      growthRate?: any;
      formattedGrowthRate?: string;
    };
  };
  crossCheckResult?: {
    isValid: boolean;
    discrepancy?: any;
  };
  dashboardConfig?: AiDashboardConfig | null;
  insights?: AiInsights | null;
  directAnswer?: string | null;
  warnings?: string[];
  error?: string | null;
  executionTimeMs?: number;
  agentExecutionLogs?: AgentExecutionLog[];
  createdAt: string;
  updatedAt?: string;
}

export interface AiReportHistoryItem {
  _id: string;
  query: string;
  level: number;
  state: AiReportState;
  status: AiReportStatus;
  summary: string;
  warningsCount: number;
  executionTimeMs: number;
  createdAt: string;
}

export interface AiReportHistoryResponse {
  reports: AiReportHistoryItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

