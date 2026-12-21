import express from 'express';
import {
  createSepayPayment,
  getSepayStatus,
  sepayWebhook,
} from '../../controllers/payment/sepay.controller.js';
import { verifyToken } from '../../middleware/auth.middleware.js';

const router = express.Router();

// 1. Tạo payment pending khi user mở trang checkout QR
router.post('/create', verifyToken, createSepayPayment);

// 2. Polling endpoint – frontend gọi mỗi 3 giây để kiểm tra status
router.get('/status/:paymentId', verifyToken, getSepayStatus);

// 3. SePay Webhook – public (SePay gọi server-to-server, không có user token)
//    Xác thực bằng SEPAY_WEBHOOK_SECRET trong header Authorization: Apikey <secret>
router.post('/webhook', sepayWebhook);

export default router;
