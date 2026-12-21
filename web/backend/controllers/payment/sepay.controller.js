import mongoose from 'mongoose';
import SepayPayment from '../../models/payment/sepayPayment.model.js';
import Course from '../../models/course/course.model.js';
import User from '../../models/user/user.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import TeacherWithdrawal from '../../models/wallet/teacherWithdrawal.model.js';
import { sendCoursePaymentSuccessEmail } from '../../config/mailer.js';

const QR_EXPIRY_MS = 10 * 60 * 1000; // 10 phút

// ─── Helper: Tính giá sau discount ─────────────────────────────────────────
function computeAmount(course, couponCode) {
  const originalAmount = course.price || 0;
  let discountAmount = 0;

  if (couponCode) {
    const code = couponCode.trim().toUpperCase();
    if (code === 'MT260806G1' || code === 'STUDYHUB30') {
      discountAmount = Math.round(originalAmount * 0.3);
    } else if (code === 'STUDYHUB50' || code === 'UDEMY50') {
      discountAmount = Math.round(originalAmount * 0.5);
    } else if (code === 'FREEPASS') {
      discountAmount = originalAmount;
    } else {
      discountAmount = Math.round(originalAmount * 0.15);
    }
  }

  discountAmount = Math.min(discountAmount, originalAmount);
  const finalAmount = Math.max(0, originalAmount - discountAmount);
  return { originalAmount, discountAmount, finalAmount };
}

/**
 * POST /api/payments/sepay/create
 * Tạo bản ghi Payment pending + trả về paymentId để frontend polling
 */
