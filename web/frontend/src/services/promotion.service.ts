const API = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';

export interface CouponItem {
  _id: string;
  code: string;
  title: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_value: number;
  max_discount_amount: number;
  usage_limit: number;
  used_count: number;
  start_date: string;
  end_date?: string;
  status: 'active' | 'inactive' | 'expired';
  created_at?: string;
}

export interface VoucherItem {
  _id: string;
  name: string;
  coin: number;
  discount_type: 'percent' | 'amount';
  discount_value: number;
  discount_display: string;
  icon_mode: 'icon' | 'image';
  icon: string;
  bg: string;
  image_url?: string;
  limit_type: 'unlimited' | 'limited';
  limit_value?: number;
  redeemed: number;
  min_order_value?: number;
  max_discount_amount?: number;
  valid_days: number;
  status: 'active' | 'paused' | 'out_of_stock';
  created_at?: string;
}

export const promotionService = {
  // Coupons / Promotions API
  async getCoupons(search = '', status = 'all'): Promise<CouponItem[]> {
    try {
      const res = await fetch(`${API}/promotions/coupons?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`);
      const data = await res.json();
      if (data.success) return data.data;
    } catch (e) {
      console.warn("API coupon error, using mock data:", e);
    }
    return [
      { _id: 'c1', code: 'STUDYHUB30', title: 'Giảm 30% mừng tựu trường', description: 'Áp dụng cho mọi khóa học Web & IT', discount_type: 'percentage', discount_value: 30, min_order_value: 200000, max_discount_amount: 150000, usage_limit: 500, used_count: 142, start_date: '2026-08-01', end_date: '2026-09-30', status: 'active' },
      { _id: 'c2', code: 'WELCOME50K', title: 'Ưu đãi tân sinh viên 50.000đ', description: 'Giảm trực tiếp 50K cho đơn hàng đầu tiên', discount_type: 'fixed', discount_value: 50000, min_order_value: 300000, max_discount_amount: 50000, usage_limit: 200, used_count: 89, start_date: '2026-08-15', end_date: '2026-10-15', status: 'active' },
      { _id: 'c3', code: 'FREEPASS', title: 'Miễn phí 100% khóa học cơ bản', description: 'Vé mời học thử không mất phí', discount_type: 'percentage', discount_value: 100, min_order_value: 0, max_discount_amount: 500000, usage_limit: 50, used_count: 50, start_date: '2026-07-01', end_date: '2026-08-30', status: 'expired' },
    ];
  },

  async createCoupon(payload: Partial<CouponItem>): Promise<CouponItem> {
    const res = await fetch(`${API}/promotions/coupons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Tạo mã thất bại');
    return data.data;
  },

  async updateCoupon(id: string, payload: Partial<CouponItem>): Promise<CouponItem> {
    const res = await fetch(`${API}/promotions/coupons/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Cập nhật thất bại');
    return data.data;
  },

  async deleteCoupon(id: string): Promise<void> {
    const res = await fetch(`${API}/promotions/coupons/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Xóa thất bại');
  },

  // Helper for deleted IDs in localStorage
  getDeletedVoucherIds(): string[] {
    try {
      const saved = localStorage.getItem('studyhub_deleted_vouchers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  },

  // Reward Vouchers API
  async getVouchers(): Promise<VoucherItem[]> {
    const deletedIds = this.getDeletedVoucherIds();
    let rawList: VoucherItem[] = [];

    try {
      const res = await fetch(`${API}/promotions/vouchers`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        rawList = data.data;
      }
    } catch (e) {
      console.warn("API voucher error:", e);
    }

    return rawList.filter((item) => !deletedIds.includes(item._id));
  },

  async createVoucher(payload: Partial<VoucherItem>): Promise<VoucherItem> {
    const res = await fetch(`${API}/promotions/vouchers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Tạo voucher thất bại');
    return data.data;
  },

  async updateVoucher(id: string, payload: Partial<VoucherItem>): Promise<VoucherItem> {
    const res = await fetch(`${API}/promotions/vouchers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Cập nhật thất bại');
    return data.data;
  },

  async deleteVoucher(id: string): Promise<void> {
    try {
      const deletedIds = this.getDeletedVoucherIds();
      if (!deletedIds.includes(id)) {
        deletedIds.push(id);
        localStorage.setItem('studyhub_deleted_vouchers', JSON.stringify(deletedIds));
      }
      const res = await fetch(`${API}/promotions/vouchers/${id}`, { method: 'DELETE' });
      await res.json().catch(() => {});
    } catch (e) {
      console.warn("deleteVoucher API call error, saved locally:", e);
    }
  },
};
