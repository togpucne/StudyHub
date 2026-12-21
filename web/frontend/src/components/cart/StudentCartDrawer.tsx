import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  X,
  ShoppingCart,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
} from "lucide-react";
import { cartService, CartCourseItem } from "@/services/cart/cart.service";
import { toast } from "sonner";

interface StudentCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function StudentCartDrawer({ isOpen, onClose }: StudentCartDrawerProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<CartCourseItem[]>([]);

  const loadCart = () => {
    setItems(cartService.getCart(user));
  };

  useEffect(() => {
    loadCart();
    window.addEventListener("studyhub_cart_change", loadCart);
    window.addEventListener("storage", loadCart);
    return () => {
      window.removeEventListener("studyhub_cart_change", loadCart);
      window.removeEventListener("storage", loadCart);
    };
  }, [user?.id, user?.email]);

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleRemoveItem = (id: string, title: string) => {
    cartService.removeFromCart(id, user);
    toast.success(`Đã xóa "${title}" khỏi giỏ hàng`);
  };

  const handleClearAll = () => {
    if (window.confirm("Bạn có chắc chắn muốn xóa toàn bộ giỏ hàng?")) {
      cartService.clearCart(user);
      toast.success("Đã làm trống giỏ hàng");
    }
  };

  const handleCheckoutItem = (id: string) => {
    onClose();
    navigate(`/student/courses/${id}/checkout`);
  };

  const handleCheckoutAll = () => {
    if (items.length === 0) return;
    onClose();
    navigate("/student/checkout");
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })
      .format(price)
      .replace("₫", "đ");
  };

  const totalPrice = items.reduce((sum, item) => sum + (item.price || 0), 0);
  const totalOriginalPrice = items.reduce(
    (sum, item) => sum + (item.originalPrice || item.price || 0),
    0
  );
  const totalSavings = Math.max(0, totalOriginalPrice - totalPrice);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* ── Overlay Backdrop ── */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity animate-in fade-in-0 duration-300"
      />

      {/* ── Slide-over Drawer Panel (from Right) ── */}
      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="w-screen max-w-md sm:max-w-lg bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-out animate-in slide-in-from-right duration-300 border-l border-slate-200 rounded-l-[7px] overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200/90 flex items-center justify-between bg-slate-50/80">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-[7px] bg-[#0056D2] text-white flex items-center justify-center shadow-xs">
                <ShoppingCart className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  Giỏ hàng của bạn
                  <span className="text-xs font-bold px-2 py-0.5 rounded-[7px] bg-blue-50 text-[#0056D2] border border-blue-200/80">
                    {items.length}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">Khóa học sẵn sàng đăng ký</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 px-2 py-1 rounded-[7px] transition-colors cursor-pointer"
                  title="Xóa tất cả"
                >
                  Xóa tất cả
                </button>
              )}
              <button
                onClick={onClose}
                className="h-8 w-8 rounded-[7px] text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer"
                title="Đóng giỏ hàng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 px-4">
                <div className="h-20 w-20 rounded-[7px] bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0056D2] mb-4 shadow-xs">
                  <ShoppingBag className="h-9 w-9" />
                </div>
                <h4 className="text-base font-extrabold text-slate-900">Giỏ hàng của bạn đang trống</h4>
                <p className="text-xs text-slate-500 max-w-xs mt-1.5 leading-relaxed">
                  Bạn chưa thêm khóa học nào vào giỏ hàng. Hãy khám phá và chọn khóa học ưng ý để bắt đầu học tập ngay nhé!
                </p>
                <button
                  onClick={() => {
                    onClose();
                    navigate("/student/courses");
                  }}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  Khám phá khóa học ngay
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 pt-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="group bg-white rounded-[7px] border border-slate-200/90 hover:border-blue-200 p-3 flex gap-3 shadow-2xs hover:shadow-xs transition-all"
                  >
                    {/* Thumbnail */}
                    <div className="relative w-24 h-16 shrink-0 rounded-[7px] overflow-hidden bg-slate-900">
                      <img
                        src={
                          item.thumbnail ||
                          "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=80"
                        }
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <Link
                            to={`/student/courses/${item.id}/detail`}
                            onClick={onClose}
                            className="text-xs font-bold text-slate-900 hover:text-[#0056D2] line-clamp-2 leading-snug transition-colors"
                          >
                            {item.title}
                          </Link>
                          <button
                            onClick={() => handleRemoveItem(item.id, item.title)}
                            className="text-slate-400 hover:text-rose-600 p-1 -mr-1 -mt-1 rounded-[7px] transition-colors shrink-0 cursor-pointer"
                            title="Xóa khóa học này"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {item.instructorName}
                        </p>
                      </div>

                      {/* Price & Action */}
                      <div className="flex items-baseline justify-between mt-2 pt-1 border-t border-slate-100">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xs font-extrabold text-[#0056D2]">
                            {formatPrice(item.price)}
                          </span>
                          {item.originalPrice && item.originalPrice > item.price && (
                            <span className="text-[10px] text-slate-400 line-through">
                              {formatPrice(item.originalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          onClick={() => handleCheckoutItem(item.id)}
                          className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                        >
                          Thanh toán →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Bar (Checkout Summary) */}
          {items.length > 0 && (
            <div className="p-5 border-t border-slate-200 bg-slate-50/70 space-y-3.5">
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-500 font-medium">
                  <span>Số lượng:</span>
                  <span className="font-bold text-slate-800">{items.length} khóa học</span>
                </div>

                {totalSavings > 0 && (
                  <div className="flex items-center justify-between text-emerald-700 font-medium">
                    <span className="flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> Tiết kiệm được:
                    </span>
                    <span className="font-bold">-{formatPrice(totalSavings)}</span>
                  </div>
                )}

                <div className="flex items-baseline justify-between pt-2 border-t border-slate-200/80">
                  <span className="text-sm font-bold text-slate-900">Tổng thanh toán:</span>
                  <span className="text-lg font-black text-[#0056D2]">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <button
                  onClick={handleCheckoutAll}
                  className="w-full py-3 px-4 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  Tiến hành thanh toán
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  onClick={() => {
                    onClose();
                    navigate("/student/courses");
                  }}
                  className="w-full py-2.5 px-4 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors cursor-pointer text-center"
                >
                  Tiếp tục chọn khóa học
                </button>
              </div>

              {/* Guarantees */}
              <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-medium pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Hoàn tiền trong 30 ngày • Sở hữu trọn đời</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
