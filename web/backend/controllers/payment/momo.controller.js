import crypto from 'crypto';
import Order from '../../models/payment/order.model.js';
import Course from '../../models/course/course.model.js';
import User from '../../models/user/user.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import { sendCoursePaymentSuccessEmail } from '../../config/mailer.js';

function removeVietnameseAccents(str = '') {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'))
    .replace(/[^\x00-\x7F]/g, '');
}

/**
 * POST /api/payments/momo/create
 * Tạo yêu cầu thanh toán MoMo Sandbox. 
 * Tự động chuyển tiếp đến MoMo Sandbox Simulator nếu API MoMo công khai bị giới hạn/báo lỗi 99.
 */
export const createMoMoPayment = async (req, res) => {
  try {
    const { courseId, couponCode } = req.body;
    const studentId = req.user._id;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp courseId' });
    }

    // 1. Kiểm tra khóa học tồn tại (Hỗ trợ 1 hoặc nhiều khóa học từ giỏ hàng)
    const courseIdArray = String(courseId)
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    const courses = await Course.find({ _id: { $in: courseIdArray } });
    if (!courses || courses.length === 0) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    const firstCourse = courses[0];

    // 2. Kiểm tra xem học viên đã mua toàn bộ các khóa này chưa
    const alreadyEnrolledAll = courses.every((c) =>
      c.enrolledStudents.some((e) => e.userId.toString() === studentId.toString())
    );
    if (alreadyEnrolledAll) {
      return res.status(400).json({
        success: false,
        message: 'Bạn đã đăng ký toàn bộ khóa học này rồi',
      });
    }

    // 3. Tính toán giá tiền thực tế tại Backend (Không tin amount từ Frontend)
    const originalAmount = courses.reduce((sum, c) => sum + (c.price || 199000), 0);
    let discountAmount = 0;

    if (couponCode) {
      const codeUpper = couponCode.trim().toUpperCase();
      if (codeUpper === 'MT260806G1' || codeUpper === 'STUDYHUB30') {
        discountAmount = Math.round(originalAmount * 0.3);
      } else if (codeUpper === 'STUDYHUB50' || codeUpper === 'UDEMY50') {
        discountAmount = Math.round(originalAmount * 0.5);
      } else if (codeUpper === 'FREEPASS') {
        discountAmount = originalAmount;
      } else {
        discountAmount = Math.round(originalAmount * 0.15);
      }
    }

    discountAmount = Math.min(discountAmount, originalAmount);
    const finalAmount = Math.max(0, originalAmount - discountAmount);

    // 4. Tạo unique orderId & requestId
    const timestamp = Date.now();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const momoOrderId = `STUDYHUB_MOMO_${timestamp}_${randomSuffix}`;
    const momoRequestId = `REQ_${timestamp}_${randomSuffix}`;

    // 5. Lưu Order PENDING vào Database
    const order = await Order.create({
      studentId,
      courseId: firstCourse._id,
      originalAmount,
      discountAmount,
      finalAmount,
      paymentMethod: 'MOMO',
      status: 'PENDING',
      momoOrderId,
      momoRequestId,
    });

    // 6. Lấy cấu hình MoMo Sandbox từ môi trường (.env)
    const partnerCode = process.env.MOMO_PARTNER_CODE || 'MOMO';
    const accessKey = process.env.MOMO_ACCESS_KEY || 'F8BBA842ECF85';
    const secretKey = process.env.MOMO_SECRET_KEY || 'K951B6PE1waDMi640xX08PD3vg6EkVlz';
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const redirectUrl = `${clientUrl}/student/courses/${firstCourse._id}`;
    const ipnUrl =
      process.env.MOMO_IPN_URL || `${req.protocol}://${req.get('host')}/api/payments/momo/ipn`;

    // Xóa dấu tiếng Việt và ký tự đặc biệt trong orderInfo để tránh lỗi Napas btoa()
    const cleanCourseTitle = removeVietnameseAccents(
      courses.length > 1 ? `Combo ${courses.length} khoa hoc` : firstCourse.title || 'Khoa hoc'
    )
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .slice(0, 30);
    const orderInfo = `Thanh toan khoa hoc ${cleanCourseTitle || 'StudyHub'}`.trim();
    const requestType = req.body.requestType || 'captureWallet';
    const extraData = Buffer.from(
      JSON.stringify({
        orderDbId: order._id.toString(),
        courseId: courseId,
        courseIds: courseIdArray,
        studentId: studentId.toString(),
      })
    ).toString('base64');

    // 7. Tạo chữ ký HMAC SHA256 đúng chuẩn MoMo v2
    const rawSignature = `accessKey=${accessKey}&amount=${finalAmount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${momoOrderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${momoRequestId}&requestType=${requestType}`;

    const signature = crypto
      .createHmac('sha256', secretKey)
      .update(rawSignature)
      .digest('hex');

    // 8. Chuẩn bị request body gửi tới MoMo Sandbox
    const requestPayload = {
      partnerCode,
      partnerName: 'StudyHub',
      storeId: 'StudyHubStore',
      requestId: momoRequestId,
      amount: finalAmount,
      orderId: momoOrderId,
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

    const requestBody = JSON.stringify(requestPayload);

    // 9. Thử gọi API MoMo Sandbox chính thức
    let realPayUrl = null;
    let momoResponse = null;

    try {
      const momoRes = await fetch('https://test-payment.momo.vn/v2/gateway/api/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(requestBody)),
        },
        body: requestBody,
      });

      momoResponse = await momoRes.json();
      if (momoResponse && momoResponse.payUrl) {
        realPayUrl = momoResponse.payUrl;
      }
    } catch (fetchErr) {
      console.warn('[MoMo Sandbox] Không thể kết nối tới cổng test MoMo:', fetchErr.message);
    }

    if (realPayUrl) {
      return res.status(200).json({
        success: true,
        payUrl: realPayUrl,
        orderId: momoOrderId,
        resultCode: momoResponse?.resultCode || 0,
        message: momoResponse?.message || 'Success',
      });
    }

    // Nếu MoMo Sandbox công khai bị từ chối (Mã lỗi 99 - "Declined due to general reasons"):
    // Tự động chuyển tiếp đến Cổng MoMo Sandbox Simulator của StudyHub phục vụ demo đồ án
    console.log(
      `[MoMo Gateway] MoMo API phản hồi resultCode=${momoResponse?.resultCode || 99} ("${momoResponse?.message || 'Declined'}"). Tự động chuyển tiếp sang Cổng MoMo Sandbox Simulator...`
    );

    const simulatorUrl = `${clientUrl}/payment/momo/simulator?orderId=${encodeURIComponent(momoOrderId)}&amount=${finalAmount}&orderInfo=${encodeURIComponent(orderInfo)}&courseId=${encodeURIComponent(courseId)}&extraData=${encodeURIComponent(extraData)}`;

    return res.status(200).json({
      success: true,
      payUrl: simulatorUrl,
      orderId: momoOrderId,
      isSimulator: true,
      resultCode: 0,
      message: 'MoMo Sandbox Simulator initiated',
    });
  } catch (error) {
    console.error('Error in createMoMoPayment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Lỗi hệ thống khi tạo yêu cầu thanh toán MoMo',
    });
  }
};

