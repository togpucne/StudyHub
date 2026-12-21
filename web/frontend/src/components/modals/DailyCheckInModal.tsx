import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Check, Calendar, Coins, Flame } from "lucide-react";
import { streakService, DailyCheckInStatusData } from "@/services/streak.service";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

interface DailyCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function DailyCheckInModal({ isOpen, onClose, onSuccess }: DailyCheckInModalProps) {
  const { updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusData, setStatusData] = useState<DailyCheckInStatusData | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    const data = await streakService.getStatus();
    setStatusData(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Calculate current week days (Monday -> Sunday)
  const now = new Date();
  const currentDayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, ...
  const mondayOffset = now.getDate() - (currentDayOfWeek === 0 ? 6 : currentDayOfWeek - 1);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(mondayOffset + i);

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayStr = String(d.getDate()).padStart(2, '0');
    const dateFormatted = `${y}-${m}-${dayStr}`;

    const isSunday = (i === 6);
    const dayLabel = isSunday ? "Chủ Nhật" : `Thứ ${i + 2}`;
    const coins = isSunday ? 20 : 2;

    const isToday = (dateFormatted === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);

    const isCheckedIn = statusData?.checkInHistory?.some((item) => item.date === dateFormatted) ||
      (isToday && statusData?.hasCheckedInToday);

    const isPast = d < new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return {
      dayLabel,
      dateFormatted,
      coins,
      isSunday,
      isToday,
      isCheckedIn,
      isPast
    };
  });

  const handleCheckIn = async () => {
    if (statusData?.hasCheckedInToday) {
      toast.info("Bạn đã điểm danh hôm nay rồi!");
      return;
    }

    setSubmitting(true);
    const res = await streakService.performCheckIn();
    setSubmitting(false);

    if (res.success) {
      toast.success(res.message);
      if (res.user) {
        updateUser(res.user);
      }
      await fetchStatus();
      if (onSuccess) onSuccess();
    } else {
      toast.error(res.message || "Điểm danh không thành công.");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-[7px] w-full max-w-[500px] overflow-hidden shadow-xl cursor-default p-5 space-y-4 font-sans text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-[#0056D2]" />
            <h3 className="font-extrabold text-sm text-slate-900">Điểm danh hằng ngày</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-[7px] hover:bg-slate-100 transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Status Banner */}
        <div className="bg-slate-50 p-3.5 rounded-[7px] border border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-[7px] bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
              <Flame size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">CHUỖI ĐIỂM DANH</p>
              <p className="text-xs font-extrabold text-slate-900">
                <span className="text-orange-600 font-black text-sm">{statusData?.streakCount || 0}</span> ngày liên tiếp
              </p>
            </div>
          </div>
          {statusData?.hasCheckedInToday && (
            <span className="text-xs font-bold bg-blue-50 text-[#0056D2] border border-blue-200 px-3 py-1 rounded-[7px]">
              Hôm nay: +{statusData?.todayCoins || 2} Coin
            </span>
          )}
        </div>

        {/* 7 Days Grid */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500">Lịch điểm danh tuần này</p>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekDays.map((item, index) => (
              <div
                key={index}
                className={`p-2 rounded-[7px] border flex flex-col items-center justify-between min-h-[75px] transition ${item.isToday
                  ? "border-[#0056D2] bg-blue-50/60 font-bold"
                  : item.isCheckedIn
                    ? "border-slate-200 bg-slate-50 opacity-80"
                    : "border-slate-200 bg-white"
                  }`}
              >
                <span className={`text-[10px] font-extrabold ${item.isSunday ? "text-amber-600" : "text-slate-600"}`}>
                  {item.dayLabel}
                </span>

                <div className="my-1">
                  {item.isCheckedIn ? (
                    <div className="h-6 w-6 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-2xs">
                      <Check size={14} />
                    </div>
                  ) : (
                    <span className="text-xs font-extrabold text-slate-800">+{item.coins}</span>
                  )}
                </div>

                <span className="text-[9px] text-slate-400 font-medium">
                  {item.isCheckedIn ? "Đã nhận" : item.isSunday ? "Cuối tuần" : "Chờ"}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Note */}
        <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-[7px] text-[11px] text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">
            • Ngày thường: <strong className="text-[#0056D2]">+2 Coin</strong> | Chủ Nhật cuối tuần: <strong className="text-amber-600">+20 Coin</strong>
          </p>
          <p className="text-slate-500 font-normal">
            • Bữa nào không điểm danh thì không tính coin ngày đó và streak sẽ tính lại từ 1.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-2 pt-2 border-t border-slate-100 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[7px] text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
          >
            Đóng
          </button>

          <button
            type="button"
            onClick={handleCheckIn}
            disabled={submitting || statusData?.hasCheckedInToday}
            className={`px-5 py-2 rounded-[7px] text-xs font-bold text-white transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${statusData?.hasCheckedInToday
              ? "bg-emerald-600 cursor-not-allowed opacity-90"
              : "bg-[#0056D2] hover:bg-[#0041a3]"
              }`}
          >
            {submitting ? (
              "Đang xử lý..."
            ) : statusData?.hasCheckedInToday ? (
              <>
                <Check size={14} /> Đã điểm danh hôm nay
              </>
            ) : (
              <>
                <Coins size={14} /> Điểm danh nhận {statusData?.todayCoins || 2} Coin
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
