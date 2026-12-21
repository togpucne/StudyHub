import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mainRouter from './routes/index.js';
import { oauthCallback } from './controllers/googleDrive/index.controller.js';
import { sepayWebhook } from './controllers/payment/sepay.controller.js';

const app = express();

// Trust Render's HTTPS reverse proxy so secure cookies & client IPs work correctly
app.set('trust proxy', 1);

/**
 * Normalize a configured URL (e.g. "https://studyhub.vercel.app/admin") to its origin
 * ("https://studyhub.vercel.app").
 */
function extractOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

function buildAllowedOrigins() {
  const origins = new Set([
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
  ]);

  for (const url of [
    process.env.CLIENT_URL,
    process.env.FRONTEND_URL,
    process.env.ADMIN_FRONTEND_URL,
  ]) {
    const origin = extractOrigin(url);
    if (origin) origins.add(origin);
  }

  if (process.env.CORS_ORIGINS) {
    for (const part of process.env.CORS_ORIGINS.split(',')) {
      const origin = extractOrigin(part);
      if (origin) origins.add(origin);
    }
  }

  return origins;
}

const VERCEL_PREVIEW_REGEX = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i;

export function isOriginAllowed(origin) {
  // Allow requests without Origin header (server-to-server webhooks, health checks, Postman)
  if (!origin) return true;

  const allowedOrigins = buildAllowedOrigins();
  if (allowedOrigins.has(origin)) return true;

  // Allow Vercel preview & production deployments unless explicitly disabled
  if (process.env.ALLOW_VERCEL_PREVIEWS !== 'false' && VERCEL_PREVIEW_REGEX.test(origin)) {
    return true;
  }

  // Allow all origins in non-production environments for local dev/testing
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }

  return false;
}

export const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

// Middlewares
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Root & Health check endpoints (for Render health checks and uptime pings)
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'StudyHub Backend API',
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'StudyHub Backend API is running' });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'StudyHub Backend API is running' });
});

// OAuth Callback for Google Drive & Google Auth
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