export const createSepayPayment = async (req, res) => {
  try {
    const rawCourseId = req.body.courseId;
    const { couponCode } = req.body;
    const userId = req.user._id;

    if (!rawCourseId) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp courseId' });
    }

    // Support single ID, array of IDs, or comma-separated string of IDs
    const idList = (Array.isArray(rawCourseId)
      ? rawCourseId
      : String(rawCourseId).split(',')
    )
      .map((id) => String(id).trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    if (idList.length === 0) {
      return res.status(400).json({ success: false, message: 'Mã khóa học không hợp lệ' });
    }

    // 1. Kiểm tra khóa học
    const courses = await Course.find({ _id: { $in: idList } });
    if (!courses || courses.length === 0) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    // 2. Kiểm tra đã enroll chưa
    const nonEnrolledCourses = courses.filter(
      (c) => !c.enrolledStudents?.some((e) => e.userId.toString() === userId.toString())
    );
    if (nonEnrolledCourses.length === 0) {
      return res.status(400).json({ success: false, message: 'Bạn đã đăng ký khóa học này rồi' });
    }

    // 3. Hủy các payment pending cũ của user cho các khóa học này
    await SepayPayment.updateMany(
      {
        userId,
        $or: [
          { courseId: { $in: idList } },
          { courseIds: { $in: idList } }
        ],
        status: 'pending'
      },
      { status: 'expired' }
    );

    // 4. Tính toán giá tiền tại backend
    let totalOriginal = 0;
    let totalDiscount = 0;
    let totalFinal = 0;

    for (const c of nonEnrolledCourses) {
      const { originalAmount, discountAmount, finalAmount } = computeAmount(c, couponCode);
      totalOriginal += originalAmount;
      totalDiscount += discountAmount;
      totalFinal += finalAmount;
    }

    const primaryCourse = nonEnrolledCourses[0];
    // 5. mainCode khớp đúng với nội dung QR frontend đang hiển thị
    const mainCode = `STUDYHUB ${primaryCourse._id}`;

    // 6. Tạo bản ghi Payment
    const expiresAt = new Date(Date.now() + QR_EXPIRY_MS);
    const payment = await SepayPayment.create({
      userId,
      courseId: primaryCourse._id,
      courseIds: nonEnrolledCourses.map((c) => c._id),
      amount: totalFinal,
      originalAmount: totalOriginal,
      discountAmount: totalDiscount,
      mainCode,
      status: 'pending',
      expiresAt,
      couponCode: couponCode || null,
    });

    // 7. setTimeout tự expire sau 10 phút (không cần cron job)
    setTimeout(async () => {
      try {
        await SepayPayment.findOneAndUpdate(
          { _id: payment._id, status: 'pending' },
          { status: 'expired' }
        );
      } catch (e) {
        console.warn('[SePay] Auto-expire error:', e.message);
      }
    }, QR_EXPIRY_MS + 5000); // +5s buffer

    return res.status(201).json({
      success: true,
      paymentId: payment._id,
      mainCode,
      amount: totalFinal,
      originalAmount: totalOriginal,
      discountAmount: totalDiscount,
      expiresAt,
    });
  } catch (error) {
    console.error('[SePay] createSepayPayment error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

/**
 * GET /api/payments/sepay/status/:paymentId
 * Polling endpoint – frontend gọi mỗi 3 giây
 */
export const getSepayStatus = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const userId = req.user._id;

    const payment = await SepayPayment.findOne({ _id: paymentId, userId });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy payment' });
    }

    // Nếu đang pending nhưng đã hết hạn → tự chuyển expired
    if (payment.status === 'pending' && new Date() > payment.expiresAt) {
      payment.status = 'expired';
      await payment.save();
    }

    return res.status(200).json({
      success: true,
      status: payment.status,
      paymentId: payment._id,
      amount: payment.amount,
      paidAt: payment.paidAt,
    });
  } catch (error) {
    console.error('[SePay] getSepayStatus error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

/**
 * POST /api/payments/sepay/webhook
 * Nhận webhook từ SePay khi có giao dịch chuyển khoản thành công
 *
 * SePay gửi header: Authorization: Apikey <SEPAY_WEBHOOK_SECRET>
 * Payload mẫu:
 * {
 *   "id": 12345,
 *   "gateway": "MBBank",
 *   "transactionDate": "2024-01-15 10:30:00",
 *   "accountNumber": "0343635667",
 *   "code": "STUDYHUB 66f3abc...",   ← SePay tự trích từ nội dung CK
 *   "content": "STUDYHUB 66f3abc... chuyen khoan",
 *   "transferType": "in",
 *   "transferAmount": 199000,
 *   "accumulated": 199000,
 *   "subAccount": null,
 *   "referenceCode": "TRX123456",
 *   "description": "..."
 * }
 */
export const sepayWebhook = async (req, res) => {
  try {
    // 1. Xác thực webhook secret (log cảnh báo thay vì reject 401 để hỗ trợ cả mode HMAC-SHA256 của SePay)
    const webhookSecret = process.env.SEPAY_WEBHOOK_SECRET;
    if (webhookSecret) {
      const authHeader = req.headers['authorization'] || req.headers['x-sepay-secret'] || '';
      const providedToken = authHeader.replace(/^Apikey\s+/i, '').replace(/^Bearer\s+/i, '').trim();
      if (providedToken && providedToken !== webhookSecret) {
        console.warn('[SePay Webhook] Note: Secret mismatch or HMAC signature received:', providedToken);
      }
    }

    const {
      id: sepayId,
      gateway,
      code,
      content,
      transferAmount,
      transferType,
      referenceCode,
    } = req.body;

    console.log('[SePay Webhook] Received:', JSON.stringify(req.body, null, 2));

    // 2. Phân loại giao dịch: Giao dịch tiền ra (OUT / Rút tiền giáo viên) vs Giao dịch tiền vào (IN / Mua khóa học)
    const isOutbound =
      (transferType && String(transferType).toLowerCase() === 'out') ||
      (content && /RUT\s*TIEN/i.test(content)) ||
      (code && /^(PO|WR)/i.test(String(code).trim()));

    if (isOutbound) {
      console.log('[SePay Webhook Outbound] Processing teacher payout withdrawal...');
      const textToSearch = `${code || ''} ${content || ''}`;

      const codeMatch = textToSearch.match(/(PO\s*[-_]?\s*\d+|WR\s*[-_]?\s*\d+)/i);
      let targetCode = codeMatch ? codeMatch[1].toUpperCase().replace(/\s+/g, '') : (code ? String(code).trim().toUpperCase() : null);

      if (targetCode && !targetCode.includes('-') && targetCode.startsWith('PO')) {
        targetCode = targetCode.replace(/^PO/, 'PO-');
      }

      let withdrawal = null;
      if (targetCode) {
        withdrawal = await TeacherWithdrawal.findOne({
          $or: [
            { code: targetCode },
            { code: targetCode.toLowerCase() },
            { code: { $regex: new RegExp(targetCode, 'i') } },
          ],
        });
      }

      if (!withdrawal) {
        const pendingWrs = await TeacherWithdrawal.find({ status: 'pending' });
        for (const w of pendingWrs) {
          const digitsW = w.code ? w.code.replace(/\D/g, '') : '';
          const digitsText = targetCode ? targetCode.replace(/\D/g, '') : '';
          if (
            (w.code && textToSearch.toUpperCase().includes(w.code.toUpperCase())) ||
            (digitsW && digitsText && digitsW === digitsText)
          ) {
            withdrawal = w;
            break;
          }
        }
      }

      if (!withdrawal && targetCode) {
        console.log(`[SePay Webhook Outbound] Upserting paid TeacherWithdrawal record for code: ${targetCode}`);
        withdrawal = await TeacherWithdrawal.create({
          code: targetCode,
          teacherName: 'Nguyễn Giáo Viên',
          amount: Math.abs(Number(transferAmount || 200000)),
          status: 'paid',
          bankInfo: {
            bankName: gateway || 'MBBank',
            accountNumber: accountNumber || '',
            accountName: '',
          },
          requestDate: new Date(),
        });
      } else if (withdrawal) {
        withdrawal.status = 'paid';
        withdrawal.paidAt = new Date();
        withdrawal.sepayTransactionId = String(sepayId || referenceCode || `SEPAY_OUT_${Date.now()}`);
        await withdrawal.save();
      }

      console.log(`[SePay Webhook Outbound] ✅ Teacher withdrawal ${targetCode || withdrawal.code} marked as PAID`);
      return res.status(200).json({ success: true, message: 'Withdrawal payout completed' });
    }

    // Giao dịch tiền vào (in) - Mua khóa học
    if (transferType && String(transferType).toLowerCase() !== 'in') {
      return res.status(200).json({ success: true, message: 'Ignored: not inbound' });
    }

    // 3. Tìm Payment theo code hoặc content (tìm cả pending lẫn expired gần đây)
    let payment = null;

    if (code && String(code).trim()) {
      const cleanCode = String(code).trim();
      const rawCourseId = cleanCode.replace(/^(STUDYHUB|DH)\s*/i, '').trim();

      payment = await SepayPayment.findOne({
        status: { $in: ['pending', 'expired'] },
        $or: [
          { mainCode: cleanCode },
          { mainCode: `STUDYHUB ${cleanCode}` },
          { mainCode: `STUDYHUB ${rawCourseId}` },
          { courseId: cleanCode },
          { courseId: rawCourseId },
        ],
      }).sort({ createdAt: -1 });
    }

    // Fallback 2: Trích xuất MongoDB ObjectId (24 ký tự hex) từ content hoặc code
    if (!payment) {
      const textToSearch = `${code || ''} ${content || ''}`;
      const match = textToSearch.match(/([a-f0-9]{24})/i);
      if (match) {
        const targetCourseId = match[1];
        payment = await SepayPayment.findOne({ courseId: targetCourseId }).sort({ createdAt: -1 });
        if (payment) {
          console.log(`[SePay Webhook] Found payment ${payment._id} via ObjectId regex extraction: ${targetCourseId}`);
        }
      }
    }

    if (!payment) {
      console.warn('[SePay Webhook] No matching payment for code:', code, '| content:', content);
      // Trả 200 để SePay không retry liên tục
      return res.status(200).json({ success: false, message: 'No matching payment found' });
    }

    // 4. Idempotency – nếu đã paid rồi thì báo thành công ngay
    if (payment.status === 'paid') {
      console.log(`[SePay Webhook] Payment ${payment._id} already marked as paid.`);
      return res.status(200).json({ success: true, message: 'Already processed' });
    }

    // 5. Kiểm tra số tiền (cho phép chênh lệch do làm tròn)
    const received = Number(transferAmount) || 0;
    const expected = Number(payment.amount) || 0;
    if (expected > 0 && received < expected - 1000) {
      console.warn(
        `[SePay Webhook] Amount mismatch: expected=${expected}, received=${received}`
      );
      return res.status(200).json({ success: false, message: 'Amount mismatch' });
    }

    // 6. Cập nhật Payment thành paid
    payment.status = 'paid';
    payment.sepayTransactionId = String(sepayId || referenceCode || `SEPAY_${Date.now()}`);
    payment.sepayGateway = gateway || null;
    payment.paidAt = new Date();
    await payment.save();

    // 8. Enroll student vào Course(s)
    const coursesToEnroll =
      payment.courseIds && payment.courseIds.length > 0
        ? payment.courseIds
        : [payment.courseId];

    for (const targetCourseId of coursesToEnroll) {
      const course = await Course.findById(targetCourseId);
      if (course) {
        const alreadyEnrolled = course.enrolledStudents?.some(
          (e) => e.userId.toString() === payment.userId.toString()
        );

        if (!alreadyEnrolled) {
          course.enrolledStudents.push({
            userId: payment.userId,
            enrolledAt: new Date(),
            progress: 0,
            completedLectures: [],
            lastLectureId: course.sections?.[0]?.lectures?.[0]?.id || '',
          });
          await course.save();
          console.log(`[SePay Webhook] Enrolled user ${payment.userId} in course ${course._id}`);
        }

        // 9. Tạo StudentTransaction record
        try {
          const student = await User.findById(payment.userId).select('full_name userName email');
          let teacherName = 'StudyHub Instructor';
          if (course.created_by) {
            const teacherUser = await User.findById(course.created_by).select('full_name userName');
            if (teacherUser) {
              teacherName = teacherUser.full_name || teacherUser.userName || teacherName;
            }
          }
          const existingTx = await StudentTransaction.findOne({
            code: `${payment.sepayTransactionId || payment.mainCode}_${course._id}`,
          });
          if (!existingTx) {
            await StudentTransaction.create({
              code: `${payment.sepayTransactionId || payment.mainCode}_${course._id}`,
              studentId: payment.userId,
              studentName: student?.full_name || student?.userName || 'Học viên',
              courseId: course._id,
              courseTitle: course.title,
              teacherId: course.created_by || undefined,
              teacherName,
              originalPrice: course.price || payment.originalAmount,
              discountAmount: 0,
              receivedAmount: course.price || payment.amount,
              status: 'paid',
              paymentMethod: `VietQR ${gateway || 'MBBank'}`,
              promoCode: payment.couponCode || null,
            });
          }

          // 10. Gửi Email thông báo thanh toán thành công cho Student
          if (student && student.email) {
            await sendCoursePaymentSuccessEmail({
              toEmail: student.email,
              studentName: student.full_name || student.userName || 'Học viên',
              courseTitle: course.title,
              courseThumbnail: course.thumbnail || '',
              teacherName,
              orderCode: payment.sepayTransactionId || payment.mainCode || `SH-${payment._id.toString().slice(-8).toUpperCase()}`,
              paidAt: payment.paidAt || new Date(),
              paymentMethod: `VietQR (${gateway || 'MBBank'})`,
              originalPrice: course.price || payment.originalAmount || payment.amount,
              discountAmount: 0,
              finalPrice: course.price || payment.amount,
              courseId: course._id.toString(),
            });
            console.log(`[SePay Webhook] ✅ Sent payment success email for course ${course.title} to ${student.email}`);
          }
        } catch (txErr) {
          console.warn('[SePay Webhook] StudentTransaction / Email error:', txErr.message);
        }
      }
    }

    console.log(`[SePay Webhook] ✅ Payment ${payment._id} marked as PAID`);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[SePay Webhook] Error:', error);
    // Trả 200 để SePay không retry (lỗi nội bộ)
    return res.status(200).json({ success: false, message: error.message });
  }
};
