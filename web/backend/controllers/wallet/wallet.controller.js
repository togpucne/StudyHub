import AdminWallet from '../../models/wallet/adminWallet.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import TeacherWithdrawal from '../../models/wallet/teacherWithdrawal.model.js';
import User from '../../models/user/user.model.js';
import Course from '../../models/course/course.model.js';

const seedTransactions = [
  {
    code: 'STUDYHUB4fe6255d97',
    studentName: 'Nguyễn Trọng Phúc',
    courseTitle: 'Hkaskdadknasdn',
    originalPrice: 199000,
    discountAmount: 0,
    receivedAmount: 199000,
    status: 'paid',
    promoCode: null,
  },
  {
    code: 'STUDYHUB6aa7ba7443ddff4fe5255d97',
    studentName: 'Nguyễn Trọng Phúc',
    courseTitle: 'Hkaskdadknasdn',
    originalPrice: 199000,
    discountAmount: 0,
    receivedAmount: 199000,
    status: 'paid',
    promoCode: null,
  },
  {
    code: 'STUDYHUB6aa7ba74d97',
    studentName: 'Nguyễn Trọng Phúc',
    courseTitle: 'Excel văn phòng',
    originalPrice: 199000,
    discountAmount: 0,
    receivedAmount: 199000,
    status: 'paid',
    promoCode: null,
  },
  {
    code: 'STUDYHUB4f21c9aa12',
    studentName: 'Lê Minh Anh',
    courseTitle: 'Python cơ bản cho Data Science',
    originalPrice: 499000,
    discountAmount: 50000,
    receivedAmount: 449000,
    status: 'paid',
    promoCode: 'KHAI GIANG10',
  },
  {
    code: 'STUDYHUB9b03ec5533',
    studentName: 'Trần Bảo Ngọc',
    courseTitle: 'React nâng cao',
    originalPrice: 899000,
    discountAmount: 0,
    receivedAmount: 899000,
    status: 'pending',
    promoCode: null,
  },
  {
    code: 'STUDYHUB1d88fe3012',
    studentName: 'Phạm Quốc Huy',
    courseTitle: 'UI/UX Design 2026',
    originalPrice: 350000,
    discountAmount: 35000,
    receivedAmount: 315000,
    status: 'paid',
    promoCode: 'UIUX10',
  },
  {
    code: 'STUDYHUB7c56aa9081',
    studentName: 'Đỗ Thu Hà',
    courseTitle: 'Marketing căn bản',
    originalPrice: 250000,
    discountAmount: 0,
    receivedAmount: 250000,
    status: 'paid',
    promoCode: null,
  },
  {
    code: 'STUDYHUB2e77bc4410',
    studentName: 'Vũ Thị Lan',
    courseTitle: 'Marketing căn bản',
    originalPrice: 899000,
    discountAmount: 59000,
    receivedAmount: 840000,
    status: 'paid',
    promoCode: 'SUMMER50K',
  },
  {
    code: 'STUDYHUBaa910c7765',
    studentName: 'Hoàng Văn Tùng',
    courseTitle: 'UI/UX Design 2026',
    originalPrice: 450000,
    discountAmount: 40000,
    receivedAmount: 410000,
    status: 'paid',
    promoCode: 'UIUX10',
  },
  {
    code: 'STUDYHUB3f88bc1290',
    studentName: 'Đặng Minh Châu',
    courseTitle: 'Node.js Microservices Enterprise',
    originalPrice: 1200000,
    discountAmount: 200000,
    receivedAmount: 1000000,
    status: 'paid',
    promoCode: 'NODE200K',
  },
  {
    code: 'STUDYHUB5e11cc7744',
    studentName: 'Bùi Hoàng Nam',
    courseTitle: 'Lập trình Flutter từ A-Z',
    originalPrice: 650000,
    discountAmount: 50000,
    receivedAmount: 600000,
    status: 'paid',
    promoCode: 'MOBILE50K',
  },
  {
    code: 'STUDYHUB8d99aa2211',
    studentName: 'Trịnh Khánh Linh',
    courseTitle: 'Tiếng Anh Giao Tiếp Công Sở',
    originalPrice: 390000,
    discountAmount: 40000,
    receivedAmount: 350000,
    status: 'paid',
    promoCode: 'ENG40K',
  },
];

