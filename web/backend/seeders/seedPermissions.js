import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Resource from '../models/permission/resource.model.js';
import RolePermission from '../models/permission/rolePermission.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const CRUD_LEVELS = ['none', 'view', 'edit', 'full', 'admin'];
const NON_CRUD_LEVELS = ['none', 'admin'];

export const INITIAL_RESOURCES = [
  // Teacher Portal
  { key: 't_overview', name: 'Tổng quan', group: 'GIẢNG DẠY', path: '/teacher/overview', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'admin', admin: 'admin' } },
  { key: 't_courses', name: 'Khóa học', group: 'GIẢNG DẠY', path: '/teacher/courses', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'full', admin: 'admin' } },
  { key: 't_bank', name: 'Ngân hàng câu hỏi', group: 'GIẢNG DẠY', path: '/teacher/question-bank', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'full', admin: 'admin' } },
  { key: 't_flashcards', name: 'Thẻ ghi', group: 'GIẢNG DẠY', path: '/teacher/flashcards', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'full', admin: 'admin' } },
  { key: 't_exams', name: 'Đề thi', group: 'GIẢNG DẠY', path: '/teacher/exams', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'full', admin: 'admin' } },
  { key: 't_chat', name: 'Trò chuyện', group: 'GIẢNG DẠY', path: '/teacher/chat', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'admin', admin: 'admin' } },
  { key: 't_cert', name: 'Chứng nhận', group: 'GIẢNG DẠY', path: '/teacher/certification', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'edit', admin: 'admin' } },
  { key: 't_stats', name: 'Thống kê', group: 'GIẢNG DẠY', path: '/teacher/statistics', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 't_wallet', name: 'Ví doanh thu', group: 'TÀI KHOẢN', path: '/teacher/wallet', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'admin', admin: 'admin' } },
  { key: 't_profile', name: 'Hồ sơ cá nhân', group: 'TÀI KHOẢN', path: '/teacher/profile', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'admin', admin: 'admin' } },
  { key: 't_fields', name: 'Lĩnh vực', group: 'CẤU HÌNH', path: '/teacher/fields', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'teacher', defaults: { student: 'none', teacher: 'full', admin: 'admin' } },

  // Student Portal
  { key: 's_courses', name: 'Khóa học', group: 'HỌC TẬP', path: '/student/courses', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'admin', teacher: 'admin', admin: 'admin' } },
  { key: 's_my_courses', name: 'Khóa học của tôi', group: 'HỌC TẬP', path: '/student/my-courses', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'admin', teacher: 'admin', admin: 'admin' } },
  { key: 's_flashcards', name: 'Thẻ ghi', group: 'HỌC TẬP', path: '/student/flashcards', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'edit', teacher: 'edit', admin: 'admin' } },
  { key: 's_fields', name: 'Lĩnh vực', group: 'HỌC TẬP', path: '/student/fields', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'admin', teacher: 'admin', admin: 'admin' } },
  { key: 's_favorites', name: 'Khóa học yêu thích', group: 'HỌC TẬP', path: '/student/favorites', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'admin', teacher: 'admin', admin: 'admin' } },
  { key: 's_badges', name: 'Huy hiệu', group: 'HỌC TẬP', path: '/student/badges', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'student', defaults: { student: 'admin', teacher: 'admin', admin: 'admin' } },

  // Admin Portal
  { key: 'a_overview', name: 'Tổng quan', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/overview', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_users', name: 'Người dùng', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/users', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_perm', name: 'Phân quyền', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/permissions', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_fields', name: 'Lĩnh vực', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/fields', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_certs', name: 'Chứng chỉ', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/certificates', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_roadmaps', name: 'Lộ trình', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/roadmaps', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_promotions', name: 'Khuyến mãi', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/promotions', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_vouchers', name: 'Khuyến mãi (Vouchers)', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/vouchers', has_crud: true, allowed_levels: CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_security', name: 'Bảo mật', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/security', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_docs', name: 'Kho tài liệu', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/documents', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } },
  { key: 'a_wallet_stats', name: 'Ví & Thống kê', group: 'QUẢN TRỊ HỆ THỐNG', path: '/admin/wallet-stats', has_crud: false, allowed_levels: NON_CRUD_LEVELS, portal_scope: 'admin', defaults: { student: 'none', teacher: 'none', admin: 'admin' } }
];

export async function seedPermissions() {
  try {
    console.log('[Seed] Seeding resources and role permissions...');

    for (const resData of INITIAL_RESOURCES) {
      await Resource.findOneAndUpdate(
        { key: resData.key },
        {
          key: resData.key,
          name: resData.name,
          group: resData.group,
          path: resData.path,
          has_crud: resData.has_crud,
          allowed_levels: resData.allowed_levels,
          portal_scope: resData.portal_scope
        },
        { upsert: true, new: true }
      );

      const roles = ['student', 'teacher', 'admin'];
      for (const role of roles) {
        const level = resData.defaults[role] || 'none';
        await RolePermission.findOneAndUpdate(
          { role, resource_key: resData.key },
          { role, resource_key: resData.key, level },
          { upsert: true, new: true }
        );
      }
    }

    console.log('[Seed] Permission seeding completed successfully!');
  } catch (error) {
    console.error('[Seed] Error seeding permissions:', error);
  }
}

if (process.argv[1] && process.argv[1].endsWith('seedPermissions.js')) {
  const dns = await import('dns');
  dns.default.setServers(['8.8.8.8', '1.1.1.1']);
  const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/studyhub';
  mongoose.connect(MONGO_URI)
    .then(async () => {
      await seedPermissions();
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to connect to MongoDB:', err);
      process.exit(1);
    });
}
