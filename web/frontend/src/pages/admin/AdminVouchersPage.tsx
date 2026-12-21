import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Trash2,
  GraduationCap,
  Percent,
  Gift,
  Ticket,
  Truck,
  Sparkles,
  Coins,
  ChevronDown,
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  X,
} from "lucide-react";
import { promotionService, VoucherItem } from "@/services/promotion.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";

const ICON_PRESETS = [
  { key: "percent", icon: Percent, label: "Giảm %", bg: "bg-blue-500" },
  { key: "gift", icon: Gift, label: "Quà tặng", bg: "bg-rose-500" },
  { key: "ticket", icon: Ticket, label: "Voucher", bg: "bg-amber-500" },
  { key: "truck", icon: Truck, label: "Miễn phí ship", bg: "bg-emerald-500" },
  { key: "grad", icon: GraduationCap, label: "Khóa học", bg: "bg-indigo-500" },
  { key: "sparkle", icon: Sparkles, label: "Đặc biệt", bg: "bg-fuchsia-500" },
];

const statusMap: Record<string, { label: string; cls: string }> = {
  active: { label: "Đang mở", cls: "bg-emerald-50 text-emerald-600 border-emerald-200 font-bold" },
  paused: { label: "Tạm dừng", cls: "bg-slate-100 text-slate-500 border-slate-200 font-bold" },
  out_of_stock: { label: "Hết lượt đổi", cls: "bg-rose-50 text-rose-500 border-rose-200 font-bold" },
};

function StatCard({ label, value, sub, icon: Icon, tint }: any) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 flex-1 min-w-[200px] shadow-2xs">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <div className={`w-8 h-8 rounded-[7px] flex items-center justify-center ${tint}`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="text-xl font-extrabold text-slate-900">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5 font-medium">{sub}</p>}
    </div>
  );
}

