import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  Search,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  FileSpreadsheet,
  QrCode,
  CheckCircle2,
  XCircle,
  X,
} from "lucide-react";
import { cashflowService, formatVND, formatDateTime } from "@/services/cashflow.service";
import { walletService, getVietQrUrl } from "@/services/wallet.service";
import type {
  StudentTransactionItem,
  TeacherWithdrawalItem,
} from "@/types/cashflow.types";
import { toast } from "sonner";

export default function CashflowOverviewPage() {
  const [activeTab, setActiveTab] = useState<"tx" | "promo" | "wr">("tx");

  const ITEMS_PER_PAGE = 10;

  // Global Month Filter state (defaults dynamically to current month e.g. "2026-10")
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => new Date().getFullYear());

  const monthPickerRef = useRef<HTMLDivElement>(null);

  // Modal State for Admin VietQR Payout Processing
  const [selectedPayoutModal, setSelectedPayoutModal] = useState<TeacherWithdrawalItem | null>(null);
  const [isRejectingModal, setIsRejectingModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Close month picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        monthPickerRef.current &&
        !monthPickerRef.current.contains(event.target as Node)
      ) {
        setIsMonthPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Pagination states for 3 tabs
  const [pageTx, setPageTx] = useState(1);
  const [pagePromo, setPagePromo] = useState(1);
  const [pageWr, setPageWr] = useState(1);

  // Tab 1 Filters
  const [txSearch, setTxSearch] = useState("");

  // Dynamic Cashflow Data States
  const [transactions, setTransactions] = useState<StudentTransactionItem[]>(() =>
    cashflowService.getTransactions()
  );
  const [withdrawals, setWithdrawals] = useState<TeacherWithdrawalItem[]>([]);
  const [realTeachers, setRealTeachers] = useState<{ id: string; name: string }[]>([]);

  const refreshData = useCallback(async () => {
    const apiTxs = await cashflowService.getTransactionsApi();
    const apiWrs = await cashflowService.getWithdrawalsApi();
    const apiTeachers = await cashflowService.getTeachersApi();
    setTransactions(apiTxs);

    // Merge API withdrawals with local/wallet payout requests
    const adminPayouts = walletService.getAdminWallet()?.payoutRequests || [];
    const teacherPayouts = walletService.getTeacherWallet()?.payoutRequests || [];

    const extraPayouts: any[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("studyhub_teacher_wallet")) {
          const val = localStorage.getItem(k);
          if (val) {
            try {
              const parsed = JSON.parse(val);
              if (Array.isArray(parsed.payoutRequests)) {
                extraPayouts.push(...parsed.payoutRequests);
              }
            } catch { }
          }
        }
      }
    } catch { }

    const normStatus = (st: any): "paid" | "pending" | "rejected" => {
      const s = String(st || "").toLowerCase();
      if (s === "approved" || s === "paid" || s === "success" || s === "completed" || s === "đã chuyển" || s === "đã duyệt") {
        return "paid";
      }
      if (s === "rejected" || s === "denied" || s === "từ chối" || s === "đã từ chối") {
        return "rejected";
      }
      return "pending";
    };

    const mergedWrsMap = new Map<string, TeacherWithdrawalItem>();

    // 1. Map API withdrawals first
    apiWrs.forEach((w) => {
      const key = String(w.id || (w as any).code || "").toUpperCase();
      if (!key) return;
      mergedWrsMap.set(key, {
        ...w,
        id: w.id || (w as any).code || key,
        status: normStatus(w.status),
        bankName: w.bankName || "(970415) VietinBank",
        accountNumber: w.accountNumber || "1028394857",
        accountName: w.accountName || (w.teacher ? w.teacher.toUpperCase() : "GIẢNG VIÊN"),
        isAutoPayout: Boolean(w.isAutoPayout || (w.id && String(w.id).startsWith("PO-AUTO-"))),
        autoReason: w.autoReason || (w.id && String(w.id).startsWith("PO-AUTO-") ? "Tự động tạo do quá 6 tháng chưa rút" : ""),
      });
    });

    // 2. Map wallet payout requests (latest local additions take precedence)
    const allWalletPayouts: any[] = [...adminPayouts, ...teacherPayouts, ...extraPayouts];
    allWalletPayouts.forEach((p: any) => {
      const key = String(p.code || p.id || "").toUpperCase();
      if (!key) return;

      const existing = mergedWrsMap.get(key);
      
      let status: "paid" | "pending" | "rejected" = "pending";
      if (existing?.status === "paid" || normStatus(existing?.status) === "paid") {
        status = "paid";
      } else if (existing?.status === "rejected" || normStatus(existing?.status) === "rejected") {
        status = "rejected";
      } else {
        status = normStatus(p.status);
      }

      const dateFormatted = formatDateTime(p.createdAt || p.date || p.requestDate || existing?.requestDate);

      mergedWrsMap.set(key, {
        id: p.code || p.id || key,
        teacher: p.teacherName || p.teacher || existing?.teacher || "Nguyễn Giáo Viên",
        amount: p.amount || existing?.amount || 0,
        status,
        date: dateFormatted,
        requestDate: p.createdAt || p.requestDate || existing?.requestDate,
        bankName: p.bankName || existing?.bankName || "(970415) VietinBank",
        accountNumber: p.accountNumber || existing?.accountNumber || "",
        accountName: p.accountName || p.teacherName || p.teacher || existing?.accountName || "",
        isAutoPayout: Boolean(p.isAutoPayout || existing?.isAutoPayout || (p.code && String(p.code).startsWith("PO-AUTO-"))),
        autoReason: p.autoReason || existing?.autoReason || (p.code && String(p.code).startsWith("PO-AUTO-") ? "Tự động tạo do quá 6 tháng chưa rút" : ""),
        rawPayout: p,
      });
    });

    // Sort by requestDate descending
    const sortedWrs = Array.from(mergedWrsMap.values()).sort((a, b) => {
      const dA = new Date(a.requestDate || a.date).getTime();
      const dB = new Date(b.requestDate || b.date).getTime();
      return dB - dA;
    });

    setWithdrawals(sortedWrs);
    setRealTeachers(apiTeachers);
  }, []);

  useEffect(() => {
    refreshData();

    const handleSync = () => {
      refreshData();
    };

    window.addEventListener("studyhub_cashflow_updated", handleSync);
    window.addEventListener("studyhub_teacher_bank_updated", handleSync);
    window.addEventListener("studyhub_admin_bank_updated", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      window.removeEventListener("studyhub_cashflow_updated", handleSync);
      window.removeEventListener("studyhub_teacher_bank_updated", handleSync);
      window.removeEventListener("studyhub_admin_bank_updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [refreshData]);

  // Polling withdrawal status when Admin VietQR modal is active
  useEffect(() => {
    if (!selectedPayoutModal) return;

    let isMounted = true;
    const intervalId = setInterval(async () => {
      try {
        const apiWrs = await cashflowService.getWithdrawalsApi();
        if (!isMounted) return;

        const currentId = selectedPayoutModal.id;
        const matching = apiWrs.find((w) => {
          const wId = String(w.id || (w as any).code || "").toUpperCase();
          const target = String(currentId).toUpperCase();
          const digitsW = wId.replace(/\D/g, "");
          const digitsT = target.replace(/\D/g, "");
          return wId === target || (digitsW.length > 0 && digitsW === digitsT);
        });

        const st = String(matching?.status || "").toLowerCase();
        if (
          matching &&
          (st === "paid" || st === "approved" || st === "completed")
        ) {
          await walletService.approvePayoutRequest(currentId);
          toast.success("Trạng thái: Đã xử lý chuyển khoản thành công!", {
            description: `Mã lệnh ${currentId} đã được hệ thống xác nhận thanh toán thành công.`,
          });
          setSelectedPayoutModal(null);
          setIsRejectingModal(false);
          await refreshData();
        }
      } catch (err) {
        console.warn("Error polling withdrawal status:", err);
      }
    }, 2000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [selectedPayoutModal, refreshData]);

  // Reset pagination when filters change
  useEffect(() => {
    setPageTx(1);
    setPagePromo(1);
    setPageWr(1);
  }, [selectedMonth]);

  useEffect(() => {
    setPageTx(1);
  }, [txSearch]);

  // Helper matcher for month filter
  const matchesSelectedMonth = useCallback(
    (dateStr?: string) => {
      if (selectedMonth === "all") return true;
      if (!dateStr) return true;
      try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return true;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        return `${yyyy}-${mm}` === selectedMonth;
      } catch {
        return true;
      }
    },
    [selectedMonth]
  );

  // Month-filtered base transactions & withdrawals
  const monthTxs = useMemo(() => {
    return transactions.filter((t) => matchesSelectedMonth(t.createdAt));
  }, [transactions, matchesSelectedMonth]);

  const monthWrs = useMemo(() => {
    return withdrawals.filter((w) =>
      matchesSelectedMonth(w.requestDate || w.date)
    );
  }, [withdrawals, matchesSelectedMonth]);

  // Re-compute 4 summary KPI cards dynamically based on selected month
  const summary = useMemo(() => {
    return cashflowService.getSummaryFromData(monthTxs, monthWrs);
  }, [monthTxs, monthWrs]);

  // Filtered Tab 1 Data
  const filteredTx = useMemo(() => {
    return monthTxs.filter((r) => {
      const q = txSearch.trim().toLowerCase();
      return (
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.student.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q)
      );
    });
  }, [monthTxs, txSearch]);

  const txTotalOriginal = useMemo(() => {
    return filteredTx.reduce((sum, r) => sum + r.original, 0);
  }, [filteredTx]);

  const totalPagesTx = Math.ceil(filteredTx.length / ITEMS_PER_PAGE) || 1;
  const startIndexTx = (pageTx - 1) * ITEMS_PER_PAGE;
  const paginatedTx = useMemo(() => {
    return filteredTx.slice(startIndexTx, startIndexTx + ITEMS_PER_PAGE);
  }, [filteredTx, startIndexTx]);

  // Filtered Tab 2 Data
  const filteredPromo = useMemo(() => {
    return monthTxs.filter((t) => t.promo !== null);
  }, [monthTxs]);

  const promoTotalDiscount = useMemo(() => {
    return filteredPromo.reduce((sum, item) => sum + item.discount, 0);
  }, [filteredPromo]);

  const totalPagesPromo = Math.ceil(filteredPromo.length / ITEMS_PER_PAGE) || 1;
  const startIndexPromo = (pagePromo - 1) * ITEMS_PER_PAGE;
  const paginatedPromo = useMemo(() => {
    return filteredPromo.slice(startIndexPromo, startIndexPromo + ITEMS_PER_PAGE);
  }, [filteredPromo, startIndexPromo]);

  // Filtered Tab 3 Data
  const filteredWr = useMemo(() => {
    return monthWrs;
  }, [monthWrs]);

  const wrTotalAmount = useMemo(() => {
    return filteredWr.reduce((sum, item) => sum + item.amount, 0);
  }, [filteredWr]);

  // Dynamic Teacher Earnings Summary per Teacher (70% share from student course purchases)
  const teacherEarnings = useMemo(() => {
    const teacherMap: Record<
      string,
      {
        teacher: string;
        studentCount: number;
        totalGross: number;
        totalReceived: number;
        teacherShare: number;
        totalWithdrawn: number;
        availableBalance: number;
      }
    > = {};

    // 1. Populate teacherMap with real teacher accounts fetched from MongoDB User collection (role: 'teacher')
    realTeachers.forEach((t) => {
      if (t.name) {
        teacherMap[t.name] = {
          teacher: t.name,
          studentCount: 0,
          totalGross: 0,
          totalReceived: 0,
          teacherShare: 0,
          totalWithdrawn: 0,
          availableBalance: 0,
        };
      }
    });

    // 2. Accumulate earnings and student counts for the CURRENT selected month (from monthTxs)
    monthTxs.forEach((tx) => {
      const teacherName = tx.teacher || "Nguyễn Giáo Viên";
      if (!teacherMap[teacherName]) {
        teacherMap[teacherName] = {
          teacher: teacherName,
          studentCount: 0,
          totalGross: 0,
          totalReceived: 0,
          teacherShare: 0,
          totalWithdrawn: 0,
          availableBalance: 0,
        };
      }
      teacherMap[teacherName].studentCount += 1;
      teacherMap[teacherName].totalGross += (tx.original || tx.received);
      teacherMap[teacherName].totalReceived += tx.received;
    });

    // Helper matcher to check if an item date is on or before the selected month
    const isUpToSelectedMonth = (dateStr?: string | Date) => {
      if (selectedMonth === "all") return true;
      if (!dateStr) return true;
      try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return true;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const itemMonth = `${yyyy}-${mm}`;
        return itemMonth <= selectedMonth;
      } catch {
        return true;
      }
    };

    // 3. Compute monthly 70% share AND cumulative available wallet balance (tiền tháng cũ dồn tích lũy sang tháng mới)
    Object.keys(teacherMap).forEach((name) => {
      const item = teacherMap[name];
      // 70% share for this specific selected month
      item.teacherShare = Math.round((item.totalGross || item.totalReceived) * 0.7);

      // Cumulative 70% earnings across all months up to selected month
      const cumulativeTxs = transactions.filter((tx) => {
        const teacherName = (tx.teacher || "Nguyễn Giáo Viên").trim().toLowerCase();
        const targetName = name.trim().toLowerCase();
        const itemName = item.teacher.trim().toLowerCase();
        return (teacherName === targetName || teacherName === itemName) && isUpToSelectedMonth(tx.createdAt);
      });
      const cumulativeGross = cumulativeTxs.reduce(
        (sum, tx) => sum + (tx.original || tx.received),
        0
      );
      const cumulativeTeacherShare = Math.round(cumulativeGross * 0.7);

      // Cumulative withdrawals across all months up to selected month
      const cumulativeWrs = withdrawals.filter((w) => {
        const teacherName = (w.teacher || "Nguyễn Giáo Viên").trim().toLowerCase();
        const targetName = name.trim().toLowerCase();
        const itemName = item.teacher.trim().toLowerCase();
        return (teacherName === targetName || teacherName === itemName) && isUpToSelectedMonth(w.requestDate || w.date);
      });
      const nonRejectedWrs = cumulativeWrs.filter((w) => String(w.status) !== "rejected");
      const approvedWrs = cumulativeWrs.filter((w) => String(w.status) === "paid" || String(w.status) === "approved");

      const requestedOrWithdrawnSum = nonRejectedWrs.reduce((sum, w) => sum + w.amount, 0);
      const withdrawnSum = approvedWrs.reduce((sum, w) => sum + w.amount, 0);

      item.totalWithdrawn = withdrawnSum;
      // Ví khả dụng = Tổng tích lũy 70% tất cả các tháng đến hiện tại − Tổng các khoản đã rút / đang chờ rút
      item.availableBalance = Math.max(0, cumulativeTeacherShare - requestedOrWithdrawnSum);
    });

    return Object.values(teacherMap);
  }, [realTeachers, monthTxs, transactions, withdrawals, selectedMonth]);

  const totalTeacherShareMonth = useMemo(() => {
    return teacherEarnings.reduce((sum, item) => sum + item.teacherShare, 0);
  }, [teacherEarnings]);

  const totalPagesWr = Math.ceil(filteredWr.length / ITEMS_PER_PAGE) || 1;
  const startIndexWr = (pageWr - 1) * ITEMS_PER_PAGE;
  const paginatedWr = useMemo(() => {
    return filteredWr.slice(startIndexWr, startIndexWr + ITEMS_PER_PAGE);
  }, [filteredWr, startIndexWr]);

  // Month Display Text (Without "(Tháng này)")
  const getSelectedMonthText = () => {
    if (selectedMonth === "all") return "Tất cả các tháng";
    const [yyyy, mm] = selectedMonth.split("-");
    return `Tháng ${mm}/${yyyy}`;
  };

  const monthsList = [
    { num: 1, label: "Tháng 1" },
    { num: 2, label: "Tháng 2" },
    { num: 3, label: "Tháng 3" },
    { num: 4, label: "Tháng 4" },
    { num: 5, label: "Tháng 5" },
    { num: 6, label: "Tháng 6" },
    { num: 7, label: "Tháng 7" },
    { num: 8, label: "Tháng 8" },
    { num: 9, label: "Tháng 9" },
    { num: 10, label: "Tháng 10" },
    { num: 11, label: "Tháng 11" },
    { num: 12, label: "Tháng 12" },
  ];

  // Helper Excel Export Function
  const exportToExcel = (
    data: any[],
    filename: string,
    headers: string[],
    rowMapper: (item: any, index: number) => string[]
  ) => {
    const csvRows: string[] = [];
    csvRows.push(headers.join(","));
    data.forEach((item, idx) => {
      const row = rowMapper(item, idx);
      const escapedRow = row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
      csvRows.push(escapedRow.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportTx = () => {
    exportToExcel(
      filteredTx,
      `DongTien_ThanhToanHocVien_${selectedMonth}`,
      ["STT", "Mã đơn", "Ngày giờ thanh toán", "Học viên", "Khóa học", "Giá gốc", "Thực nhận", "Trạng thái"],
      (r, idx) => [
        String(idx + 1),
        r.code,
        formatDateTime(r.createdAt),
        r.student,
        r.course,
        formatVND(r.original),
        formatVND(r.received),
        r.status === "paid" ? "Đã thanh toán" : "Chờ đối soát",
      ]
    );
  };

  const handleExportPromo = () => {
    exportToExcel(
      filteredPromo,
      `DongTien_KhuyenMaiDaChi_${selectedMonth}`,
      ["STT", "Mã đơn", "Ngày giờ giao dịch", "Học viên", "Mã khuyến mãi", "Giá gốc", "Đã giảm", "Học viên trả"],
      (r, idx) => [
        String(idx + 1),
        r.code,
        formatDateTime(r.createdAt),
        r.student,
        r.promo || "",
        formatVND(r.original),
        formatVND(r.discount),
        formatVND(r.original - r.discount),
      ]
    );
  };

  const handleExportWr = () => {
    exportToExcel(
      filteredWr,
      `DongTien_RutTienGiaoVien_${selectedMonth}`,
      ["STT", "Mã yêu cầu", "Ngày giờ yêu cầu", "Giáo viên", "Số tiền rút", "Trạng thái"],
      (w, idx) => [
        String(idx + 1),
        w.id,
        formatDateTime(w.requestDate || w.date),
        w.teacher,
        formatVND(w.amount),
        w.status === "paid" ? "Đã chuyển" : "Chờ chuyển khoản",
      ]
    );
  };

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Doanh thu
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Ba luồng tiền của hệ thống: học viên thanh toán, khuyến mãi đã chi, và giáo viên rút tiền.
          </p>
        </div>

        {/* Global Controls: Custom Interactive Month Picker Popover & Refresh */}
        <div className="flex items-center gap-2.5">
          <div className="relative" ref={monthPickerRef}>
            <button
              type="button"
              onClick={() => setIsMonthPickerOpen((prev) => !prev)}
              className="h-9 text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-[7px] px-3.5 outline-none focus:border-[#0056D2] shadow-2xs transition-colors cursor-pointer flex items-center gap-2"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>{getSelectedMonthText()}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {/* Custom Month Picker Popover (Calendar Month Grid) */}
            {isMonthPickerOpen && (
              <div className="absolute right-0 top-11 z-50 w-72 bg-white border border-slate-200 rounded-[7px] shadow-lg p-4 space-y-3.5">
                {/* Year Header Navigator */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    className="h-7 w-7 flex items-center justify-center rounded-[7px] hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-bold text-slate-800">
                    Năm {pickerYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    className="h-7 w-7 flex items-center justify-center rounded-[7px] hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* 12 Months Grid */}
                <div className="grid grid-cols-3 gap-2">
                  {monthsList.map((m) => {
                    const mmStr = String(m.num).padStart(2, "0");
                    const monthKey = `${pickerYear}-${mmStr}`;
                    const isSelected = selectedMonth === monthKey;
                    const currentMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
                    const isCurrentMonth = monthKey === currentMonthKey;

                    return (
                      <button
                        key={m.num}
                        type="button"
                        onClick={() => {
                          setSelectedMonth(monthKey);
                          setIsMonthPickerOpen(false);
                        }}
                        className={`py-2 text-xs font-semibold rounded-[7px] transition-all cursor-pointer text-center relative ${isSelected
                            ? "bg-[#0056D2] text-white shadow-2xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700"
                          }`}
                      >
                        {m.label}
                        {isCurrentMonth && !isSelected && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#0056D2]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Footer Option: All Time */}
                <div className="pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonth("all");
                      setIsMonthPickerOpen(false);
                    }}
                    className={`w-full py-2 text-xs font-bold rounded-[7px] text-center transition-colors cursor-pointer ${selectedMonth === "all"
                        ? "bg-[#0056D2] text-white"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      }`}
                  >
                    Tất cả các tháng
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Summary Strip (4 KPI Cards dynamically matching selected month) ── */}
      <div className="border border-slate-200 rounded-[7px] overflow-hidden bg-white shadow-2xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 divide-y sm:divide-y-0 md:divide-x divide-slate-200">
        {/* Cell 1: Tổng doanh thu (giá gốc) */}
        <div className="p-5 sm:p-6 relative bg-white">
          <div className="text-xs font-semibold text-slate-600 mb-1.5">
            Tổng doanh thu (giá gốc)
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {formatVND(summary.totalGross)}
          </div>
          <div className="text-[11.5px] text-slate-500 mt-1.5 font-medium">
            {summary.soldCoursesCount} khóa học đã bán{selectedMonth !== "all" ? " tháng này" : ""}
          </div>
          <div className="hidden md:flex absolute top-5 -right-3 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-400 font-bold items-center justify-center text-xs z-10 shadow-2xs">
            −
          </div>
        </div>

        {/* Cell 2: Khuyến mãi đã chi */}
        <div className="p-5 sm:p-6 relative bg-white">
          <div className="text-xs font-semibold text-slate-600 mb-1.5">
            Khuyến mãi đã chi
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#d0503d] tracking-tight">
            −{formatVND(summary.totalDiscount)}
          </div>
          <div className="text-[11.5px] text-slate-500 mt-1.5 font-medium">
            {summary.discountedOrdersCount} đơn dùng mã giảm giá
          </div>
          <div className="hidden md:flex absolute top-5 -right-3 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-400 font-bold items-center justify-center text-xs z-10 shadow-2xs">
            −
          </div>
        </div>

        {/* Cell 3: Chi cho giáo viên (70%) */}
        <div className="p-5 sm:p-6 relative bg-white">
          <div className="text-xs font-semibold text-slate-600 mb-1.5">
            Chi cho giáo viên (70%)
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#b5680a] tracking-tight">
            −{formatVND(summary.totalTeacherShare)}
          </div>
          <div className="text-[11.5px] text-slate-500 mt-1.5 font-medium">
            {formatVND(summary.pendingTeacherPayout)} đang chờ rút
          </div>
          <div className="hidden md:flex absolute top-5 -right-3 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-400 font-bold items-center justify-center text-xs z-10 shadow-2xs">
            =
          </div>
        </div>

        {/* Cell 4: Thực nhận (admin giữ) */}
        <div className="p-5 sm:p-6 bg-slate-50/80">
          <div className="text-xs font-semibold text-slate-600 mb-1.5">
            Thực nhận (admin giữ)
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#1a4a96] tracking-tight">
            {formatVND(summary.netPlatformRevenue)}
          </div>
          <div className="text-[11.5px] text-slate-500 mt-1.5 font-medium">Lợi nhuận ròng platform</div>
        </div>
      </div>

      {/* ── Main Panel ── */}
      <div className="bg-white border border-slate-200 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Pill Tabs Header matching StudyHub Design System */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab("tx")}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[7px] transition-all cursor-pointer ${activeTab === "tx"
                ? "bg-white text-[#0056D2] border border-[#0056D2] shadow-2xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
          >
            Thanh toán học viên
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("promo")}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[7px] transition-all cursor-pointer ${activeTab === "promo"
                ? "bg-white text-[#0056D2] border border-[#0056D2] shadow-2xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
          >
            Khuyến mãi đã chi
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("wr")}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[7px] transition-all cursor-pointer ${activeTab === "wr"
                ? "bg-white text-[#0056D2] border border-[#0056D2] shadow-2xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
          >
            Rút tiền giáo viên
          </button>
        </div>

        {/* ── TAB 1: Student Payments (Search & Xuất Excel Button) ── */}
        {activeTab === "tx" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Giao dịch thanh toán
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Mỗi dòng = 1 lần học viên quét VietQR mua khóa học thành công
                </p>
              </div>

              {/* Controls: Search & Xuất Excel Button */}
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Tìm mã đơn, học viên..."
                    className="h-[38px] text-[13px] font-medium border border-slate-300 rounded-[7px] pl-9 pr-3.5 w-56 sm:w-64 bg-white text-slate-800 placeholder-slate-400 outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/15 transition-all shadow-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleExportTx}
                  className="h-[38px] px-4 text-[13px] font-semibold border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 hover:text-slate-900 rounded-[7px] flex items-center gap-2 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#0056D2]" />
                  <span>Xuất Excel</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-3 px-3.5 w-12 text-center">STT</th>
                    <th className="py-3 px-3.5">Mã đơn</th>
                    <th className="py-3 px-3.5">Ngày giờ thanh toán</th>
                    <th className="py-3 px-3.5">Học viên</th>
                    <th className="py-3 px-3.5">Khóa học</th>
                    <th className="py-3 px-3.5 text-right">Giá gốc</th>
                    <th className="py-3 px-3.5 text-right">Thực nhận</th>
                    <th className="py-3 px-3.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {paginatedTx.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Không tìm thấy giao dịch.
                      </td>
                    </tr>
                  ) : (
                    paginatedTx.map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3.5 text-center font-medium text-slate-500">
                          {startIndexTx + idx + 1}
                        </td>
                        <td className="py-3 px-3.5 font-medium text-[12.5px] text-slate-600 whitespace-nowrap">
                          {r.code}
                        </td>
                        <td className="py-3 px-3.5 text-[12.5px] text-slate-600 whitespace-nowrap">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-[13px] text-slate-900 whitespace-nowrap">
                          {r.student}
                        </td>
                        <td className="py-3 px-3.5 text-[12.5px] text-slate-700">
                          {r.course}
                        </td>
                        <td className="py-3 px-3.5 text-right font-medium text-[13px] text-slate-800">
                          {formatVND(r.original)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-semibold text-[13px] text-slate-900">
                          {formatVND(r.received)}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {r.status === "paid" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-[#e9f7ee] text-[#0f7a3d]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0f7a3d]" />
                              Đã thanh toán
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-[#fef3e2] text-[#b5680a]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#b5680a]" />
                              Chờ đối soát
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Table Footer: Total Month Amount Badge + Pagination ── */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 font-medium">
                Hiển thị{" "}
                <span className="font-bold text-slate-800">
                  {filteredTx.length > 0 ? startIndexTx + 1 : 0} -{" "}
                  {Math.min(startIndexTx + ITEMS_PER_PAGE, filteredTx.length)}
                </span>{" "}
                / <span className="font-bold text-slate-800">{filteredTx.length}</span> giao dịch
              </p>

              <div className="flex items-center gap-3">
                {/* Total Gross Original Amount of Selected Month */}
                <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 px-3.5 py-2 rounded-[7px] flex items-center gap-2 shadow-xs">
                  <span>Tổng doanh thu tháng:</span>
                  <span className="font-bold text-[#0056D2]">{formatVND(txTotalOriginal)}</span>
                </div>

                {filteredTx.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPageTx(1)}
                      disabled={pageTx === 1}
                      title="Trang đầu"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsLeft className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageTx((p) => Math.max(1, p - 1))}
                      disabled={pageTx === 1}
                      title="Trang trước"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>

                    {Array.from({ length: totalPagesTx }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPageTx(pageNum)}
                        className={`h-7 w-7 flex items-center justify-center rounded-[7px] text-xs font-bold transition-all cursor-pointer ${pageTx === pageNum
                            ? "bg-[#0056D2] text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setPageTx((p) => Math.min(totalPagesTx, p + 1))}
                      disabled={pageTx === totalPagesTx}
                      title="Trang tiếp"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageTx(totalPagesTx)}
                      disabled={pageTx === totalPagesTx}
                      title="Trang cuối"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: Promotions Spent ── */}
        {activeTab === "promo" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Khuyến mãi đã sử dụng
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Lịch sử áp mã giảm giá theo từng đơn — số tiền đã snapshot tại thời điểm mua
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportPromo}
                className="h-[38px] px-4 text-[13px] font-semibold border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 hover:text-slate-900 rounded-[7px] flex items-center gap-2 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#0056D2]" />
                <span>Xuất Excel</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-3 px-3.5 w-12 text-center">STT</th>
                    <th className="py-3 px-3.5">Mã đơn</th>
                    <th className="py-3 px-3.5">Ngày giờ giao dịch</th>
                    <th className="py-3 px-3.5">Học viên</th>
                    <th className="py-3 px-3.5">Mã khuyến mãi</th>
                    <th className="py-3 px-3.5 text-right">Giá gốc</th>
                    <th className="py-3 px-3.5 text-right">Đã giảm</th>
                    <th className="py-3 px-3.5 text-right">Học viên trả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {paginatedPromo.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Không có đơn nào dùng mã này.
                      </td>
                    </tr>
                  ) : (
                    paginatedPromo.map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3.5 text-center font-medium text-slate-500">
                          {startIndexPromo + idx + 1}
                        </td>
                        <td className="py-3 px-3.5 font-medium text-[12.5px] text-slate-600 whitespace-nowrap">
                          {r.code}
                        </td>
                        <td className="py-3 px-3.5 text-[12.5px] text-slate-600 whitespace-nowrap">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-[13px] text-slate-900">{r.student}</td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="inline-block text-[11.5px] bg-[#e8f0fd] text-[#1a4a96] px-2.5 py-0.5 rounded-[7px] font-semibold">
                            {r.promo}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-medium text-[13px] text-slate-800">{formatVND(r.original)}</td>
                        <td className="py-3 px-3.5 text-right text-[#d0503d] font-semibold text-[13px]">
                          −{formatVND(r.discount)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-semibold text-[13px] text-slate-900">
                          {formatVND(r.original - r.discount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50/80 font-bold border-t border-slate-200">
                    <td colSpan={6} className="py-3 px-3.5">
                      Tổng đã giảm
                    </td>
                    <td className="py-3 px-3.5 text-right text-[#d0503d] font-bold text-[13px]">
                      −{formatVND(promoTotalDiscount)}
                    </td>
                    <td className="py-3 px-3.5"></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* ── Table Footer & Pagination ── */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 font-medium">
                Hiển thị{" "}
                <span className="font-bold text-slate-800">
                  {filteredPromo.length > 0 ? startIndexPromo + 1 : 0} -{" "}
                  {Math.min(startIndexPromo + ITEMS_PER_PAGE, filteredPromo.length)}
                </span>{" "}
                / <span className="font-bold text-slate-800">{filteredPromo.length}</span> mã
              </p>

              <div className="flex items-center gap-3">
                <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 px-3.5 py-2 rounded-[7px] flex items-center gap-2 shadow-xs">
                  <span>Tổng khuyến mãi tháng:</span>
                  <span className="font-bold text-[#d0503d]">−{formatVND(promoTotalDiscount)}</span>
                </div>

                {filteredPromo.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPagePromo(1)}
                      disabled={pagePromo === 1}
                      title="Trang đầu"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsLeft className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPagePromo((p) => Math.max(1, p - 1))}
                      disabled={pagePromo === 1}
                      title="Trang trước"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>

                    {Array.from({ length: totalPagesPromo }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPagePromo(pageNum)}
                        className={`h-7 w-7 flex items-center justify-center rounded-[7px] text-xs font-bold transition-all cursor-pointer ${pagePromo === pageNum
                            ? "bg-[#0056D2] text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setPagePromo((p) => Math.min(totalPagesPromo, p + 1))}
                      disabled={pagePromo === totalPagesPromo}
                      title="Trang tiếp"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPagePromo(totalPagesPromo)}
                      disabled={pagePromo === totalPagesPromo}
                      title="Trang cuối"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: Teacher Earnings & Withdrawals ── */}
        {activeTab === "wr" && (
          <div className="space-y-6">
            {/* Section 1: Teacher Earnings & Wallet Balance Summary */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
                    <span>Ví thu nhập & Doanh thu giáo viên (70%)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    Ghi nhận khi học viên mua khóa học: số lượng người mua, tiền 70% nhận được & số tiền có thể rút
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-3 px-3.5 w-12 text-center">STT</th>
                      <th className="py-3 px-3.5">Giáo viên</th>
                      <th className="py-3 px-3.5 text-center">Số học viên mua</th>
                      <th className="py-3 px-3.5 text-right">Tổng tiền học viên trả</th>
                      <th className="py-3 px-3.5 text-right">Tiền nhận được (70%)</th>
                      <th className="py-3 px-3.5 text-right">Tiền có thể rút</th>
                      <th className="py-3 px-3.5 text-center">Trạng thái ví</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {teacherEarnings.map((t, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3.5 text-center font-medium text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-3.5 font-semibold text-[13px] text-slate-900">{t.teacher}</td>
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-[7px] text-[11.5px] font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                            {t.studentCount} học viên
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-medium text-[13px] text-slate-700">
                          {formatVND(t.totalReceived)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold text-[13px] text-[#0f7a3d]">
                          {formatVND(t.teacherShare)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold text-[13px] text-[#0056D2]">
                          {formatVND(t.availableBalance)}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-[#e8f0fd] text-[#1a4a96]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1a4a96]" />
                            Khả dụng
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Footer Badge: Total Teacher Share (70%) for the month */}
              <div className="flex items-center justify-end pt-1">
                <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 px-3.5 py-2 rounded-[7px] flex items-center gap-2 shadow-xs">
                  <span>Tổng tiền chi cho giáo viên tháng:</span>
                  <span className="font-bold text-[#b5680a]">{formatVND(totalTeacherShareMonth)}</span>
                </div>
              </div>
            </div>

            {/* Section 2: Withdrawal Requests History */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200/80 pt-5">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                    Lịch sử các yêu cầu rút tiền
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    Danh sách các lệnh giáo viên khởi tạo gửi hệ thống xin rút tiền
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportWr}
                  className="h-[38px] px-4 text-[13px] font-semibold border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 hover:text-slate-900 rounded-[7px] flex items-center gap-2 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#0056D2]" />
                  <span>Xuất Excel</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-3 px-3.5 w-12 text-center">STT</th>
                      <th className="py-3 px-3.5">Mã yêu cầu</th>
                      <th className="py-3 px-3.5">Ngày giờ yêu cầu</th>
                      <th className="py-3 px-3.5">Giáo viên</th>
                      <th className="py-3 px-3.5 text-right">Số tiền rút</th>
                      <th className="py-3 px-3.5">Trạng thái</th>
                      <th className="py-3 px-3.5 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {paginatedWr.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          Không có yêu cầu nào.
                        </td>
                      </tr>
                    ) : (
                      paginatedWr.map((w, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-3.5 text-center font-medium text-slate-500">
                            {startIndexWr + idx + 1}
                          </td>
                          <td className="py-3 px-3.5 font-medium text-[12.5px] text-slate-600 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span>{w.id}</span>
                              {(w.isAutoPayout || (w.id && String(w.id).startsWith("PO-AUTO-"))) && (
                                <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200" title="Quyết toán tự động định kỳ 6 tháng do giảng viên chưa rút tiền">
                                  🤖 Tự động (6 tháng)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-[12.5px] text-slate-600 whitespace-nowrap">
                            {formatDateTime(w.requestDate || w.date)}
                          </td>
                          <td className="py-3 px-3.5 font-semibold text-[13px] text-slate-900">{w.teacher}</td>
                          <td className="py-3 px-3.5 text-right font-semibold text-[13px] text-[#b5680a]">
                            {formatVND(w.amount)}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {w.status === "paid" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-[#e9f7ee] text-[#0f7a3d]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#0f7a3d]" />
                                Đã chuyển
                              </span>
                            ) : w.status === "rejected" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-red-50 text-red-600 border border-red-100">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                                Đã từ chối
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold bg-[#fef3e2] text-[#b5680a]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#b5680a]" />
                                Chờ chuyển khoản
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            {w.status === "pending" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPayoutModal(w);
                                  setIsRejectingModal(false);
                                  setRejectionReason("");
                                }}
                                className="px-3 py-1.5 rounded-[7px] text-xs font-bold bg-[#0056D2] hover:bg-[#0043a8] text-white shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                <span>Xử lý VietQR</span>
                              </button>
                            ) : w.status === "paid" ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-[7px] border border-emerald-200">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Đã hoàn thành</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-[7px] border border-rose-200">
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Đã từ chối</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50/80 font-bold border-t border-slate-200">
                      <td colSpan={4} className="py-3 px-3.5">
                        Tổng
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-[13px] text-[#b5680a]">
                        {formatVND(wrTotalAmount)}
                      </td>
                      <td colSpan={2} className="py-3 px-3.5"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* ── Table Footer & Pagination ── */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 font-medium">
                Hiển thị{" "}
                <span className="font-bold text-slate-800">
                  {filteredWr.length > 0 ? startIndexWr + 1 : 0} -{" "}
                  {Math.min(startIndexWr + ITEMS_PER_PAGE, filteredWr.length)}
                </span>{" "}
                / <span className="font-bold text-slate-800">{filteredWr.length}</span> yêu cầu
              </p>

              <div className="flex items-center gap-3">
                <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 px-3.5 py-2 rounded-[7px] flex items-center gap-2 shadow-xs">
                  <span>Tổng tiền rút tháng:</span>
                  <span className="font-bold text-[#b5680a]">{formatVND(wrTotalAmount)}</span>
                </div>

                {filteredWr.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPageWr(1)}
                      disabled={pageWr === 1}
                      title="Trang đầu"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsLeft className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageWr((p) => Math.max(1, p - 1))}
                      disabled={pageWr === 1}
                      title="Trang trước"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>

                    {Array.from({ length: totalPagesWr }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPageWr(pageNum)}
                        className={`h-7 w-7 flex items-center justify-center rounded-[7px] text-xs font-bold transition-all cursor-pointer ${pageWr === pageNum
                            ? "bg-[#0056D2] text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setPageWr((p) => Math.min(totalPagesWr, p + 1))}
                      disabled={pageWr === totalPagesWr}
                      title="Trang tiếp"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageWr(totalPagesWr)}
                      disabled={pageWr === totalPagesWr}
                      title="Trang cuối"
                      className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-bold"
                    >
                      <ChevronsRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── VietQR Transfer Confirmation Modal (For Admin to Process Withdrawals) ── */}
      {selectedPayoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-[7px] shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-[7px] bg-[#0056D2]/10 text-[#0056D2] flex items-center justify-center">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Chuyển khoản VietQR cho giảng viên
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Mã lệnh: {selectedPayoutModal.id}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPayoutModal(null);
                  setIsRejectingModal(false);
                }}
                className="h-7 w-7 rounded-[7px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {selectedPayoutModal.isAutoPayout && (
                <div className="bg-purple-50 border border-purple-200 p-2.5 rounded-[7px] text-xs text-purple-800 flex items-center gap-2">
                  <span className="font-bold">🤖 Quyết toán tự động:</span>
                  <span>Lệnh rút tiền này được hệ thống tự động khởi tạo do giảng viên quá 6 tháng chưa rút tiền.</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Left Side: Transfer Details */}
                <div className="space-y-3 bg-slate-50 p-4 rounded-[7px] border border-slate-200/80">
                  <div>
                    <span className="text-xs text-slate-500 font-medium">Giảng viên nhận:</span>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedPayoutModal.teacher}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 font-medium">Số tiền cần rút:</span>
                    <p className="text-lg font-extrabold text-[#0056D2]">
                      {formatVND(selectedPayoutModal.amount)}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 font-medium">Ngân hàng:</span>
                    <p className="text-xs font-bold text-slate-800">
                      {selectedPayoutModal.bankName || "(970415) VietinBank"}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 font-medium">Số tài khoản:</span>
                    <p className="text-sm font-mono font-bold text-slate-900 tracking-wider">
                      {selectedPayoutModal.accountNumber || "N/A"}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 font-medium">Chủ tài khoản:</span>
                    <p className="text-xs font-bold text-slate-900 uppercase">
                      {selectedPayoutModal.accountName || selectedPayoutModal.teacher}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 font-medium">Nội dung chuyển khoản:</span>
                    <p className="text-xs font-mono font-semibold bg-white border border-slate-200 px-2 py-1 rounded-[7px] text-slate-800">
                      RUT TIEN STUDYHUB {selectedPayoutModal.id}
                    </p>
                  </div>
                </div>

                {/* Right Side: Dynamic VietQR Image */}
                <div className="bg-white border border-slate-200 rounded-[7px] p-4 flex flex-col items-center justify-center text-center space-y-2.5 shadow-2xs">
                  <div className="w-full bg-slate-50 rounded-[7px] p-2 flex items-center justify-center border border-slate-100">
                    <img
                      src={getVietQrUrl(
                        selectedPayoutModal.bankName || "VietinBank",
                        selectedPayoutModal.accountNumber || "",
                        selectedPayoutModal.amount,
                        `RUT TIEN STUDYHUB ${selectedPayoutModal.id}`,
                        selectedPayoutModal.accountName || selectedPayoutModal.teacher
                      )}
                      alt="VietQR Chuyển khoản"
                      className="w-48 h-auto object-contain rounded-[7px]"
                    />
                  </div>
                  <p className="text-[11.5px] text-slate-500 font-medium leading-relaxed">
                    Dùng app ngân hàng bất kỳ (MB, VietinBank, VCB...) quét mã QR để chuyển khoản trực tiếp cho giảng viên.
                  </p>
                  <div className="flex flex-col items-center gap-1.5 w-full mt-1">
                    <div className="flex items-center justify-center gap-2 text-[11.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-[7px] w-full shadow-2xs">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
                      </span>
                      <span>Đang chờ Admin quét QR & SePay tự động xử lý...</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setIsProcessingAction(true);
                        try {
                          await walletService.approvePayoutRequest(selectedPayoutModal.id);
                          toast.success("Đã xác nhận chuyển khoản thành công!");
                          setSelectedPayoutModal(null);
                          await refreshData();
                        } catch (err: any) {
                          toast.error(err.message || "Có lỗi xảy ra");
                        } finally {
                          setIsProcessingAction(false);
                        }
                      }}
                      className="text-[11px] text-slate-500 hover:text-[#0056D2] hover:underline cursor-pointer transition-colors"
                    >
                      (Đã quét xong? Bấm vào đây nếu muốn đóng & hoàn tất ngay)
                    </button>
                  </div>
                </div>
              </div>

              {/* Rejection Form Input (if toggled) */}
              {isRejectingModal && (
                <div className="bg-red-50 border border-red-200 rounded-[7px] p-4 space-y-2">
                  <label className="text-xs font-bold text-red-700 block">
                    Nhập lý do từ chối yêu cầu rút tiền:
                  </label>
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="VD: Số tài khoản ngân hàng không chính xác hoặc tên chủ tài khoản không khớp..."
                    className="w-full text-xs p-2.5 border border-red-300 rounded-[7px] bg-white text-slate-800 placeholder-slate-400 outline-none focus:ring-2 focus:ring-red-500/20"
                  />
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 border-t border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedPayoutModal(null);
                  setIsRejectingModal(false);
                }}
                className="w-full sm:w-auto h-9 px-4 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded-[7px] cursor-pointer transition-colors"
              >
                Đóng
              </button>

              {selectedPayoutModal.status === "pending" && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {!isRejectingModal ? (
                    <button
                      type="button"
                      onClick={() => setIsRejectingModal(true)}
                      disabled={isProcessingAction}
                      className="w-full sm:w-auto h-9 px-4 text-xs font-bold border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 rounded-[7px] cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Từ chối</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!rejectionReason.trim()) {
                          toast.error("Vui lòng nhập lý do từ chối yêu cầu rút tiền");
                          return;
                        }
                        setIsProcessingAction(true);
                        try {
                          await walletService.rejectPayoutRequest(selectedPayoutModal.id, rejectionReason);
                          toast.success("Đã từ chối yêu cầu rút tiền và hoàn lại số dư cho giảng viên!");
                          setSelectedPayoutModal(null);
                          setIsRejectingModal(false);
                          setRejectionReason("");
                          await refreshData();
                        } catch (err: any) {
                          toast.error(err.message || "Có lỗi xảy ra");
                        } finally {
                          setIsProcessingAction(false);
                        }
                      }}
                      disabled={isProcessingAction}
                      className="w-full sm:w-auto h-9 px-4 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-[7px] cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{isProcessingAction ? "Đang xử lý..." : "Xác nhận từ chối"}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
