import mongoose from 'mongoose';
import Coupon from '../../models/coupon/coupon.model.js';
import Voucher from '../../models/coupon/voucher.model.js';

// ── PROMOTIONS (COUPONS) CRUD ──────────────────────────────────────────────

export const getCoupons = async (req, res) => {
  try {
    const { search = '', status = 'all' } = req.query;
    let query = {};
    if (search) {
      query.$or = [
        { code: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
      ];
    }
    if (status && status !== 'all') {
      query.status = status;
    }
    const coupons = await Coupon.find(query).sort({ created_at: -1 });
    res.json({ success: true, data: coupons });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createCoupon = async (req, res) => {
  try {
    const { code, title, description, discount_type, discount_value, min_order_value, max_discount_amount, usage_limit, end_date } = req.body;
    const existing = await Coupon.findOne({ code: code.toUpperCase().trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Mã khuyến mãi đã tồn tại' });
    }
    const coupon = await Coupon.create({
      code: code.toUpperCase().trim(),
      title,
      description,
      discount_type: discount_type || 'percentage',
      discount_value: Number(discount_value),
      min_order_value: Number(min_order_value) || 0,
      max_discount_amount: Number(max_discount_amount) || 0,
      usage_limit: Number(usage_limit) || 100,
      end_date: end_date ? new Date(end_date) : undefined,
    });
    res.status(201).json({ success: true, data: coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await Coupon.findByIdAndUpdate(id, req.body, { new: true });
    if (!coupon) return res.status(404).json({ success: false, message: 'Không tìm thấy mã khuyến mãi' });
    res.json({ success: true, data: coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    await Coupon.findByIdAndDelete(id);
    res.json({ success: true, message: 'Đã xóa mã khuyến mãi' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── REWARD VOUCHERS CRUD ───────────────────────────────────────────────────

export const getVouchers = async (req, res) => {
  try {
    const vouchers = await Voucher.find({}).sort({ created_at: -1 });
    res.json({ success: true, data: vouchers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createVoucher = async (req, res) => {
  try {
    const { name, coin, discount_type, discount_value, icon_mode, icon, bg, limit_type, limit_value, valid_days, min_order_value, max_discount_amount, image_url } = req.body;
    const discount_display = discount_type === 'percent' ? `${discount_value}%` : `${Number(discount_value).toLocaleString('vi-VN')}đ`;
    const voucher = await Voucher.create({
      name: name || 'Khuyến mãi mới',
      coin: Number(coin) || 100,
      discount_type: discount_type || 'percent',
      discount_value: Number(discount_value) || 10,
      discount_display,
      icon_mode: icon_mode || 'icon',
      icon: icon || 'percent',
      bg: bg || 'bg-blue-500',
      image_url: image_url || '',
      limit_type: limit_type || 'unlimited',
      limit_value: Number(limit_value) || 0,
      min_order_value: Number(min_order_value) || 0,
      max_discount_amount: Number(max_discount_amount) || 0,
      valid_days: Number(valid_days) || 30,
      status: 'active',
    });
    res.status(201).json({ success: true, data: voucher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateVoucher = async (req, res) => {
  try {
    const { id } = req.params;
    let voucher;
    if (mongoose.Types.ObjectId.isValid(id)) {
      voucher = await Voucher.findByIdAndUpdate(id, req.body, { new: true });
    } else {
      voucher = await Voucher.findOneAndUpdate({ _id: id }, req.body, { new: true });
    }
    res.json({ success: true, data: voucher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteVoucher = async (req, res) => {
  try {
    const { id } = req.params;
    if (mongoose.Types.ObjectId.isValid(id)) {
      await Voucher.findByIdAndDelete(id);
    }
    await Voucher.deleteOne({ _id: id });
    res.json({ success: true, message: 'Đã xóa voucher' });
  } catch (error) {
    res.json({ success: true, message: 'Đã xóa voucher' });
  }
};
