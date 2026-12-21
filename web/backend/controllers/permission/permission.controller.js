import Resource from '../../models/permission/resource.model.js';
import RolePermission from '../../models/permission/rolePermission.model.js';
import UserPermissionOverride from '../../models/permission/userPermissionOverride.model.js';
import PermissionAuditLog from '../../models/permission/permissionAuditLog.model.js';
import User from '../../models/user/user.model.js';
import {
  getAllEffectivePermissions,
  invalidateUserPermissionCache,
  invalidateAllPermissionCache
} from '../../services/permission/permission.service.js';

/**
 * GET /api/me/permissions
 * Get effective permissions map for currently logged-in user
 */
export async function getMyPermissions(req, res) {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Người dùng chưa đăng nhập' });
    }

    const userId = req.user._id || req.user.id;
    const role = req.user.role;

    const permissions = await getAllEffectivePermissions(userId, role);
    return res.status(200).json({
      success: true,
      userId,
      role,
      permissions
    });
  } catch (error) {
    console.error('getMyPermissions error:', error);
    return res.status(500).json({ message: 'Lỗi lấy thông tin phân quyền người dùng' });
  }
}

/**
 * GET /api/admin/permissions/matrix?role=student|teacher|admin
 * Get resources and current role default permissions matrix
 */
export async function getRolePermissionMatrix(req, res) {
  try {
    const { role = 'teacher' } = req.query;

    const resources = await Resource.find({}).sort({ portal_scope: 1, group: 1, name: 1 }).lean();
    const rolePerms = await RolePermission.find({ role }).lean();

    const permMap = new Map(rolePerms.map(p => [p.resource_key, p.level]));

    const matrix = resources.map(resData => ({
      key: resData.key,
      name: resData.name,
      group: resData.group,
      path: resData.path,
      hasCrud: resData.has_crud,
      allowedLevels: resData.allowed_levels,
      portalScope: resData.portal_scope,
      currentLevel: permMap.get(resData.key) || 'none'
    }));

    return res.status(200).json({
      success: true,
      role,
      matrix
    });
  } catch (error) {
    console.error('getRolePermissionMatrix error:', error);
    return res.status(500).json({ message: 'Lỗi lấy ma trận phân quyền vai trò' });
  }
}

/**
 * PUT /api/admin/permissions/role
 * Update default permission level for a role and resource
 */
export async function updateRolePermission(req, res) {
  try {
    const { role, resourceKey, level } = req.body;

    if (!role || !resourceKey || !level) {
      return res.status(400).json({ message: 'Thiếu thông tin bắt buộc: role, resourceKey, level' });
    }

    const resource = await Resource.findOne({ key: resourceKey });
    if (resource && resource.allowed_levels.length > 0 && !resource.allowed_levels.includes(level)) {
      return res.status(400).json({
        message: `Mức quyền '${level}' không hợp lệ cho tài nguyên '${resourceKey}'. Các mức hợp lệ: ${resource.allowed_levels.join(', ')}`
      });
    }

    const oldPerm = await RolePermission.findOne({ role, resource_key: resourceKey });
    const oldLevel = oldPerm ? oldPerm.level : null;

    const updated = await RolePermission.findOneAndUpdate(
      { role, resource_key: resourceKey },
      { role, resource_key: resourceKey, level },
      { upsert: true, new: true }
    );

    // Write audit log entry
    await PermissionAuditLog.create({
      actor_id: req.user._id,
      target_type: 'role',
      target_role: role,
      resource_key: resourceKey,
      old_level: oldLevel,
      new_level: level
    });

    // Invalidate global cache
    invalidateAllPermissionCache();

    return res.status(200).json({
      success: true,
      message: 'Cập nhật quyền vai trò thành công',
      data: updated
    });
  } catch (error) {
    console.error('updateRolePermission error:', error);
    return res.status(500).json({ message: 'Lỗi cập nhật quyền vai trò' });
  }
}

/**
 * GET /api/admin/permissions/user/:userId
 * Get user permission details including overrides vs role defaults
 */
