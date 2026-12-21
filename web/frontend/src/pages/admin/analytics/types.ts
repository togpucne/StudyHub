export type MonthOption = string; // e.g. "2026-10" (YYYY-MM)

export interface DailyTrendItem {
  date: string;
  label: string;
  revenue: number;
  prevRevenue?: number;
  newUsers?: number;
  prevNewUsers?: number;
}

export interface TopFieldItem {
  id: string;
  name: string;
  learnersCount: number;
  percentage: number;
  color: string;
  coursesCount?: number;
}

export interface TopCourseItem {
  id: string;
  title: string;
  category: string;
  purchaseCount: number;
  revenue: number;
}

export interface TopRoadmapItem {
  id: string;
  title: string;
  category: string;
  learnersCount: number;
  completionRate: number;
}

export interface PromotionEfficiencyItem {
  id: string;
  code: string;
  name: string;
  discountSummary: string;
  usageCount: number;
  revenue: number;
  conversionRate: number;
  status: "active" | "expired" | "out_of_budget";
}

export interface KpiCardData {
  id: string;
  label: string;
  value: number;
  prevValue: number;
  changePercent: number;
  isCurrency?: boolean;
  unit?: string;
  suffix?: string;
  description?: string;
}

export interface ScoreGradeItem {
  grade: string;
  count: number;
  percentage: number;
  color: string;
}

export interface ScoreDistributionData {
  totalExams: number;
  averageScore: number;
  grades: ScoreGradeItem[];
}

export interface WalletWeeklyFlowItem {
  week: string;
  deposit: number;
  withdraw: number;
}

export interface AnalyticsData {
  period: {
    month: string; // e.g. "2026-10"
    monthLabel: string; // e.g. "Tháng 10/2026"
    from: string; // e.g. "01/10/2026"
    to: string; // e.g. "31/10/2026"
    prevMonthLabel?: string; // e.g. "Tháng 09/2026"
    compareFrom?: string; // e.g. "01/09/2026"
    compareTo?: string; // e.g. "30/09/2026"
    compareEnabled: boolean;
  };
  dailyTrends: DailyTrendItem[];
  topFields: TopFieldItem[];
  topCourses: TopCourseItem[];
  topRoadmaps: TopRoadmapItem[];
  scoreDistribution?: ScoreDistributionData;
  walletFlows?: WalletWeeklyFlowItem[];
}

