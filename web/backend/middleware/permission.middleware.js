import { getEffectiveLevel, can } from '../services/permission/permission.service.js';

/**
 * Middleware to enforce RBAC + Per-User Override permissions on express routes
 * @param {string | string[]} resourceKey - Key of the target resource or list of candidate keys (e.g. 't_courses', ['s_flashcards', 't_flashcards'])
 * @param {string} action - Required level ('view' | 'edit' | 'full' | 'admin')
 */
export function requirePermission(resourceKey, action = 'view') {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Vui lòng đăng nhập để truy cập tài nguyên này' });
      }

      const userId = req.user._id || req.user.id;
      const role = req.user.role;

      const keys = Array.isArray(resourceKey) ? resourceKey : [resourceKey];
      let hasPerm = false;
      let effectiveLevel = 'none';

      for (const key of keys) {
        const level = await getEffectiveLevel(userId, role, key);
        if (can(level, action)) {
          hasPerm = true;
          effectiveLevel = level;
          break;
        }
      }

      if (!hasPerm) {
        return res.status(403).json({
          code: 'FORBIDDEN_INSUFFICIENT_PERMISSION',
          message: `Bạn không có quyền '${action}' trên tài nguyên '${keys.join(', ')}'.`
        });
      }

      req.permLevel = effectiveLevel;
      next();
    } catch (error) {
      console.error('requirePermission error:', error);
      return res.status(500).json({ message: 'Lỗi kiểm tra phân quyền hệ thống' });
    }
  };
}

export default requirePermission;
