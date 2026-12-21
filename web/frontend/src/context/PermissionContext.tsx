import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { permissionApiService, PermissionLevel } from "../services/permission/permission.service";
import { useAuth } from "./AuthContext";

export const PERMISSION_RANK: Record<PermissionLevel, number> = {
  none: 0,
  view: 1,
  edit: 2,
  full: 3,
  admin: 4,
};

interface PermissionContextType {
  permissions: Record<string, PermissionLevel>;
  loading: boolean;
  hasPermission: (resourceKey: string, action?: PermissionLevel) => boolean;
  refreshPermissions: () => Promise<void>;
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined);

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<Record<string, PermissionLevel>>({});
  const [loading, setLoading] = useState<boolean>(true);

  const fetchPermissions = useCallback(async () => {
    if (!user) {
      setPermissions({});
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const permsMap = await permissionApiService.getMyPermissions();
      setPermissions(permsMap);
    } catch (err) {
      console.error("Error fetching permissions:", err);
      setPermissions({});
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPermissions();

    const handleUpdate = () => {
      fetchPermissions();
    };

    window.addEventListener("permission_update", handleUpdate);
    return () => {
      window.removeEventListener("permission_update", handleUpdate);
    };
  }, [fetchPermissions]);

  const hasPermission = useCallback(
    (resourceKey: string, action: PermissionLevel = "view"): boolean => {
      if (loading) return false; // Fail closed while loading
      const currentLevel = permissions[resourceKey] || "none";
      const userRank = PERMISSION_RANK[currentLevel] ?? 0;
      const requiredRank = PERMISSION_RANK[action] ?? 0;
      return userRank >= requiredRank;
    },
    [permissions, loading]
  );

  return (
    <PermissionContext.Provider
      value={{
        permissions,
        loading,
        hasPermission,
        refreshPermissions: fetchPermissions,
      }}
    >
      {children}
    </PermissionContext.Provider>
  );
};

export function usePermissions() {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error("usePermissions must be used within a PermissionProvider");
  }
  return context;
}

export function usePermission(resourceKey: string, action: PermissionLevel = "view"): boolean {
  const { hasPermission } = usePermissions();
  return hasPermission(resourceKey, action);
}

interface CanProps {
  resource: string;
  action?: PermissionLevel;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const Can: React.FC<CanProps> = ({ resource, action = "view", fallback = null, children }) => {
  const allowed = usePermission(resource, action);
  if (!allowed) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
};

export default PermissionContext;
