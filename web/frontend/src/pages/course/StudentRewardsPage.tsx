import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Coins,
  Clock,
  CheckCircle2,
  History,
  X,
  Copy,
  Check,
  Tag,
  Gift,
  Percent,
  Ticket,
  Truck,
  GraduationCap,
  Sparkles,
  Info,
  ArrowRight,
  Calendar,
} from "lucide-react";
import { promotionService, VoucherItem } from "@/services/promotion.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { useAuth } from "@/context/AuthContext";
import { levelService } from "@/services/level.service";
import DailyCheckInModal from "@/components/modals/DailyCheckInModal";

const ICON_PRESETS = [
  { key: "percent", icon: Percent, label: "Giảm %", bg: "bg-blue-500" },
  { key: "gift", icon: Gift, label: "Quà tặng", bg: "bg-rose-500" },
  { key: "ticket", icon: Ticket, label: "Voucher", bg: "bg-amber-500" },
  { key: "truck", icon: Truck, label: "Miễn phí ship", bg: "bg-emerald-500" },
  { key: "grad", icon: GraduationCap, label: "Khóa học", bg: "bg-indigo-500" },
  { key: "sparkle", icon: Sparkles, label: "Đặc biệt", bg: "bg-fuchsia-500" },
];

function VoucherIconBox({ mode, image, image_url, iconKey, bg, size = 16, className = "" }: any) {
  const imgSrc = image || image_url;
  if (mode === "image" && imgSrc) {
    return <img src={imgSrc} alt="" className={`w-8 h-8 rounded-[7px] object-cover border border-slate-200 shrink-0 ${className}`} />;
  }
  const preset = ICON_PRESETS.find((p) => p.key === iconKey) || ICON_PRESETS[0];
  const Icon = preset.icon;
  const backgroundClass = bg || preset.bg;
  return (
    <div className={`w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 shadow-2xs ${backgroundClass} ${className}`}>
      <Icon size={size} className="text-white" strokeWidth={2} />
    </div>
  );
}

interface RedeemedVoucher {
  id: string;
  name: string;
  code: string;
  expire: string;
  status: "unused" | "used";
  redeemedAt: string;
  min_order_value?: number;
  max_discount_amount?: number;
  discount_type?: "percent" | "amount";
  discount_value?: number;
  icon_mode?: string;
  icon?: string;
  bg?: string;
  image_url?: string;
}

