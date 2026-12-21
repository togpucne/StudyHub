/**
 * wallet.service.ts — Service xử lý nghiệp vụ Ví & Doanh thu StudyHub
 * Hỗ trợ lưu trữ persistent qua localStorage & định dạng tiền VNĐ.
 */

import type {
  StudentWalletData,
  TeacherWalletData,
  AdminWalletData,
  WalletTransaction,
  PayoutRequest,
  CommissionConfig,
  TeacherBankAccount,
  CashflowEntry,
  CourseRevenueDetail,
} from "@/types/wallet.types";

export const formatVND = (amount: number): string => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount).replace("₫", "đ");
};

export interface VietQrBank {
  bin: string;
  code: string;
  name: string;
  label: string;
}

export const VIETQR_BANKS: VietQrBank[] = [
  { bin: "970415", code: "ICB", name: "VietinBank", label: "(970415) VietinBank" },
  { bin: "970436", code: "VCB", name: "Vietcombank", label: "(970436) Vietcombank" },
  { bin: "970418", code: "BIDV", name: "BIDV", label: "(970418) BIDV" },
  { bin: "970405", code: "VBA", name: "Agribank", label: "(970405) Agribank" },
  { bin: "970448", code: "OCB", name: "OCB", label: "(970448) OCB" },
  { bin: "970422", code: "MB", name: "MBBank", label: "(970422) MBBank" },
  { bin: "970407", code: "TCB", name: "Techcombank", label: "(970407) Techcombank" },
  { bin: "970416", code: "ACB", name: "ACB", label: "(970416) ACB" },
  { bin: "970432", code: "VPB", name: "VPBank", label: "(970432) VPBank" },
  { bin: "970423", code: "TPB", name: "TPBank", label: "(970423) TPBank" },
  { bin: "970403", code: "STB", name: "Sacombank", label: "(970403) Sacombank" },
  { bin: "970437", code: "HDB", name: "HDBank", label: "(970437) HDBank" },
  { bin: "970454", code: "BVB", name: "VietCapitalBank", label: "(970454) VietCapitalBank" },
  { bin: "970429", code: "SCB", name: "SCB", label: "(970429) SCB" },
  { bin: "970441", code: "VIB", name: "VIB", label: "(970441) VIB" },
  { bin: "970443", code: "SHB", name: "SHB", label: "(970443) SHB" },
  { bin: "970431", code: "EIB", name: "Eximbank", label: "(970431) Eximbank" },
  { bin: "970426", code: "MSB", name: "MSB", label: "(970426) MSB" },
  { bin: "970440", code: "SEAB", name: "SeABank", label: "(970440) SeABank" },
  { bin: "970428", code: "NAB", name: "Nam A Bank", label: "(970428) Nam A Bank" },
  { bin: "970425", code: "ABB", name: "ABBANK", label: "(970425) ABBANK" },
  { bin: "970449", code: "LPB", name: "LPBank", label: "(970449) LPBank" },
  { bin: "970452", code: "KLB", name: "KienLongBank", label: "(970452) KienLongBank" },
  { bin: "970419", code: "NCB", name: "NCB", label: "(970419) NCB" },
];

/**
 * Tạo URL mã VietQR động dựa trên Ngân hàng, Số tài khoản, Số tiền, Nội dung CK và Tên người nhận
 */
export const getVietQrUrl = (
  bankName: string,
  accountNumber: string,
  amount: number,
  memo: string,
  accountName: string
): string => {
  const cleanAccount = accountNumber.replace(/\s+/g, "");
  let bankCode = "VCB";
  const lower = (bankName || "").toLowerCase().trim();

  // 1. Ưu tiên khớp chính xác mã BIN (ví dụ "970407" cho Techcombank, "970422" cho MBBank)
  const binMatch = VIETQR_BANKS.find((b) => b.bin && lower.includes(b.bin));

  // 2. Tiếp theo khớp theo tên đầy đủ (ví dụ "techcombank", "mbbank", "vietinbank")
  const nameMatch = VIETQR_BANKS.find(
    (b) => b.name && lower.includes(b.name.toLowerCase())
  );

  // 3. Cuối cùng mới khớp mã ngắn (tránh từ ghép bị dính chữ "mb" trong "techcombank")
  const codeMatch = VIETQR_BANKS.find(
    (b) =>
      b.code &&
      (lower === b.code.toLowerCase() ||
        lower.includes(` ${b.code.toLowerCase()}`) ||
        lower.includes(`(${b.code.toLowerCase()})`))
  );

  const matched = binMatch || nameMatch || codeMatch;

  if (matched) {
    bankCode = matched.code;
  } else if (lower.includes("techcombank") || lower.includes("tcb")) bankCode = "TCB";
  else if (lower.includes("mbbank") || lower.includes("mb")) bankCode = "MB";
  else if (lower.includes("bidv")) bankCode = "BIDV";
  else if (lower.includes("vietinbank") || lower.includes("icb")) bankCode = "ICB";
  else if (lower.includes("acb")) bankCode = "ACB";
  else if (lower.includes("vpbank") || lower.includes("vpb")) bankCode = "VPB";
  else if (lower.includes("tpbank") || lower.includes("tpb")) bankCode = "TPB";
  else if (lower.includes("sacombank") || lower.includes("stb")) bankCode = "STB";
  else if (lower.includes("agribank") || lower.includes("vba")) bankCode = "VBA";
  else if (lower.includes("vietcombank") || lower.includes("vcb")) bankCode = "VCB";

  const encodedInfo = encodeURIComponent(memo);
  const encodedName = encodeURIComponent(accountName);
  return `https://img.vietqr.io/image/${bankCode}-${cleanAccount}-compact2.png?amount=${amount}&addInfo=${encodedInfo}&accountName=${encodedName}`;
};