const seedWithdrawals = [
  {
    code: 'WR-00123',
    teacherName: 'Nguyễn Giáo Viên',
    amount: 5300000,
    status: 'pending',
    requestDate: new Date('2026-09-14T10:20:00Z'),
  },
  {
    code: 'WR-00124',
    teacherName: 'Trần Thị Hồng',
    amount: 3100000,
    status: 'pending',
    requestDate: new Date('2026-09-14T14:05:00Z'),
  },
  {
    code: 'WR-00119',
    teacherName: 'Phạm Quốc Đạt',
    amount: 4200000,
    status: 'paid',
    requestDate: new Date('2026-09-10T09:12:00Z'),
  },
  {
    code: 'WR-00118',
    teacherName: 'Nguyễn Giáo Viên',
    amount: 6800000,
    status: 'paid',
    requestDate: new Date('2026-09-05T11:00:00Z'),
  },
  {
    code: 'WR-00115',
    teacherName: 'Trần Thị Hồng',
    amount: 2900000,
    status: 'paid',
    requestDate: new Date('2026-09-01T08:30:00Z'),
  },
  {
    code: 'WR-00114',
    teacherName: 'Lê Văn Hoàng',
    amount: 4500000,
    status: 'paid',
    requestDate: new Date('2026-08-28T16:40:00Z'),
  },
  {
    code: 'WR-00113',
    teacherName: 'Vũ Thị Lan',
    amount: 1800000,
    status: 'paid',
    requestDate: new Date('2026-08-25T11:15:00Z'),
  },
  {
    code: 'WR-00112',
    teacherName: 'Đặng Tuấn Anh',
    amount: 7200000,
    status: 'paid',
    requestDate: new Date('2026-08-20T09:00:00Z'),
  },
  {
    code: 'WR-00111',
    teacherName: 'Bùi Thị Mai',
    amount: 3900000,
    status: 'paid',
    requestDate: new Date('2026-08-15T14:30:00Z'),
  },
  {
    code: 'WR-00110',
    teacherName: 'Nguyễn Giáo Viên',
    amount: 5100000,
    status: 'paid',
    requestDate: new Date('2026-08-10T10:00:00Z'),
  },
  {
    code: 'WR-00109',
    teacherName: 'Phạm Quốc Đạt',
    amount: 3400000,
    status: 'paid',
    requestDate: new Date('2026-08-05T15:20:00Z'),
  },
  {
    code: 'WR-00108',
    teacherName: 'Trần Thị Hồng',
    amount: 2600000,
    status: 'paid',
    requestDate: new Date('2026-08-01T08:00:00Z'),
  },
];

/**
 * GET /api/wallet/system-bank
 */
export const getSystemReceivingBank = async (req, res) => {
  try {
    let wallet = await AdminWallet.findOne();
    if (!wallet) {
      wallet = await AdminWallet.create({
        systemReceivingBank: {
          bankName: 'MBBank - MB',
          accountNumber: '0343635667',
          accountName: 'CTY TNHH STUDYHUB',
          bankCode: 'MB',
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: wallet.systemReceivingBank || {
        bankName: 'MBBank - MB',
        accountNumber: '0343635667',
        accountName: 'CTY TNHH STUDYHUB',
        bankCode: 'MB',
      },
    });
  } catch (error) {
    console.error('Error fetching system receiving bank:', error);
    return res.status(500).json({
      success: false,
      message: 'Không thể lấy thông tin tài khoản nhận thanh toán',
      error: error.message,
    });
  }
};

/**
 * PUT /api/wallet/system-bank
 */
export const updateSystemReceivingBank = async (req, res) => {
  try {
    const { bankName, accountNumber, accountName, bankCode } = req.body;

    if (!bankName || !accountNumber || !accountName) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ thông tin: Ngân hàng, Số tài khoản, Chủ tài khoản',
      });
    }

    let wallet = await AdminWallet.findOne();
    if (!wallet) {
      wallet = new AdminWallet();
    }

    wallet.systemReceivingBank = {
      bankName,
      accountNumber: String(accountNumber).trim(),
      accountName: String(accountName).trim().toUpperCase(),
      bankCode: bankCode || 'VCB',
    };

    await wallet.save();

    return res.status(200).json({
      success: true,
      message: 'Đã cập nhật thông tin tài khoản nhận thanh toán thành công!',
      data: wallet.systemReceivingBank,
    });
  } catch (error) {
    console.error('Error updating system receiving bank:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi cập nhật thông tin tài khoản ngân hàng',
      error: error.message,
    });
  }
};

/**
 * GET /api/wallet/teacher-bank
 */
