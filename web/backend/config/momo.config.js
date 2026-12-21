import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * MoMo Payment Configuration Helper
 * Đọc tất cả thông số từ môi trường (.env), hỗ trợ kiểm tra chế độ mock an toàn.
 */
export const getMoMoConfig = () => {
  // Luôn làm mới các biến từ .env
  dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

  const isProduction = process.env.NODE_ENV === 'production';
  const isMockRequested = String(process.env.PAYMENT_MOCK).toLowerCase() === 'true';

  return {
    partnerCode: process.env.MOMO_PARTNER_CODE || 'MOMO',
    accessKey: process.env.MOMO_ACCESS_KEY || 'F8BBA842ECF85',
    secretKey: process.env.MOMO_SECRET_KEY || 'K951B6PE1waDMi640xX08PD3vg6EkVlz',
    endpoint: process.env.MOMO_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/create',
    queryEndpoint: process.env.MOMO_QUERY_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/query',
    redirectUrl: process.env.MOMO_REDIRECT_URL || `${process.env.CLIENT_URL || 'http://localhost:5173'}/payment/momo/result`,
    ipnUrl: process.env.MOMO_IPN_URL || 'http://localhost:5000/api/payments/momo/ipn',
    // Tuyệt đối không cho phép bật mock khi ở môi trường production
    isMockEnabled: !isProduction && isMockRequested,
  };
};
