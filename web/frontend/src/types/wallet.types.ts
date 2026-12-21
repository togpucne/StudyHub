/**
 * wallet.types.ts — TypeScript Interfaces for StudyHub Wallet & Revenue System
 */

export type TransactionType = "deposit" | "purchase" | "revenue" | "payout" | "refund" | "platform_fee";

export type TransactionStatus = "completed" | "pending" | "failed" | "rejected";

export interface WalletTransaction {
  id: string;
  code: string; // e.g. "TX-89201"
  userId: string;
  userName: string;
  userRole: "student" | "teacher" | "admin";
  type: TransactionType;
  amount: number; // in VNĐ
  fee?: number;
  status: TransactionStatus;
  createdAt: string; // ISO date string
  description: string;
  courseTitle?: string;
  paymentMethod?: string;
}

export interface StudentWalletData {
  balance: number; // VNĐ
  totalDeposited: number;
  totalSpent: number;
  transactions: WalletTransaction[];
}

export interface CourseRevenueDetail {
  courseId: string;
  courseTitle: string;
  totalSalesCount: number;
  grossSalesAmount: number; // Tổng doanh thu thô
  teacherShareAmount: number; // Thực nhận của GV (VD 80%)
  platformFeeAmount: number; // Phí nền tảng (VD 20%)
}

export interface PayoutRequest {
  id: string;
  code: string;
  teacherId: string;
  teacherName: string;
  courseTitle?: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  processedAt?: string;
  rejectionReason?: string;
  transferProofUrl?: string;
  isAutoPayout?: boolean;
  autoReason?: string;
}

export interface TeacherBankAccount {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface TeacherWalletData {
  availableBalance: number; // Số dư khả dụng
  pendingBalance: number; // Số dư chờ (Escrow 7 ngày)
  totalLifetimeRevenue: number; // Tổng doanh thu tích lũy
  totalWithdrawn: number; // Tổng đã rút
  minWithdrawalLimit: number; // Ngưỡng rút tối thiểu (VD: 200.000 đ)
  teacherBankAccount?: TeacherBankAccount;
  courseRevenues: CourseRevenueDetail[];
  payoutRequests: PayoutRequest[];
  transactions: WalletTransaction[];
}

export interface CommissionConfig {
  defaultTeacherCommissionPercent: number; // Default e.g. 80 (%)
  defaultPlatformFeePercent: number; // Default e.g. 20 (%)
  holdPeriodDays: number; // Default 7 (days)
  teacherOverrides: {
    teacherId: string;
    teacherName: string;
    teacherCommissionPercent: number;
  }[];
}

export interface AdminWalletData {
  totalPlatformVolume: number; // Tổng dòng tiền giao dịch
  totalEscrowHold: number; // Tổng tiền tạm giữ
  totalPaidToTeachers: number; // Tổng đã trả cho Giảng viên
  totalPlatformFeesCollected: number; // Tổng phí nền tảng đã thu
  systemReceivingBank?: TeacherBankAccount; // Tài khoản nhận thanh toán từ Học viên
  commissionConfig: CommissionConfig;
  payoutRequests: PayoutRequest[];
  allTransactions: WalletTransaction[];
}

export interface CashflowEntry {
  id: string;
  code: string;
  type: "inflow" | "outflow"; // Thu hoặc Chi
  category: "course_sale" | "student_deposit" | "teacher_payout" | "marketing" | "server_infrastructure" | "refund" | "manual_adjustment" | "other";
  categoryLabel: string;
  amount: number; // VNĐ
  userOrBeneficiary: string;
  userRole?: string;
  description: string;
  paymentMethod?: string;
  status: "completed" | "pending" | "cancelled";
  createdAt: string;
}