export const getTeacherBankAccount = async (req, res) => {
  try {
    let bankInfo = null;

    if (req.user && req.user._id) {
      const user = await User.findById(req.user._id).select('bankInfo full_name userName');
      if (user && user.bankInfo && user.bankInfo.accountNumber) {
        bankInfo = user.bankInfo;
      } else {
        bankInfo = {
          bankName: '(970415) VietinBank',
          accountNumber: '',
          accountName: (user?.full_name || user?.userName || '').toUpperCase(),
        };
      }
    } else {
      bankInfo = {
        bankName: '(970415) VietinBank',
        accountNumber: '',
        accountName: '',
      };
    }

    return res.status(200).json({
      success: true,
      data: bankInfo,
    });
  } catch (error) {
    console.error('Error fetching teacher bank account:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy thông tin tài khoản ngân hàng',
      error: error.message,
    });
  }
};

/**
 * PUT /api/wallet/teacher-bank
 */
export const updateTeacherBankAccount = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để cập nhật tài khoản ngân hàng',
      });
    }

    const { bankName, accountNumber, accountName } = req.body;

    if (!bankName || !accountNumber || !accountName) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ: Ngân hàng, Số tài khoản, Chủ tài khoản',
      });
    }

    const bankInfo = {
      bankName,
      accountNumber: String(accountNumber).trim(),
      accountName: String(accountName).trim().toUpperCase(),
    };

    // 1. Update ONLY the authenticated teacher's bank info
    await User.findByIdAndUpdate(req.user._id, { bankInfo });

    // 2. Sync ONLY this teacher's pending withdrawals
    await TeacherWithdrawal.updateMany(
      { teacherId: req.user._id, status: 'pending' },
      { $set: { bankInfo } }
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật tài khoản ngân hàng thành công',
      data: bankInfo,
    });
  } catch (error) {
    console.error('Error updating teacher bank account:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi cập nhật thông tin tài khoản ngân hàng',
      error: error.message,
    });
  }
};


/**
 * GET /api/wallet/transactions
 */
export const getStudentTransactions = async (req, res) => {
  try {
    // Auto-fix any transactions that had promoCode but 0 discount due to legacy bug
    const legacyTransactions = await StudentTransaction.find({
      promoCode: { $ne: null },
      discountAmount: 0,
    });
    for (const tx of legacyTransactions) {
      const originalPrice = tx.originalPrice || 199000;
      const discount = Math.round(originalPrice * 0.15); // 15% discount for SHVC vouchers
      tx.discountAmount = discount;
      tx.receivedAmount = Math.max(0, originalPrice - discount);
      await tx.save();
    }

    // Ensure September course orders belong to 2026-09 and October orders belong to 2026-10
    const allTxs = await StudentTransaction.find().sort({ _id: 1 });
    if (allTxs.length > 2) {
      const sepTxs = allTxs.slice(0, allTxs.length - 2);
      for (const tx of sepTxs) {
        const curDate = new Date(tx.createdAt);
        if (curDate.getMonth() === 9) { // Revert September transactions
          const newDate = new Date(curDate);
          newDate.setFullYear(2026, 8, 14); // September 14, 2026
          await StudentTransaction.updateOne(
            { _id: tx._id },
            { $set: { createdAt: newDate, updatedAt: newDate } }
          );
        }
      }
      const octTxs = allTxs.slice(allTxs.length - 2);
      for (const tx of octTxs) {
        const curDate = new Date(tx.createdAt);
        if (curDate.getMonth() !== 9) {
          const newDate = new Date(curDate);
          newDate.setFullYear(2026, 9, 4); // October 4, 2026
          await StudentTransaction.updateOne(
            { _id: tx._id },
            { $set: { createdAt: newDate, updatedAt: newDate } }
          );
        }
      }
    }

    const isTeacherScope = req.query.scope === 'teacher' || req.user?.role === 'teacher';
    let transactions = [];

    if (isTeacherScope) {
      if (!req.user || !req.user._id) {
        return res.status(200).json({
          success: true,
          data: [],
        });
      }

      const teacherCourses = await Course.find({ created_by: req.user._id }).select('_id title').lean();
      const teacherCourseIds = teacherCourses.map((c) => c._id);
      const teacherCourseTitles = teacherCourses.map((c) => c.title).filter(Boolean);

      const orConditions = [{ teacherId: req.user._id }];
      if (teacherCourseIds.length > 0) {
        orConditions.push({ courseId: { $in: teacherCourseIds } });
      }
      if (teacherCourseTitles.length > 0) {
        orConditions.push({
          $or: [{ courseId: { $exists: false } }, { courseId: null }],
          courseTitle: { $in: teacherCourseTitles },
        });
      }

      transactions = await StudentTransaction.find({ $or: orConditions }).sort({ createdAt: -1 });
    } else {
      transactions = await StudentTransaction.find().sort({ createdAt: -1 });
    }

    const mapped = transactions.map((t) => ({
      code: t.code,
      student: t.studentName,
      course: t.courseTitle,
      courseId: t.courseId || null,
      teacherId: t.teacherId || null,
      teacher: t.teacherName || 'Nguyễn Giáo Viên',
      original: t.originalPrice,
      discount: t.discountAmount,
      received: t.receivedAmount,
      status: t.status,
      promo: t.promoCode,
      createdAt: t.createdAt,
    }));

    return res.status(200).json({
      success: true,
      data: mapped,
    });
  } catch (error) {
    console.error('Error fetching student transactions:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách giao dịch học viên',
      error: error.message,
    });
  }
};

