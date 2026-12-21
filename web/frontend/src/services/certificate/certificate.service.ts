/**
 * Teacher Certificate Service
 * Hybrid API implementation with localStorage fallback
 */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const STORAGE_CERTIFICATES_KEY = "studyhub_teacher_certificates_v1";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export interface CustomFieldItem {
  id: string;
  type: "text" | "number" | "date";
  label: string;
  value: string;
}

export interface CertificateData {
  _id?: string;
  id?: string;
  teacher_id?: string;
  title: string;
  template_id: string;
  color_id: string;
  custom_color?: string;
  aspect_ratio?: string;
  font_family?: string;
  seal_text?: string;
  student_name: string;
  course_name: string;
  issue_date: string;
  instructor_name: string;
  custom_fields?: CustomFieldItem[];
  course_ids?: string[];
  status?: "active" | "draft" | "inactive";
  is_active?: boolean;
  type?: "course" | "roadmap";
  token_id?: number | string;
  advanced_settings?: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface IssuedCertificate {
  _id: string;
  student_id: string | { _id: string; full_name: string; email: string; avatar?: string };
  student_name: string;
  cert_type: 'course' | 'roadmap';
  reference_id: string;
  reference_title: string;
  issuer_id?: string | { _id: string; full_name: string; email: string };
  issuer_name: string;
  grade?: number | null;
  gpa?: number | null;
  letter_grade?: string | null;
  issue_date: string;
  is_revoked?: boolean;
  revoked_reason?: string | null;
  is_reissued?: boolean;
  reissued_from_cert_id?: string | null;
  superseded_by_cert_id?: string | null;
  reissue_note?: string;
  certificate_template_id?: any;
  created_at?: string;
  blockchain_status?: string;
  token_id?: number | null;
  tx_hash?: string | null;
  student_wallet?: string;
  superseded_by_token_id?: number | string | null;
  metadata?: any;
}

export interface VerifyResult {
  issuedCertId?: string;
  status: 'valid' | 'revoked' | 'not_found';
  statusText?: string;
  isValid: boolean;
  dbRecord: IssuedCertificate | null;
}

const getLocalCertificates = (): CertificateData[] => {
  try {
    const raw = localStorage.getItem(STORAGE_CERTIFICATES_KEY);
    if (!raw) return [];
    const list: CertificateData[] = JSON.parse(raw);
    const filtered = list.filter(
      (item) => !["cert-01", "cert-02", "cert-03"].includes(item.id || item._id || "")
    );
    if (filtered.length !== list.length) {
      localStorage.setItem(STORAGE_CERTIFICATES_KEY, JSON.stringify(filtered));
    }
    return filtered;
  } catch {
    return [];
  }
};

const saveLocalCertificates = (list: CertificateData[]) => {
  try {
    localStorage.setItem(STORAGE_CERTIFICATES_KEY, JSON.stringify(list));
  } catch (err) {
    console.error("Error saving local certificates:", err);
  }
};

export const certificateService = {
  // ── Template Management ──────────────────────────────────────────────────
  async getCertificates(params?: { search?: string; status?: string; type?: string }): Promise<CertificateData[]> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.search) queryParams.append("search", params.search);
      if (params?.status) queryParams.append("status", params.status);
      if (params?.type) queryParams.append("type", params.type);

