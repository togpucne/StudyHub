import express from 'express';
import {
  registerUser,
  loginUser,
  googleAuthUser,
  connectGoogleAuth,
  googleUserOauthCallback,
  refreshAccessToken,
  logoutUser,
  getUserProfile,
  sendRegisterOtp,
  verifyRegisterOtp,
  resendRegisterOtp,
  sendForgotPasswordOtp,
  verifyForgotPasswordOtp,
  resendForgotPasswordOtp
} from '../../controllers/auth/index.controller.js';
import { protect, optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// Public routes
router.post('/register', registerUser);
router.post('/register/send-otp', sendRegisterOtp);
router.post('/register/verify-otp', verifyRegisterOtp);
router.post('/register/resend-otp', resendRegisterOtp);
router.post('/forgot-password/send-otp', sendForgotPasswordOtp);
router.post('/forgot-password/verify-otp', verifyForgotPasswordOtp);
router.post('/forgot-password/resend-otp', resendForgotPasswordOtp);
router.post('/login', loginUser);
router.post('/google', googleAuthUser);
router.get('/google/connect', connectGoogleAuth);
router.get('/google/callback', googleUserOauthCallback);
router.post('/refresh', refreshAccessToken);

// Private routes
router.post('/logout', optionalProtect, logoutUser);
router.get('/profile', protect, getUserProfile);

export default router;