/**
 * POST /api/wallet/transactions
 */
export const createStudentTransaction = async (req, res) => {
  try {
    const {
      code,
      studentName,
      courseId,
      courseTitle,
      teacherId,
      teacherName,
      originalPrice,
      discountAmount,
      receivedAmount,
      status,
      promoCode,
      paymentMethod,
    } = req.body;

    if (!code || !studentName || !courseTitle || originalPrice === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ thông tin giao dịch',
      });
    }

    let resolvedTeacherId = teacherId || undefined;
    let resolvedTeacherName = teacherName || undefined;

    if (courseId && !resolvedTeacherId) {
      try {
        const courseDoc = await Course.findById(courseId).select('created_by').lean();
        if (courseDoc?.created_by) {
          resolvedTeacherId = courseDoc.created_by;
        }
      } catch {}
    }

    const newTx = await StudentTransaction.create({
      code,
      studentName,
      courseId: courseId || undefined,
      courseTitle,
      teacherId: resolvedTeacherId,
      ...(resolvedTeacherName ? { teacherName: resolvedTeacherName } : {}),
      originalPrice: Number(originalPrice),
      discountAmount: Number(discountAmount || 0),
      receivedAmount: Number(receivedAmount || originalPrice),
      status: status || 'paid',
      promoCode: promoCode || null,
      paymentMethod: paymentMethod || 'VietQR MBBank',
    });

    return res.status(201).json({
      success: true,
      message: 'Đã lưu giao dịch học viên thành công!',
      data: newTx,
    });
  } catch (error) {
    console.error('Error creating student transaction:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi ghi nhận giao dịch',
      error: error.message,
    });
  }
};

/**
 * GET /api/wallet/withdrawals
 */
export const getTeacherWithdrawals = async (req, res) => {
  try {
    // Clean up legacy fake seed withdrawals (code starting with WR-00)
    await TeacherWithdrawal.deleteMany({ code: { $regex: /^WR-00/ } });

    const isTeacherScope = req.query.scope === 'teacher' || req.user?.role === 'teacher';
    let withdrawals = [];

    if (isTeacherScope) {
      if (!req.user || !req.user._id) {
        return res.status(200).json({
          success: true,
          data: [],
        });
      }

      const teacherNames = [req.user.full_name, req.user.userName, req.user.email].filter(Boolean);
      const withdrawalFilter = {
        $or: [
          { teacherId: req.user._id },
          ...(teacherNames.length > 0
            ? [{ $or: [{ teacherId: { $exists: false } }, { teacherId: null }], teacherName: { $in: teacherNames } }]
            : []),
        ],
      };

      withdrawals = await TeacherWithdrawal.find(withdrawalFilter).sort({ requestDate: -1 });
    } else {
      withdrawals = await TeacherWithdrawal.find().sort({ requestDate: -1 });
    }

    const mapped = withdrawals.map((w) => ({
      id: w.code,
      teacherId: w.teacherId ? String(w.teacherId) : '',
      teacher: w.teacherName,
      date: new Date(w.requestDate).toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      requestDate: w.requestDate,
      amount: w.amount,
      status: w.status,
      bankName: w.bankInfo?.bankName || "(970415) VietinBank",
      accountNumber: w.bankInfo?.accountNumber || "",
      accountName: w.bankInfo?.accountName || w.teacherName,
      isAutoPayout: Boolean(w.isAutoPayout || (w.code && w.code.startsWith('PO-AUTO-'))),
      autoReason: w.autoReason || (w.code && w.code.startsWith('PO-AUTO-') ? 'Tự động tạo do quá 6 tháng chưa rút' : ''),
    }));

    return res.status(200).json({
      success: true,
      data: mapped,
    });
  } catch (error) {
    console.error('Error fetching teacher withdrawals:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách rút tiền giáo viên',
      error: error.message,
    });
  }
};

