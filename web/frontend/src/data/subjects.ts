export interface SubjectWithCourses {
  id: string;
  name: string;
  code: string;
  description: string;
  courseCount: number;
  color: string;
  iconColor: string;
  courseIds: string[];
}

export const mockSubjects: SubjectWithCourses[] = [
  {
    id: "comp101",
    name: "Cấu trúc dữ liệu và giải thuật",
    code: "COMP101",
    description: "Học các cấu trúc dữ liệu cơ bản và thuật toán quan trọng.",
    courseCount: 2,
    color: "from-blue-500/20 to-sky-500/20",
    iconColor: "text-[#0056D2]",
    courseIds: ["js-basic", "1"],
  },
  {
    id: "comp202",
    name: "Lập trình Web nâng cao",
    code: "COMP202",
    description: "React, Node.js và các công nghệ web hiện đại.",
    courseCount: 1,
    color: "from-sky-500/20 to-blue-500/20",
    iconColor: "text-sky-600",
    courseIds: ["3"],
  },
  {
    id: "comp303",
    name: "Trí tuệ nhân tạo (AI)",
    code: "COMP303",
    description: "Machine Learning, đánh giá mô hình và ứng dụng AI.",
    courseCount: 1,
    color: "from-emerald-500/20 to-teal-500/20",
    iconColor: "text-emerald-600",
    courseIds: ["ml-eval"],
  },
  {
    id: "comp104",
    name: "Hệ quản trị cơ sở dữ liệu",
    code: "COMP104",
    description: "SQL, thiết kế CSDL và tối ưu truy vấn.",
    courseCount: 1,
    color: "from-amber-500/20 to-orange-500/20",
    iconColor: "text-orange-600",
    courseIds: ["2"],
  },
];

export function getSubjectById(id: string): SubjectWithCourses | undefined {
  return mockSubjects.find((s) => s.id === id);
}
