/**
 * In-memory sliding window rate limiter for Admin Analytics AI endpoints
 * Limits requests per Admin (or IP fallback) to prevent abuse and manage AI API costs.
 */
const rateLimitMap = new Map();

// Periodic cleanup of stale entries every 5 minutes to prevent memory leak
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    if (now - record.windowStart > 60000) {
      rateLimitMap.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);

// Allow timer to unref so it won't hold process open during tests
if (cleanupTimer.unref) {
  cleanupTimer.unref();
}

export function analyticsRateLimiter(req, res, next) {
  const key = req.user?._id?.toString() || req.ip || 'anonymous';
  const now = Date.now();
  const WINDOW_MS = 60 * 1000; // 1 minute window
  const MAX_REQUESTS = 15; // Max 15 requests per minute

  let record = rateLimitMap.get(key);
  if (!record || now - record.windowStart > WINDOW_MS) {
    record = { windowStart: now, count: 1 };
    rateLimitMap.set(key, record);
    return next();
  }

  record.count += 1;
  if (record.count > MAX_REQUESTS) {
    const retryAfter = Math.ceil((record.windowStart + WINDOW_MS - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return res.status(429).json({
      success: false,
      message: `Bạn đã gửi quá nhiều yêu cầu phân tích trong thời gian ngắn (tối đa ${MAX_REQUESTS} lần/phút). Vui lòng thử lại sau ${retryAfter} giây.`,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: retryAfter,
    });
  }

  return next();
}

/**
 * Reset rate limit cache (for testing purposes)
 */
export function resetRateLimitCache() {
  rateLimitMap.clear();
}

export default analyticsRateLimiter;

