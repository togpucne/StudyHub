import { useEffect, useRef } from "react";
import { levelService, levelNotificationService } from "@/services/level.service";
import { useAuth } from "@/context/AuthContext";

export function useActiveXP() {
  const { user, updateUser } = useAuth();
  const lastPingRef = useRef<number>(0);

  useEffect(() => {
    if (!user || user.role !== "student") return;

    const intervalId = setInterval(async () => {
      const now = Date.now();
      // Only ping if at least 90 seconds passed
      if (now - lastPingRef.current < 90000) return;
      lastPingRef.current = now;

      const res = await levelService.activePing();
      if (res && res.success && res.user) {
        // Update user context if level or coins changed
        if (res.user.level !== user.level || res.user.coinBalance !== user.coinBalance) {
          updateUser({
            level: res.user.level,
            xp: res.user.xp,
            totalXp: res.user.totalXp,
            coinBalance: res.user.coinBalance
          });
        }

        if (res.leveledUp) {
          levelNotificationService.notify(res.newLevel, res.earnedCoins || 0);
        }
      }
    }, 120000); // Check every 2 minutes

    return () => clearInterval(intervalId);
  }, [user, updateUser]);
}
