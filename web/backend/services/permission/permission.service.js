import Resource from '../../models/permission/resource.model.js';
import RolePermission from '../../models/permission/rolePermission.model.js';
import UserPermissionOverride from '../../models/permission/userPermissionOverride.model.js';

export const RANK = {
  none: 0,
  view: 1,
  edit: 2,
  full: 3,
  admin: 4
};

// Simple in-memory cache: userId -> { timestamp, data }
const permissionCache = new Map();
const CACHE_TTL_MS = 60 * 1000; // 60 seconds TTL

/**
 * Invalidate permission cache for a specific user or all users
 */
export function invalidateUserPermissionCache(userId) {
  if (userId) {
    permissionCache.delete(userId.toString());
  } else {
    permissionCache.clear();
  }
}

export function invalidateAllPermissionCache() {
  permissionCache.clear();
}

/**
 * Get effective permission level for a single user, role, and resourceKey
 */
export async function getEffectiveLevel(userId, role, resourceKey) {
  if (!resourceKey) return 'none';

  // Check user-specific override first if userId is provided
  if (userId) {
    const override = await UserPermissionOverride.findOne({
      user_id: userId,
      resource_key: resourceKey
    }).lean();

    if (override && override.level) {
      return override.level;
    }
  }

  // Fallback to role default
  if (role) {
    const rolePerm = await RolePermission.findOne({
      role: role,
      resource_key: resourceKey
    }).lean();

    if (rolePerm && rolePerm.level) {
      return rolePerm.level;
    }
  }

  return 'none';
}

/**
 * Compare permission level rank against required action rank
 */
export function can(userLevel, requiredAction) {
  const currentRank = RANK[userLevel] ?? 0;
  const requiredRank = RANK[requiredAction] ?? 0;
  return currentRank >= requiredRank;
}

/**
 * Get dictionary of all effective permissions for a user
 */
export async function getAllEffectivePermissions(userId, role) {
  const cacheKey = userId ? userId.toString() : `role_${role}`;
  const now = Date.now();

  const cached = permissionCache.get(cacheKey);
  if (cached && (now - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }

  const [resources, overrides, rolePerms] = await Promise.all([
    Resource.find({}).lean(),
    userId ? UserPermissionOverride.find({ user_id: userId }).lean() : Promise.resolve([]),
    role ? RolePermission.find({ role }).lean() : Promise.resolve([])
  ]);

  const overrideMap = new Map((overrides || []).map(o => [o.resource_key, o.level]));
  const roleMap = new Map((rolePerms || []).map(r => [r.resource_key, r.level]));

  const result = {};

  for (const res of resources) {
    const key = res.key;
    const effective = overrideMap.get(key) || roleMap.get(key) || 'none';
    result[key] = effective;
  }

  // Also process role defaults that might not be in resources collection yet
  for (const [key, level] of roleMap.entries()) {
    if (!result[key]) {
      result[key] = overrideMap.get(key) || level;
    }
  }

  // Store in cache
  permissionCache.set(cacheKey, {
    timestamp: now,
    data: result
  });

  return result;
}

export default {
  RANK,
  getEffectiveLevel,
  can,
  getAllEffectivePermissions,
  invalidateUserPermissionCache,
  invalidateAllPermissionCache
};
