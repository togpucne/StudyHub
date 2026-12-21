import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRole?: "student" | "teacher" | "admin" | Array<"student" | "teacher" | "admin">;
  moduleKey?: string;
}

export function ProtectedRoute({ children, allowedRole, moduleKey }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const location = useLocation();

  const permissionKey = moduleKey || location.pathname;
  const { canAccess, isLoading: isPermLoading } = usePermission(permissionKey);

  if (isAuthLoading || isPermLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#0056D2] border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRole) {
    const roles = Array.isArray(allowedRole) ? allowedRole : [allowedRole];
    if (!roles.includes(user.role as any)) {
      if (user.role === "admin") {
        return <Navigate to="/admin" replace />;
      }
      if (user.role === "teacher") {
        return <Navigate to="/teacher" replace />;
      }
      return <Navigate to="/student/courses" replace />;
    }
  }

  // Real-time Permission Check: If level is set to "none", block access and render 403!
  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  return <>{children}</>;
}
