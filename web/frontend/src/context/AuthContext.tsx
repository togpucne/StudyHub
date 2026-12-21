import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { User, UserRole } from "@/types";
import { userService } from "@/services/user/user.service";
import {
  setAccessToken,
  setLoggingOut,
  refreshAccessTokenApi,
  apiClient,
} from "@/services/apiClient";
import { resetPermissionCache, fetchUserApiPermissions } from "@/hooks/usePermission";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  googleLogin: (payload: { email: string; full_name?: string; avatar?: string; phone?: string; google_id?: string }) => Promise<User>;
  register: (full_name: string, email: string, phone: string, password: string, role?: string) => Promise<User>;
  logout: () => Promise<void>;
  switchRole: (role: UserRole) => void;
  updateUser: (fields: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const mapBackendUser = (data: any): User => {
  let avatarUrl = data.avatar;
  if (!avatarUrl || avatarUrl.includes("dicebear") || avatarUrl.includes("account_first.jpg") || avatarUrl === "/default-avatar.svg" || avatarUrl === "") {
    avatarUrl = "/account_first.svg";
  }
  return {
    ...data,
    id: data._id || data.id || "u-student",
    name: data.name || data.full_name || data.email?.split("@")[0] || "Học viên",
    email: data.email || "student@studyhub.edu.vn",
    role: (data.role as UserRole) || "student",
    phone: data.phone ?? undefined,
    avatar: avatarUrl,
    department: data.department ?? undefined,
    major: (data.major || data.department) ?? undefined,
    fieldId: (typeof data.fieldId === "object" && data.fieldId !== null ? data.fieldId._id || data.fieldId.id : data.fieldId) || undefined,
    degree: data.degree ?? undefined,
    specialties: data.specialties ?? undefined,
    bio: data.bio ?? undefined,
    experience: data.experience ?? undefined,
    location: data.location ?? undefined,
    website: data.website ?? undefined,
  };
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem("studyhub_user");
      return stored ? mapBackendUser(JSON.parse(stored)) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => {
    const t = localStorage.getItem("studyhub_token");
    if (t) setAccessToken(t);
    return t;
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!localStorage.getItem("studyhub_token") && !!localStorage.getItem("studyhub_user");
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    // If no token exists at all in storage, immediately mark as guest (not loading)
    return !localStorage.getItem("studyhub_token");
  });

  // Restore session from httpOnly cookie & stored token on mount
  useEffect(() => {
    const initAuth = async () => {
      const storedUser = localStorage.getItem("studyhub_user");
      const storedToken = localStorage.getItem("studyhub_token");

      if (storedToken) {
        setAccessToken(storedToken);
        setToken(storedToken);
      }
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          const mapped = mapBackendUser(parsed);
          setUser(mapped);
          setIsAuthenticated(true);
        } catch {
          // ignore
        }
      }

      try {
        // Attempt silent refresh using httpOnly refresh token cookie or stored fallback
        const newAccessToken = await refreshAccessTokenApi();
        setToken(newAccessToken);

        // Luôn fetch profile mới nhất từ backend để đồng bộ avatar, role, coin, level...
        try {
          const profileData = await apiClient("/auth/profile");
          if (profileData) {
            const mapped = mapBackendUser(profileData);
            localStorage.setItem("studyhub_user", JSON.stringify(mapped));
            setUser(mapped);
          }
        } catch {
          if (storedUser) {
            const parsed = JSON.parse(storedUser);
            const mapped = mapBackendUser(parsed);
            setUser(mapped);
          }
        }
        setIsAuthenticated(true);
      } catch {
        // Silent refresh failed — check if existing token in storage is valid
        if (storedToken) {
          try {
            const profileData = await apiClient("/auth/profile");
            if (profileData) {
              const mapped = mapBackendUser(profileData);
              localStorage.setItem("studyhub_user", JSON.stringify(mapped));
              setUser(mapped);
              setIsAuthenticated(true);
            }
          } catch {
            if (!storedUser) {
              setAccessToken(null);
              setToken(null);
              setIsAuthenticated(false);
            }
          }
        } else {
          setAccessToken(null);
          setToken(null);
          setIsAuthenticated(false);
        }
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();

    // Listen to session expired event from apiClient
    const handleSessionExpiredEvent = () => {
      resetPermissionCache();
      setUser(null);
      setToken(null);
      setIsAuthenticated(false);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
      window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
    };

    window.addEventListener("auth_session_expired", handleSessionExpiredEvent);

    return () => {
      window.removeEventListener("auth_session_expired", handleSessionExpiredEvent);
    };
  }, []);

  // ── Online/Offline Heartbeat Polling ──────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated || !token) return;

    let heartbeatInterval: any = null;

    const startHeartbeat = () => {
      userService.sendHeartbeat();
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      heartbeatInterval = setInterval(() => {
        if (document.visibilityState === "visible") {
          userService.sendHeartbeat();
        }
      }, 20000);
    };

    const stopHeartbeat = () => {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        startHeartbeat();
      } else {
        stopHeartbeat();
      }
    };

    const handleBeforeUnload = () => {
      userService.sendOfflineBeacon();
    };

    startHeartbeat();

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      stopHeartbeat();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isAuthenticated, token]);

  const persist = (mappedUser: User, accessToken: string, refreshToken?: string) => {
    resetPermissionCache();
    setAccessToken(accessToken);
    localStorage.setItem("studyhub_user", JSON.stringify(mappedUser));
    if (refreshToken) {
      localStorage.setItem("studyhub_refresh_token", refreshToken);
    }
    setUser(mappedUser);
    setToken(accessToken);
    setIsAuthenticated(true);
    fetchUserApiPermissions().catch(() => {});
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
    window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
  };

  // ── Register ───────────────────────────────────────────────────────────────
  const register = async (full_name: string, email: string, phone: string, password: string, role?: string): Promise<User> => {
    setIsLoading(true);
    try {
      const data = await apiClient("/auth/register", {
        method: "POST",
        body: JSON.stringify({ full_name, email, phone: phone || undefined, password, role: role || undefined }),
        skipAuth: true,
      });

      const mappedUser = mapBackendUser(data);
      if (data.token) {
        persist(mappedUser, data.token, data.refreshToken);
      }
      setIsLoading(false);
      return mappedUser;
    } catch (err: any) {
      setIsLoading(false);
      if (err.message?.includes("fetch") || err.name === "TypeError") {
        throw new Error("Không thể kết nối đến máy chủ. Hãy kiểm tra Backend đang chạy.");
      }
      throw err;
    }
  };

  // ── Login ──────────────────────────────────────────────────────────────────
  const login = async (email: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const data = await apiClient("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
        skipAuth: true,
      });

      const mappedUser = mapBackendUser(data);
      persist(mappedUser, data.token, data.refreshToken);
      setIsLoading(false);
      return mappedUser;
    } catch (err: any) {
      setIsLoading(false);
      if (err.message?.includes("fetch") || err.name === "TypeError") {
        throw new Error("Không thể kết nối đến máy chủ. Hãy kiểm tra Backend đang chạy.");
      }
      throw err;
    }
  };

  // ── Logout ─────────────────────────────────────────────────────────────────
  const logout = async (): Promise<void> => {
    try {
      setLoggingOut(true);
      await apiClient("/auth/logout", {
        method: "POST",
        skipAuth: true,
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      try {
        resetPermissionCache();
        setAccessToken(null);
        localStorage.removeItem("studyhub_user");
        localStorage.removeItem("studyhub_token");
        localStorage.removeItem("studyhub_refresh_token");
        setUser(null);
        setToken(null);
        setIsAuthenticated(false);
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
        window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
      } catch (err) {
        console.warn("Lỗi dọn dẹp khi đăng xuất:", err);
      } finally {
        setTimeout(() => setLoggingOut(false), 1500);
      }
    }
  };

  // Switch active role (for testing between Student LMS & Teacher Studio)
  const switchRole = (newRole: UserRole) => {
    if (!user) return;
    resetPermissionCache();
    const updated = { ...user, role: newRole };
    localStorage.setItem("studyhub_user", JSON.stringify(updated));
    setUser(updated);
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
    window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
  };

  // Update user state dynamically across header & app
  const updateUser = (fields: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...fields };
      localStorage.setItem("studyhub_user", JSON.stringify(updated));
      return updated;
    });
  };

  // ── Google Login ───────────────────────────────────────────────────────────
  const googleLogin = async (payload: { email: string; full_name?: string; avatar?: string; phone?: string; google_id?: string }): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        const mappedUser = mapBackendUser(data);
        persist(mappedUser, data.token || "google_token", data.refreshToken);
        setIsLoading(false);
        return mappedUser;
      }

      setIsLoading(false);
      throw new Error(data.message || "Đăng nhập Google thất bại.");
    } catch (err: any) {
      setIsLoading(false);
      if (err.message?.includes("fetch") || err.name === "TypeError") {
        // Fallback local mock Google auth if backend offline
        const cleanEmail = payload.email.toLowerCase().trim();
        const cleanPhone = payload.phone?.trim();

        const storedUsersRaw = localStorage.getItem("studyhub_mock_users");
        const storedUsers: any[] = storedUsersRaw ? JSON.parse(storedUsersRaw) : [];

        // Check duplicate phone in local store
        if (cleanPhone) {
          const phoneDuplicate = storedUsers.find(
            (u) => u.phone === cleanPhone && u.email.toLowerCase() !== cleanEmail
          );
          if (phoneDuplicate) {
            throw new Error(`Số điện thoại ${cleanPhone} đã được đăng ký bởi tài khoản (${phoneDuplicate.email}).`);
          }
        }

        let existingUser = storedUsers.find((u) => u.email.toLowerCase() === cleanEmail);
        if (!existingUser) {
          existingUser = {
            id: `g-user-${Date.now()}`,
            name: payload.full_name || cleanEmail.split("@")[0],
            email: cleanEmail,
            phone: cleanPhone,
            role: "student",
            avatar: payload.avatar || "/default-avatar.svg",
          };
          storedUsers.push(existingUser);
          localStorage.setItem("studyhub_mock_users", JSON.stringify(storedUsers));
        } else if (cleanPhone && !existingUser.phone) {
          existingUser.phone = cleanPhone;
          localStorage.setItem("studyhub_mock_users", JSON.stringify(storedUsers));
        }

        const mappedUser: User = {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: (existingUser.role as UserRole) || "student",
          phone: existingUser.phone,
          avatar: existingUser.avatar || "/default-avatar.svg",
        };
        persist(mappedUser, "google_mock_token");
        return mappedUser;
      }
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated, isLoading, login, googleLogin, register, logout, switchRole, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
