import { wishlistService } from "@/services/course/wishlist.service";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Trash2, Star } from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { UdemyCourse } from "@/types";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";

export default function WishlistPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [wishlistCourses, setWishlistCourses] = useState<UdemyCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    async function loadWishlist() {
      setLoading(true);
      try {
        const ids = wishlistService.getWishlistIds(user);

        if (ids.length === 0) {
          setWishlistCourses([]);
          setLoading(false);
          return;
        }

        const exploreCourses = await udemyCourseService.getExploreCourses();
        const likedMap = new Map<string, UdemyCourse>();

        exploreCourses.forEach((c) => {
          if (ids.includes(c.id)) {
            likedMap.set(c.id, c);
          }
        });

        const localCourses = udemyCourseService.getAllLocalCourses();
        localCourses.forEach((c) => {
          if (ids.includes(c.id) && !likedMap.has(c.id)) {
            likedMap.set(c.id, c);
          }
        });

        const missingIds = ids.filter((id) => !likedMap.has(id));
        if (missingIds.length > 0) {
          await Promise.all(
            missingIds.map(async (id) => {
              try {
                const detail = await udemyCourseService.getCourseLandingDetail(id);
                if (detail && detail.id) {
                  likedMap.set(detail.id, detail);
                }
              } catch (err) {
                console.warn(`Could not load wishlist detail for course ${id}:`, err);
              }
            })
          );
        }

        setWishlistCourses(Array.from(likedMap.values()));
      } catch (err) {
        console.warn("Lỗi tải danh sách khóa học yêu thích:", err);
      } finally {
        setLoading(false);
      }
    }

    loadWishlist();
    window.addEventListener("storage", loadWishlist);
    window.addEventListener("studyhub_wishlist_change", loadWishlist);
    return () => {
      window.removeEventListener("storage", loadWishlist);
      window.removeEventListener("studyhub_wishlist_change", loadWishlist);
    };
  }, [user?.id, user?.email]);

  const handleRemoveFromWishlist = (courseId: string, courseTitle: string) => {
    try {
      wishlistService.removeFromWishlist(courseId, user);
      setWishlistCourses((prev) => prev.filter((c) => c.id !== courseId));
      toast.success(`Đã xóa "${courseTitle}" khỏi danh sách yêu thích.`);
    } catch {
      toast.error("Không thể xóa khóa học khỏi danh sách.");
    }
  };

  const totalPrice = wishlistCourses.reduce((sum, c) => sum + (c.price || 0), 0);

  return (
    <div className="space-y-6 font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            Khóa học yêu thích
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Danh sách các khóa học bạn đã bấm thích để lưu trữ và đăng ký học bất cứ khi nào
          </p>
        </div>

        <span className="hidden sm:inline-block px-3 py-1 bg-blue-50 text-[#0056D2] text-xs font-bold rounded-[7px] border border-blue-100 shrink-0">
          Đã lưu ({wishlistCourses.length} khóa học)
        </span>
      </div>

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">KHÓA HỌC ĐÃ THÍCH</span>
          <p className="text-lg font-black text-slate-900">{wishlistCourses.length} khóa học</p>
          <span className="text-[11px] text-slate-500 font-medium">Sẵn sàng thanh toán</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">TỔNG GIÁ TRỊ TẠM TÍNH</span>
          <p className="text-lg font-black text-[#0056D2]">
            {totalPrice > 0 ? `${totalPrice.toLocaleString("vi-VN")} đ` : "0 đ"}
          </p>
          <span className="text-[11px] text-slate-500 font-medium">Đã bao gồm ưu đãi giảm giá</span>
        </div>

        <div className="bg-white p-4 rounded-[7px] border border-slate-200 space-y-1 shadow-2xs">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">QUYỀN LỢI HỌC VIÊN</span>
          <p className="text-lg font-black text-emerald-600">Sở hữu trọn đời</p>
          <span className="text-[11px] text-slate-500 font-medium">Hỗ trợ hoàn tiền trong 30 ngày</span>
        </div>
      </div>

      {/* ── Wishlist Course Cards Grid ── */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs font-bold animate-pulse">
          Đang tải danh sách khóa học yêu thích...
        </div>
      ) : wishlistCourses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-[7px] p-12 text-center space-y-4 shadow-2xs">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Danh sách khóa học yêu thích đang trống
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 font-medium">
              Hãy bấm vào biểu tượng hình trái tim khi xem khóa học để lưu lại danh sách thanh toán sau nhé!
            </p>
          </div>
          <Link
            to="/student/courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-extrabold transition-all shadow-2xs cursor-pointer"
          >
            Khám phá danh sách khóa học
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {wishlistCourses.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-slate-200 rounded-[7px] overflow-hidden shadow-2xs hover:shadow-md hover:border-blue-200 transition-all flex flex-col justify-between group"
            >
              <div>
                {/* Course Thumbnail */}
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                  <img
                    src={c.thumbnail}
                    alt={c.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <button
                    onClick={() => handleRemoveFromWishlist(c.id, c.title)}
                    className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/90 backdrop-blur-xs text-rose-500 hover:bg-rose-50 border border-slate-200 flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                    title="Xóa khỏi yêu thích"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-extrabold backdrop-blur-xs">
                    {c.level || "Tất cả cấp độ"}
                  </span>
                </div>

                {/* Info */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    {c.ratingCount && c.ratingCount > 0 ? (
                      <>
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span className="font-extrabold text-amber-600">{c.rating ? c.rating.toFixed(1) : "0.0"}</span>
                        <span className="text-slate-400 font-semibold">({c.ratingCount.toLocaleString("vi-VN")} đánh giá)</span>
                      </>
                    ) : (
                      <div className="flex items-center gap-1 text-slate-400 font-medium">
                        <Star className="h-3.5 w-3.5 text-slate-300 fill-slate-100" />
                        <span>Chưa có đánh giá</span>
                      </div>
                    )}
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug group-hover:text-[#0056D2] transition-colors line-clamp-2">
                    {c.title}
                  </h3>

                  <p className="text-xs text-slate-500 font-medium line-clamp-2">
                    {c.subtitle || c.description}
                  </p>

                  <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100">
                    <span className="font-bold text-slate-700">{c.instructorName}</span>
                    <span className="text-slate-500">{c.totalHours || "2.5 giờ"}</span>
                  </div>
                </div>
              </div>

              {/* Price & Checkout Footer */}
              <div className="p-4 pt-0 space-y-3">
                <div className="flex items-baseline justify-between pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-lg font-black text-slate-900">
                      {c.price > 0 ? `${c.price.toLocaleString("vi-VN")} đ` : "Miễn phí"}
                    </span>
                    {c.originalPrice && (
                      <span className="ml-2 text-xs text-slate-400 line-through font-semibold">
                        {c.originalPrice.toLocaleString("vi-VN")} đ
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Link
                    to={`/student/courses/${c.id}/detail`}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-extrabold text-xs text-center transition-all shadow-2xs"
                  >
                    Xem chi tiết
                  </Link>
                  <button
                    onClick={() => {
                      if (!user) {
                        setAuthModalOpen(true);
                      } else {
                        navigate(`/student/courses/${c.id}/checkout`);
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs transition-all shadow-2xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Thanh toán ngay
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
