/**
 * cashflow.service.ts — Business logic & Real API data sync for Cashflow Module
 */

import type {
  StudentTransactionItem,
  TeacherWithdrawalItem,
  CashflowSummary,
} from "@/types/cashflow.types";

export const formatVND = (amount: number): string => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("₫", "đ");
};

export const formatDateTime = (dateStr?: string | Date): string => {
  if (!dateStr) return "14/09/2026 09:30";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch {
    return String(dateStr);
  }
};

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";
const STUDENT_TX_KEY = "studyhub_student_transactions";

export const cashflowService = {
  getTransactions: (): StudentTransactionItem[] => {
    const raw = localStorage.getItem(STUDENT_TX_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch {}
    }
    return [];
  },

  getTransactionsApi: async (): Promise<StudentTransactionItem[]> => {
    try {
      const res = await fetch(`${API_BASE}/wallet/transactions`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        const apiTxs: StudentTransactionItem[] = data.data;
        localStorage.setItem(STUDENT_TX_KEY, JSON.stringify(apiTxs));
        return apiTxs;
      }
    } catch (err) {
      console.warn("Could not fetch transactions from backend API", err);
    }
    return cashflowService.getTransactions();
  },

  getWithdrawalsApi: async (): Promise<TeacherWithdrawalItem[]> => {
    try {
      const res = await fetch(`${API_BASE}/wallet/withdrawals`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        return data.data;
      }
    } catch (err) {
      console.warn("Could not fetch withdrawals from backend API", err);
    }
    return [];
  },

  getTeachersApi: async (): Promise<{ id: string; name: string; email: string }[]> => {
    try {
      const res = await fetch(`${API_BASE}/wallet/teachers`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        return data.data;
      }
    } catch (err) {
      console.warn("Could not fetch teachers list from backend API", err);
    }
    return [];
  },

  addTransaction: (item: StudentTransactionItem): StudentTransactionItem[] => {
    const current = cashflowService.getTransactions();
    const existingIndex = current.findIndex((t) => t.code === item.code);
    let updated: StudentTransactionItem[];
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = item;
    } else {
      updated = [item, ...current];
    }

    localStorage.setItem(STUDENT_TX_KEY, JSON.stringify(updated));

    // Try posting to backend API in background
    try {
      fetch(`${API_BASE}/wallet/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: item.code,
          studentName: item.student,
          courseTitle: item.course,
          originalPrice: item.original,
          discountAmount: item.discount,
          receivedAmount: item.received,
          status: item.status,
          promoCode: item.promo,
        }),
      }).catch(() => {});
    } catch {}

    try {
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
    } catch {}

    return updated;
  },

  getSummaryFromData: (
    txs: StudentTransactionItem[],
    wrs: TeacherWithdrawalItem[]
  ): CashflowSummary => {
    let totalGross = 0;
    let totalDiscount = 0;
    let soldCoursesCount = txs.length;
    let discountedOrdersCount = 0;

    txs.forEach((tx) => {
      totalGross += tx.original;
      totalDiscount += tx.discount;
      if (tx.discount > 0) discountedOrdersCount += 1;
    });

    const netSales = totalGross - totalDiscount;
    const totalTeacherShare = Math.round(totalGross * 0.7); // 70% share of gross price for teachers (StudyHub covers discount)
    const netPlatformRevenue = netSales - totalTeacherShare; // 30% net platform share after discounts

    const pendingTeacherPayout = wrs
      .filter((w) => w.status === "pending")
      .reduce((sum, w) => sum + w.amount, 0);

    return {
      totalGross,
      totalDiscount,
      totalTeacherShare,
      pendingTeacherPayout,
      netPlatformRevenue,
      soldCoursesCount,
      discountedOrdersCount,
    };
  },
};
