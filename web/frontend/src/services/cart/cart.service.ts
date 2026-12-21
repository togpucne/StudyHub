export interface CartCourseItem {
  id: string;
  title: string;
  thumbnail?: string;
  price: number;
  originalPrice?: number;
  instructorName?: string;
  category?: string;
  totalHours?: string;
  level?: string;
  coin?: number;
}

const CART_STORAGE_PREFIX = "studyhub_cart_v3";

// Clean up all legacy / polluted keys from previous versions
try {
  if (typeof window !== "undefined" && window.localStorage) {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith("studyhub_cart_items") ||
          (k.startsWith("studyhub_cart") && !k.startsWith("studyhub_cart_v3")))
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  }
} catch {}

export function resolveUserCartKey(userOrEmail?: any): string {
  if (typeof userOrEmail === "string" && userOrEmail.trim()) {
    const clean = userOrEmail.toLowerCase().trim();
    if (clean !== "guest" && clean !== "u-student" && clean !== "undefined") {
      return clean.replace(/[^a-z0-9]/g, "_");
    }
  }
  if (userOrEmail && typeof userOrEmail === "object") {
    const e = userOrEmail.email || userOrEmail.id || userOrEmail._id;
    if (e && typeof e === "string" && e.trim() && e !== "u-student" && e !== "guest" && e !== "undefined") {
      return e.toLowerCase().trim().replace(/[^a-z0-9]/g, "_");
    }
  }
  try {
    const raw = localStorage.getItem("studyhub_user");
    if (raw) {
      const u = JSON.parse(raw);
      const e = u.email || u.id || u._id;
      if (e && typeof e === "string" && e.trim() && e !== "u-student" && e !== "guest" && e !== "undefined") {
        return e.toLowerCase().trim().replace(/[^a-z0-9]/g, "_");
      }
    }
  } catch {}
  return "guest";
}

function getCartStorageKey(userOrEmail?: any): string {
  return `${CART_STORAGE_PREFIX}_${resolveUserCartKey(userOrEmail)}`;
}

export const cartService = {
  getStorageKey(userOrEmail?: any): string {
    return getCartStorageKey(userOrEmail);
  },

  getCart(userOrEmail?: any): CartCourseItem[] {
    try {
      const key = getCartStorageKey(userOrEmail);
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  getCartCount(userOrEmail?: any): number {
    return this.getCart(userOrEmail).length;
  },

  isInCart(courseId: string | number, userOrEmail?: any): boolean {
    const cart = this.getCart(userOrEmail);
    return cart.some((item) => String(item.id) === String(courseId));
  },

  addToCart(course: any, userOrEmail?: any): boolean {
    try {
      const cart = this.getCart(userOrEmail);
      const courseId = course.id || course._id;
      if (!courseId) return false;

      const exists = cart.some((item) => String(item.id) === String(courseId));
      if (exists) return false;

      const newItem: CartCourseItem = {
        id: String(courseId),
        title: course.title || "Khóa học không tên",
        thumbnail: course.thumbnail,
        price: typeof course.price === "number" ? course.price : 399000,
        originalPrice: course.originalPrice,
        instructorName: course.instructorName || course.instructor?.name || "Giảng viên StudyHub",
        category: course.category || "Phát triển",
        totalHours: course.totalHours,
        level: course.level,
        coin: course.coin,
      };

      cart.unshift(newItem);
      localStorage.setItem(getCartStorageKey(userOrEmail), JSON.stringify(cart));
      this.dispatchChange();
      return true;
    } catch (err) {
      console.warn("Lỗi thêm vào giỏ hàng:", err);
      return false;
    }
  },

  removeFromCart(courseId: string | number, userOrEmail?: any): void {
    try {
      const cart = this.getCart(userOrEmail);
      const filtered = cart.filter((item) => String(item.id) !== String(courseId));
      localStorage.setItem(getCartStorageKey(userOrEmail), JSON.stringify(filtered));
      this.dispatchChange();
    } catch (err) {
      console.warn("Lỗi xóa khỏi giỏ hàng:", err);
    }
  },

  clearCart(userOrEmail?: any): void {
    try {
      localStorage.removeItem(getCartStorageKey(userOrEmail));
      this.dispatchChange();
    } catch (err) {
      console.warn("Lỗi xóa toàn bộ giỏ hàng:", err);
    }
  },

  dispatchChange(): void {
    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("studyhub_cart_change"));
    } catch {}
  },
};