export const isPayoutMatch = (a: any, b: any): boolean => {
  if (!a || !b) return false;
  if (typeof a === "string" || typeof b === "string") {
    const strA = String(typeof a === "string" ? a : a?.code || a?.id || "").toLowerCase();
    const strB = String(typeof b === "string" ? b : b?.code || b?.id || "").toLowerCase();
    return strA.length > 0 && strA === strB;
  }
  const aId = String(a.id || "").toLowerCase();
  const aCode = String(a.code || "").toLowerCase();
  const bId = String(b.id || "").toLowerCase();
  const bCode = String(b.code || "").toLowerCase();

  return (
    (aId.length > 0 && bId.length > 0 && aId === bId) ||
    (aCode.length > 0 && bCode.length > 0 && aCode === bCode) ||
    (aId.length > 0 && bCode.length > 0 && aId === bCode) ||
    (aCode.length > 0 && bId.length > 0 && aCode === bId)
  );
};

// ── Initial Mock Data ──────────────────────────────────────────────────────────

const initialStudentWallet: StudentWalletData = {
  balance: 1850000,
  totalDeposited: 3500000,
  totalSpent: 1650000,
  transactions: [
    {
      id: "tx-st-1",
      code: "TX-9901",
      userId: "u-student",
      userName: "Nguyễn Trọng Phúc",
      userRole: "student",
      type: "deposit",
      amount: 1000000,
      status: "completed",
      createdAt: "2026-08-22T14:30:00Z",
      description: "Nạp tiền qua Ví MoMo",
      paymentMethod: "Ví MoMo",
    },
    {
      id: "tx-st-2",
      code: "TX-9844",
      userId: "u-student",
      userName: "Nguyễn Trọng Phúc",
      userRole: "student",
      type: "purchase",
      amount: -499000,
      status: "completed",
      createdAt: "2026-08-21T09:15:00Z",
      description: "Mua khóa học 'Lập trình Web Backend từ cơ bản đến nâng cao'",
      courseTitle: "Lập trình Web Backend từ cơ bản đến nâng cao",
    },
    {
      id: "tx-st-3",
      code: "TX-9721",
      userId: "u-student",
      userName: "Nguyễn Trọng Phúc",
      userRole: "student",
      type: "deposit",
      amount: 2500000,
      status: "completed",
      createdAt: "2026-08-15T18:20:00Z",
      description: "Nạp tiền qua Chuyển khoản VietQR MBBank",
      paymentMethod: "VietQR MBBank",
    },
    {
      id: "tx-st-4",
      code: "TX-9502",
      userId: "u-student",
      userName: "Nguyễn Trọng Phúc",
      userRole: "student",
      type: "purchase",
      amount: -1151000,
      status: "completed",
      createdAt: "2026-08-10T11:45:00Z",
      description: "Mua khóa học 'Lập trình Web Frontend với ReactJS & TypeScript'",
      courseTitle: "Lập trình Web Frontend với ReactJS & TypeScript",
    },
  ],
};

export const initialTeacherWallet: TeacherWalletData = {
  availableBalance: 4850000,
  pendingBalance: 1497000,
  totalLifetimeRevenue: 12500000,
  totalWithdrawn: 6153000,
  minWithdrawalLimit: 200000,
  teacherBankAccount: {
    bankName: "ACB - Ngân hàng Á Châu",
    accountNumber: "9988776655",
    accountName: "NGUYEN GIAO VIEN",
  },
  courseRevenues: [
    {
      courseId: "c-1",
      courseTitle: "Lập trình Web Backend từ cơ bản đến nâng cao",
      totalSalesCount: 14,
      grossSalesAmount: 6986000,
      teacherShareAmount: 5588800,
      platformFeeAmount: 1397200,
    },
    {
      courseId: "c-2",
      courseTitle: "Lập trình Web Frontend từ cơ bản đến nâng cao",
      totalSalesCount: 11,
      grossSalesAmount: 6589000,
      teacherShareAmount: 5271200,
      platformFeeAmount: 1317800,
    },
  ],
  payoutRequests: [],
  transactions: [],
};

const initialAdminWallet: AdminWalletData = {
  totalPlatformVolume: 184320000,
  totalEscrowHold: 0,
  totalPaidToTeachers: 0,
  totalPlatformFeesCollected: 0,
  systemReceivingBank: {
    bankName: "MBBank - MB",
    accountNumber: "0343635667",
    accountName: "CTY TNHH STUDYHUB",
  },
  commissionConfig: {
    defaultTeacherCommissionPercent: 80,
    defaultPlatformFeePercent: 20,
    holdPeriodDays: 7,
    teacherOverrides: [],
  },
  payoutRequests: [],
  allTransactions: [],
};

// ── Wallet Service API ──────────────────────────────────────────────────────────

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";
const STUDENT_STORAGE_KEY = "studyhub_student_wallet";
const TEACHER_STORAGE_KEY = "studyhub_teacher_wallet";
const ADMIN_STORAGE_KEY = "studyhub_admin_wallet";
const TEACHER_BANK_STORAGE_KEY = "studyhub_teacher_bank_info";

const getTeacherWalletKey = (): string => {
  try {
    const userRaw = localStorage.getItem("studyhub_user");
    if (userRaw) {
      const u = JSON.parse(userRaw);
      const userId = u.id || u._id;
      if (userId) return `studyhub_teacher_wallet_${userId}`;
    }
  } catch {}
  return TEACHER_STORAGE_KEY;
};

