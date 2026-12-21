import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mainRouter from './routes/index.js';
import { oauthCallback } from './controllers/googleDrive/index.controller.js';

const app = express();

// Allowed CORS origins
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  process.env.CLIENT_URL,
  process.env.CLIENT_URL ? process.env.CLIENT_URL.trim().replace(/\/$/, '') : null,
  process.env.FRONTEND_URL,
  process.env.FRONTEND_URL ? process.env.FRONTEND_URL.trim().replace(/\/$/, '') : null,
  process.env.ADMIN_FRONTEND_URL,
  process.env.ADMIN_FRONTEND_URL ? process.env.ADMIN_FRONTEND_URL.trim().replace(/\/$/, '') : null,
].filter(Boolean);

// Middlewares
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // Allow for local development/testing
    }
  },
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

import { sepayWebhook } from './controllers/payment/sepay.controller.js';

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'StudyHub Backend API is running' });
});

// OAuth Callback for Google Drive (configured in Google Cloud Console as http://localhost:5000/auth/google/callback)
app.get('/auth/google/callback', oauthCallback);

// SePay Webhook Root Endpoints (Supports all URL variations configured in SePay dashboard)
app.post('/webhook/sepay', sepayWebhook);
app.post('/payments/sepay/webhook', sepayWebhook);
app.post('/sepay/webhook', sepayWebhook);

// ── Module-based Central Route Mount ──────────────────────────────────────────
app.use('/api', mainRouter);

// Error Handling Middleware
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

export default app;
