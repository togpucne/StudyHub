const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export interface RoadmapLevelItem {
  level: number;
  xpRequired: number;
  coinReward: number;
  isNext?: boolean;
}

export interface LevelInfoData {
  level: number;
  xp: number;
  xpRequired: number;
  xpRemaining: number;
  progressPct: number;
  coinBalance: number;
  totalXp: number;
  roadmap: RoadmapLevelItem[];
}

export function xpRequired(level: number): number {
  const targetLevel = level <= 0 ? 1 : level;
  if (targetLevel <= 15) return Math.round(25 * Math.pow(targetLevel, 1.2));
  const base = Math.round(25 * Math.pow(15, 1.2));
  return base + (targetLevel - 15) * 50;
}

export function coinReward(level: number): number {
  if (level <= 0) return 0;
  return 20 + 2 * level;
}

const getAuthHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

type LevelUpListener = (data: { newLevel: number; earnedCoins: number }) => void;
const listeners = new Set<LevelUpListener>();

export const levelNotificationService = {
  subscribe(listener: LevelUpListener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  notify(newLevel: number, earnedCoins: number) {
    listeners.forEach((fn) => fn({ newLevel, earnedCoins }));
  }
};

export const levelService = {
  async getLevelInfo(): Promise<LevelInfoData | null> {
    try {
      const res = await fetch(`${API_URL}/user/level-info`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch (e) {
      console.warn("Failed to fetch level info from backend:", e);
    }
    return null;
  },

  async activePing(): Promise<any> {
    try {
      const res = await fetch(`${API_URL}/user/active-ping`, {
        method: "POST",
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.leveledUp) {
          levelNotificationService.notify(data.newLevel, data.earnedCoins || 0);
        }
        return data;
      }
    } catch (e) {
      console.warn("Active ping failed:", e);
    }
    return null;
  },

  async addXp(amount: number, source: string = "action"): Promise<any> {
    try {
      const res = await fetch(`${API_URL}/user/add-xp`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ amount, source })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.leveledUp) {
          levelNotificationService.notify(data.newLevel, data.earnedCoins || 0);
        }
        return data;
      }
    } catch (e) {
      console.warn("addXp failed:", e);
    }
    return null;
  }
};
