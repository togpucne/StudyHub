import https from 'https';
import dns from 'dns';
import net from 'net';
import { BrevoClient } from '@getbrevo/brevo';

dns.setDefaultResultOrder('ipv4first');
if (typeof net.setDefaultAutoSelectFamily === 'function') {
  net.setDefaultAutoSelectFamily(false);
}

function sendBrevoViaHttpsIPv4(payload, apiKey) {
  return new Promise((resolve, reject) => {
    const bodyStr = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: 'api.brevo.com',
        port: 443,
        path: '/v3/smtp/email',
        method: 'POST',
        family: 4,
        timeout: 15000,
        headers: {
          'api-key': apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
          'content-length': Buffer.byteLength(bodyStr)
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            const err = new Error(`Brevo API HTTP ${res.statusCode}: ${data || res.statusMessage}`);
            err.statusCode = res.statusCode;
            return reject(err);
          }
          try {
            resolve(data ? JSON.parse(data) : {});
          } catch {
            resolve({ raw: data });
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('ETIMEDOUT: Brevo IPv4 request timed out after 15s'));
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.write(bodyStr);
    req.end();
  });
}

async function sendBrevoTransacEmail(payload) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured');
  }

  const brevo = new BrevoClient({ apiKey });
  try {
    return await brevo.transactionalEmails.sendTransacEmail(payload);
  } catch (err) {
    const isNetworkError =
      err?.message?.includes('fetch failed') ||
      err?.cause?.code === 'ETIMEDOUT' ||
      err?.cause?.name === 'AggregateError' ||
      err?.statusCode === undefined;

    if (isNetworkError) {
      console.warn('[Mailer] Brevo SDK fetch failed, retrying via forced IPv4 https.request...', err?.cause?.code || err?.message);
      return await sendBrevoViaHttpsIPv4(payload, apiKey);
    }

    throw err;
  }
}

export async function sendOTPEmail(toEmail, otp) {
  await sendBrevoTransacEmail({
    subject: 'Mã xác nhận đăng ký StudyHub',
    htmlContent: `
      <div style="font-family: sans-serif; padding: 24px; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #0056D2;">Xác nhận đăng ký StudyHub</h2>
        <p>Mã OTP của bạn là:</p>
        <h1 style="letter-spacing: 8px; color: #0056D2; text-align: center;">${otp}</h1>
        <p style="color: #666; font-size: 13px;">Mã có hiệu lực trong 5 phút. Không chia sẻ mã này với ai.</p>
      </div>
    `,
    sender: {
      name: process.env.BREVO_SENDER_NAME,
      email: process.env.BREVO_SENDER_EMAIL
    },
    to: [{ email: toEmail }]
  });
}

export async function sendForgotPasswordOTPEmail(toEmail, otp) {
  await sendBrevoTransacEmail({
    subject: 'Mã xác thực khôi phục mật khẩu StudyHub',
    htmlContent: `
      <div style="font-family: sans-serif; padding: 24px; max-width: 480px; margin: 0 auto; border: 1px solid #e5e7eb; rounded-xl: 12px;">
        <h2 style="color: #0056D2; margin-bottom: 8px;">Khôi phục mật khẩu StudyHub</h2>
        <p style="color: #374151; font-size: 14px;">Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản <strong>${toEmail}</strong>.</p>
        <p style="color: #374151; font-size: 14px;">Mã xác nhận OTP của bạn là:</p>
        <div style="background-color: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0; text-align: center;">
          <h1 style="letter-spacing: 8px; color: #0056D2; margin: 0; font-size: 32px;">${otp}</h1>
        </div>
        <p style="color: #ef4444; font-size: 13px; font-weight: bold;">⚠️ Mã OTP này chỉ tồn tại và có hiệu lực trong 5 phút.</p>
        <p style="color: #6b7280; font-size: 12px; margin-top: 16px;">Nếu bạn không yêu cầu khôi phục mật khẩu, vui lòng bỏ qua email này.</p>
      </div>
    `,
    sender: {
      name: process.env.BREVO_SENDER_NAME || 'StudyHub',
      email: process.env.BREVO_SENDER_EMAIL || 'no-reply@studyhub.vn'
    },
    to: [{ email: toEmail }]
  });
}

