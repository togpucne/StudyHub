import express from 'express';
import {
  createMoMoPayment,
  momoIPN,
  getOrderStatus,
  confirmLocalSandboxPayment,
} from '../../controllers/payment/momo.controller.js';
import { verifyToken, optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// 1. Tạo thanh toán MoMo (Chỉ cho phép Student đã đăng nhập, tính giá tiền ở Backend)
router.post('/create', verifyToken, createMoMoPayment);

// 2. MoMo IPN Webhook (MoMo gửi kết quả thanh toán server-to-server về đây)
router.post('/ipn', momoIPN);

// 3. Kiểm tra trạng thái đơn hàng (Dành cho trang MoMoResultPage polling)
router.get('/status/:orderId', optionalProtect, getOrderStatus);

// 4. Xác nhận thanh toán Sandbox thử nghiệm local
router.post('/confirm-local', optionalProtect, confirmLocalSandboxPayment);

export default router;
