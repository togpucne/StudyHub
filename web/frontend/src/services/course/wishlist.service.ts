import { udemyCourseService } from "./udemyCourse.service";

const WISHLIST_STORAGE_PREFIX = "studyhub_wishlist_v3";

// Clean up all legacy / polluted keys from previous versions
try {
  if (typeof window !== "undefined" && window.localStorage) {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith("studyhub_wishlist_ids") ||
          (k.startsWith("studyhub_wishlist") && !k.startsWith("studyhub_wishlist_v3")))
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  }
} catch {}

export function resolveUserWishlistKey(userOrEmail?: any): string {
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

function getWishlistStorageKey(userOrEmail?: any): string {
  return `${WISHLIST_STORAGE_PREFIX}_${resolveUserWishlistKey(userOrEmail)}`;
}

export const wishlistService = {
  getStorageKey(userOrEmail?: any): string {
    return getWishlistStorageKey(userOrEmail);
  },

  getWishlistIds(userOrEmail?: any): string[] {
    try {
      const key = getWishlistStorageKey(userOrEmail);
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  isWishlisted(courseId: string | number, userOrEmail?: any): boolean {
    const ids = this.getWishlistIds(userOrEmail);
    return ids.includes(String(courseId));
  },

  addToWishlist(course: any, userOrEmail?: any): boolean {
    try {
      const courseId = String(course.id || course._id);
      if (!courseId) return false;
      const ids = this.getWishlistIds(userOrEmail);
      if (!ids.includes(courseId)) {
        ids.push(courseId);
        localStorage.setItem(getWishlistStorageKey(userOrEmail), JSON.stringify(ids));
        try {
          udemyCourseService.saveLocalCourse(course);
        } catch {}
        this.dispatchChange();
      }
      return true;
    } catch (err) {
      console.warn("Lỗi lưu wishlist:", err);
      return false;
    }
  },

  removeFromWishlist(courseId: string | number, userOrEmail?: any): void {
    try {
      const cid = String(courseId);
      const ids = this.getWishlistIds(userOrEmail).filter((id) => id !== cid);
      localStorage.setItem(getWishlistStorageKey(userOrEmail), JSON.stringify(ids));
      this.dispatchChange();
    } catch (err) {
      console.warn("Lỗi xóa wishlist:", err);
    }
  },

  toggleWishlist(course: any, userOrEmail?: any): boolean {
    const courseId = String(course.id || course._id);
    if (this.isWishlisted(courseId, userOrEmail)) {
      this.removeFromWishlist(courseId, userOrEmail);
      return false;
    } else {
      this.addToWishlist(course, userOrEmail);
      return true;
    }
  },

  clearWishlist(userOrEmail?: any): void {
    try {
      localStorage.removeItem(getWishlistStorageKey(userOrEmail));
      this.dispatchChange();
    } catch (err) {
      console.warn("Lỗi xóa toàn bộ wishlist:", err);
    }
  },

  dispatchChange(): void {
    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("studyhub_wishlist_change"));
    } catch {}
  },
};
