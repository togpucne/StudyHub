import mongoose from 'mongoose';

const voucherSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    coin: { type: Number, required: true, default: 100 },
    discount_type: { type: String, enum: ['percent', 'amount'], default: 'percent' },
    discount_value: { type: Number, required: true, default: 10 },
    discount_display: { type: String, default: '10%' },
    icon_mode: { type: String, enum: ['icon', 'image'], default: 'icon' },
    icon: { type: String, default: 'percent' },
    bg: { type: String, default: 'bg-blue-500' },
    image_url: { type: String, default: '' },
    limit_type: { type: String, default: 'unlimited' }, // 'unlimited' or 'limited'
    limit_value: { type: Number, default: 0 },
    redeemed: { type: Number, default: 0 },
    min_order_value: { type: Number, default: 0 }, // Giá trị đơn hàng tối thiểu (VNĐ)
    max_discount_amount: { type: Number, default: 0 }, // Giảm tối đa (VNĐ)
    valid_days: { type: Number, default: 30 },
    status: { type: String, enum: ['active', 'paused', 'out_of_stock'], default: 'active' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const Voucher = mongoose.model('Voucher', voucherSchema);
export default Voucher;