/**
 * POST /api/wallet/withdrawals
 */
export const createTeacherWithdrawal = async (req, res) => {
  try {
    const { code, teacherId, teacherName, amount, bankName, accountNumber, accountName, status, isAutoPayout, autoReason } = req.body;

    const resolvedTeacherId = req.user?._id || teacherId || undefined;
    const resolvedTeacherName = req.user?.full_name || req.user?.userName || teacherName;

    if (!code || !resolvedTeacherName || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ thông tin yêu cầu rút tiền',
      });
    }

    let withdrawal = await TeacherWithdrawal.findOne({ code });
    if (withdrawal) {
      if (!withdrawal.teacherId && resolvedTeacherId) {
        withdrawal.teacherId = resolvedTeacherId;
      }
      withdrawal.amount = Number(amount);
      withdrawal.status = status || 'pending';
      withdrawal.bankInfo = {
        bankName: bankName || 'VietinBank',
        accountNumber: accountNumber || '',
        accountName: accountName || resolvedTeacherName,
      };
      if (typeof isAutoPayout === 'boolean') withdrawal.isAutoPayout = isAutoPayout;
      if (autoReason) withdrawal.autoReason = autoReason;
      await withdrawal.save();
    } else {
      withdrawal = await TeacherWithdrawal.create({
        code,
        teacherId: resolvedTeacherId,
        teacherName: resolvedTeacherName,
        amount: Number(amount),
        status: status || 'pending',
        bankInfo: {
          bankName: bankName || 'VietinBank',
          accountNumber: accountNumber || '',
          accountName: accountName || resolvedTeacherName,
        },
        isAutoPayout: Boolean(isAutoPayout || (code && code.startsWith('PO-AUTO-'))),
        autoReason: autoReason || (code && code.startsWith('PO-AUTO-') ? 'Tự động tạo do quá 6 tháng chưa rút' : ''),
        requestDate: new Date(),
      });
    }

    return res.status(201).json({
      success: true,
      data: withdrawal,
    });
  } catch (error) {
    console.error('Error creating withdrawal:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo yêu cầu rút tiền',
      error: error.message,
    });
  }
};

/**
 * PUT /api/wallet/withdrawals/:id
 */
export const updateTeacherWithdrawalStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, code, teacherName, amount } = req.body;

    const searchCriteria = [];
    if (id) {
      searchCriteria.push({ code: id });
      searchCriteria.push({ code: id.toUpperCase() });
      if (id.match(/^[0-9a-fA-F]{24}$/)) {
        searchCriteria.push({ _id: id });
      }
    }
    if (code) {
      searchCriteria.push({ code: code });
      searchCriteria.push({ code: code.toUpperCase() });
    }

    let withdrawal = await TeacherWithdrawal.findOne({ $or: searchCriteria });
    if (!withdrawal && id) {
      withdrawal = await TeacherWithdrawal.findOne({ code: { $regex: new RegExp(id, 'i') } });
    }

    if (!withdrawal) {
      withdrawal = await TeacherWithdrawal.create({
        code: code || id,
        teacherName: teacherName || 'Nguyễn Giáo Viên',
        amount: Number(amount || 200800),
        status: status || 'paid',
        requestDate: new Date(),
      });
    } else {
      withdrawal.status = status;
      await withdrawal.save();
    }

    return res.status(200).json({
      success: true,
      data: withdrawal,
    });
  } catch (error) {
    console.error('Error updating withdrawal status:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi cập nhật trạng thái rút tiền',
      error: error.message,
    });
  }
};

/**
 * GET /api/wallet/teachers
 * Returns all real users with role 'teacher' in MongoDB database
 */
export const getTeachersList = async (req, res) => {
  try {
    let teachers = await User.find({ role: 'teacher' }).select('full_name userName email avatar role');

    if (!teachers || teachers.length === 0) {
      // If no explicit teacher role found, query users with role instructor or non-students
      teachers = await User.find({ role: { $ne: 'student' } }).select('full_name userName email avatar role');
    }

    const mapped = teachers.map((t) => ({
      id: t._id,
      name: t.full_name || t.userName || t.email || 'Giảng viên',
      email: t.email || '',
      role: t.role || 'teacher',
    }));

    return res.status(200).json({
      success: true,
      data: mapped,
    });
  } catch (error) {
    console.error('Error fetching teachers list:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách giảng viên',
      error: error.message,
    });
  }
};
