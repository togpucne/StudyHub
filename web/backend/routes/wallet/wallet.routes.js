import express from 'express';
import {
  getSystemReceivingBank,
  updateSystemReceivingBank,
  getTeacherBankAccount,
  updateTeacherBankAccount,
  getStudentTransactions,
  createStudentTransaction,
  getTeacherWithdrawals,
  createTeacherWithdrawal,
  updateTeacherWithdrawalStatus,
  getTeachersList,
} from '../../controllers/wallet/wallet.controller.js';
import { optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// GET / PUT system receiving bank account info
router.get('/system-bank', optionalProtect, getSystemReceivingBank);
router.put('/system-bank', optionalProtect, updateSystemReceivingBank);
router.post('/system-bank', optionalProtect, updateSystemReceivingBank);

// GET / PUT teacher bank account info (persistence for teacher wallet)
router.get('/teacher-bank', optionalProtect, getTeacherBankAccount);
router.put('/teacher-bank', optionalProtect, updateTeacherBankAccount);
router.post('/teacher-bank', optionalProtect, updateTeacherBankAccount);

// Transactions API (Student checkout & Cashflow management)
router.get('/transactions', optionalProtect, getStudentTransactions);
router.post('/transactions', optionalProtect, createStudentTransaction);

// Withdrawals API (Teacher payouts)
router.get('/withdrawals', optionalProtect, getTeacherWithdrawals);
router.post('/withdrawals', optionalProtect, createTeacherWithdrawal);
router.put('/withdrawals/:id', optionalProtect, updateTeacherWithdrawalStatus);

// Teachers API (Real teachers from MongoDB database)
router.get('/teachers', optionalProtect, getTeachersList);

export default router;
