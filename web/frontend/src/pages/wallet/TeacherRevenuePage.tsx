import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from "lucide-react";
import { walletService, formatVND } from "@/services/wallet.service";
import type { TeacherWalletData, PayoutRequest, CourseRevenueDetail } from "@/types/wallet.types";
import { toast } from "sonner";

export default function TeacherRevenuePage() {
  const [wallet, setWallet] = useState<TeacherWalletData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Global Month Filter State (defaults dynamically to current month e.g. "2026-10")
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => new Date().getFullYear());
  const monthPickerRef = useRef<HTMLDivElement>(null);

  // Modal States
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formatInputValue = (val: number | string) => {
    if (val === "" || val === null || val === undefined) return "";
    const rawDigits = String(val).replace(/\D/g, "");
    if (!rawDigits) return "";
    const num = parseInt(rawDigits, 10);
    return num.toLocaleString("vi-VN").replace(/,/g, ".");
  };

  const parseInputValue = (formattedStr: string) => {
    const rawDigits = String(formattedStr).replace(/\D/g, "");
    return rawDigits ? parseInt(rawDigits, 10) : 0;
  };

  // Detail Modal State
  const [selectedPayout, setSelectedPayout] = useState<PayoutRequest | null>(null);
  const [isSimulatingAutoPayout, setIsSimulatingAutoPayout] = useState(false);

  const fetchWallet = async () => {
    const data = await walletService.getTeacherWalletApi();
    const bk = (data.teacherBankAccount && data.teacherBankAccount.accountNumber)
      ? data.teacherBankAccount
      : walletService.getSavedTeacherBankAccount() || data.teacherBankAccount;
    setWallet({
      ...data,
      teacherBankAccount: bk,
    });
  };

  const handleSimulate6MonthPayout = async () => {
    setIsSimulatingAutoPayout(true);
    try {
      const res = await walletService.checkAndTriggerAutoPayout(true);
      if (res) {
        toast.success(`Hệ thống đã tự động tạo lệnh quyết toán số dư 6 tháng (${res.code}) cho Admin chuyển khoản!`);
        fetchWallet();
      } else {
        toast.info("Số dư khả dụng hiện tại dưới 200.000đ hoặc đã có yêu cầu đang chờ xử lý.");
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi tạo lệnh quyết toán tự động");
    } finally {
      setIsSimulatingAutoPayout(false);
    }
  };

  useEffect(() => {
    fetchWallet();

    const handleSync = () => {
      fetchWallet();
    };

    window.addEventListener("studyhub_teacher_bank_updated", handleSync);
    window.addEventListener("studyhub_cashflow_updated", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      window.removeEventListener("studyhub_teacher_bank_updated", handleSync);
      window.removeEventListener("studyhub_cashflow_updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  // Close month picker popover on click outside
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

  const monthsList = [
    { num: 1, label: "Thg 1" },
    { num: 2, label: "Thg 2" },
    { num: 3, label: "Thg 3" },
    { num: 4, label: "Thg 4" },
    { num: 5, label: "Thg 5" },
    { num: 6, label: "Thg 6" },
    { num: 7, label: "Thg 7" },
    { num: 8, label: "Thg 8" },
    { num: 9, label: "Thg 9" },
    { num: 10, label: "Thg 10" },
    { num: 11, label: "Thg 11" },
    { num: 12, label: "Thg 12" },
  ];

  const getSelectedMonthText = () => {
    if (selectedMonth === "all") return "Tất cả các tháng";
    const [yyyy, mm] = selectedMonth.split("-");
    return `Tháng ${mm}/${yyyy}`;
  };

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

  // All-time course revenues (FIXED lifetime numbers for top stat cards)
  const allTimeCourses = useMemo(() => {
    const studentTxRaw = localStorage.getItem("studyhub_student_transactions");
    let studentTxs: any[] = [];
    if (studentTxRaw) {
      try {
        studentTxs = JSON.parse(studentTxRaw);
      } catch {}
    }

    if (!Array.isArray(studentTxs) || studentTxs.length === 0) {
      return wallet?.courseRevenues || [];
    }

    const courseMap: Record<string, CourseRevenueDetail> = {};
    studentTxs.forEach((tx) => {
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

    return Object.values(courseMap);
  }, [wallet?.courseRevenues]);

  // Fixed top summary stats (total lifetime accumulated numbers)
  const stats = useMemo(() => {
    const grossRevenue = allTimeCourses.reduce(
      (acc, c) => acc + c.grossSalesAmount,
      0
    );
    const teacherShare = allTimeCourses.reduce(
      (acc, c) => acc + c.teacherShareAmount,
      0
    );
    const platformFee = allTimeCourses.reduce(
      (acc, c) => acc + c.platformFeeAmount,
      0
    );
    const totalSales = allTimeCourses.reduce(
      (acc, c) => acc + c.totalSalesCount,
      0
    );

    return {
      grossRevenue,
      teacherShare,
      platformFee,
      totalSales,
      totalCoursesCount: allTimeCourses.length,
    };
  }, [allTimeCourses]);

  // Month-filtered course revenues for the table
  const filteredCourses = useMemo(() => {
    const studentTxRaw = localStorage.getItem("studyhub_student_transactions");
    let studentTxs: any[] = [];
    if (studentTxRaw) {
      try {
        studentTxs = JSON.parse(studentTxRaw);
      } catch {}
    }

    if (!Array.isArray(studentTxs) || studentTxs.length === 0) {
      if (!wallet?.courseRevenues) return [];
      return wallet.courseRevenues.filter((course) =>
        course.courseTitle.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    const monthTxs = studentTxs.filter((tx) =>
      matchesSelectedMonth(tx.createdAt)
    );

    const courseMap: Record<string, CourseRevenueDetail> = {};
    monthTxs.forEach((tx) => {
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

    const coursesList = Object.values(courseMap);
    return coursesList.filter((course) =>
      course.courseTitle.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [wallet?.courseRevenues, searchQuery, matchesSelectedMonth]);

  // Filtered withdrawal requests history by selected month
  const filteredPayoutRequests = useMemo(() => {
    if (!wallet?.payoutRequests) return [];
    return wallet.payoutRequests.filter((po) =>
      matchesSelectedMonth(po.createdAt || (po as any).requestDate || (po as any).date)
    );
  }, [wallet?.payoutRequests, matchesSelectedMonth]);

  // Helper CSV/Excel Export Function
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

  const handleExportPayoutRequests = () => {
    if (filteredPayoutRequests.length === 0) {
      toast.error("Không có dữ liệu yêu cầu rút tiền để xuất file!");
      return;
    }

    exportToExcel(
      filteredPayoutRequests,
      `LichSuRutTien_GiangVien_${selectedMonth}`,
      ["STT", "Mã yêu cầu", "Ngày gửi", "Số tiền rút", "Ngân hàng", "Số tài khoản", "Chủ tài khoản", "Trạng thái"],
      (po, idx) => [
        String(idx + 1),
        po.code,
        new Date(po.createdAt).toLocaleString("vi-VN"),
        formatVND(po.amount),
        po.bankName,
        po.accountNumber,
        po.accountName,
        po.status === "approved"
          ? "Đã duyệt & Chuyển khoản"
          : po.status === "pending"
          ? "Đang chờ xử lý"
          : "Từ chối",
      ]
    );

    toast.success("Đã xuất file lịch sử rút tiền thành công!");
  };

  // Open Withdraw Modal & set default amount to available balance
  const handleOpenWithdrawModal = () => {
    if (!wallet) return;
    setWithdrawAmount(wallet.availableBalance > 0 ? formatInputValue(wallet.availableBalance) : "");
    setIsWithdrawModalOpen(true);
  };

  // Submit Withdrawal Request
  const handleConfirmWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet) return;

    const bk = wallet.teacherBankAccount;
    if (!bk || !bk.accountNumber || !bk.bankName || !bk.accountName) {
      toast.error("Vui lòng cập nhật thông tin tài khoản ngân hàng trong mục Ví tiền trước!");
      return;
    }

    const amountNum = parseInputValue(withdrawAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error("Vui lòng nhập số tiền rút hợp lệ");
      return;
    }

    if (amountNum < wallet.minWithdrawalLimit) {
      toast.error(`Số tiền rút tối thiểu là ${formatVND(wallet.minWithdrawalLimit)}`);
      return;
    }

    if (amountNum > wallet.availableBalance) {
      toast.error("Số tiền rút vượt quá số dư khả dụng!");
      return;
    }

    setIsSubmitting(true);
    try {
      walletService.requestTeacherPayout({
        amount: amountNum,
        bankName: bk.bankName,
        accountNumber: bk.accountNumber,
        accountName: bk.accountName,
      });

      toast.success(`Đã gửi yêu cầu rút ${formatVND(amountNum)} thành công!`);
      setIsWithdrawModalOpen(false);
      fetchWallet();
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi tạo yêu cầu rút tiền");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!wallet) return null;

  const bankInfo = wallet.teacherBankAccount;
  const hasBank = bankInfo && bankInfo.accountNumber && bankInfo.bankName;

  return (
    <div className="space-y-6 font-sans text-slate-900 w-full pb-16">
      {/* ── Page Header ── */}
      <div className="border-b border-slate-200/80 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Doanh thu</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl font-medium leading-relaxed">
            Bạn nhận <strong className="text-slate-900 font-bold">70%</strong> doanh thu gốc của mỗi khóa học bán được. Chi phí khuyến mãi (nếu học viên dùng mã giảm giá) do StudyHub chịu, không trừ vào phần của bạn.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Month Picker Dropdown Button */}
          <div className="relative" ref={monthPickerRef}>
            <button
              type="button"
              onClick={() => setIsMonthPickerOpen((prev) => !prev)}
              className="h-9 text-xs font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-[7px] px-3.5 outline-none focus:border-blue-600 shadow-2xs transition-colors cursor-pointer flex items-center gap-2"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>{getSelectedMonthText()}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {/* Custom Month Picker Popover */}
            {isMonthPickerOpen && (
              <div className="absolute right-0 top-11 z-50 w-72 bg-white border border-slate-200 rounded-[7px] shadow-lg p-4 space-y-3.5 text-xs">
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
                        className={`py-2 text-xs font-semibold rounded-[7px] transition-all cursor-pointer text-center relative ${
                          isSelected
                            ? "bg-blue-600 text-white shadow-2xs font-bold"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700"
                        }`}
                      >
                        {m.label}
                        {isCurrentMonth && !isSelected && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-blue-600" />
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
                    className={`w-full py-2 text-xs font-bold rounded-[7px] text-center transition-colors cursor-pointer ${
                      selectedMonth === "all"
                        ? "bg-blue-600 text-white"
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

      {/* ── Stat Cards Grid (Fixed Total Lifetime Numbers, 7px border-radius) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        {/* Card 1: Tổng doanh thu gốc */}
        <div className="bg-white rounded-[7px] border border-slate-200 p-4 space-y-2">
          <div className="text-slate-500 font-medium">Tổng doanh thu gốc</div>
          <div className="text-xl font-bold text-slate-900">
            {formatVND(stats.grossRevenue)}
          </div>
          <div className="text-[11.5px] text-slate-400">
            Từ {stats.totalCoursesCount} khóa học · giá gốc trước khuyến mãi
          </div>
        </div>

        {/* Card 2: Thực nhận của bạn (Highlight 70%) */}
        <div className="bg-gradient-to-b from-blue-50/70 to-white rounded-[7px] border border-blue-200 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 font-medium">Thực nhận của bạn</span>
            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-[20px] bg-blue-100 text-blue-700">
              70%
            </span>
          </div>
          <div className="text-xl font-bold text-blue-600">
            {formatVND(stats.teacherShare)}
          </div>
          <div className="text-[11.5px] text-slate-500">
            Không bị ảnh hưởng bởi mã giảm giá
          </div>
        </div>

        {/* Card 3: Phí nền tảng (30%) */}
        <div className="bg-white rounded-[7px] border border-slate-200 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Phí nền tảng</span>
            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-[20px] bg-slate-100 text-slate-600">
              30%
            </span>
          </div>
          <div className="text-xl font-bold text-slate-800">
            {formatVND(stats.platformFee)}
          </div>
          <div className="text-[11.5px] text-slate-400">
            StudyHub giữ lại để vận hành hệ thống
          </div>
        </div>

        {/* Card 4: Tổng lượt mua */}
        <div className="bg-white rounded-[7px] border border-slate-200 p-4 space-y-2">
          <div className="text-slate-500 font-medium">Tổng lượt mua</div>
          <div className="text-xl font-bold text-slate-900">
            {stats.totalSales} <span className="text-xs font-normal text-slate-500">lượt</span>
          </div>
          <div className="text-[11.5px] text-slate-400">
            Lượt đăng ký khóa học thành công
          </div>
        </div>
      </div>

      {/* ── Wallet Strip ── */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-6 flex-wrap">
          <div>
            <div className="text-slate-500 text-[12px] mb-0.5">Số dư khả dụng để rút</div>
            <div className="text-base font-bold text-emerald-600">
              {formatVND(wallet.availableBalance)}
            </div>
          </div>
          <div className="hidden sm:block w-px h-8 bg-slate-200" />
          <div>
            <div className="text-slate-500 text-[12px] mb-0.5">Đang tạm giữ (7 ngày)</div>
            <div className="text-base font-bold text-amber-600">
              {formatVND(wallet.pendingBalance)}
            </div>
          </div>
          <div className="hidden sm:block w-px h-8 bg-slate-200" />
          <div>
            <div className="text-slate-500 text-[12px] mb-0.5">Đã rút</div>
            <div className="text-base font-bold text-slate-500">
              {formatVND(wallet.totalWithdrawn)}
            </div>
          </div>
        </div>

        {/* Single Withdrawal Button */}
        <button
          onClick={handleOpenWithdrawModal}
          className="px-4 py-2.5 rounded-[7px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors shrink-0"
        >
          Rút tiền về ngân hàng
        </button>
      </div>

      {/* ── Table Card: Chi tiết doanh thu theo khóa học ── */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900">
              Chi tiết doanh thu theo khóa học
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Doanh thu gốc, phần bạn nhận (70%) tính riêng — không trừ voucher.
            </p>
          </div>

          <div>
            {/* Clean Input without magnifying glass icon */}
            <input
              type="text"
              placeholder="Tìm tên khóa học..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-2 rounded-[7px] border border-slate-300 bg-slate-50 text-slate-900 text-xs outline-none focus:border-blue-600 focus:bg-white focus:ring-1 focus:ring-blue-600 w-full sm:w-64"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-[7px] border border-slate-200">
          <table className="w-full text-left text-xs text-slate-800 border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11.5px] uppercase tracking-wider">
              <tr>
                <th className="p-3.5">Tên khóa học</th>
                <th className="p-3.5 text-center">Số lượt bán</th>
                <th className="p-3.5 text-right">Doanh thu gốc</th>
                <th className="p-3.5 text-right text-blue-600">Thực nhận (70%)</th>
                <th className="p-3.5 text-right text-slate-500">Phí hệ thống (30%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCourses.length > 0 ? (
                filteredCourses.map((course) => (
                  <tr key={course.courseId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-900">{course.courseTitle}</div>
                      <div className="text-[11.5px] text-slate-400 mt-0.5">Mã: {course.courseId}</div>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="bg-slate-100 text-slate-700 text-[11.5px] font-semibold px-2.5 py-0.5 rounded-[20px]">
                        {course.totalSalesCount} lượt
                      </span>
                    </td>
                    <td className="p-3.5 text-right font-medium text-slate-600 font-mono">
                      {formatVND(course.grossSalesAmount)}
                    </td>
                    <td className="p-3.5 text-right font-bold text-blue-600 font-mono">
                      {formatVND(course.teacherShareAmount)}
                    </td>
                    <td className="p-3.5 text-right font-medium text-slate-500 font-mono">
                      {formatVND(course.platformFeeAmount)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400 text-xs">
                    Chưa có dữ liệu doanh thu cho khóa học trong {getSelectedMonthText().toLowerCase()}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="flex items-center justify-between pt-2 text-xs text-slate-500 flex-wrap gap-2 border-t border-slate-100">
          <div>
            Hiển thị 1 – {filteredCourses.length} / {filteredCourses.length} khóa học
          </div>
          <div>
            Tổng thực nhận: <strong className="text-slate-900 font-bold">{formatVND(filteredCourses.reduce((acc, c) => acc + c.teacherShareAmount, 0))}</strong>
          </div>
        </div>
      </div>

      {/* ── Withdrawal History Section (Lịch sử rút tiền + Nút Xuất file) ── */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-900">Lịch sử yêu cầu rút tiền</h3>
              <span className="text-[10.5px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-[5px] border border-purple-200">
                🛡️ Tự động quyết toán sau 6 tháng
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Danh sách các lượt gửi yêu cầu rút tiền về ngân hàng cá nhân {selectedMonth !== "all" ? `(${getSelectedMonthText().toLowerCase()})` : ""}. Định kỳ mỗi 6 tháng hệ thống tự động tạo lệnh rút nếu bạn chưa yêu cầu.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {wallet && wallet.availableBalance >= wallet.minWithdrawalLimit && (
              <button
                type="button"
                onClick={handleSimulate6MonthPayout}
                disabled={isSimulatingAutoPayout}
                title="Giả lập mốc 6 tháng không rút tiền: hệ thống tự động tạo yêu cầu cho Admin"
                className="h-8 px-3 rounded-[7px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <span>⚡ Thử nghiệm tự động rút (mốc 6 tháng)</span>
              </button>
            )}

            <button
              onClick={handleExportPayoutRequests}
              className="h-8 px-3 rounded-[7px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Xuất file</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[7px] border border-slate-200">
          <table className="w-full text-left text-xs text-slate-800">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11.5px] uppercase">
              <tr>
                <th className="p-3">Mã yêu cầu</th>
                <th className="p-3">Ngày gửi</th>
                <th className="p-3 text-right">Số tiền</th>
                <th className="p-3">Tài khoản nhận</th>
                <th className="p-3 text-center">Trạng thái</th>
                <th className="p-3 text-center">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPayoutRequests.length > 0 ? (
                filteredPayoutRequests.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-slate-900">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{po.code}</span>
                        {(po.isAutoPayout || (po.code && po.code.startsWith("PO-AUTO-"))) && (
                          <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200" title="Hệ thống tự động tạo do quá 6 tháng chưa rút">
                            🤖 Tự động (6 tháng)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-slate-500">
                      {new Date(po.createdAt).toLocaleDateString("vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="p-3 text-right font-bold text-blue-600 font-mono">
                      {formatVND(po.amount)}
                    </td>
                    <td className="p-3 text-slate-700">
                      <div>{po.bankName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{po.accountNumber} - {po.accountName}</div>
                    </td>
                    <td className="p-3 text-center">
                      {(String(po.status).toLowerCase() === "approved" || String(po.status).toLowerCase() === "paid" || String(po.status).toLowerCase() === "completed" || String(po.status).toLowerCase() === "success" || String(po.status).toLowerCase() === "đã chuyển") ? (
                        <span className="px-2.5 py-0.5 rounded-[7px] text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          Đã rút
                        </span>
                      ) : String(po.status).toLowerCase() === "rejected" || String(po.status).toLowerCase() === "từ chối" ? (
                        <span className="px-2.5 py-0.5 rounded-[7px] text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                          Từ chối
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-[7px] text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                          Chờ xử lý
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => setSelectedPayout(po)}
                        className="px-2.5 py-1 rounded-[7px] border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                      >
                        Xem
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400 text-xs">
                    Chưa có lịch sử rút tiền nào {selectedMonth !== "all" ? `trong ${getSelectedMonthText().toLowerCase()}` : ""}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Note Banner ── */}
      <div className="bg-sky-50 border border-sky-200 rounded-[7px] p-3.5 text-xs text-sky-900 flex items-start gap-2.5">
        <span className="text-sm">ℹ️</span>
        <div>
          <strong className="font-bold">Lưu ý:</strong> nếu học viên mua khóa học bằng mã giảm giá, số tiền bạn nhận vẫn tính trên <strong className="font-bold">70% giá gốc</strong> của khóa học — StudyHub chịu toàn bộ phần chênh lệch khuyến mãi.
        </div>
      </div>

      {/* ── WITHDRAW MODAL ── */}
      {isWithdrawModalOpen &&
        createPortal(
          <div
            onClick={() => setIsWithdrawModalOpen(false)}
            className="fixed inset-0 z-[9999] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] p-6 max-w-md w-full space-y-4 border border-slate-200 shadow-2xl relative"
            >
              {/* Header with Centered Title */}
              <div className="relative border-b border-slate-100 pb-3 flex items-center justify-center">
                <h3 className="font-bold text-base text-slate-900 text-center">
                  Yêu cầu rút tiền
                </h3>
                <button
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="absolute right-0 top-0 text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer p-1"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-500 text-center">
                Yêu cầu rút tiền sẽ được gửi tới quản trị viên để xử lý chuyển khoản qua VietQR.
              </p>

              {/* Available Amount Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-[7px] p-3.5 text-center space-y-1">
                <div className="text-xs text-slate-500">Số dư khả dụng để rút</div>
                <div className="text-2xl font-extrabold text-blue-600 font-mono">
                  {formatVND(wallet.availableBalance)}
                </div>
              </div>

              {/* Custom Amount Form */}
              <form onSubmit={handleConfirmWithdraw} className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Nhập số tiền muốn rút (VNĐ)
                    </label>
                    <span className="font-bold text-blue-600 font-mono text-xs">
                      {parseInputValue(withdrawAmount) > 0
                        ? `${formatInputValue(withdrawAmount)} VNĐ`
                        : "0 VNĐ"}
                    </span>
                  </div>

                  {/* Clean Input with internal VNĐ badge */}
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      required
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(formatInputValue(e.target.value))}
                      placeholder="Ví dụ: 1.000.000"
                      className="w-full p-2.5 pr-12 rounded-[7px] border border-slate-300 bg-white text-slate-900 font-mono text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                    />
                    <span className="absolute right-3 text-xs font-bold text-slate-400 pointer-events-none font-mono">
                      VNĐ
                    </span>
                  </div>

                  {/* Quick Select Amount Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    {[200000, 500000, 1000000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() =>
                          setWithdrawAmount(formatInputValue(Math.min(amt, wallet.availableBalance)))
                        }
                        className="px-2.5 py-1 rounded-[7px] border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-600 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        {formatInputValue(amt)} đ
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(formatInputValue(wallet.availableBalance))}
                      className="px-2.5 py-1 rounded-[7px] border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition-colors cursor-pointer ml-auto"
                    >
                      Rút toàn bộ
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-400 mt-1.5">
                    Tối thiểu: {formatVND(wallet.minWithdrawalLimit)}
                  </div>
                </div>

                {/* Bank Account Details Preview */}
                <div className="border-t border-slate-100 pt-3 space-y-1.5 text-slate-600">
                  <div className="font-semibold text-slate-800 mb-1">Thông tin ngân hàng nhận tiền:</div>
                  {hasBank ? (
                    <div className="bg-slate-50 p-3 rounded-[7px] border border-slate-200 space-y-1 font-mono text-xs">
                      <div><span className="text-slate-400 font-sans">Ngân hàng:</span> <strong className="text-slate-900 font-sans">{bankInfo.bankName}</strong></div>
                      <div><span className="text-slate-400 font-sans">Chủ tài khoản:</span> <strong className="text-slate-900 font-sans uppercase">{bankInfo.accountName}</strong></div>
                      <div><span className="text-slate-400 font-sans">Số tài khoản:</span> <strong className="text-blue-600">{bankInfo.accountNumber}</strong></div>
                    </div>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-[7px] text-xs">
                      ⚠️ Bạn chưa cấu hình tài khoản ngân hàng nhận tiền.
                      <Link
                        to="/teacher/wallet"
                        onClick={() => setIsWithdrawModalOpen(false)}
                        className="block mt-1 font-bold underline text-blue-700"
                      >
                        Bấm vào đây để thêm tài khoản ngân hàng ngay
                      </Link>
                    </div>
                  )}
                </div>

                {/* Modal Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsWithdrawModalOpen(false)}
                    className="flex-1 py-2.5 rounded-[7px] border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer text-xs transition-colors"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !hasBank || Number(withdrawAmount) <= 0}
                    className="flex-1 py-2.5 rounded-[7px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold cursor-pointer text-xs transition-colors"
                  >
                    {isSubmitting ? "Đang gửi..." : "Xác nhận yêu cầu"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ── PAYOUT DETAIL MODAL ── */}
      {selectedPayout &&
        createPortal(
          <div
            onClick={() => setSelectedPayout(null)}
            className="fixed inset-0 z-[9999] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] p-6 max-w-sm w-full space-y-4 border border-slate-200 shadow-2xl relative text-xs"
            >
              <div className="relative border-b border-slate-100 pb-3 flex items-center justify-center">
                <h3 className="font-bold text-sm text-slate-900 text-center">
                  Chi tiết yêu cầu rút tiền
                </h3>
                <button
                  onClick={() => setSelectedPayout(null)}
                  className="absolute right-0 top-0 text-slate-400 hover:text-slate-700 text-xs font-bold cursor-pointer p-1"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Mã yêu cầu:</span>
                  <strong className="font-mono text-slate-900">{selectedPayout.code}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Số tiền rút:</span>
                  <strong className="font-mono text-blue-600">{formatVND(selectedPayout.amount)}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Trạng thái:</span>
                  <div>
                    {selectedPayout.status === "approved" && <span className="text-emerald-600 font-bold">Đã duyệt & Chuyển khoản</span>}
                    {selectedPayout.status === "pending" && <span className="text-amber-600 font-bold">Đang chờ Admin duyệt</span>}
                    {selectedPayout.status === "rejected" && <span className="text-rose-600 font-bold">Từ chối</span>}
                  </div>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Ngân hàng nhận:</span>
                  <span className="font-medium text-slate-900">{selectedPayout.bankName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Số tài khoản:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedPayout.accountNumber}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Chủ tài khoản:</span>
                  <span className="font-semibold uppercase text-slate-900">{selectedPayout.accountName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Thời gian tạo:</span>
                  <span className="text-slate-700">
                    {new Date(selectedPayout.createdAt).toLocaleString("vi-VN")}
                  </span>
                </div>

                {selectedPayout.isAutoPayout && (
                  <div className="bg-purple-50 border border-purple-200 text-purple-800 p-2.5 rounded-[7px] mt-2">
                    <strong>Hình thức rút:</strong> 🤖 Quyết toán tự động định kỳ (6 tháng) do giảng viên quá 6 tháng chưa gửi yêu cầu rút tiền.
                  </div>
                )}
                {selectedPayout.rejectionReason && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 p-2.5 rounded-[7px] mt-2">
                    <strong>Lý do từ chối:</strong> {selectedPayout.rejectionReason}
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedPayout(null)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-[7px] text-xs font-semibold cursor-pointer transition-colors mt-2"
              >
                Đóng
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