export default function StudentRewardsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const userId = user?.id || (user as any)?._id || "guest";
  const coinStorageKey = `studyhub_coin_balance_${userId}`;
  const spentStorageKey = `studyhub_spent_coins_${userId}`;
  const storageKey = `studyhub_my_vouchers_${userId}`;

  const [coinBalance, setCoinBalance] = useState<number>(0);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);

  // Calculate & sync total coin balance from Database
  useEffect(() => {
    async function syncTotalCoins() {
      // 1. Fetch live DB level & coin balance
      const levelInfo = await levelService.getLevelInfo();
      if (levelInfo && typeof levelInfo.coinBalance === "number") {
        setCoinBalance(levelInfo.coinBalance);
        localStorage.setItem(coinStorageKey, String(levelInfo.coinBalance));
        return;
      }
      if (user && typeof user.coinBalance === "number") {
        setCoinBalance(user.coinBalance);
        localStorage.setItem(coinStorageKey, String(user.coinBalance));
        return;
      }
      const savedCoins = localStorage.getItem(coinStorageKey);
      if (savedCoins !== null && savedCoins !== "NaN") {
        setCoinBalance(Math.max(0, Number(savedCoins)));
      }
    }

    syncTotalCoins();
  }, [coinStorageKey, user]);

  const [selectedVoucher, setSelectedVoucher] = useState<VoucherItem | null>(null);
  const [conditionVoucher, setConditionVoucher] = useState<VoucherItem | null>(null);

  // Dynamic myVouchers state initialized from localStorage
  const [myVouchers, setMyVouchers] = useState<RedeemedVoucher[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [tab, setTab] = useState<"catalog" | "mine">("catalog");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const [catalog, setCatalog] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch live vouchers from Database
  useEffect(() => {
    setLoading(true);
    promotionService
      .getVouchers()
      .then((data) => {
        // Only active vouchers in catalog
        const activeOnly = (data || []).filter((v) => v.status === "active");
        setCatalog(activeOnly);
      })
      .catch((err) => {
        console.error("Error loading vouchers from database:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  // Re-sync myVouchers from localStorage when switching tab or focusing window
  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          setMyVouchers(JSON.parse(saved));
        }
      } catch {
        // ignore
      }
    };
    syncFromStorage();
    window.addEventListener("focus", syncFromStorage);
    return () => window.removeEventListener("focus", syncFromStorage);
  }, [storageKey, tab]);

  const confirmRedeem = () => {
    if (!selectedVoucher) return;
    if (coinBalance < selectedVoucher.coin) {
      alert("Số dư Coin của bạn không đủ để đổi voucher này!");
      return;
    }

    const newBalance = Math.max(0, coinBalance - selectedVoucher.coin);
    setCoinBalance(newBalance);
    localStorage.setItem(coinStorageKey, String(newBalance));

    const currentSpent = Number(localStorage.getItem(spentStorageKey) || "0");
    localStorage.setItem(spentStorageKey, String(currentSpent + selectedVoucher.coin));

    // Decrement remaining count by incrementing redeemed count
    const newRedeemedCount = (selectedVoucher.redeemed || 0) + 1;
    setCatalog((prev) =>
      prev.map((item) => (item._id === selectedVoucher._id ? { ...item, redeemed: newRedeemedCount } : item))
    );
    try {
      promotionService.updateVoucher(selectedVoucher._id, { redeemed: newRedeemedCount });
    } catch {
      // ignore
    }

    const newCode = `SHVC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const newRedeemed: RedeemedVoucher = {
      id: Date.now().toString(),
      name: selectedVoucher.name,
      code: newCode,
      expire: `Hiệu lực ${selectedVoucher.valid_days || 30} ngày`,
      status: "unused",
      redeemedAt: new Date().toLocaleDateString("vi-VN"),
      min_order_value: selectedVoucher.min_order_value || 0,
      max_discount_amount: selectedVoucher.max_discount_amount || 0,
      discount_type: selectedVoucher.discount_type,
      discount_value: selectedVoucher.discount_value,
      // Lưu icon để hiển thị đúng trong tab Voucher của tôi
      icon_mode: selectedVoucher.icon_mode,
      icon: selectedVoucher.icon,
      bg: selectedVoucher.bg,
      image_url: selectedVoucher.image_url,
    };

    const updated = [newRedeemed, ...myVouchers];
    setMyVouchers(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.warn("Could not save vouchers to localStorage:", e);
    }

    setSelectedVoucher(null);
    setToast(true);
    setTab("mine");
    setTimeout(() => setToast(false), 2500);
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  return (
    <div className="space-y-6 font-sans text-slate-900 relative min-h-[75vh]">
      {/* ── Toast notification ── */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-[7px] flex items-center gap-2 shadow-2xl z-[110] animate-in fade-in slide-in-from-top-2 border border-slate-700">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          Đổi voucher thành công! Đã lưu vào "Voucher của tôi".
        </div>
      )}

      {/* ── Page Header ── */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Kho Voucher Đổi Thưởng
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Dùng Coin tích lũy từ việc học tập để đổi lấy các ưu đãi giảm giá và phần thưởng.
        </p>
      </div>

      {/* ── Basic Clean Banner (Không màu mè, chuẩn mực 7px) ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Số dư Coin tích lũy của bạn</p>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#0056D2] flex items-center gap-2">
            <Coins size={26} className="text-amber-500" />
            {coinBalance.toLocaleString("vi-VN")}{" "}
            <span className="text-xs font-bold text-slate-500">Coin</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsCheckInOpen(true)}
            className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0056D2] rounded-[7px] px-4 py-2.5 text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-2xs"
          >
            <Calendar size={16} />
            <span>Điểm danh</span>
          </button>

          <div className="bg-slate-50 border border-slate-200/80 rounded-[7px] px-4 py-3 shrink-0 text-left sm:text-right">
            <p className="text-xs text-slate-500 font-medium">Voucher khả dụng</p>
            <p className="text-lg font-extrabold text-slate-900">
              {myVouchers.filter((v) => v.status !== "used").length} voucher
            </p>
          </div>
        </div>
      </div>

      {/* ── Tabs (Basic format, rounded-[7px]) ── */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
        <button
          type="button"
          onClick={() => setTab("catalog")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer ${tab === "catalog"
            ? "bg-[#0056D2] text-white shadow-2xs"
            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
        >
          Kho voucher ({catalog.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${tab === "mine"
            ? "bg-[#0056D2] text-white shadow-2xs"
            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
        >
          Voucher của tôi ({myVouchers.filter((v) => v.status !== "used").length})
        </button>
      </div>

      {/* ── Tab 1: Catalog (Kho Voucher từ Database) ── */}
      {tab === "catalog" && (
        <>
          {loading ? (
            <div className="py-16 text-center text-xs font-bold text-slate-400">
              Đang tải danh sách voucher từ hệ thống...
            </div>
          ) : catalog.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-[7px] p-12 text-center text-slate-400 space-y-2">
              <Gift size={32} className="mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-700">Hiện chưa có voucher nào mở đổi</p>
              <p className="text-xs text-slate-500">Vui lòng quay lại sau khi ban quản trị cập nhật kho phần thưởng!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalog.map((v) => {
                const isLimited = v.limit_type === "limited" && v.limit_value && v.limit_value > 0;
                const remaining = isLimited ? Math.max(0, (v.limit_value || 0) - (v.redeemed || 0)) : null;
                const isOutOfStock = isLimited && remaining === 0;
                const canAfford = coinBalance >= v.coin && !isOutOfStock;

                return (
                  <div
                    key={v._id}
                    className="bg-white border border-slate-200 rounded-[7px] p-4 flex flex-col justify-between shadow-2xs hover:border-slate-300 transition space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <VoucherIconBox mode={v.icon_mode} image_url={v.image_url} iconKey={v.icon} bg={v.bg} size={16} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2" title={v.name}>
                            {v.name}
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            Hiệu lực {v.valid_days || 30} ngày
                          </p>
                        </div>
                      </div>

                      {/* Lượt đổi còn lại (Giảm dần về 0 khi có người đổi) & Điều kiện */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <div>
                          {isLimited ? (
                            <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-[7px] border border-amber-200/80">
                              {isOutOfStock ? "Hết lượt đổi" : `Còn ${remaining} lượt`}
                            </span>
                          ) : (
                            <span className="font-medium text-slate-500 bg-slate-50 px-2 py-0.5 rounded-[7px] border border-slate-200/80">
                              Không giới hạn lượt
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setConditionVoucher(v)}
                          className="text-[11px] text-[#0056D2] hover:underline font-bold cursor-pointer"
                        >
                          Điều kiện
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Giá đổi</span>
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Coins size={13} className="text-amber-500" /> {v.coin.toLocaleString("vi-VN")} Coin
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => setSelectedVoucher(v)}
                        className={`text-xs font-bold px-3.5 py-1.5 rounded-[7px] transition cursor-pointer ${isOutOfStock
                          ? "bg-rose-50 text-rose-500 cursor-not-allowed border border-rose-200"
                          : canAfford
                            ? "bg-[#0056D2] hover:bg-[#0046b0] text-white shadow-2xs"
                            : "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                          }`}
                      >
                        {isOutOfStock ? "Hết lượt" : canAfford ? "Đổi ngay" : "Chưa đủ coin"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── Tab 2: Voucher của tôi (Chỉ hiển thị voucher chưa dùng, gom nhóm theo loại & hiện x1, x2, x3) ── */}
      {tab === "mine" && (
        <div className="space-y-3">
          {(() => {
            const unusedList = myVouchers.filter((v) => v.status !== "used");
            if (unusedList.length === 0) {
              return (
                <div className="bg-white border border-slate-200/80 rounded-[7px] p-12 text-center text-slate-400 space-y-2">
                  <Tag size={32} className="mx-auto text-slate-300" />
                  <p className="text-sm font-bold text-slate-700">Bạn chưa có voucher khả dụng nào</p>
                  <p className="text-xs text-slate-500">Các voucher sau khi sử dụng thành công sẽ tự động được ẩn khỏi danh sách!</p>
                </div>
              );
            }

            // Group unused vouchers by voucher name
            const groupsMap = unusedList.reduce((acc, item) => {
              const key = item.name || item.id;
              if (!acc[key]) {
                acc[key] = {
                  key,
                  name: item.name,
                  count: 0,
                  latest: item,
                };
              }
              acc[key].count += 1;
              return acc;
            }, {} as Record<string, { key: string; name: string; count: number; latest: RedeemedVoucher }>);

            const groupedList = Object.values(groupsMap);

            return groupedList.map((g) => {
              const v = g.latest;
              return (
                <div
                  key={g.key}
                  className="bg-white border border-slate-200/80 rounded-[7px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      {(() => {
                        const matched = catalog.find((c) => c.name === v.name);
                        const mode = (v as any).icon_mode || matched?.icon_mode;
                        const imageUrl = (v as any).image_url || matched?.image_url;
                        const iconKey = (v as any).icon || matched?.icon;
                        const bg = (v as any).bg || matched?.bg;
                        return (
                          <VoucherIconBox
                            mode={mode}
                            image_url={imageUrl}
                            iconKey={iconKey}
                            bg={bg}
                            size={18}
                          />
                        );
                      })()}
                      <span className="text-[11px] font-semibold text-slate-500 leading-none">
                        x{g.count}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">{v.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                        {v.expire} • Đổi ngày: {v.redeemedAt || "Vừa xong"}
                      </p>
                      {(v.min_order_value || v.max_discount_amount) && (
                        <p className="text-[10px] text-[#0056D2] font-semibold mt-0.5">
                          {v.min_order_value ? `Đơn từ ${v.min_order_value.toLocaleString("vi-VN")}đ ` : ""}
                          {v.max_discount_amount ? `(Giảm tối đa ${v.max_discount_amount.toLocaleString("vi-VN")}đ)` : ""}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2 bg-slate-50 border border-dashed border-slate-300 rounded-[7px] px-3 py-1.5">
                      <span className="text-xs font-mono font-extrabold text-slate-800 tracking-wide">{v.code}</span>
                      <button
                        type="button"
                        onClick={() => copyCode(v.code)}
                        title="Sao chép mã"
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {copiedCode === v.code ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        copyCode(v.code);
                        navigate("/student/courses");
                      }}
                      className="text-[11px] font-bold px-3 py-1.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0046b0] text-white shadow-2xs transition cursor-pointer flex items-center gap-1"
                    >
                      Dùng ngay <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* ── Modal Xác Nhận Đổi Voucher (Basic format, border-radius: 7px, z-[99999]) ── */}
      {selectedVoucher && createPortal(
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center z-[99999] p-4 cursor-pointer"
          onClick={() => setSelectedVoucher(null)}
        >
          <div
            className="bg-white rounded-[7px] w-full max-w-[400px] overflow-hidden shadow-2xl border border-slate-200 cursor-default p-5 space-y-4 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">Xác nhận đổi voucher</h3>
              <button
                type="button"
                onClick={() => setSelectedVoucher(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-slate-50 rounded-[7px] border border-slate-200/80 flex items-center gap-3">
                <VoucherIconBox
                  mode={selectedVoucher.icon_mode}
                  image_url={selectedVoucher.image_url}
                  iconKey={selectedVoucher.icon}
                  bg={selectedVoucher.bg}
                  size={18}
                />
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-slate-900 line-clamp-1">{selectedVoucher.name}</p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Hiệu lực {selectedVoucher.valid_days || 30} ngày kể từ lúc đổi
                  </p>
                  {(selectedVoucher.min_order_value || selectedVoucher.max_discount_amount) && (
                    <p className="text-[10px] text-[#0056D2] font-semibold pt-0.5">
                      {selectedVoucher.min_order_value ? `Đơn từ ${(selectedVoucher.min_order_value).toLocaleString("vi-VN")}đ ` : ""}
                      {selectedVoucher.max_discount_amount ? `(Giảm tối đa ${(selectedVoucher.max_discount_amount).toLocaleString("vi-VN")}đ)` : ""}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-500 font-medium">Số coin cần đổi</span>
                <span className="font-extrabold text-amber-600 flex items-center gap-1">
                  <Coins size={14} className="text-amber-500" /> {selectedVoucher.coin.toLocaleString("vi-VN")}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Giảm giá</span>
                <span className="font-extrabold text-emerald-600">
                  {selectedVoucher.discount_display || `${selectedVoucher.discount_value}%`}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedVoucher(null)}
                className="flex-1 px-4 py-2 rounded-[7px] text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmRedeem}
                className="flex-1 px-4 py-2 rounded-[7px] text-xs font-bold text-white bg-[#0056D2] hover:bg-[#0046b0] transition shadow-2xs cursor-pointer"
              >
                Xác nhận đổi
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Modal 2: Chi tiết Điều kiện Sử dụng Voucher ── */}
      {conditionVoucher && createPortal(
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-[99999] animate-in fade-in duration-200 cursor-pointer"
          onClick={() => setConditionVoucher(null)}
        >
          <div
            className="bg-white rounded-[7px] w-full max-w-[420px] overflow-hidden shadow-2xl border border-slate-200 cursor-default p-5 space-y-4 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <Info size={16} className="text-[#0056D2]" /> Điều kiện sử dụng voucher
              </h3>
              <button
                type="button"
                onClick={() => setConditionVoucher(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-[7px] border border-slate-200/80 flex items-center gap-3">
              <VoucherIconBox
                mode={conditionVoucher.icon_mode}
                image_url={conditionVoucher.image_url}
                iconKey={conditionVoucher.icon}
                bg={conditionVoucher.bg}
                size={18}
              />
              <div className="space-y-0.5 min-w-0 flex-1">
                <p className="text-xs font-extrabold text-slate-900 line-clamp-1">{conditionVoucher.name}</p>
                <p className="text-[11px] text-slate-500 font-medium">
                  Mức giảm: <strong className="text-emerald-600">{conditionVoucher.discount_display || `${conditionVoucher.discount_value}%`}</strong>
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 pt-1">
              {/* Only show min order value condition if > 0 */}
              {Boolean(conditionVoucher.min_order_value && conditionVoucher.min_order_value > 0) && (
                <div className="flex items-start gap-2 bg-blue-50/50 p-2.5 rounded-[6px] border border-blue-100">
                  <CheckCircle2 size={15} className="text-[#0056D2] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Giá trị đơn hàng tối thiểu</p>
                    <p className="text-[11px] text-slate-600">
                      Áp dụng cho đơn hàng mua khóa học từ{" "}
                      <strong className="text-slate-900">{conditionVoucher.min_order_value?.toLocaleString("vi-VN")}đ</strong> trở lên.
                    </p>
                  </div>
                </div>
              )}

              {/* Only show max discount amount condition if > 0 */}
              {Boolean(conditionVoucher.max_discount_amount && conditionVoucher.max_discount_amount > 0) && (
                <div className="flex items-start gap-2 bg-emerald-50/50 p-2.5 rounded-[6px] border border-emerald-100">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Số tiền giảm tối đa</p>
                    <p className="text-[11px] text-slate-600">
                      Số tiền được giảm tối đa không quá{" "}
                      <strong className="text-slate-900">{conditionVoucher.max_discount_amount?.toLocaleString("vi-VN")}đ</strong> / đơn hàng.
                    </p>
                  </div>
                </div>
              )}

              {/* If no min_order_value AND no max_discount_amount */}
              {(!conditionVoucher.min_order_value || conditionVoucher.min_order_value === 0) &&
                (!conditionVoucher.max_discount_amount || conditionVoucher.max_discount_amount === 0) && (
                  <div className="flex items-start gap-2 bg-emerald-50/50 p-2.5 rounded-[6px] border border-emerald-100">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900">Đơn hàng áp dụng</p>
                      <p className="text-[11px] text-slate-600">
                        Áp dụng cho tất cả đơn hàng (không yêu cầu giá trị tối thiểu, không giới hạn mức giảm tối đa).
                      </p>
                    </div>
                  </div>
                )}

              {/* Duration condition (Always displayed) */}
              <div className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-[6px] border border-slate-200/80">
                <Clock size={15} className="text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Thời hạn sử dụng</p>
                  <p className="text-[11px] text-slate-600">
                    Voucher có hiệu lực trong vòng <strong>{conditionVoucher.valid_days || 30} ngày</strong> kể từ khi thực hiện đổi coin thành công.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConditionVoucher(null)}
                className="w-full px-4 py-2 rounded-[7px] text-xs font-bold text-white bg-[#0056D2] hover:bg-[#0046b0] transition cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <DailyCheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        onSuccess={() => {
          levelService.getLevelInfo().then((info) => {
            if (info && typeof info.coinBalance === "number") {
              setCoinBalance(info.coinBalance);
            }
          });
        }}
      />
    </div>
  );
}
