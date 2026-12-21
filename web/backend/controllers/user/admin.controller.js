// Admin Controller — Lấy dữ liệu thật từ MongoDB
import User from '../../models/user/user.model.js';
import Course from '../../models/course/course.model.js';
import StudentTransaction from '../../models/wallet/studentTransaction.model.js';
import GoogleDriveSetting from '../../models/googleDrive/googleDriveSetting.model.js';
import DriveFile from '../../models/googleDrive/driveFile.model.js';
import * as driveService from '../../services/googleDrive/googleDrive.service.js';
import { google } from 'googleapis';

export const getAdminDashboard = async (req, res) => {
  try {
    const now = new Date();

    // Đầu tháng này & tháng trước để tính % tăng trưởng
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // ─── 1. Tổng người dùng ───────────────────────────────────────────
    const [totalUsers, studentsCount, teachersCount, adminsCount] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'teacher' }),
      User.countDocuments({ role: 'admin' }),
    ]);

    const usersThisMonth = await User.countDocuments({ created_at: { $gte: startOfThisMonth } });
    const usersLastMonth = await User.countDocuments({
      created_at: { $gte: startOfLastMonth, $lte: endOfLastMonth }
    });
    const userGrowth = usersLastMonth > 0
      ? Math.round(((usersThisMonth - usersLastMonth) / usersLastMonth) * 100)
      : 0;

    // ─── 2. Tổng khóa học ─────────────────────────────────────────────
    const [totalCourses, publishedCourses, draftCourses] = await Promise.all([
      Course.countDocuments(),
      Course.countDocuments({ status: { $in: ['published', 'active'] } }),
      Course.countDocuments({ status: 'draft' }),
    ]);

    const coursesThisMonth = await Course.countDocuments({ created_at: { $gte: startOfThisMonth } });
    const coursesLastMonth = await Course.countDocuments({
      created_at: { $gte: startOfLastMonth, $lte: endOfLastMonth }
    });
    const courseGrowth = coursesLastMonth > 0
      ? Math.round(((coursesThisMonth - coursesLastMonth) / coursesLastMonth) * 100)
      : 0;

    // ─── 3. Doanh thu tổng gốc (StudentTransaction — giống trang Dòng tiền) ────
    // Trang Dòng tiền dùng StudentTransaction.originalPrice (giá gốc trước khuyến mãi)
    const revenueAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$originalPrice' } } }
    ]);
    const totalRevenue = revenueAgg[0]?.total ?? 0;

    const revenueThisMonthAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: startOfThisMonth } } },
      { $group: { _id: null, total: { $sum: '$originalPrice' } } }
    ]);
    const revenueThisMonth = revenueThisMonthAgg[0]?.total ?? 0;

    const revenueLastMonthAgg = await StudentTransaction.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
      { $group: { _id: null, total: { $sum: '$originalPrice' } } }
    ]);
    const revenueLastMonth = revenueLastMonthAgg[0]?.total ?? 0;

    const revenueGrowth = revenueLastMonth > 0
      ? Math.round(((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100)
      : 0;

    // ─── 4. Lượt truy cập hôm nay (user login hôm nay qua last_login) ────
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

    const [todayVisits, yesterdayVisits, onlineNow] = await Promise.all([
      User.countDocuments({ last_login: { $gte: startOfToday } }),
      User.countDocuments({ last_login: { $gte: startOfYesterday, $lt: startOfToday } }),
      User.countDocuments({ is_online: true }),
    ]);
    const dailyGrowth = yesterdayVisits > 0
      ? Math.round(((todayVisits - yesterdayVisits) / yesterdayVisits) * 100)
      : 0;

    // ─── 5. Google Drive — lấy storageQuota thực từ Google Drive API ───
    let driveInfo = null;
    try {
      const driveSetting = await GoogleDriveSetting.findOne({ isActive: true }).lean();
      if (driveSetting) {
        const fileCount = await DriveFile.countDocuments({ driveSettingId: driveSetting._id });
        const pdfCount  = await DriveFile.countDocuments({ driveSettingId: driveSetting._id, mimeType: 'application/pdf' });

        let usedGB = 0, totalGB = 15, usedPercent = 0;
        let pdfGB = 0, videoGB = 0, backupGB = 0;

        try {
          // Gọi Google Drive API about.get — lấy storageQuota thật
          const { service } = await driveService.getActiveDriveService();
          if (service) {
            const aboutRes = await service.about.get({ fields: 'storageQuota' });
            const quota = aboutRes.data.storageQuota;
            // Google trả về bytes dưới dạng string
            const toGB = (bytes) => parseFloat((parseInt(bytes || '0') / (1024 ** 3)).toFixed(2));
            usedGB    = toGB(quota.usage ?? quota.usageInDrive ?? '0');
            totalGB   = quota.limit ? toGB(quota.limit) : 15; // 15 GB nếu không có giới hạn (Drive miễn phí)
            usedPercent = totalGB > 0 ? parseFloat(((usedGB / totalGB) * 100).toFixed(1)) : 0;

            // Phân loại theo mime từ DriveFile (vạn dùng được vì đây chỉ là ước tính)
            const driveFiles = await DriveFile.find({ driveSettingId: driveSetting._id }).lean();
            const totalLocal = driveFiles.reduce((s, f) => s + (f.fileSize || 0), 0);
            if (totalLocal > 0) {
              const pdfLocal   = driveFiles.filter(f => f.mimeType === 'application/pdf').reduce((s, f) => s + (f.fileSize || 0), 0);
              const videoLocal = driveFiles.filter(f => f.mimeType?.startsWith('video/')).reduce((s, f) => s + (f.fileSize || 0), 0);
              const backupLocal= driveFiles.filter(f => f.module === 'backup').reduce((s, f) => s + (f.fileSize || 0), 0);
              const toGB2 = (b) => parseFloat((b / (1024 ** 3)).toFixed(2));
              pdfGB    = toGB2(pdfLocal);
              videoGB  = toGB2(videoLocal);
              backupGB = toGB2(backupLocal);
            }
          }
        } catch (driveErr) {
          console.warn('[AdminDashboard] Could not fetch Drive quota:', driveErr.message);
        }

        driveInfo = {
          isConnected: true,
          email: driveSetting.googleEmail,
          rootFolderName: driveSetting.rootFolderName,
          usedGB,
          totalGB,
          usedPercent,
          pdfGB,
          videoGB,
          backupGB,
          fileCount,
        };
      }
    } catch (_) {
      // Drive info không bắt buộc — nếu lỗi thì bỏ qua
    }

    // ─── 6. Người dùng gần đây (5 người mới nhất) ────────────────────
    const recentUsers = await User.find()
      .sort({ created_at: -1 })
      .limit(5)
      .select('full_name email role created_at')
      .lean();

    return res.status(200).json({
      message: 'Admin Dashboard Data',
      stats: {
        totalUsers,
        studentsCount,
        teachersCount,
        adminsCount,
        userGrowth,

        totalCourses,
        publishedCourses,
        draftCourses,
        courseGrowth,

        totalRevenue,
        revenueThisMonth,
        revenueGrowth,

        todayVisits,
        onlineNow,
        dailyGrowth,
      },
      driveInfo,
      recentUsers: recentUsers.map(u => ({
        id: u._id,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        created_at: u.created_at,
      })),
    });
  } catch (error) {
    console.error('[AdminDashboard] Error:', error);
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};
