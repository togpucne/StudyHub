const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export interface CheckInHistoryItem {
  date: string;
  coinsEarned: number;
  isSunday: boolean;
  createdAt: string;
}

export interface DailyCheckInStatusData {
  streakCount: number;
  lastCheckInDate: string | null;
  hasCheckedInToday: boolean;
  todayCoins: number;
  isSunday: boolean;
  coinBalance: number;
  checkInHistory: CheckInHistoryItem[];
}

export const streakService = {
  async getStatus(): Promise<DailyCheckInStatusData | null> {
    try {
      const res = await fetch(`${API_URL}/user/daily-checkin-status`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          return json.data;
        }
      }
      return null;
    } catch (err) {
      console.warn("streakService.getStatus error:", err);
      return null;
    }
  },

  async performCheckIn(): Promise<{
    success: boolean;
    message: string;
    coinsEarned?: number;
    isSunday?: boolean;
    streakCount?: number;
    user?: any;
  }> {
    try {
      const res = await fetch(`${API_URL}/user/daily-checkin`, {
        method: "POST",
        headers: getHeaders()
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return {
        success: false,
        message: err.message || "Lỗi kết nối máy chủ"
      };
    }
  }
};
