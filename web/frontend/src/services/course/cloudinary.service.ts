export const cloudinaryService = {
  /**
   * Tải ảnh trực tiếp lên Cloudinary.
   * Sử dụng cloud name và upload preset cấu hình trong .env.
   */
  async uploadImage(file: File): Promise<string> {
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "dhimkprrr";
    const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "studyhubMedia";

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", preset);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || "Không thể tải ảnh lên Cloudinary.");
    }

    const data = await res.json();
    return data.secure_url;
  },

  /**
   * Xóa ảnh trên Cloudinary theo URL ảnh.
   */
  async deleteImage(imageUrls: string | string[]): Promise<void> {
    try {
      const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
      const cloudinaryUrls = urls.filter(
        (u) => typeof u === "string" && (u.includes("res.cloudinary.com") || u.includes("cloudinary"))
      );
      if (cloudinaryUrls.length === 0) return;

      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      await fetch(`${apiUrl}/cloudinary/delete-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrls: cloudinaryUrls }),
      });
    } catch (err) {
      console.warn("Lỗi xóa ảnh Cloudinary:", err);
    }
  },
};
