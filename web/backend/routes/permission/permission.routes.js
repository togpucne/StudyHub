import express from 'express';
import { verifyToken, requireAdmin } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import {
  getMyPermissions,
  getRolePermissionMatrix,
  updateRolePermission,
  getUserPermissions,
  updateUserOverride,
  deleteUserOverride
} from '../../controllers/permission/permission.controller.js';

const router = express.Router();

// Current logged-in user permissions route
router.get('/me/permissions', verifyToken, getMyPermissions);

// Admin permission management routes
const adminPermissionGuard = [verifyToken, requireAdmin];

router.get('/admin/permissions/matrix', adminPermissionGuard, getRolePermissionMatrix);
router.put('/admin/permissions/role', adminPermissionGuard, updateRolePermission);
router.get('/admin/permissions/user/:userId', adminPermissionGuard, getUserPermissions);
router.put('/admin/permissions/user/:userId', adminPermissionGuard, updateUserOverride);
router.delete('/admin/permissions/user/:userId/:resourceKey', adminPermissionGuard, deleteUserOverride);

export default router;
