import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { levelNotificationService, xpRequired, coinReward } from "@/services/level.service";
import { useAuth } from "@/context/AuthContext";

export function LevelUpToast() {
  const { user } = useAuth();
  const toastRef = useRef<HTMLDivElement | null>(null);

  const [notification, setNotification] = useState<{
    show: boolean;
    level: number;
    xp: number;
    coin: number;
  }>({
    show: false,
    level: 0,
    xp: 0,
    coin: 0,
  });

  // ── Spawn 360° Fireworks Radial Burst Effect ─────────────────────────────────
  const spawnFireworks = (targetEl: HTMLElement) => {
    const colors = ["#e0a530", "#f0c469", "#ffffff", "#ff4500", "#ffd700", "#111214", "#fbbf24"];
    const rect = targetEl.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = rect.top + rect.height / 2;

    const burstCount = 6;

    for (let b = 0; b < burstCount; b++) {
      setTimeout(() => {
        // Random center offset across and around the toast notification
        const offsetX = (Math.random() - 0.5) * (rect.width * 0.9);
        const offsetY = (Math.random() - 0.5) * 40;
        const burstX = targetX + offsetX;
        const burstY = targetY + offsetY;

        const particlesPerBurst = 28;

        for (let i = 0; i < particlesPerBurst; i++) {
          const p = document.createElement("div");
          const size = 5 + Math.random() * 7;
          const color = colors[Math.floor(Math.random() * colors.length)];

          p.style.position = "fixed";
          p.style.borderRadius = "50%";
          p.style.zIndex = "100000";
          p.style.pointerEvents = "none";
          p.style.willChange = "transform, opacity";
          p.style.width = `${size}px`;
          p.style.height = `${size}px`;
          p.style.background = color;
          p.style.boxShadow = `0 0 10px ${color}, 0 0 18px ${color}`;
          p.style.left = `${burstX}px`;
          p.style.top = `${burstY}px`;
          document.body.appendChild(p);

          // Full 360 degree radial outward explosion
          const angle = (Math.PI * 2 * i) / particlesPerBurst + (Math.random() * 0.4 - 0.2);
          const distance = 80 + Math.random() * 160; // 80px to 240px wide radius burst
          const dx = Math.cos(angle) * distance;
          const dy = Math.sin(angle) * distance;

          const duration = 750 + Math.random() * 450;

          const anim = p.animate(
            [
              { transform: "translate(0, 0) scale(0.3)", opacity: 1, offset: 0 },
              { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(1.5)`, opacity: 1, offset: 0.35 },
              { transform: `translate(${dx}px, ${dy + 30}px) scale(0.2)`, opacity: 0, offset: 1 },
            ],
            {
              duration: duration,
              easing: "cubic-bezier(0.12, 0.85, 0.3, 1)",
              fill: "forwards",
            }
          );
          anim.onfinish = () => p.remove();
        }
      }, b * 130);
    }
  };

  // 1. Subscribe to live level-up events (Student only)
  useEffect(() => {
    if (user?.role !== "student") return;

    const unsubscribe = levelNotificationService.subscribe(({ newLevel, earnedCoins }) => {
      const xpGained = xpRequired(newLevel - 1 || 0);
      setNotification({
        show: true,
        level: newLevel,
        xp: xpGained,
        coin: earnedCoins || coinReward(newLevel),
      });

      if (user?.id) {
        localStorage.setItem(`studyhub_last_notified_level_${user.id}`, String(newLevel));
      }
    });

    return unsubscribe;
  }, [user?.id, user?.role]);

  // 2. Auto-check on page load if student level > 0 and hasn't been acknowledged yet
  useEffect(() => {
    if (!user || user.role !== "student" || user.level === undefined || user.level === null) {
      setNotification((prev) => (prev.show ? { ...prev, show: false } : prev));
      return;
    }
    const currentLv = Number(user.level);
    if (currentLv <= 0) return;

    const userIdKey = user.id || (user as any)._id || "guest";
    const storageKey = `studyhub_last_notified_level_${userIdKey}`;
    const storedLastLevel = localStorage.getItem(storageKey);

    if (storedLastLevel === null || currentLv > Number(storedLastLevel)) {
      const xpGained = xpRequired(currentLv - 1 || 0);
      setNotification({
        show: true,
        level: currentLv,
        xp: xpGained,
        coin: coinReward(currentLv),
      });
      localStorage.setItem(storageKey, String(currentLv));
    }
  }, [user?.level, user?.id, user?.role]);

  // 3. Trigger fireworks & auto dismiss
  useEffect(() => {
    if (!notification.show) return;

    const fireworkTimer = setTimeout(() => {
      if (toastRef.current) {
        spawnFireworks(toastRef.current);
      }
    }, 460);

    const dismissTimer = setTimeout(() => {
      setNotification((prev) => ({ ...prev, show: false }));
    }, 4700);

    return () => {
      clearTimeout(fireworkTimer);
      clearTimeout(dismissTimer);
    };
  }, [notification.show]);

  return createPortal(
    <>
      {/* Toast Notification Container */}
      {notification.show && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            zIndex: 99999,
            pointerEvents: "none",
          }}
        >
          <div
            ref={toastRef}
            style={{
              pointerEvents: "auto",
              width: 380,
              maxWidth: "calc(100vw - 32px)",
              marginTop: 16,
              background: "#ffffff",
              color: "#111214",
              border: "1px solid #e4e5e8",
              borderTop: "3px solid #e0a530",
              borderRadius: 10,
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              gap: 13,
              boxShadow: "0 10px 26px rgba(17,18,20,.12)",
              animation: "toastSlideDown .45s cubic-bezier(.2,.9,.25,1) forwards",
              fontFamily: "'Segoe UI',system-ui,-apple-system,sans-serif",
            }}
          >
            {/* Toast Icon */}
            <div
              style={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: "50%",
                background: "#e0a530",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                fontWeight: 700,
                color: "#111214",
                animation: "toastIconPop .4s ease .3s backwards",
              }}
            >
              🎉
            </div>

            {/* Toast Text */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  marginBottom: 2,
                  color: "#111214",
                }}
              >
                Chúc mừng! Bạn đã lên Cấp {notification.level}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  color: "#6b7076",
                  lineHeight: 1.4,
                }}
              >
                Bạn vừa mở khoá cấp độ mới (+{notification.xp} XP · +{notification.coin} Coin). Tiếp tục học nhé!
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={() => setNotification((prev) => ({ ...prev, show: false }))}
              style={{
                background: "none",
                border: "none",
                color: "#9ba0a6",
                fontSize: 16,
                cursor: "pointer",
                lineHeight: 1,
                padding: 2,
                pointerEvents: "auto",
              }}
              className="hover:text-[#111214] transition-colors"
              title="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes toastSlideDown {
          0% { transform: translateY(-140%); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes toastIconPop {
          0% { transform: scale(0); }
          70% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }
      `}</style>
    </>,
    document.body
  );
}