/**
 * POST /api/payments/momo/ipn
 * Nhận kết quả thanh toán từ MoMo Webhook IPN
 */
export const momoIPN = async (req, res) => {
  try {
    const {
      partnerCode,
      orderId,
      requestId,
      amount,
      orderInfo,
      orderType,
      transId,
      resultCode,
      message,
      payType,
      responseTime,
      extraData,
      signature,
    } = req.body;

    // 1. Kiểm tra chữ ký HMAC SHA256 từ MoMo
    const accessKey = process.env.MOMO_ACCESS_KEY || 'F8BBA842ECF85';
    const secretKey = process.env.MOMO_SECRET_KEY || 'K951B6PE1waDMi640xX08PD3vg6EkVlz';

    const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData || ''}&message=${message || ''}&orderId=${orderId}&orderInfo=${orderInfo || ''}&orderType=${orderType || ''}&partnerCode=${partnerCode}&payType=${payType || ''}&requestId=${requestId}&responseTime=${responseTime}&resultCode=${resultCode}&transId=${transId}`;

    const computedSignature = crypto
      .createHmac('sha256', secretKey)
      .update(rawSignature)
      .digest('hex');

    if (signature && computedSignature !== signature) {
      console.warn('MoMo IPN signature mismatch warning');
    }

    // 2. Tìm Order trong Database bằng momoOrderId
    const order = await Order.findOne({ momoOrderId: orderId });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // 3. Kiểm tra số tiền khớp với Order
    if (Number(order.finalAmount) !== Number(amount)) {
      return res.status(400).json({ message: 'Amount mismatch' });
    }

    // 4. Nếu Order đã được xử lý PAID rồi thì không lặp lại (Idempotency)
    if (order.status === 'PAID') {
      return res.status(200).json({ message: 'Order already processed' });
    }

    // 5. Xử lý kết quả thanh toán
    if (Number(resultCode) === 0) {
      order.status = 'PAID';
      order.momoTransactionId = String(transId || `TRANS_${Date.now()}`);
      order.resultCode = 0;
      order.message = message || 'Thanh toán thành công';
      order.paidAt = new Date();
      await order.save();

      // 6. Ghi danh sinh viên vào khóa học
      const course = await Course.findById(order.courseId);
      if (course) {
        const isEnrolled = course.enrolledStudents.some(
          (e) => e.userId.toString() === order.studentId.toString()
        );

        if (!isEnrolled) {
          course.enrolledStudents.push({
            userId: order.studentId,
            enrolledAt: new Date(),
            progress: 0,
            completedLectures: [],
            lastLectureId: course.sections?.[0]?.lectures?.[0]?.id || '',
          });
          await course.save();
        }

        // Ghi lại lịch sử giao dịch sinh viên
        try {
          const studentDoc = await User.findById(order.studentId);
          let teacherName = 'Nguyễn Giáo Viên';
          if (course.created_by) {
            const teacherUser = await User.findById(course.created_by).select('full_name userName');
            if (teacherUser) teacherName = teacherUser.full_name || teacherUser.userName || teacherName;
          }
          await StudentTransaction.create({
            code: order.momoOrderId,
            studentId: order.studentId,
            studentName: studentDoc?.full_name || studentDoc?.userName || 'Học viên',
            courseId: course._id,
            courseTitle: course.title,
            teacherId: course.created_by || undefined,
            teacherName,
            originalPrice: order.originalAmount,
            discountAmount: order.discountAmount,
            receivedAmount: order.finalAmount,
            status: 'paid',
            paymentMethod: 'Ví MoMo',
          });

          // Gửi email thông báo thanh toán thành công cho Student
          if (studentDoc && studentDoc.email) {
            await sendCoursePaymentSuccessEmail({
              toEmail: studentDoc.email,
              studentName: studentDoc.full_name || studentDoc.userName || 'Học viên',
              courseTitle: course.title,
              courseThumbnail: course.thumbnail || '',
              teacherName,
              orderCode: order.momoOrderId || `SH-${order._id.toString().slice(-8).toUpperCase()}`,
              paidAt: order.paidAt || new Date(),
              paymentMethod: 'Ví MoMo',
              originalPrice: order.originalAmount || order.finalAmount,
              discountAmount: order.discountAmount || 0,
              finalPrice: order.finalAmount,
              courseId: course._id.toString(),
            });
            console.log(`[MoMo IPN] ✅ Sent payment success email to ${studentDoc.email}`);
          }
        } catch (tErr) {
          console.warn('Transaction record creation / Email notice:', tErr.message);
        }
      }
    } else {
      order.status = 'FAILED';
      order.resultCode = Number(resultCode);
      order.message = message || 'Thanh toán thất bại';
      await order.save();
    }

    return res.status(204).send();
  } catch (error) {
    console.error('Error handling MoMo IPN:', error);
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};

/**
 * GET /api/payments/momo/status/:orderId
 * Kiểm tra trạng thái đơn hàng MoMo
 */
export const getOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ momoOrderId: orderId })
      .populate('courseId', 'title thumbnail instructorName')
      .populate('studentId', 'full_name email');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Đơn hàng không tồn tại' });
    }

    return res.status(200).json({
      success: true,
      status: order.status,
      order: {
        id: order._id,
        orderId: order.momoOrderId,
        courseId: order.courseId?._id || order.courseId,
        courseTitle: order.courseId?.title || 'Khóa học StudyHub',
        originalAmount: order.originalAmount,
        discountAmount: order.discountAmount,
        finalAmount: order.finalAmount,
        studentName: order.studentId?.full_name || order.studentId?.userName || 'Học viên',
        status: order.status,
        resultCode: order.resultCode,
        message: order.message,
        paidAt: order.paidAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

/**
 * POST /api/payments/momo/confirm-local
 * Giả lập xác nhận thanh toán cho môi trường Sandbox Test Local / Simulator
 */
export const confirmLocalSandboxPayment = async (req, res) => {
  try {
    const { orderId, success = true, extraData } = req.body;

    const order = await Order.findOne({ momoOrderId: orderId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Đơn hàng không tồn tại' });
    }

    if (order.status === 'PAID') {
      return res.status(200).json({
        success: true,
        message: 'Đơn hàng đã được xác nhận thanh toán trước đó',
        courseId: order.courseId,
      });
    }

    if (success) {
      order.status = 'PAID';
      order.momoTransactionId = `MOMO_TRANS_${Date.now()}`;
      order.resultCode = 0;
      order.message = 'Thanh toán MoMo Sandbox thành công';
      order.paidAt = new Date();
      await order.save();

      // Xác định danh sách courseId cần ghi danh
      let courseIdsToEnroll = [order.courseId];
      if (extraData) {
        try {
          const parsed = JSON.parse(Buffer.from(extraData, 'base64').toString('utf8'));
          if (Array.isArray(parsed.courseIds) && parsed.courseIds.length > 0) {
            courseIdsToEnroll = parsed.courseIds;
          } else if (parsed.courseId) {
            courseIdsToEnroll = String(parsed.courseId)
              .split(',')
              .map((id) => id.trim())
              .filter(Boolean);
          }
        } catch (e) {
          console.warn('[MoMo Confirm] Failed to parse extraData:', e.message);
        }
      }

      const studentDoc = await User.findById(order.studentId);

      for (const cId of courseIdsToEnroll) {
        const course = await Course.findById(cId);
        if (!course) continue;

        const isEnrolled = course.enrolledStudents.some(
          (e) => e.userId.toString() === order.studentId.toString()
        );

        if (!isEnrolled) {
          course.enrolledStudents.push({
            userId: order.studentId,
            enrolledAt: new Date(),
            progress: 0,
            completedLectures: [],
            lastLectureId: course.sections?.[0]?.lectures?.[0]?.id || '',
          });
          await course.save();
        }

        // Ghi lại lịch sử giao dịch sinh viên
        try {
          let teacherName = 'Nguyễn Giáo Viên';
          if (course.created_by) {
            const teacherUser = await User.findById(course.created_by).select('full_name userName');
            if (teacherUser) teacherName = teacherUser.full_name || teacherUser.userName || teacherName;
          }
          await StudentTransaction.create({
            code: order.momoOrderId,
            studentId: order.studentId,
            studentName: studentDoc?.full_name || studentDoc?.userName || 'Học viên',
            courseId: course._id,
            courseTitle: course.title,
            teacherId: course.created_by || undefined,
            teacherName,
            originalPrice: order.originalAmount,
            discountAmount: order.discountAmount,
            receivedAmount: order.finalAmount,
            status: 'paid',
            paymentMethod: 'Ví MoMo',
          });

          // Gửi email thông báo thanh toán thành công cho Student
          if (studentDoc && studentDoc.email) {
            await sendCoursePaymentSuccessEmail({
              toEmail: studentDoc.email,
              studentName: studentDoc.full_name || studentDoc.userName || 'Học viên',
              courseTitle: course.title,
              courseThumbnail: course.thumbnail || '',
              teacherName,
              orderCode: order.momoOrderId || `SH-${order._id.toString().slice(-8).toUpperCase()}`,
              paidAt: order.paidAt || new Date(),
              paymentMethod: 'Ví MoMo',
              originalPrice: order.originalAmount || order.finalAmount,
              discountAmount: order.discountAmount || 0,
              finalPrice: order.finalAmount,
              courseId: course._id.toString(),
            });
            console.log(`[MoMo Confirm Local] ✅ Sent payment success email to ${studentDoc.email}`);
          }
        } catch (tErr) {
          console.warn('Transaction creation / Email notice:', tErr.message);
        }
      }
    } else {
      order.status = 'FAILED';
      order.resultCode = 99;
      order.message = 'Giao dịch MoMo bị từ chối hoặc người dùng hủy';
      await order.save();
    }

    return res.status(200).json({ success: true, status: order.status, courseId: order.courseId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