export const walletService = {
  // Saved Teacher Bank Account Resolver (Resilient multi-layer fallback)
  getSavedTeacherBankAccount: (): TeacherBankAccount | null => {
    // 1. Try dedicated persistent key
    try {
      const raw = localStorage.getItem(TEACHER_BANK_STORAGE_KEY);
      if (raw) {
        const b = JSON.parse(raw);
        if (b && b.accountNumber) return b;
      }
    } catch {}

    // 2. Scan all teacher wallet keys in localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("studyhub_teacher_wallet")) {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.teacherBankAccount?.accountNumber) {
              return parsed.teacherBankAccount;
            }
            if (Array.isArray(parsed.payoutRequests)) {
              const withAcc = parsed.payoutRequests.find((p: any) => p.accountNumber);
              if (withAcc && withAcc.accountNumber) {
                return {
                  bankName: withAcc.bankName || "(970415) VietinBank",
                  accountNumber: withAcc.accountNumber,
                  accountName: withAcc.accountName || "NGUYỄN GIÁO VIÊN",
                };
              }
            }
          }
        }
      }
    } catch {}

    // 3. Scan Admin wallet for any teacher payout request with bank info
    try {
      const adminRaw = localStorage.getItem(ADMIN_STORAGE_KEY);
      if (adminRaw) {
        const adminData = JSON.parse(adminRaw);
        if (Array.isArray(adminData.payoutRequests)) {
          const withAcc = adminData.payoutRequests.find((p: any) => p.accountNumber);
          if (withAcc && withAcc.accountNumber) {
            return {
              bankName: withAcc.bankName || "(970415) VietinBank",
              accountNumber: withAcc.accountNumber,
              accountName: withAcc.accountName || "NGUYỄN GIÁO VIÊN",
            };
          }
        }
      }
    } catch {}

    return null;
  },

  // Student Wallet
  getStudentWallet: (): StudentWalletData => {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(initialStudentWallet));
    return initialStudentWallet;
  },

  depositStudentWallet: (amount: number, paymentMethod: string): StudentWalletData => {
    const current = walletService.getStudentWallet();
    const newTx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      code: `TX-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: "u-student",
      userName: "Nguyễn Trọng Phúc",
      userRole: "student",
      type: "deposit",
      amount: amount,
      status: "completed",
      createdAt: new Date().toISOString(),
      description: `Nạp tiền qua ${paymentMethod}`,
      paymentMethod,
    };

    const updated: StudentWalletData = {
      ...current,
      balance: current.balance + amount,
      totalDeposited: current.totalDeposited + amount,
      transactions: [newTx, ...current.transactions],
    };

    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  },

  // Teacher Wallet
  getTeacherWallet: (): TeacherWalletData => {
    const key = getTeacherWalletKey();
    const raw = localStorage.getItem(key);
    let wallet: TeacherWalletData;

    if (raw) {
      try {
        wallet = JSON.parse(raw);
      } catch {
        wallet = { ...initialTeacherWallet };
      }
    } else {
      let defaultAccountName = "";
      try {
        const userRaw = localStorage.getItem("studyhub_user");
        if (userRaw) {
          const u = JSON.parse(userRaw);
          defaultAccountName = (u.name || u.full_name || "").toUpperCase();
        }
      } catch {}

      wallet = {
        availableBalance: 0,
        pendingBalance: 0,
        totalLifetimeRevenue: 0,
        totalWithdrawn: 0,
        minWithdrawalLimit: 200000,
        teacherBankAccount: {
          bankName: "(970415) VietinBank",
          accountNumber: "",
          accountName: defaultAccountName,
        },
        courseRevenues: [],
        payoutRequests: [],
        transactions: [],
      };
    }

    // Always ensure bank account is preserved from fallback if current has empty accountNumber
    const savedBank = walletService.getSavedTeacherBankAccount();
    if (savedBank && savedBank.accountNumber) {
      if (!wallet.teacherBankAccount || !wallet.teacherBankAccount.accountNumber) {
        wallet.teacherBankAccount = { ...savedBank };
      }
    }

    // Sync status from Admin Wallet payout requests
    try {
      const adminRaw = localStorage.getItem(ADMIN_STORAGE_KEY);
      if (adminRaw) {
        const adminWallet = JSON.parse(adminRaw);
        if (Array.isArray(adminWallet.payoutRequests) && adminWallet.payoutRequests.length > 0) {
          wallet.payoutRequests = (wallet.payoutRequests || []).map((p) => {
            const match = adminWallet.payoutRequests.find((ap: any) => isPayoutMatch(ap, p));
            if (match && match.status) {
              const newStatus = match.status === "paid" || match.status === "approved" ? "approved" : match.status === "rejected" ? "rejected" : p.status;
              return { ...p, status: newStatus };
            }
            return p;
          });
        }
      }
    } catch {}

    // Dynamic Sync with Student Purchase Transactions
    const studentTxRaw = localStorage.getItem("studyhub_student_transactions");
    if (studentTxRaw) {
      try {
        const studentTxs = JSON.parse(studentTxRaw);
        if (Array.isArray(studentTxs) && studentTxs.length > 0) {
          const courseMap: Record<string, CourseRevenueDetail> = {};

          studentTxs.forEach((tx: any) => {
            if (tx.status === "paid" || !tx.status) {
              const title = tx.course || "Khóa học chưa đặt tên";
              const courseId = `c-${title.replace(/\s+/g, "-").toLowerCase()}`;
              const gross = Number(tx.original) || Number(tx.received) || 0;
              const teacherShare = Math.round(gross * 0.7);
              const platformFee = gross - teacherShare;

              if (!courseMap[title]) {
                courseMap[title] = {
                  courseId,
                  courseTitle: title,
                  totalSalesCount: 1,
                  grossSalesAmount: gross,
                  teacherShareAmount: teacherShare,
                  platformFeeAmount: platformFee,
                };
              } else {
                courseMap[title].totalSalesCount += 1;
                courseMap[title].grossSalesAmount += gross;
                courseMap[title].teacherShareAmount += teacherShare;
                courseMap[title].platformFeeAmount += platformFee;
              }
            }
          });

          const dynamicCourses = Object.values(courseMap);
          if (dynamicCourses.length > 0) {
            wallet.courseRevenues = dynamicCourses;
            wallet.totalLifetimeRevenue = dynamicCourses.reduce(
              (acc, c) => acc + c.grossSalesAmount,
              0
            );
            const totalTeacherShare = dynamicCourses.reduce(
              (acc, c) => acc + c.teacherShareAmount,
              0
            );
            const nonRejectedPayoutsSum = (wallet.payoutRequests || [])
              .filter((p) => String(p.status) !== "rejected")
              .reduce((acc, p) => acc + p.amount, 0);

            const approvedPayoutsSum = (wallet.payoutRequests || [])
              .filter((p) => String(p.status) === "approved" || String(p.status) === "paid")
              .reduce((acc, p) => acc + p.amount, 0);

            wallet.totalWithdrawn = approvedPayoutsSum;
            wallet.availableBalance = Math.max(
              0,
              totalTeacherShare - nonRejectedPayoutsSum
            );
          }
        }
      } catch (e) {
        console.warn("Could not parse student transactions for teacher wallet sync", e);
      }
    }

    localStorage.setItem(key, JSON.stringify(wallet));
    return wallet;
  },

  getTeacherWalletApi: async (): Promise<TeacherWalletData> => {
    // 1. Sync Teacher Bank Account from backend database
    try {
      const resB = await fetch(`${API_BASE}/wallet/teacher-bank`);
      const dataB = await resB.json();
      if (dataB.success && dataB.data && dataB.data.accountNumber) {
        localStorage.setItem(TEACHER_BANK_STORAGE_KEY, JSON.stringify(dataB.data));
        const key = getTeacherWalletKey();
        const raw = localStorage.getItem(key);
        if (raw) {
          try {
            const tw: TeacherWalletData = JSON.parse(raw);
            tw.teacherBankAccount = dataB.data;
            localStorage.setItem(key, JSON.stringify(tw));
          } catch {}
        }
      }
    } catch (err) {
      console.warn("Could not fetch teacher bank account from backend API", err);
    }

    try {
      const res = await fetch(`${API_BASE}/wallet/transactions`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        localStorage.setItem("studyhub_student_transactions", JSON.stringify(data.data));
      }
    } catch (err) {
      console.warn("Could not fetch transactions from backend API for teacher wallet", err);
    }

    // Sync withdrawal status from backend API to keep teacher wallet in sync with Admin actions
    try {
      const resW = await fetch(`${API_BASE}/wallet/withdrawals`);
      const dataW = await resW.json();
      if (dataW.success && Array.isArray(dataW.data) && dataW.data.length > 0) {
        const apiWrs = dataW.data;

        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("studyhub_teacher_wallet")) {
            const raw = localStorage.getItem(k);
            if (raw) {
              try {
                const tw: TeacherWalletData = JSON.parse(raw);
                if (Array.isArray(tw.payoutRequests)) {
                  let hasChanges = false;
                  tw.payoutRequests = tw.payoutRequests.map((p) => {
                    const match = apiWrs.find((w: any) => isPayoutMatch(w, p));
                    if (match && match.status) {
                      const newStatus = match.status === "paid" || match.status === "approved" ? "approved" : match.status === "rejected" ? "rejected" : p.status;
                      if (p.status !== newStatus) {
                        hasChanges = true;
                        return { ...p, status: newStatus };
                      }
                    }
                    return p;
                  });

                  if (hasChanges) {
                    const approvedSum = (tw.payoutRequests || [])
                      .filter((p) => String(p.status) === "approved" || String(p.status) === "paid")
                      .reduce((acc, p) => acc + p.amount, 0);

                    tw.totalWithdrawn = approvedSum;

                    if (tw.courseRevenues && tw.courseRevenues.length > 0) {
                      const totalTeacherShare = tw.courseRevenues.reduce((acc, c) => acc + c.teacherShareAmount, 0);
                      const nonRejectedSum = (tw.payoutRequests || [])
                        .filter((p) => String(p.status) !== "rejected")
                        .reduce((acc, p) => acc + p.amount, 0);
                      tw.availableBalance = Math.max(0, totalTeacherShare - nonRejectedSum);
                    }

                    localStorage.setItem(k, JSON.stringify(tw));
                  }
                }
              } catch {}
            }
          }
        }
      }
    } catch (err) {
      console.warn("Could not fetch withdrawals from backend API for teacher wallet sync", err);
    }

    // Auto-check for 6-month inactivity auto-settlement
    try {
      await walletService.checkAndTriggerAutoPayout();
    } catch (err) {
      console.warn("Error running auto payout check", err);
    }

    return walletService.getTeacherWallet();
  },

  // Auto Settlement Checker (Testcase 1: Every 6 months, if teacher doesn't request withdrawal, system creates auto payout)
  checkAndTriggerAutoPayout: async (forceSimulate: boolean = false): Promise<PayoutRequest | null> => {
    const wallet = walletService.getTeacherWallet();

    // 1. Must have balance >= minWithdrawalLimit (200.000đ)
    if (wallet.availableBalance < wallet.minWithdrawalLimit) {
      return null;
    }

    // 2. Must not already have a pending payout request waiting for Admin transfer
    const hasPending = (wallet.payoutRequests || []).some(
      (p) => String(p.status).toLowerCase() === "pending"
    );
    if (hasPending) {
      return null;
    }

    // 3. 6 Months interval check (180 days)
    const SIX_MONTHS_MS = 180 * 24 * 60 * 60 * 1000;
    const now = Date.now();

    let lastActionTime = 0;
    if (wallet.payoutRequests && wallet.payoutRequests.length > 0) {
      const sorted = [...wallet.payoutRequests].sort((a, b) => {
        const ta = new Date(a.createdAt || (a as any).date || 0).getTime();
        const tb = new Date(b.createdAt || (b as any).date || 0).getTime();
        return tb - ta;
      });
      lastActionTime = new Date(sorted[0].createdAt || (sorted[0] as any).date || 0).getTime();
    }

    if (!lastActionTime || isNaN(lastActionTime)) {
      try {
        const studentTxRaw = localStorage.getItem("studyhub_student_transactions");
        if (studentTxRaw) {
          const studentTxs = JSON.parse(studentTxRaw);
          if (Array.isArray(studentTxs) && studentTxs.length > 0) {
            const firstTx = studentTxs[studentTxs.length - 1];
            if (firstTx.createdAt) {
              lastActionTime = new Date(firstTx.createdAt).getTime();
            }
          }
        }
      } catch {}
    }

    const isOverSixMonths = forceSimulate || (lastActionTime > 0 && (now - lastActionTime >= SIX_MONTHS_MS));

    if (!isOverSixMonths) {
      return null;
    }

    // Resolve teacher bank account
    const bankInfo = wallet.teacherBankAccount?.accountNumber
      ? wallet.teacherBankAccount
      : walletService.getSavedTeacherBankAccount() || {
          bankName: "(970415) VietinBank",
          accountNumber: "0923942949243423",
          accountName: "NGUYỄN GIÁO VIÊN",
        };

    let teacherName = bankInfo.accountName || "Nguyễn Giáo Viên";
    try {
      const userRaw = localStorage.getItem("studyhub_user");
      if (userRaw) {
        const u = JSON.parse(userRaw);
        teacherName = u.name || u.full_name || u.userName || teacherName;
      }
    } catch {}

    const autoCode = `PO-AUTO-${Math.floor(1000 + Math.random() * 9000)}`;
    const autoPayout: PayoutRequest = {
      id: `po-auto-${Date.now()}`,
      code: autoCode,
      teacherId: "u-teacher",
      teacherName,
      courseTitle: "Quyết toán tự động định kỳ (6 tháng)",
      amount: wallet.availableBalance,
      bankName: bankInfo.bankName || "(970415) VietinBank",
      accountNumber: bankInfo.accountNumber || "0923942949243423",
      accountName: bankInfo.accountName || teacherName,
      status: "pending",
      createdAt: new Date().toISOString(),
      isAutoPayout: true,
      autoReason: "Hệ thống tự động tạo do quá 6 tháng chưa rút tiền",
    };

    const autoTx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      code: autoPayout.code,
      userId: "u-teacher",
      userName: teacherName,
      userRole: "teacher",
      type: "payout",
      amount: -wallet.availableBalance,
      status: "pending",
      createdAt: new Date().toISOString(),
      description: `Quyết toán tự động định kỳ 6 tháng về ${autoPayout.bankName} (${autoPayout.accountNumber})`,
      courseTitle: autoPayout.courseTitle,
    };

    // Update current active teacher wallet key and default teacher key
    const tKey = getTeacherWalletKey();
    [tKey, TEACHER_STORAGE_KEY].forEach((k) => {
      try {
        const raw = localStorage.getItem(k);
        let tw: TeacherWalletData = raw ? JSON.parse(raw) : { ...wallet };
        tw.availableBalance = 0;
        tw.payoutRequests = [autoPayout, ...(tw.payoutRequests || []).filter((p) => p.code !== autoPayout.code)];
        tw.transactions = [autoTx, ...(tw.transactions || [])];
        localStorage.setItem(k, JSON.stringify(tw));
      } catch {}
    });

    // Update Admin wallet
    const adminData = walletService.getAdminWallet();
    const updatedAdmin: AdminWalletData = {
      ...adminData,
      payoutRequests: [autoPayout, ...(adminData.payoutRequests || []).filter((p) => p.code !== autoPayout.code)],
      allTransactions: [autoTx, ...(adminData.allTransactions || [])],
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));

    // Send to backend API
    try {
      await fetch(`${API_BASE}/wallet/withdrawals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: autoPayout.code,
          teacherName,
          amount: autoPayout.amount,
          bankName: autoPayout.bankName,
          accountNumber: autoPayout.accountNumber,
          accountName: autoPayout.accountName,
          status: "pending",
          isAutoPayout: true,
          autoReason: autoPayout.autoReason,
        }),
      });
    } catch (err) {
      console.warn("Could not post auto payout to backend API", err);
    }

    try {
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
      window.dispatchEvent(new Event("studyhub_teacher_bank_updated"));
      window.dispatchEvent(new Event("studyhub_admin_bank_updated"));
    } catch {}

    return autoPayout;
  },

  requestTeacherPayout: (payload: {
    amount: number;
    courseTitle?: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
    isAutoPayout?: boolean;
    autoReason?: string;
  }): TeacherWalletData => {
    const current = walletService.getTeacherWallet();

    if (payload.amount > current.availableBalance) {
      throw new Error("Số tiền yêu cầu vượt quá số dư khả dụng!");
    }

    if (payload.amount < current.minWithdrawalLimit) {
      throw new Error(`Số tiền rút tối thiểu là ${formatVND(current.minWithdrawalLimit)}`);
    }

    let teacherName = payload.accountName || "Nguyễn Giáo Viên";
    try {
      const userRaw = localStorage.getItem("studyhub_user");
      if (userRaw) {
        const u = JSON.parse(userRaw);
        if (u.name || u.full_name || u.userName) {
          teacherName = u.name || u.full_name || u.userName;
        }
      }
    } catch {}

    const newPayout: PayoutRequest = {
      id: `po-${Date.now()}`,
      code: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
      teacherId: "u-teacher",
      teacherName,
      courseTitle: payload.courseTitle || "Thu nhập giảng viên",
      amount: payload.amount,
      bankName: payload.bankName,
      accountNumber: payload.accountNumber,
      accountName: payload.accountName,
      status: "pending",
      createdAt: new Date().toISOString(),
      isAutoPayout: payload.isAutoPayout,
      autoReason: payload.autoReason,
    };

    const newTx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      code: newPayout.code,
      userId: "u-teacher",
      userName: teacherName,
      userRole: "teacher",
      type: "payout",
      amount: -payload.amount,
      status: "pending",
      createdAt: new Date().toISOString(),
      description: `Yêu cầu rút tiền về ${payload.bankName} (${payload.accountNumber})`,
      courseTitle: newPayout.courseTitle,
    };

    // Update current active teacher wallet key and default teacher key
    const tKey = getTeacherWalletKey();
    [tKey, TEACHER_STORAGE_KEY].forEach((k) => {
      try {
        const raw = localStorage.getItem(k);
        let tw: TeacherWalletData = raw ? JSON.parse(raw) : { ...current };
        tw.availableBalance = Math.max(0, tw.availableBalance - payload.amount);
        tw.payoutRequests = [newPayout, ...(tw.payoutRequests || []).filter((p) => p.code !== newPayout.code)];
        tw.transactions = [newTx, ...(tw.transactions || [])];
        localStorage.setItem(k, JSON.stringify(tw));
      } catch {}
    });

    // Sync into Admin payout requests
    const adminData = walletService.getAdminWallet();
    const updatedAdmin: AdminWalletData = {
      ...adminData,
      payoutRequests: [newPayout, ...(adminData.payoutRequests || []).filter((p) => p.code !== newPayout.code)],
      allTransactions: [newTx, ...(adminData.allTransactions || [])],
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));

    // Post to backend API in background
    try {
      fetch(`${API_BASE}/wallet/withdrawals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newPayout.code,
          teacherName,
          amount: payload.amount,
          bankName: payload.bankName,
          accountNumber: payload.accountNumber,
          accountName: payload.accountName,
          status: "pending",
          isAutoPayout: payload.isAutoPayout,
          autoReason: payload.autoReason,
        }),
      }).catch(() => {});
    } catch {}

    try {
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
      window.dispatchEvent(new Event("studyhub_teacher_bank_updated"));
      window.dispatchEvent(new Event("studyhub_admin_bank_updated"));
    } catch {}

    return current;
  },

  // Admin Wallet
  getAdminWallet: (): AdminWalletData => {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(initialAdminWallet));
    return initialAdminWallet;
  },

  approvePayoutRequest: async (payoutId: string, proofUrl?: string): Promise<AdminWalletData> => {
    const isMatch = (p: any) => {
      if (!p) return false;
      const pid = String(p.id || "").toLowerCase();
      const pcode = String(p.code || "").toLowerCase();
      const target = String(payoutId || "").toLowerCase();
      return pid === target || pcode === target;
    };

    const adminData = walletService.getAdminWallet();
    let targetPayout = (adminData.payoutRequests || []).find(isMatch);

    if (!targetPayout) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("studyhub_teacher_wallet")) {
            const val = localStorage.getItem(k);
            if (val) {
              const tw = JSON.parse(val);
              if (Array.isArray(tw.payoutRequests)) {
                const found = tw.payoutRequests.find(isMatch);
                if (found) {
                  targetPayout = found;
                  break;
                }
              }
            }
          }
        }
      } catch {}
    }

    const amount = targetPayout ? targetPayout.amount : 0;
    const nowIso = new Date().toISOString();

    let adminFound = false;
    const updatedAdminPayouts = (adminData.payoutRequests || []).map((p) => {
      if (isMatch(p)) {
        adminFound = true;
        return {
          ...p,
          status: "approved" as const,
          processedAt: nowIso,
          transferProofUrl: proofUrl || "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=500",
        };
      }
      return p;
    });

    if (!adminFound && targetPayout) {
      updatedAdminPayouts.unshift({
        ...targetPayout,
        status: "approved" as const,
        processedAt: nowIso,
      });
    }

    const updatedAdmin: AdminWalletData = {
      ...adminData,
      totalPaidToTeachers: (adminData.totalPaidToTeachers || 0) + amount,
      payoutRequests: updatedAdminPayouts,
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));

    // Update ALL teacher wallet keys in localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("studyhub_teacher_wallet")) {
          const val = localStorage.getItem(k);
          if (val) {
            try {
              const tw: TeacherWalletData = JSON.parse(val);
              if (Array.isArray(tw.payoutRequests)) {
                tw.payoutRequests = tw.payoutRequests.map((p) => {
                  if (isMatch(p)) {
                    return { ...p, status: "approved" as const, processedAt: nowIso };
                  }
                  return p;
                });
              }

              const approvedSum = (tw.payoutRequests || [])
                .filter((p) => String(p.status) === "approved" || String(p.status) === "paid")
                .reduce((acc, p) => acc + p.amount, 0);

              tw.totalWithdrawn = approvedSum;

              if (tw.courseRevenues && tw.courseRevenues.length > 0) {
                const totalTeacherShare = tw.courseRevenues.reduce((acc, c) => acc + c.teacherShareAmount, 0);
                const nonRejectedSum = (tw.payoutRequests || [])
                  .filter((p) => String(p.status) !== "rejected")
                  .reduce((acc, p) => acc + p.amount, 0);
                tw.availableBalance = Math.max(0, totalTeacherShare - nonRejectedSum);
              }

              localStorage.setItem(k, JSON.stringify(tw));
            } catch {}
          }
        }
      }
    } catch {}

    // Send PUT request to backend API and await response
    try {
      await fetch(`${API_BASE}/wallet/withdrawals/${payoutId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "paid",
          code: targetPayout?.code || payoutId,
          teacherName: targetPayout?.teacherName || (targetPayout as any)?.teacher,
          amount: targetPayout?.amount,
        }),
      });
    } catch (err) {
      console.warn("Could not update payout status on backend API", err);
    }

    try {
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
      window.dispatchEvent(new Event("studyhub_teacher_bank_updated"));
      window.dispatchEvent(new Event("studyhub_admin_bank_updated"));
    } catch {}

    return updatedAdmin;
  },

  rejectPayoutRequest: async (payoutId: string, reason: string): Promise<AdminWalletData> => {
    const isMatch = (p: any) => {
      if (!p) return false;
      const pid = String(p.id || "").toLowerCase();
      const pcode = String(p.code || "").toLowerCase();
      const target = String(payoutId || "").toLowerCase();
      return pid === target || pcode === target;
    };

    const adminData = walletService.getAdminWallet();
    let targetPayout = (adminData.payoutRequests || []).find(isMatch);

    if (!targetPayout) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("studyhub_teacher_wallet")) {
            const val = localStorage.getItem(k);
            if (val) {
              const tw = JSON.parse(val);
              if (Array.isArray(tw.payoutRequests)) {
                const found = tw.payoutRequests.find(isMatch);
                if (found) {
                  targetPayout = found;
                  break;
                }
              }
            }
          }
        }
      } catch {}
    }

    const amount = targetPayout ? targetPayout.amount : 0;
    const nowIso = new Date().toISOString();

    let adminFound = false;
    const updatedAdminPayouts = (adminData.payoutRequests || []).map((p) => {
      if (isMatch(p)) {
        adminFound = true;
        return {
          ...p,
          status: "rejected" as const,
          rejectionReason: reason,
          processedAt: nowIso,
        };
      }
      return p;
    });

    if (!adminFound && targetPayout) {
      updatedAdminPayouts.unshift({
        ...targetPayout,
        status: "rejected" as const,
        rejectionReason: reason,
        processedAt: nowIso,
      });
    }

    const updatedAdmin: AdminWalletData = {
      ...adminData,
      payoutRequests: updatedAdminPayouts,
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));

    // Refund amount back in ALL teacher wallet keys in localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("studyhub_teacher_wallet")) {
          const val = localStorage.getItem(k);
          if (val) {
            try {
              const tw: TeacherWalletData = JSON.parse(val);
              if (Array.isArray(tw.payoutRequests)) {
                tw.payoutRequests = tw.payoutRequests.map((p) => {
                  if (isMatch(p)) {
                    return { ...p, status: "rejected" as const, rejectionReason: reason };
                  }
                  return p;
                });
              }

              const approvedSum = (tw.payoutRequests || [])
                .filter((p) => String(p.status) === "approved" || String(p.status) === "paid")
                .reduce((acc, p) => acc + p.amount, 0);

              tw.totalWithdrawn = approvedSum;

              if (tw.courseRevenues && tw.courseRevenues.length > 0) {
                const totalTeacherShare = tw.courseRevenues.reduce((acc, c) => acc + c.teacherShareAmount, 0);
                const nonRejectedSum = (tw.payoutRequests || [])
                  .filter((p) => String(p.status) !== "rejected")
                  .reduce((acc, p) => acc + p.amount, 0);
                tw.availableBalance = Math.max(0, totalTeacherShare - nonRejectedSum);
              } else {
                tw.availableBalance = (tw.availableBalance || 0) + amount;
              }

              localStorage.setItem(k, JSON.stringify(tw));
            } catch {}
          }
        }
      }
    } catch {}

    // Send PUT request to backend API and await response
    try {
      await fetch(`${API_BASE}/wallet/withdrawals/${payoutId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "rejected",
          reason,
          code: targetPayout?.code || payoutId,
          teacherName: targetPayout?.teacherName || (targetPayout as any)?.teacher,
          amount: targetPayout?.amount,
        }),
      });
    } catch (err) {
      console.warn("Could not update payout status on backend API", err);
    }

    try {
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
      window.dispatchEvent(new Event("studyhub_teacher_bank_updated"));
      window.dispatchEvent(new Event("studyhub_admin_bank_updated"));
    } catch {}

    return updatedAdmin;
  },

  updateCommissionConfig: (config: CommissionConfig): AdminWalletData => {
    const adminData = walletService.getAdminWallet();
    const updatedAdmin: AdminWalletData = {
      ...adminData,
      commissionConfig: config,
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));
    return updatedAdmin;
  },

  updateTeacherBankAccount: (bankInfo: TeacherBankAccount): TeacherWalletData => {
    // 1. Save to dedicated persistent key
    try {
      localStorage.setItem(TEACHER_BANK_STORAGE_KEY, JSON.stringify(bankInfo));
    } catch {}

    const teacherData = walletService.getTeacherWallet();

    const updatedTeacherRequests = (teacherData.payoutRequests || []).map((p) => {
      if (p.status === "pending") {
        return {
          ...p,
          bankName: bankInfo.bankName,
          accountNumber: bankInfo.accountNumber,
          accountName: bankInfo.accountName,
        };
      }
      return p;
    });

    const updatedTeacher: TeacherWalletData = {
      ...teacherData,
      teacherBankAccount: bankInfo,
      payoutRequests: updatedTeacherRequests,
    };

    const tKey = getTeacherWalletKey();
    localStorage.setItem(tKey, JSON.stringify(updatedTeacher));
    localStorage.setItem(TEACHER_STORAGE_KEY, JSON.stringify(updatedTeacher));

    // Update all teacher wallet keys in localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("studyhub_teacher_wallet") && k !== tKey && k !== TEACHER_STORAGE_KEY) {
          const r = localStorage.getItem(k);
          if (r) {
            const parsed = JSON.parse(r);
            parsed.teacherBankAccount = bankInfo;
            localStorage.setItem(k, JSON.stringify(parsed));
          }
        }
      }
    } catch {}

    // Sync all pending payout requests in Admin wallet to use updated teacher bank details!
    const adminData = walletService.getAdminWallet();
    const updatedAdminRequests = (adminData.payoutRequests || []).map((p) => {
      if (p.status === "pending") {
        return {
          ...p,
          bankName: bankInfo.bankName,
          accountNumber: bankInfo.accountNumber,
          accountName: bankInfo.accountName,
        };
      }
      return p;
    });

    const updatedAdmin: AdminWalletData = {
      ...adminData,
      payoutRequests: updatedAdminRequests,
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));

    // Send to backend API
    try {
      fetch(`${API_BASE}/wallet/teacher-bank`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bankInfo),
      }).catch(() => {});
    } catch {}

    try {
      window.dispatchEvent(new Event("studyhub_teacher_bank_updated"));
      window.dispatchEvent(new Event("studyhub_cashflow_updated"));
    } catch {}

    return updatedTeacher;
  },

  updatePayoutBankDetails: (payoutId: string, bankInfo: TeacherBankAccount): void => {
    const adminData = walletService.getAdminWallet();
    const updatedAdminRequests = adminData.payoutRequests.map((p) =>
      p.id === payoutId
        ? {
            ...p,
            bankName: bankInfo.bankName,
            accountNumber: bankInfo.accountNumber,
            accountName: bankInfo.accountName,
          }
        : p
    );
    localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({ ...adminData, payoutRequests: updatedAdminRequests })
    );

    const teacherData = walletService.getTeacherWallet();
    const updatedTeacherRequests = teacherData.payoutRequests.map((p) =>
      p.id === payoutId
        ? {
            ...p,
            bankName: bankInfo.bankName,
            accountNumber: bankInfo.accountNumber,
            accountName: bankInfo.accountName,
          }
        : p
    );
    localStorage.setItem(
      TEACHER_STORAGE_KEY,
      JSON.stringify({ ...teacherData, payoutRequests: updatedTeacherRequests })
    );
  },

  updateAdminSystemReceivingBank: (bankInfo: TeacherBankAccount): AdminWalletData => {
    const adminData = walletService.getAdminWallet();
    const updatedAdmin: AdminWalletData = {
      ...adminData,
      systemReceivingBank: bankInfo,
    };
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));
    try {
      window.dispatchEvent(new Event("studyhub_admin_bank_updated"));
    } catch {}
    return updatedAdmin;
  },

  getSystemReceivingBankApi: async (): Promise<TeacherBankAccount> => {
    try {
      const res = await fetch(`${API_BASE}/wallet/system-bank`);
      const data = await res.json();
      if (data.success && data.data) {
        const bankInfo: TeacherBankAccount = {
          bankName: data.data.bankName,
          accountNumber: data.data.accountNumber,
          accountName: data.data.accountName,
        };
        const adminData = walletService.getAdminWallet();
        const updatedAdmin = { ...adminData, systemReceivingBank: bankInfo };
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updatedAdmin));
        return bankInfo;
      }
    } catch (err) {
      console.warn("Could not fetch system receiving bank from API, using local fallback", err);
    }
    const adminData = walletService.getAdminWallet();
    return adminData.systemReceivingBank || {
      bankName: "MBBank - MB",
      accountNumber: "0343635667",
      accountName: "CTY TNHH STUDYHUB",
    };
  },

  updateAdminSystemReceivingBankApi: async (bankInfo: TeacherBankAccount): Promise<AdminWalletData> => {
    const updatedAdmin = walletService.updateAdminSystemReceivingBank(bankInfo);
    try {
      await fetch(`${API_BASE}/wallet/system-bank`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bankInfo),
      });
    } catch (err) {
      console.warn("Could not persist system receiving bank to API", err);
    }
    return updatedAdmin;
  },

  // ── Cashflow Management ───────────────────────────────────────────────────
  getCashflowEntries: (): CashflowEntry[] => {
    const CASHFLOW_KEY = "studyhub_cashflow_entries";
    const raw = localStorage.getItem(CASHFLOW_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    const defaultEntries: CashflowEntry[] = [
      {
        id: "cf-1",
        code: "CF-2026-001",
        type: "inflow",
        category: "course_sale",
        categoryLabel: "Mua khóa học",
        amount: 1151000,
        userOrBeneficiary: "Nguyễn Trọng Phúc (Học viên)",
        description: "Thanh toán khóa 'Lập trình Web Frontend với ReactJS & TypeScript'",
        paymentMethod: "VietQR MBBank",
        status: "completed",
        createdAt: "2026-10-04T10:15:00Z",
      },
      {
        id: "cf-2",
        code: "CF-2026-002",
        type: "inflow",
        category: "course_sale",
        categoryLabel: "Mua khóa học",
        amount: 499000,
        userOrBeneficiary: "Trần Minh Hoàng (Học viên)",
        description: "Thanh toán khóa 'Lập trình Web Backend từ cơ bản đến nâng cao'",
        paymentMethod: "Ví MoMo",
        status: "completed",
        createdAt: "2026-10-03T16:30:00Z",
      },
      {
        id: "cf-3",
        code: "CF-2026-003",
        type: "outflow",
        category: "teacher_payout",
        categoryLabel: "Rút tiền Giảng viên",
        amount: 3200000,
        userOrBeneficiary: "Nguyễn Văn Giảng Viên (Giảng viên)",
        description: "Chi trả yêu cầu rút tiền #PO-7819 qua ACB",
        paymentMethod: "Chuyển khoản Ngân hàng",
        status: "completed",
        createdAt: "2026-10-03T09:00:00Z",
      },
      {
        id: "cf-4",
        code: "CF-2026-004",
        type: "inflow",
        category: "student_deposit",
        categoryLabel: "Nạp ví học viên",
        amount: 2500000,
        userOrBeneficiary: "Lê Thu Hà (Học viên)",
        description: "Nạp tiền vào tài khoản ví StudyHub",
        paymentMethod: "VietQR MBBank",
        status: "completed",
        createdAt: "2026-10-02T14:20:00Z",
      },
      {
        id: "cf-5",
        code: "CF-2026-005",
        type: "outflow",
        category: "server_infrastructure",
        categoryLabel: "Hạ tầng & Cloud",
        amount: 850000,
        userOrBeneficiary: "AWS Cloud Services",
        description: "Duy trì máy chủ backend & lưu trữ video bài giảng",
        paymentMethod: "Thẻ Visa Doanh nghiệp",
        status: "completed",
        createdAt: "2026-10-02T08:00:00Z",
      },
      {
        id: "cf-6",
        code: "CF-2026-006",
        type: "outflow",
        category: "marketing",
        categoryLabel: "Marketing & Quảng cáo",
        amount: 1500000,
        userOrBeneficiary: "Facebook Ads & Google SEO",
        description: "Chi phí chiến dịch ưu đãi chào kỳ học mới 2026",
        paymentMethod: "Thẻ Visa Doanh nghiệp",
        status: "completed",
        createdAt: "2026-10-01T11:00:00Z",
      },
    ];
    localStorage.setItem(CASHFLOW_KEY, JSON.stringify(defaultEntries));
    return defaultEntries;
  },

  addCashflowEntry: (entry: Omit<CashflowEntry, "id" | "code" | "createdAt" | "status">): CashflowEntry[] => {
    const CASHFLOW_KEY = "studyhub_cashflow_entries";
    const current = walletService.getCashflowEntries();
    const newEntry: CashflowEntry = {
      ...entry,
      id: `cf-${Date.now()}`,
      code: `CF-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      status: "completed",
    };
    const updated = [newEntry, ...current];
    localStorage.setItem(CASHFLOW_KEY, JSON.stringify(updated));
    return updated;
  },
};
