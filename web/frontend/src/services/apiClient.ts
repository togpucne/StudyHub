import { toast } from "sonner";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ── In-Memory & LocalStorage Synchronized Access Token ──
let memoryAccessToken: string | null = null;

export const getAccessToken = (): string | null => {
  return memoryAccessToken || localStorage.getItem("studyhub_token");
};

export const setAccessToken = (token: string | null): void => {
  memoryAccessToken = token;
  if (token) {
    localStorage.setItem("studyhub_token", token);
  } else {
    localStorage.removeItem("studyhub_token");
  }
};

// ── Queue & State for Race-Condition Safe Refresh Token ──
let isRefreshing = false;
let isLoggingOut = false;
let lastExpiredToastTime = 0;

export const setLoggingOut = (val: boolean): void => {
  isLoggingOut = val;
};

export const getLoggingOut = (): boolean => isLoggingOut;

let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (reason: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

export interface FetchOptions extends RequestInit {
  skipAuth?: boolean;
  _isRetry?: boolean;
}

/**
 * Handle Silent Refresh Token API call
 */
export async function refreshAccessTokenApi(): Promise<string> {
  const storedRefreshToken = localStorage.getItem("studyhub_refresh_token");
  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    ...(storedRefreshToken ? { body: JSON.stringify({ refresh_token: storedRefreshToken }) } : {}),
  });

  const data = await response.json();

  if (!response.ok || !data.token) {
    throw new Error(data.message || "Refresh token expired");
  }

  setAccessToken(data.token);
  if (data.refreshToken) {
    localStorage.setItem("studyhub_refresh_token", data.refreshToken);
  }
  return data.token;
}

/**
 * Perform Session Expiry Cleanup & Redirection
 */
export function handleSessionExpired() {
  if (isLoggingOut) return;

  const hadToken = !!(memoryAccessToken || localStorage.getItem("studyhub_token"));

  setAccessToken(null);

  // Preserve current page location for seamless post-login return
  const currentPath = window.location.pathname + window.location.search;
  const isAuthPage = currentPath.includes("/login") || currentPath.includes("/register");
  if (!isAuthPage) {
    sessionStorage.setItem("redirectAfterLogin", currentPath);
  }

  // Clear non-sensitive cached user
  localStorage.removeItem("studyhub_token");
  localStorage.removeItem("studyhub_user");
  localStorage.removeItem("studyhub_refresh_token");

  const now = Date.now();
  if (hadToken && !isAuthPage && !isLoggingOut && now - lastExpiredToastTime > 5000) {
    lastExpiredToastTime = now;
    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
  }

  // Dispatch global event so AuthContext updates state
  window.dispatchEvent(new Event("auth_session_expired"));

  if (!isAuthPage) {
    window.location.href = "/login";
  }
}

/**
 * Centralized API Client Fetch Wrapper with Authorization, Cookies & Automatic Token Refresh
 */
export async function apiClient<T = any>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { skipAuth = false, _isRetry = false, headers: customHeaders, ...restOptions } = options;

  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string>),
  };

  // Add Content-Type if body present and not FormData
  if (restOptions.body && !(restOptions.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  // Attach Access Token from memory/storage if available
  const currentToken = getAccessToken();
  if (!skipAuth && currentToken) {
    headers["Authorization"] = `Bearer ${currentToken}`;
  }

  const fetchConfig: RequestInit = {
    ...restOptions,
    headers,
    credentials: "include", // Ensure httpOnly cookies are sent
  };

  try {
    const response = await fetch(url, fetchConfig);

    // If request succeeded (2xx), return response payload
    if (response.ok) {
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        return await response.json();
      }
      return (await response.text()) as unknown as T;
    }

    let errorData: any = {};
    try {
      errorData = await response.json();
    } catch {
      errorData = { message: "Lỗi kết nối máy chủ" };
    }

    const isLogoutCall = endpoint.includes("/logout");

    // ── Handle 401 Interception (TOKEN_EXPIRED, NO_TOKEN, or expired JWT) ──
    if (response.status === 401 && !_isRetry && !skipAuth && !isLogoutCall && !isLoggingOut) {
      if (isRefreshing) {
        // Queue parallel requests while token refresh is in progress
        return new Promise<T>((resolve, reject) => {
          failedQueue.push({
            resolve: (newToken: string) => {
              // Retry original request with newly refreshed token
              apiClient<T>(endpoint, {
                ...options,
                _isRetry: true,
                headers: {
                  ...headers,
                  Authorization: `Bearer ${newToken}`,
                },
              })
                .then(resolve)
                .catch(reject);
            },
            reject: (err: any) => reject(err),
          });
        });
      }

      isRefreshing = true;

      try {
        const newToken = await refreshAccessTokenApi();
        isRefreshing = false;
        processQueue(null, newToken);

        // Retry original request with new token
        return await apiClient<T>(endpoint, {
          ...options,
          _isRetry: true,
          headers: {
            ...headers,
            Authorization: `Bearer ${newToken}`,
          },
        });
      } catch (refreshErr) {
        isRefreshing = false;
        processQueue(refreshErr, null);
        handleSessionExpired();
        throw new Error("Phiên đăng nhập đã hết hạn");
      }
    }

    // Throw standard error for other non-2xx responses
    const errorMsg = errorData?.message || `API Error: ${response.status}`;
    const err: any = new Error(errorMsg);
    err.status = response.status;
    err.code = errorData?.code;
    throw err;
  } catch (err: any) {
    throw err;
  }
}