export async function getUserPermissions(req, res) {
  try {
    const { userId } = req.params;

    const targetUser = await User.findById(userId).select('-password');
    if (!targetUser) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    const resources = await Resource.find({}).lean();
    const rolePerms = await RolePermission.find({ role: targetUser.role }).lean();
    const overrides = await UserPermissionOverride.find({ user_id: userId }).lean();

    const roleMap = new Map(rolePerms.map(r => [r.resource_key, r.level]));
    const overrideMap = new Map(overrides.map(o => [o.resource_key, o.level]));

    const details = resources.map(resData => {
      const roleLevel = roleMap.get(resData.key) || 'none';
      const overrideLevel = overrideMap.get(resData.key);
      const isOverridden = overrideLevel !== undefined;
      const effectiveLevel = isOverridden ? overrideLevel : roleLevel;

      return {
        resourceKey: resData.key,
        name: resData.name,
        group: resData.group,
        roleDefaultLevel: roleLevel,
        overrideLevel: overrideLevel || null,
        isOverridden,
        effectiveLevel
      };
    });

    return res.status(200).json({
      success: true,
      user: {
        id: targetUser._id,
        name: targetUser.full_name || targetUser.name,
        email: targetUser.email,
        role: targetUser.role
      },
      permissions: details
    });
  } catch (error) {
    console.error('getUserPermissions error:', error);
    return res.status(500).json({ message: 'Lỗi lấy thông tin phân quyền người dùng' });
  }
}

/**
 * PUT /api/admin/permissions/user/:userId
 * Set or update per-user permission override
 */
export async function updateUserOverride(req, res) {
  try {
    const { userId } = req.params;
    const { resourceKey, level } = req.body;

    if (!resourceKey || !level) {
      return res.status(400).json({ message: 'Thiếu thông tin bắt buộc: resourceKey, level' });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    const resource = await Resource.findOne({ key: resourceKey });
    if (resource && resource.allowed_levels.length > 0 && !resource.allowed_levels.includes(level)) {
      return res.status(400).json({
        message: `Mức quyền '${level}' không hợp lệ cho tài nguyên '${resourceKey}'`
      });
    }

    const oldOverride = await UserPermissionOverride.findOne({ user_id: userId, resource_key: resourceKey });
    const oldLevel = oldOverride ? oldOverride.level : null;

    const updated = await UserPermissionOverride.findOneAndUpdate(
      { user_id: userId, resource_key: resourceKey },
      {
        user_id: userId,
        resource_key: resourceKey,
        level,
        updated_by: req.user._id
      },
      { upsert: true, new: true }
    );

    // Audit log entry
    await PermissionAuditLog.create({
      actor_id: req.user._id,
      target_type: 'user',
      target_user_id: userId,
      resource_key: resourceKey,
      old_level: oldLevel,
      new_level: level
    });

    // Invalidate user permission cache
    invalidateUserPermissionCache(userId);

    return res.status(200).json({
      success: true,
      message: 'Đã cập nhật quyền ghi đè cho người dùng',
      data: updated
    });
  } catch (error) {
    console.error('updateUserOverride error:', error);
    return res.status(500).json({ message: 'Lỗi cập nhật ghi đè quyền người dùng' });
  }
}

/**
 * DELETE /api/admin/permissions/user/:userId/:resourceKey
 * Delete per-user override, reverting back to role default
 */
export async function deleteUserOverride(req, res) {
  try {
    const { userId, resourceKey } = req.params;

    const existing = await UserPermissionOverride.findOne({ user_id: userId, resource_key: resourceKey });
    if (!existing) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi ghi đè' });
    }

    await UserPermissionOverride.deleteOne({ user_id: userId, resource_key: resourceKey });

    // Audit log
    await PermissionAuditLog.create({
      actor_id: req.user._id,
      target_type: 'user',
      target_user_id: userId,
      resource_key: resourceKey,
      old_level: existing.level,
      new_level: 'reverted_to_role_default'
    });

    // Invalidate user permission cache
    invalidateUserPermissionCache(userId);

    return res.status(200).json({
      success: true,
      message: 'Đã hủy ghi đè, khôi phục theo vai trò gốc'
    });
  } catch (error) {
    console.error('deleteUserOverride error:', error);
    return res.status(500).json({ message: 'Lỗi hủy ghi đè quyền người dùng' });
  }
}

export default {
  getMyPermissions,
  getRolePermissionMatrix,
  updateRolePermission,
  getUserPermissions,
  updateUserOverride,
  deleteUserOverride
};
