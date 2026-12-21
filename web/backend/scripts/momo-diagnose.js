import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Tải biến môi trường từ backend/.env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const partnerCode = process.env.MOMO_PARTNER_CODE || 'MOMO';
const accessKey = process.env.MOMO_ACCESS_KEY || 'F8BBA842ECF85';
const secretKey = process.env.MOMO_SECRET_KEY || 'K951B6PE1waDMi640xX08PD3vg6EkVlz';
const endpoint = process.env.MOMO_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/create';
const redirectUrl = process.env.MOMO_REDIRECT_URL || 'http://localhost:5173/payment/momo/result';
const ipnUrl = process.env.MOMO_IPN_URL || 'http://localhost:5000/api/payments/momo/ipn';

async function createMoMoDiagnosisOrder(requestType) {
  const timestamp = Date.now();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderId = `DIAG_${requestType.toUpperCase()}_${timestamp}_${randomSuffix}`;
  const requestId = `REQ_${requestType.toUpperCase()}_${timestamp}_${randomSuffix}`;
  const amount = 10000;
  const orderInfo = `Thanh toan chan doan MoMo ${requestType} 10000`;
  const extraData = '';

  // Sắp xếp các tham số theo thứ tự bảng chữ cái đúng tài liệu MoMo Developers v2:
  // accessKey, amount, extraData, ipnUrl, orderId, orderInfo, partnerCode, redirectUrl, requestId, requestType
  const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;

  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(rawSignature)
    .digest('hex');

  const payload = {
    partnerCode,
    partnerName: 'StudyHub Diagnosis',
    storeId: 'StudyHubStore',
    requestId,
    amount,
    orderId,
    orderInfo,
    redirectUrl,
    ipnUrl,
    lang: 'vi',
    extraData,
    requestType,
    autoCapture: true,
    orderGroupId: '',
    signature,
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const httpStatus = response.status;
  const data = await response.json();

  return {
    requestType,
    orderId,
    requestId,
    httpStatus,
    resultCode: data.resultCode,
    message: data.message,
    payUrl: data.payUrl,
    shortLink: data.shortLink,
    rawResponse: data,
  };
}

async function runDiagnosis() {
  console.log('========================================================');
  console.log('🔍 MoMo Sandbox Diagnosis (payWithATM & captureWallet)');
  console.log('========================================================');
  console.log(`Endpoint     : ${endpoint}`);
  console.log(`Partner Code : ${partnerCode}`);
  console.log(`Access Key   : ${accessKey}`);
  console.log(`Redirect URL : ${redirectUrl}`);
  console.log(`IPN URL      : ${ipnUrl}`);
  console.log('--------------------------------------------------------\n');

  try {
    // 1. Thử nghiệm payWithATM
    console.log('1️⃣ Khởi tạo giao dịch [payWithATM] (10.000đ)...');
    const atmResult = await createMoMoDiagnosisOrder('payWithATM');
    console.log('Kết quả payWithATM:');
    console.log(` - HTTP Status : ${atmResult.httpStatus}`);
    console.log(` - Result Code : ${atmResult.resultCode}`);
    console.log(` - Message     : ${atmResult.message}`);
    console.log(` - Order ID    : ${atmResult.orderId}`);
    console.log(` - Pay URL     : ${atmResult.payUrl || 'KHÔNG CÓ'}`);
    console.log('\n--------------------------------------------------------\n');

    // 2. Thử nghiệm captureWallet
    console.log('2️⃣ Khởi tạo giao dịch [captureWallet] (10.000đ)...');
    const walletResult = await createMoMoDiagnosisOrder('captureWallet');
    console.log('Kết quả captureWallet:');
    console.log(` - HTTP Status : ${walletResult.httpStatus}`);
    console.log(` - Result Code : ${walletResult.resultCode}`);
    console.log(` - Message     : ${walletResult.message}`);
    console.log(` - Order ID    : ${walletResult.orderId}`);
    console.log(` - Pay URL     : ${walletResult.payUrl || 'KHÔNG CÓ'}`);
    console.log('\n========================================================');

    console.log('✅ CHẨN ĐOÁN HOÀN TẤT:');
    console.log(`🔗 PayURL (payWithATM)   : ${atmResult.payUrl}`);
    console.log(`🔗 PayURL (captureWallet): ${walletResult.payUrl}`);
    console.log('========================================================');
  } catch (err) {
    console.error('❌ Lỗi trong quá trình chạy chẩn đoán:', err);
    process.exit(1);
  }
}

runDiagnosis();