      const res = await fetch(`${API_URL}/teacher/certificates?${queryParams.toString()}`, {
        headers: getHeaders(),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          return json.data.filter((item: any) => !["cert-01", "cert-02", "cert-03"].includes(item.id || item._id || ""));
        }
      }
    } catch (error) {
      console.warn("API request failed, falling back to local storage:", error);
    }

    // Local storage fallback
    let list = getLocalCertificates();
    if (params?.status) {
      list = list.filter((item) => item.status === params.status);
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.course_name.toLowerCase().includes(q)
      );
    }
    return list;
  },

  async getCertificateById(id: string): Promise<CertificateData | null> {
    try {
      let res = await fetch(`${API_URL}/certificates/${id}`, {
        headers: getHeaders(),
      });

      if (!res.ok) {
        res = await fetch(`${API_URL}/teacher/certificates/${id}`, {
          headers: getHeaders(),
        });
      }

      if (res.ok) {
        const json = await res.json();
        if (json.data) return json.data;
      }
    } catch (error) {
      console.warn("API request failed, falling back to local storage:", error);
    }

    const list = getLocalCertificates();
    return list.find((item) => item._id === id || item.id === id) || null;
  },

  async createCertificate(payload: Partial<CertificateData>): Promise<CertificateData> {
    try {
      const res = await fetch(`${API_URL}/teacher/certificates`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data) return json.data;
      }
    } catch (error) {
      console.warn("API request failed, using local storage fallback:", error);
    }

    // Fallback
    const list = getLocalCertificates();
    const newId = `cert-${Date.now()}`;
    const newItem: CertificateData = {
      _id: newId,
      id: newId,
      title: payload.title || "Mẫu chứng nhận mới",
      template_id: payload.template_id || "tpl-01",
      color_id: payload.color_id || "navy",
      student_name: payload.student_name || "Nguyễn Văn B",
      course_name: payload.course_name || "ReactJS cơ bản",
      issue_date: payload.issue_date || "20/08/2025",
      instructor_name: payload.instructor_name || "Nguyễn Văn A",
      course_ids: payload.course_ids || [],
      status: payload.status || "active",
      advanced_settings: payload.advanced_settings || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updatedList = [newItem, ...list];
    saveLocalCertificates(updatedList);
    return newItem;
  },

  async updateCertificate(id: string, payload: Partial<CertificateData>): Promise<CertificateData> {
    try {
      const res = await fetch(`${API_URL}/teacher/certificates/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data) return json.data;
      }
    } catch (error) {
      console.warn("API request failed, using local storage fallback:", error);
    }

    // Fallback
    const list = getLocalCertificates();
    const index = list.findIndex((item) => item._id === id || item.id === id);
    if (index !== -1) {
      const updatedItem: CertificateData = {
        ...list[index],
        ...payload,
        updated_at: new Date().toISOString(),
      };
      list[index] = updatedItem;
      saveLocalCertificates(list);
      return updatedItem;
    }

    throw new Error("Không tìm thấy chứng nhận để cập nhật");
  },

  async deleteCertificate(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_URL}/teacher/certificates/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      if (res.ok) return true;
    } catch (error) {
      console.warn("API request failed, using local storage fallback:", error);
    }

    const list = getLocalCertificates();
    const updatedList = list.filter((item) => item._id !== id && item.id !== id);
    saveLocalCertificates(updatedList);
    return true;
  },

  // ── Issued Certificates ─────────────────────────────────────────────────
  async getMyIssuedCertificates(): Promise<IssuedCertificate[]> {
    try {
      const res = await fetch(`${API_URL}/certificates/issued/my`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!data.success) return [];
      return data.data || [];
    } catch {
      return [];
    }
  },

  async getAllIssuedCertificates(params?: {
    cert_type?: string;
    is_revoked?: boolean;
    search?: string;
    issuer_id?: string;
  }): Promise<IssuedCertificate[]> {
    try {
      const query = new URLSearchParams();
      if (params?.cert_type) query.set('cert_type', params.cert_type);
      if (params?.issuer_id) query.set('issuer_id', params.issuer_id);
      if (params?.is_revoked !== undefined) query.set('is_revoked', String(params.is_revoked));
      if (params?.search) query.set('search', params.search);
      const res = await fetch(`${API_URL}/certificates/issued/all?${query.toString()}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!data.success) return [];
      return data.data || [];
    } catch {
      return [];
    }
  },

  async getTeacherIssuedCertificates(): Promise<IssuedCertificate[]> {
    try {
      const res = await fetch(`${API_URL}/certificates/issued/teacher`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!data.success) return [];
      return data.data || [];
    } catch {
      return [];
    }
  },

  async issueCourseCertificate(courseId: string, studentId: string): Promise<{ issuedCertId: string }> {
    const res = await fetch(
      `${API_URL}/certificates/issued/course/${courseId}/student/${studentId}`,
      { method: 'POST', headers: getHeaders() }
    );
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Cấp chứng nhận thất bại');
    return data.data;
  },

  async issueRoadmapCertificate(roadmapId: string, studentId: string): Promise<{ issuedCertId: string }> {
    const res = await fetch(
      `${API_URL}/certificates/issued/roadmap/${roadmapId}/student/${studentId}`,
      { method: 'POST', headers: getHeaders() }
    );
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Cấp chứng chỉ thất bại');
    return data.data;
  },

  async claimRoadmapCertificate(roadmapId: string): Promise<{
    issuedCertId: string;
    studentName: string;
    roadmapTitle: string;
    issueDate: string;
  }> {
    const res = await fetch(`${API_URL}/certificates/issued/claim-roadmap/${roadmapId}`, {
      method: 'POST',
      headers: getHeaders(),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Nhận chứng chỉ thất bại');
    return data.data;
  },

  async revokeCertificate(issuedCertId: string, reason: string): Promise<void> {
    const res = await fetch(`${API_URL}/certificates/issued/revoke/${issuedCertId}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Thu hồi chứng nhận thất bại');
  },

  async reissueCertificate(
    issuedCertId: string,
    payload?: { student_name?: string; certificate_template_id?: string; reissue_note?: string }
  ): Promise<any> {
    const res = await fetch(`${API_URL}/certificates/issued/reissue/${issuedCertId}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload || {}),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Cấp lại chứng nhận thất bại');
    return data.data;
  },

  async verifyCertificate(issuedCertId: string): Promise<VerifyResult> {
    const res = await fetch(`${API_URL}/certificates/issued/verify/${issuedCertId}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Xác thực thất bại');
    return data.data;
  },

  getVerifyUrl(issuedCertId: string): string {
    const base = import.meta.env.VITE_APP_URL || window.location.origin;
    return `${base}/verify/${issuedCertId}`;
  },

  getStatusBadge(is_revoked?: boolean): {
    label: string;
    color: string;
    bg: string;
    border: string;
  } {
    if (is_revoked) {
      return { label: 'Đã thu hồi', color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-300' };
    }
    return { label: 'Hợp lệ', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' };
  },
};
