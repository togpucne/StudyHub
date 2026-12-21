import express from 'express';
import {
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getVouchers,
  createVoucher,
  updateVoucher,
  deleteVoucher,
} from '../controllers/promotion/promotion.controller.js';

const router = express.Router();

// Coupons / Promotions
router.get('/coupons', getCoupons);
router.post('/coupons', createCoupon);
router.put('/coupons/:id', updateCoupon);
router.patch('/coupons/:id', updateCoupon);
router.delete('/coupons/:id', deleteCoupon);

// Reward Vouchers
router.get('/vouchers', getVouchers);
router.post('/vouchers', createVoucher);
router.put('/vouchers/:id', updateVoucher);
router.patch('/vouchers/:id', updateVoucher);
router.delete('/vouchers/:id', deleteVoucher);

export default router;
