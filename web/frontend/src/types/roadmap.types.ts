/**
 * roadmap.types.ts — TypeScript Interfaces for StudyHub Learning Roadmap System
 */

export interface RoadmapStep {
  id: string;
  courseId: string;
  courseTitle: string;
  fieldCategory: string; // Lĩnh vực của khóa học (e.g. "Lập trình Frontend", "Lập trình Backend", "Cơ sở dữ liệu", "Git & GitHub")
  order: number;
  description?: string;
  certificateId?: string; // Mẫu chứng nhận tùy chỉnh gắn cho chặng này
  certificateTitle?: string;
  isMissing?: boolean;
  missingCourseProposalId?: string;
  missingCourseStatus?: string;
}

export interface Roadmap {
  id: string;
  title: string; // Tên lộ trình (e.g. "Lộ trình Fullstack Web Developer 2026")
  slug: string;
  targetRole: string; // Nghề nghiệp / Vị trí mục tiêu (e.g. "Fullstack Developer")
  minRequiredCourses: number; // Học ít nhất bao nhiêu khóa học mới có chứng chỉ của lộ trình
  certificateId?: string; // Mẫu chứng nhận nhận được khi hoàn thành lộ trình
  certificateTitle?: string;
  description?: string;
  steps: RoadmapStep[]; // Danh sách các khóa học sắp xếp theo lộ trình từ khóa nào tới khóa nào
  status: "published" | "draft";
  createdAt: string;
  updatedAt: string;
}
