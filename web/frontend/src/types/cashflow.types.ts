/**
 * cashflow.types.ts — TypeScript interfaces for StudyHub Admin Cashflow Module
 */

export interface StudentTransactionItem {
  code: string;
  student: string;
  course: string;
  teacher?: string;
  original: number;
  discount: number;
  received: number;
  status: "paid" | "pending";
  promo: string | null;
  createdAt?: string;
}

export interface TeacherWithdrawalItem {
  id: string;
  teacher: string;
  date: string;
  requestDate?: string;
  amount: number;
  status: "paid" | "pending" | "rejected";
  bankInfo?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  isAutoPayout?: boolean;
  autoReason?: string;
  rawPayout?: any;
}

export interface CashflowSummary {
  totalGross: number; // Tổng doanh thu (giá gốc)
  totalDiscount: number; // Khuyến mãi đã chi
  totalTeacherShare: number; // Chi cho giáo viên (70%)
  pendingTeacherPayout: number; // Đang chờ rút
  netPlatformRevenue: number; // Thực nhận (admin giữ)
  soldCoursesCount: number;
  discountedOrdersCount: number;
}
