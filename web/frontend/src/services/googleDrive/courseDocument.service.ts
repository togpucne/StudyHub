const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export interface CourseDocument {
  _id: string;
  googleFileId: string;
  fileName: string;
  mimeType: string | null;
  fileSize: number | null;
  fileUrl: string | null;
  downloadUrl: string | null;
  uploadedBy: string | null;
  createdAt: string;
}

export const courseDocumentService = {
  /**
   * Kiểm tra kết nối Google Drive của hệ thống
   */
  async checkDriveStatus(): Promise<{ connected: boolean; email?: string; error?: string }> {
    const res = await fetch(`${API_URL}/teacher/drive-status`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Không thể kiểm tra trạng thái Google Drive.");
    return await res.json();
  },

  /**
   * Lấy danh sách tài liệu của một khóa học.
   */
  async getDocuments(courseId: string): Promise<CourseDocument[]> {
    const res = await fetch(`${API_URL}/teacher/courses/${courseId}/documents`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Không thể tải danh sách tài liệu.");
    const data = await res.json();
    return data.files ?? [];
  },

  /**
   * Upload một hoặc nhiều file (PDF/Word/Excel) lên Google Drive.
   */
  async uploadDocuments(
    courseId: string,
    files: FileList | File[]
  ): Promise<{ uploaded: CourseDocument[]; errors: string[] }> {
    const formData = new FormData();
    Array.from(files).forEach((f) => formData.append("files", f));

    const token = localStorage.getItem("studyhub_token");
    const res = await fetch(`${API_URL}/teacher/courses/${courseId}/documents`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Upload thất bại.");
    }
    return { uploaded: data.uploaded ?? [], errors: data.errors ?? [] };
  },

  /**
   * Xóa một tài liệu (trên Drive + DB).
   */
  async deleteDocument(courseId: string, fileId: string): Promise<void> {
    const token = localStorage.getItem("studyhub_token");
    const res = await fetch(
      `${API_URL}/teacher/courses/${courseId}/documents/${fileId}`,
      {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Xóa thất bại.");
    }
  },

  /**
   * Trả về icon label dựa theo MIME type.
   */
  getFileTypeLabel(mimeType: string | null): string {
    if (!mimeType) return "FILE";
    if (mimeType === "application/pdf") return "PDF";
    if (mimeType.includes("word")) return "WORD";
    if (mimeType.includes("excel") || mimeType.includes("spreadsheet")) return "XLS";
    return "FILE";
  },

  /**
   * Format file size thân thiện.
   */
  formatSize(bytes: number | null): string {
    if (!bytes) return "–";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  },
};
