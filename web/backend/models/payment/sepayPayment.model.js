import mongoose from 'mongoose';

/**
 * SepayPayment – Bản ghi thanh toán QR chuyển khoản qua SePay
 *
 * Flow:
 *   pending  → (webhook paid) → paid
 *   pending  → (10 phút hết hạn) → expired
 */
const sepayPaymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    courseIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
      },
    ],
    // Số tiền cần thanh toán (tính từ backend, không tin frontend)
    amount: {
      type: Number,
      required: true,
    },
    originalAmount: {
      type: Number,
      required: true,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    // Nội dung chuyển khoản khớp đúng với QR hiển thị: "STUDYHUB <courseId>"
    mainCode: {
      type: String,
      required: true,
      index: true,
    },
    // pending | paid | expired
    status: {
      type: String,
      enum: ['pending', 'paid', 'expired'],
      default: 'pending',
    },
    // Thời điểm hết hạn mã QR (10 phút từ lúc tạo)
    expiresAt: {
      type: Date,
      required: true,
    },
    // Thông tin giao dịch từ SePay webhook
    sepayTransactionId: {
      type: String,
      default: null,
    },
    sepayGateway: {
      type: String,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    // Mã coupon được áp dụng (nếu có)
    couponCode: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// TTL index: MongoDB tự xóa document sau khi expiresAt (cleanup optional)
// sepayPaymentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const SepayPayment =
  mongoose.models.SepayPayment ||
  mongoose.model('SepayPayment', sepayPaymentSchema);

export default SepayPayment;
