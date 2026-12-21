import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    discount_type: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' },
    discount_value: { type: Number, required: true },
    min_order_value: { type: Number, default: 0 },
    max_discount_amount: { type: Number, default: 0 },
    usage_limit: { type: Number, default: 100 },
    used_count: { type: Number, default: 0 },
    start_date: { type: Date, default: Date.now },
    end_date: { type: Date },
    status: { type: String, enum: ['active', 'inactive', 'expired'], default: 'active' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const Coupon = mongoose.model('Coupon', couponSchema);
export default Coupon;