/**
 * Gửi email thông báo thanh toán khóa học thành công cho Student
 */
export async function sendCoursePaymentSuccessEmail({
  toEmail,
  studentName = 'Học viên',
  courseTitle = 'Khóa học StudyHub',
  courseThumbnail = '',
  teacherName = 'Nguyễn Giáo Viên',
  orderCode = '',
  paidAt = new Date(),
  paymentMethod = 'VietQR',
  originalPrice = 0,
  discountAmount = 0,
  finalPrice = 0,
  courseId = ''
}) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const courseUrl = courseId ? `${clientUrl}/student/courses/${courseId}` : `${clientUrl}/student/courses`;
  const walletUrl = `${clientUrl}/student/wallet`;

  const paymentDate = paidAt ? new Date(paidAt) : new Date();
  const formattedDate = paymentDate.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const formatVND = (num) => (Number(num) || 0).toLocaleString('vi-VN') + 'đ';
  const formattedOriginalPrice = formatVND(originalPrice || finalPrice);
  const formattedDiscount = Number(discountAmount) > 0 ? `-${formatVND(discountAmount)}` : '0đ';
  const formattedFinalPrice = formatVND(finalPrice);
  const displayOrderCode = orderCode.startsWith('#') ? orderCode : `#${orderCode}`;

  const thumbnailBlock = courseThumbnail && courseThumbnail.startsWith('http')
    ? `<img src="${courseThumbnail}" alt="${courseTitle}" style="width: 80px; height: 56px; object-fit: cover; border-radius: 8px; display: block;" />`
    : `<div style="width: 80px; height: 56px; background-color: #0f172a; color: #ffffff; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: bold; text-align: center; line-height: 56px;">StudyHub</div>`;

  await sendBrevoTransacEmail({
    subject: `✅ Thanh toán thành công – ${courseTitle}`,
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 20px 10px; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border: 1px solid #e5e7eb;">
          
          <!-- Header Bar -->
          <div style="background-color: #0056D2; padding: 20px 24px;">
            <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 1px;">STUDYHUB</h1>
          </div>

          <!-- Body Container -->
          <div style="padding: 28px 24px;">
            
            <!-- Badge -->
            <div style="display: inline-block; background-color: #dcfce7; color: #15803d; padding: 6px 14px; border-radius: 9999px; font-size: 13px; font-weight: 600; margin-bottom: 16px;">
              Thanh toán thành công
            </div>

            <!-- Greeting -->
            <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin: 0 0 10px 0;">
              Chào ${studentName},
            </h2>
            <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 20px 0;">
              Cảm ơn bạn đã mua khóa học trên StudyHub. Thanh toán của bạn đã được xác nhận và khóa học đã sẵn sàng!
            </p>

            <!-- Course Card Box -->
            <div style="border: 1px solid #e5e7eb; border-radius: 12px; padding: 14px; margin-bottom: 24px; background-color: #f9fafb;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="width: 90px; vertical-align: middle;">
                    ${thumbnailBlock}
                  </td>
                  <td style="vertical-align: middle; padding-left: 12px;">
                    <div style="font-size: 15px; font-weight: 700; color: #111827; line-height: 1.35; margin-bottom: 4px;">
                      ${courseTitle}
                    </div>
                    <div style="font-size: 13px; color: #6b7280;">
                      Giảng viên: <strong style="color: #374151; font-weight: 600;">${teacherName}</strong>
                    </div>
                  </td>
                </tr>
              </table>
            </div>

            <!-- Start Learning Button -->
            <a href="${courseUrl}" style="display: block; background-color: #0056D2; color: #ffffff; text-align: center; font-size: 15px; font-weight: 700; padding: 14px 20px; border-radius: 8px; text-decoration: none; margin-bottom: 28px; box-sizing: border-box;">
              Bắt đầu học ngay
            </a>

            <!-- Order Details -->
            <h3 style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 12px 0;">
              Chi tiết đơn hàng
            </h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 24px;">
              <tr>
                <td style="padding: 10px 0; color: #6b7280; border-bottom: 1px solid #f3f4f6;">Mã đơn</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #111827; border-bottom: 1px solid #f3f4f6;">${displayOrderCode}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #6b7280; border-bottom: 1px solid #f3f4f6;">Ngày thanh toán</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #111827; border-bottom: 1px solid #f3f4f6;">${formattedDate}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #6b7280; border-bottom: 1px solid #f3f4f6;">Phương thức</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #111827; border-bottom: 1px solid #f3f4f6;">${paymentMethod}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #6b7280; border-bottom: 1px solid #f3f4f6;">Học phí</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #111827; border-bottom: 1px solid #f3f4f6;">${formattedOriginalPrice}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #6b7280; border-bottom: 1px solid #f3f4f6;">Giảm giá</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #10b981; border-bottom: 1px solid #f3f4f6;">${formattedDiscount}</td>
              </tr>
              <tr>
                <td style="padding: 14px 0 0 0; font-size: 15px; font-weight: 700; color: #111827;">
                  Tổng thanh toán<br>
                  <span style="font-size: 11px; font-weight: normal; color: #9ca3af;">Đã bao gồm VAT</span>
                </td>
                <td style="padding: 14px 0 0 0; text-align: right; font-size: 20px; font-weight: 800; color: #0056D2;">
                  ${formattedFinalPrice}
                </td>
              </tr>
            </table>

            <!-- Benefits -->
            <div style="margin-bottom: 24px;">
              <h4 style="font-size: 15px; font-weight: 700; color: #111827; margin: 0 0 10px 0;">Bạn nhận được gì?</h4>
              <div style="font-size: 13px; color: #374151; margin-bottom: 8px;">
                <span style="color: #10b981; font-weight: bold; margin-right: 6px;">✓</span> Truy cập khóa học trọn đời
              </div>
              <div style="font-size: 13px; color: #374151; margin-bottom: 8px;">
                <span style="color: #10b981; font-weight: bold; margin-right: 6px;">✓</span> Học trên mọi thiết bị
              </div>
              <div style="font-size: 13px; color: #374151;">
                <span style="color: #10b981; font-weight: bold; margin-right: 6px;">✓</span> Chứng chỉ khi hoàn thành
              </div>
            </div>

            <!-- Guarantee Note -->
            <div style="background-color: #f0f9ff; border: 1px solid #e0f2fe; border-radius: 8px; padding: 12px 16px; font-size: 13px; color: #0369a1; line-height: 1.5; margin-bottom: 24px;">
              Không hài lòng? StudyHub hỗ trợ 24/7 qua Zalo 
            </div>

            <!-- Contact & Salutation -->
            <div style="font-size: 13px; color: #4b5563; line-height: 1.6; margin-bottom: 20px;">
              Cần hỗ trợ? Liên hệ <a href="mailto:support@studyhub.vn" style="color: #0056D2; text-decoration: none; font-weight: 600;">support@studyhub.vn</a> hoặc xem <a href="${walletUrl}" style="color: #0056D2; text-decoration: none; font-weight: 600;">Lịch sử đơn hàng</a>.<br>
              Chúc bạn học tốt! 💙<br>
              <strong style="color: #111827;">Đội ngũ StudyHub</strong>
            </div>

          </div>

          <!-- Sub Footer -->
          <div style="background-color: #f9fafb; border-top: 1px solid #e5e7eb; padding: 16px 20px; text-align: center; font-size: 12px; color: #9ca3af; line-height: 1.6;">
            © 2026 StudyHub. Nền tảng học trực tuyến<br>
            <a href="${clientUrl}/terms" style="color: #6b7280; text-decoration: underline;">Điều khoản dịch vụ</a> &nbsp;|&nbsp; 
            <a href="${clientUrl}/privacy" style="color: #6b7280; text-decoration: underline;">Chính sách bảo mật</a>
          </div>

        </div>
      </body>
      </html>
    `,
    sender: {
      name: process.env.BREVO_SENDER_NAME || 'StudyHub',
      email: process.env.BREVO_SENDER_EMAIL || 'no-reply@studyhub.vn'
    },
    to: [{ email: toEmail }]
  });
}