function IconBox({ mode, image, iconKey, size = 18, className = "" }: any) {
  if (mode === "image" && image) {
    return <img src={image} alt="" className={`w-full h-full object-cover rounded-[7px] ${className}`} />;
  }
  const preset = ICON_PRESETS.find((p) => p.key === iconKey) || ICON_PRESETS[0];
  const Icon = preset.icon;
  return (
    <div className={`w-full h-full rounded-[7px] flex items-center justify-center ${preset.bg} ${className}`}>
      <Icon size={size} className="text-white" strokeWidth={2} />
    </div>
  );
}

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Modal Create / Edit State
  const [showModal, setShowModal] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<VoucherItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VoucherItem | null>(null);

  // Form State
  const [imageMode, setImageMode] = useState<"icon" | "image">("icon");
  const [iconKey, setIconKey] = useState("percent");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "amount">("percent");
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [coinCost, setCoinCost] = useState<number>(200);
  const [validDays, setValidDays] = useState<number>(30);
  const [minOrderValue, setMinOrderValue] = useState<number>(0);
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<number>(0);
  const [hasConditions, setHasConditions] = useState<boolean>(false);
  const [limitType, setLimitType] = useState<"unlimited" | "limited">("unlimited");
  const [limitValue, setLimitValue] = useState<number>(100);
  const [submitting, setSubmitting] = useState(false);

  const fetchVouchers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await promotionService.getVouchers();
      setVouchers(data);
    } catch (err) {
      console.error("Error fetching vouchers:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVouchers();
  }, [fetchVouchers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const filteredVouchers = vouchers.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filteredVouchers.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedVouchers = filteredVouchers.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const resetForm = () => {
    setEditingVoucher(null);
    setImageMode("icon");
    setIconKey("percent");
    setImagePreview(null);
    setName("");
    setDiscountType("percent");
    setDiscountValue(10);
    setCoinCost(200);
    setValidDays(30);
    setMinOrderValue(0);
    setMaxDiscountAmount(0);
    setHasConditions(false);
    setLimitType("unlimited");
    setLimitValue(100);
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const handleOpenEdit = (v: VoucherItem) => {
    setEditingVoucher(v);
    setImageMode(v.icon_mode || (v.image_url ? "image" : "icon"));
    setIconKey(v.icon || "percent");
    setImagePreview(v.image_url || null);
    setName(v.name);
    setDiscountType(v.discount_type);
    setDiscountValue(v.discount_value);
    setCoinCost(v.coin);
    setValidDays(v.valid_days || 30);
    const minVal = v.min_order_value || 0;
    const maxVal = v.max_discount_amount || 0;
    setMinOrderValue(minVal);
    setMaxDiscountAmount(maxVal);
    setHasConditions(minVal > 0 || maxVal > 0);
    setLimitType(v.limit_type || "unlimited");
    setLimitValue(v.limit_value || 100);
    setShowModal(true);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageMode("image");
      setImagePreview(URL.createObjectURL(file));
      setSubmitting(true);
      try {
        const url = await cloudinaryService.uploadImage(file);
        setImagePreview(url);
      } catch (err: any) {
        alert(err.message || "Tải ảnh lên thất bại");
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Check required fields
    const trimmedName = name.trim();
    if (!trimmedName) {
      alert("Vui lòng nhập tên voucher!");
      return;
    }

    // Check duplicate voucher name
    const isDuplicate = vouchers.some(
      (v) => v.name.trim().toLowerCase() === trimmedName.toLowerCase() && v._id !== editingVoucher?._id
    );
    if (isDuplicate) {
      alert("Tên voucher đã tồn tại, vui lòng chọn tên khác!");
      return;
    }

    if (!discountValue || Number(discountValue) <= 0) {
      alert("Vui lòng nhập giá trị giảm giá hợp lệ (> 0)!");
      return;
    }

    if (discountType === "percent" && Number(discountValue) > 100) {
      alert("Giá trị giảm theo phần trăm không được vượt quá 100%!");
      return;
    }

    if (!coinCost || Number(coinCost) <= 0) {
      alert("Vui lòng nhập số coin cần đổi hợp lệ (> 0)!");
      return;
    }

    if (!validDays || Number(validDays) <= 0) {
      alert("Vui lòng nhập số ngày hiệu lực hợp lệ (> 0)!");
      return;
    }

    if (limitType === "limited" && (!limitValue || Number(limitValue) <= 0)) {
      alert("Vui lòng nhập số lượt giới hạn hợp lệ (> 0)!");
      return;
    }

    setSubmitting(true);
    try {
      const parseAmount = (val: any) => {
        const num = Number(val) || 0;
        if (num > 0 && num < 1000) return num * 1000;
        return num;
      };

      const preset = ICON_PRESETS.find((p) => p.key === iconKey) || ICON_PRESETS[0];
      const payload: Partial<VoucherItem> = {
        name: trimmedName,
        coin: Number(coinCost),
        discount_type: discountType,
        discount_value: discountType === "amount" ? parseAmount(discountValue) : Number(discountValue),
        icon_mode: imageMode,
        icon: iconKey,
        bg: preset.bg,
        image_url: imageMode === "image" && imagePreview ? imagePreview : "",
        valid_days: Number(validDays),
        min_order_value: hasConditions ? parseAmount(minOrderValue) : 0,
        max_discount_amount: hasConditions ? parseAmount(maxDiscountAmount) : 0,
        limit_type: limitType,
        limit_value: limitType === "limited" ? Number(limitValue) : 0,
      };

      if (editingVoucher) {
        await promotionService.updateVoucher(editingVoucher._id, payload);
      } else {
        await promotionService.createVoucher(payload);
      }
      setShowModal(false);
      resetForm();
      fetchVouchers();
    } catch (err: any) {
      alert(err.message || "Đã xảy ra lỗi");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (v: VoucherItem) => {
    try {
      const nextStatus = v.status === "active" ? "paused" : "active";
      await promotionService.updateVoucher(v._id, { status: nextStatus });
      fetchVouchers();
    } catch (err: any) {
      alert(err.message || "Không thể đổi trạng thái");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;
    setDeleteTarget(null);
    setVouchers((prev) => prev.filter((v) => v._id !== targetId));
    try {
      await promotionService.deleteVoucher(targetId);
    } catch (err: any) {
      console.warn("Delete voucher API error:", err);
    }
  };

  const activeCount = vouchers.filter((v) => v.status === "active").length;
  const totalRedeemed = vouchers.reduce((a, v) => a + (v.redeemed || 0), 0);
  const totalCoinsSpent = vouchers.reduce((a, v) => a + (v.redeemed || 0) * v.coin, 0);

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── 1. Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Khuyến mãi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Quản lý kho voucher mà học viên có thể đổi bằng Coin tích lũy từ việc mua khóa học.
          </p>
        </div>

        <div className="flex items-center gap-3">
          
          <button
            onClick={handleOpenCreate}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" /> Tạo voucher
          </button>
        </div>
      </div>

      {/* ── 2. Stat Cards ── */}
      <div className="flex flex-wrap gap-4">
        <StatCard
          label="Voucher đang mở"
          value={activeCount}
          icon={Ticket}
          tint="bg-blue-50 text-[#0056D2]"
        />
        <StatCard
          label="Tổng lượt đã đổi"
          value={totalRedeemed.toLocaleString("vi-VN")}
          icon={Coins}
          tint="bg-amber-50 text-amber-500"
        />
        <StatCard
          label="Coin đã tiêu (toàn hệ thống)"
          value={totalCoinsSpent.toLocaleString("vi-VN")}
          sub="Coin quy đổi từ học viên"
          icon={Sparkles}
          tint="bg-fuchsia-50 text-fuchsia-500"
        />
      </div>

      {/* ── 3. Main Data Card ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm voucher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider whitespace-nowrap">
                <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                <th className="py-3.5 px-4 font-extrabold">VOUCHER</th>
                <th className="py-3.5 px-4 font-extrabold">GIÁ (COIN)</th>
                <th className="py-3.5 px-4 font-extrabold">GIẢM GIÁ</th>
                <th className="py-3.5 px-4 font-extrabold">GIỚI HẠN</th>
                <th className="py-3.5 px-4 font-extrabold">ĐÃ ĐỔI</th>
                <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
                <th className="py-3.5 px-4 font-extrabold text-center w-36">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 font-medium">
              {paginatedVouchers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center">
                    <p className="text-sm font-bold text-slate-800">Không tìm thấy voucher nào</p>
                    <p className="text-xs text-slate-500 mt-1">Hãy bấm "Tạo voucher" để bắt đầu thêm mới.</p>
                  </td>
                </tr>
              ) : (
                paginatedVouchers.map((v, idx) => {
                  const st = statusMap[v.status] || statusMap.active;

                  return (
                    <tr key={v._id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">
                      <td className="py-3.5 px-4 text-center font-bold text-slate-400 whitespace-nowrap">
                        {startIndex + idx + 1}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 shrink-0">
                            <IconBox mode={v.icon_mode} image={v.image_url} iconKey={v.icon} size={16} />
                          </div>
                          <p className="text-xs font-extrabold text-slate-900">{v.name}</p>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="flex items-center gap-1 text-xs font-extrabold text-amber-600">
                          <Coins size={13} /> {v.coin}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-xs font-bold text-slate-800 whitespace-nowrap">
                        {v.discount_display || `${v.discount_value}%`}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {v.limit_type === "limited" && v.limit_value ? `${v.limit_value} lượt` : "Không giới hạn"}
                      </td>

                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {(v.redeemed || 0).toLocaleString("vi-VN")}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(v)}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-[7px] text-[11px] font-bold border transition cursor-pointer ${st.cls}`}
                        >
                          {st.label}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(v)}
                            className="bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] px-3 py-1 transition cursor-pointer"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(v)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] px-3 py-1 transition cursor-pointer"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Table Footer & Pagination (Format chuẩn 100% giống Teacher) ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-500 font-medium">
            Hiển thị{" "}
            <span className="font-bold text-slate-800">
              {filteredVouchers.length > 0 ? startIndex + 1 : 0} - {Math.min(startIndex + ITEMS_PER_PAGE, filteredVouchers.length)}
            </span>{" "}
            / <span className="font-bold text-slate-800">{filteredVouchers.length}</span> voucher
          </p>
          {filteredVouchers.length > 0 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                title="Trang đầu"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronsLeft className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                title="Trang trước"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              {(() => {
                let pageNumbers: (number | string)[] = [];
                if (totalPages <= 5) {
                  pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);
                } else if (currentPage <= 3) {
                  pageNumbers = [1, 2, 3, 4, "...", totalPages];
                } else if (currentPage >= totalPages - 2) {
                  pageNumbers = [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
                } else {
                  pageNumbers = [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
                }

                return pageNumbers.map((item, idx) => {
                  if (item === "...") {
                    return (
                      <span key={`dots-v-${idx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
                        ...
                      </span>
                    );
                  }
                  const pageNum = item as number;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`h-7 min-w-[28px] px-2 flex items-center justify-center text-xs font-semibold rounded-[7px] border transition cursor-pointer ${currentPage === pageNum
                        ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs font-bold"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                    >
                      {pageNum}
                    </button>
                  );
                });
              })()}

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                title="Trang sau"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                title="Trang cuối"
                className="h-7 w-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronsRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal Create / Edit Voucher (Phủ toàn màn hình kể cả Navbar) ── */}
      {showModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setShowModal(false)}
          >
            <div
              className="bg-white rounded-[7px] w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 cursor-default overflow-hidden animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50 shrink-0">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingVoucher ? "Cập nhật Voucher" : "Tạo Voucher mới"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    Cấu hình thông tin mã ưu đãi & điều kiện quy đổi
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 w-8 rounded-[7px] flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* Image / Icon Picker */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-2 block">
                    Hình ảnh voucher <span className="text-slate-400 font-normal">(không bắt buộc)</span>
                  </label>
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 shrink-0">
                      <IconBox mode={imageMode} image={imagePreview} iconKey={iconKey} size={20} />
                    </div>
                    <div className="flex-1">
                      <div className="flex gap-2 mb-2">
                        <button
                          type="button"
                          onClick={() => setImageMode("icon")}
                          className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold border transition cursor-pointer ${
                            imageMode === "icon"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "border-slate-300 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          Icon có sẵn
                        </button>
                        <label
                          onClick={() => setImageMode("image")}
                          className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold border cursor-pointer flex items-center gap-1.5 transition ${
                            imageMode === "image"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "border-slate-300 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <ImagePlus size={13} /> Tải ảnh lên
                          <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
                        </label>
                      </div>
                      {imageMode === "icon" && (
                        <div className="flex gap-2 flex-wrap">
                          {ICON_PRESETS.map((p) => (
                            <button
                              key={p.key}
                              type="button"
                              onClick={() => setIconKey(p.key)}
                              title={p.label}
                              className={`w-7 h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                                p.bg
                              } ${
                                iconKey === p.key
                                  ? "ring-2 ring-offset-2 ring-slate-900 scale-105"
                                  : "opacity-70 hover:opacity-100"
                              }`}
                            >
                              <p.icon size={13} className="text-white" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Name */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">
                    Tên voucher <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Giảm 15% khóa học bất kỳ"
                    className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                  />
                </div>

                {/* Discount Type & Value */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Loại giảm giá <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as any)}
                        className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 appearance-none bg-white focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none cursor-pointer"
                      >
                        <option value="percent">Giảm theo %</option>
                        <option value="amount">Giảm số tiền cố định (VNĐ)</option>
                      </select>
                      <ChevronDown
                        size={14}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Giá trị {discountType === "percent" ? "(%)" : "(VNĐ)"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      Số coin <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={coinCost}
                      onChange={(e) => setCoinCost(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      Hiệu lực <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min={1}
                        value={validDays}
                        onChange={(e) => setValidDays(Number(e.target.value))}
                        className="w-full border border-slate-300 rounded-[7px] pl-3 pr-12 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">
                        ngày
                      </span>
                    </div>
                  </div>
                </div>

                {/* Limit */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    Giới hạn số lượt đổi
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={limitType}
                      onChange={(e) => setLimitType(e.target.value as any)}
                      className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none cursor-pointer"
                    >
                      <option value="unlimited">Không giới hạn</option>
                      <option value="limited">Giới hạn số lượt</option>
                    </select>
                    {limitType === "limited" && (
                      <input
                        type="number"
                        min={1}
                        value={limitValue}
                        onChange={(e) => setLimitValue(Number(e.target.value))}
                        placeholder="Nhập số lượt..."
                        className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                      />
                    )}
                  </div>
                </div>

                {/* Điều kiện áp dụng Toggle & Inputs */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hasConditions}
                      onChange={(e) => {
                        setHasConditions(e.target.checked);
                        if (!e.target.checked) {
                          setMinOrderValue(0);
                          setMaxDiscountAmount(0);
                        }
                      }}
                      className="w-4 h-4 rounded text-[#0056D2] focus:ring-[#0056D2] border-slate-300 cursor-pointer"
                    />
                    <span>Điều kiện áp dụng</span>
                  </label>

                  {hasConditions && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">
                          Đơn tối thiểu (VNĐ)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={minOrderValue}
                          onChange={(e) => setMinOrderValue(Number(e.target.value))}
                          placeholder="VD: 500000"
                          className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">
                          Giảm tối đa (VNĐ)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={maxDiscountAmount}
                          onChange={(e) => setMaxDiscountAmount(Number(e.target.value))}
                          placeholder="VD: 100000"
                          className="w-full border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2]/15 focus:border-[#0056D2] outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Submit Buttons Footer */}
                <div className="px-6 py-3.5 border-t border-slate-100 flex justify-end gap-2.5 bg-slate-50/80 shrink-0 -mx-6 -mb-6 mt-4">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="h-9 px-4 rounded-[7px] text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 px-5 rounded-[7px] text-xs font-bold text-white bg-[#0056D2] hover:bg-[#0046b0] transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    <Plus size={14} /> {submitting ? "Đang lưu..." : editingVoucher ? "Cập nhật" : "Thêm vào kho"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ── Modal Delete (Phủ toàn màn hình kể cả Navbar) ── */}
      {deleteTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setDeleteTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-[7px] bg-white p-5 shadow-2xl space-y-4 cursor-default border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 text-red-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-[7px] bg-red-100 border border-red-200">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-base font-extrabold text-slate-900">Xác nhận xóa voucher</h2>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Bạn có chắc chắn muốn xóa voucher <strong className="text-slate-900">"{deleteTarget.name}"</strong>? Thao tác này không thể hoàn tác.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="rounded-[7px] bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer"
                >
                  Xóa voucher
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
