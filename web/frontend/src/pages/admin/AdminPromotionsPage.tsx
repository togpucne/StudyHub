import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Trash2,
  Tag,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
} from "lucide-react";
import { promotionService, CouponItem } from "@/services/promotion.service";

export default function AdminPromotionsPage() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CouponItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form State
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minOrderValue, setMinOrderValue] = useState<number>(0);
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<number>(0);
  const [usageLimit, setUsageLimit] = useState<number>(100);
  const [endDate, setEndDate] = useState("");

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const data = await promotionService.getCoupons(search, statusFilter);
      setCoupons(data);
    } catch (err) {
      console.error("Error fetching coupons:", err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const filteredCoupons = coupons.filter((c) => {
    const matchSearch =
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalPages = Math.ceil(filteredCoupons.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCoupons = filteredCoupons.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const resetForm = () => {
    setEditingCoupon(null);
    setCode("");
    setTitle("");
    setDescription("");
    setDiscountType("percentage");
    setDiscountValue(10);
    setMinOrderValue(0);
    setMaxDiscountAmount(0);
    setUsageLimit(100);
    setEndDate("");
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const handleOpenEdit = (c: CouponItem) => {
    setEditingCoupon(c);
    setCode(c.code);
    setTitle(c.title);
    setDescription(c.description || "");
    setDiscountType(c.discount_type);
    setDiscountValue(c.discount_value);
    setMinOrderValue(c.min_order_value || 0);
    setMaxDiscountAmount(c.max_discount_amount || 0);
    setUsageLimit(c.usage_limit || 100);
    setEndDate(c.end_date ? new Date(c.end_date).toISOString().split("T")[0] : "");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_order_value: Number(minOrderValue),
        max_discount_amount: Number(maxDiscountAmount),
        usage_limit: Number(usageLimit),
        end_date: endDate ? new Date(endDate).toISOString() : undefined,
      };

      if (editingCoupon) {
        await promotionService.updateCoupon(editingCoupon._id, payload);
      } else {
        await promotionService.createCoupon(payload);
      }
      setShowModal(false);
      resetForm();
      fetchCoupons();
    } catch (err: any) {
      alert(err.message || "Đã xảy ra lỗi");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (c: CouponItem) => {
    try {
      const nextStatus = c.status === "active" ? "inactive" : "active";
      await promotionService.updateCoupon(c._id, { status: nextStatus });
      fetchCoupons();
    } catch (err: any) {
      alert(err.message || "Không thể cập nhật trạng thái");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await promotionService.deleteCoupon(deleteTarget._id);
      setDeleteTarget(null);
      fetchCoupons();
    } catch (err: any) {
      alert(err.message || "Xóa thất bại");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── 1. Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Quản lý Mã Khuyến Mãi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Tạo và quản lý các mã giảm giá áp dụng trực tiếp khi mua khóa học trong StudyHub.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchCoupons}
            disabled={loading}
            title="Làm mới dữ liệu"
            className="p-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold shadow-2xs transition-all cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={handleOpenCreate}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" /> Tạo Mã Khuyến Mãi
          </button>
        </div>
      </div>

      {/* ── 2. Main Content Card ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm mã khuyến mãi, tiêu đề..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-[7px] px-3 py-2 text-xs text-slate-700 font-medium focus:ring-2 focus:ring-[#0056D2] focus:outline-none cursor-pointer"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Đã tắt</option>
              <option value="expired">Hết hạn</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider whitespace-nowrap">
                <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                <th className="py-3.5 px-4 font-extrabold">MÃ COUPON</th>
                <th className="py-3.5 px-4 font-extrabold">TIÊU ĐỀ & MÔ TẢ</th>
                <th className="py-3.5 px-4 font-extrabold text-center">MỨC GIẢM</th>
                <th className="py-3.5 px-4 font-extrabold text-center">LƯỢT DÙNG</th>
                <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
                <th className="py-3.5 px-4 font-extrabold text-center w-36">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 font-medium">
              {paginatedCoupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-bold text-slate-800">Không tìm thấy mã khuyến mãi nào</p>
                    <p className="text-xs text-slate-500 mt-1">Hãy bấm "Tạo Mã Khuyến Mãi" để tạo ưu đãi mới.</p>
                  </td>
                </tr>
              ) : (
                paginatedCoupons.map((c, idx) => (
                  <tr key={c._id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100">
                    <td className="py-3.5 px-4 text-center font-bold text-slate-400 whitespace-nowrap">
                      {startIndex + idx + 1}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-100 font-mono font-extrabold text-xs">
                        <Tag className="h-3.5 w-3.5" />
                        {c.code}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-extrabold text-slate-900 text-sm">{c.title}</div>
                      {c.description && (
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{c.description}</div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap font-bold text-slate-900">
                      {c.discount_type === "percentage" ? (
                        <span className="text-blue-600 font-extrabold">{c.discount_value}%</span>
                      ) : (
                        <span className="text-emerald-600 font-extrabold">
                          {c.discount_value.toLocaleString("vi-VN")}đ
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap text-slate-700">
                      <span className="font-bold text-slate-900">{c.used_count}</span> / {c.usage_limit} lượt
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c)}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-[7px] text-[11px] font-bold cursor-pointer transition ${c.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          : c.status === "expired"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                          }`}
                      >
                        {c.status === "active" ? "Hoạt động" : c.status === "expired" ? "Hết hạn" : "Đã tắt"}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(c)}
                          className="bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 text-xs font-bold rounded-[7px] px-3 py-1 transition cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-[7px] px-3 py-1 transition cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Table Footer & Pagination (Format chuẩn 100% giống Teacher) ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-500 font-medium">
            Hiển thị{" "}
            <span className="font-bold text-slate-800">
              {filteredCoupons.length > 0 ? startIndex + 1 : 0} - {Math.min(startIndex + ITEMS_PER_PAGE, filteredCoupons.length)}
            </span>{" "}
            / <span className="font-bold text-slate-800">{filteredCoupons.length}</span> khuyến mãi
          </p>
          {filteredCoupons.length > 0 && (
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
                      <span key={`dots-c-${idx}`} className="px-1 text-slate-400 text-xs font-bold select-none">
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

      {/* ── Modal Create / Edit (Phủ toàn màn hình kể cả Navbar) ── */}
      {showModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setShowModal(false)}
          >
            <div
              className="w-full max-w-md rounded-[7px] bg-white p-6 shadow-2xl space-y-4 cursor-default border border-slate-200 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  {editingCoupon ? "Chỉnh sửa mã khuyến mãi" : "Tạo mã khuyến mãi mới"}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-[7px] p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mã khuyến mãi (Code) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: STUDYHUB30"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-mono font-bold text-[#0056D2] focus:ring-2 focus:ring-[#0056D2] focus:outline-none uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tiêu đề khuyến mãi *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Giảm 30% mừng tựu trường"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả</label>
                  <textarea
                    rows={2}
                    placeholder="Mô tả chi tiết áp dụng cho khóa học..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Loại giảm giá *</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as any)}
                      className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    >
                      <option value="percentage">Giảm theo %</option>
                      <option value="fixed">Giảm số tiền cố định (VNĐ)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Giá trị {discountType === "percentage" ? "(%)" : "(VNĐ)"} *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tổng lượt sử dụng</label>
                    <input
                      type="number"
                      min={1}
                      value={usageLimit}
                      onChange={(e) => setUsageLimit(Number(e.target.value))}
                      className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ngày hết hạn</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] px-4 py-2 text-xs font-bold text-white transition cursor-pointer disabled:opacity-50"
                  >
                    {saving ? "Đang lưu..." : editingCoupon ? "Cập nhật" : "Tạo mã"}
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
                <h2 className="text-base font-extrabold text-slate-900">Xác nhận xóa mã khuyến mãi</h2>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Bạn có chắc chắn muốn xóa mã khuyến mãi <strong className="text-slate-900">"{deleteTarget.code}"</strong>? Thao tác này không thể hoàn tác.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  className="rounded-[7px] bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? "Đang xóa..." : "Xóa mã"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
