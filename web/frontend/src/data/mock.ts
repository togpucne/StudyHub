import type { Activity, Course, Flashcard, Notification, QuizQuestion, User } from "@/types";

export const currentUser: User = {
  id: "1",
  name: "Nguyễn Văn An",
  email: "nguyenvana@student.edu.vn",
  role: "student",
  avatar: "/default-avatar.svg",
  department: "Công nghệ thông tin",
};

export const subjects = [
  { id: "sub-1", code: "INT1001", title: "Lập trình Web" },
  { id: "sub-2", code: "INT1002", title: "Cơ sở dữ liệu" },
  { id: "sub-3", code: "INT1003", title: "Cấu trúc dữ liệu & Giải thuật" },
  { id: "sub-4", code: "INT1004", title: "Machine Learning & AI" },
  { id: "sub-5", code: "INT1005", title: "Lập trình Mobile" },
  { id: "sub-6", code: "INT1006", title: "An toàn thông tin" },
];

export const courses: Course[] = [
  {
    id: "1",
    title: "Cấu trúc dữ liệu và Giải thuật",
    description: "Học các cấu trúc dữ liệu cơ bản và thuật toán quan trọng trong lập trình.",
    instructor: "TS. Trần Minh B",
    thumbnail: "https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=400&h=240&fit=crop",
    progress: 72,
    totalLessons: 48,
    completedLessons: 35,
    category: "Lập trình",
    rating: 4.8,
    students: 1250,
    duration: "12 tuần",
    status: "active",
  },
  {
    id: "2",
    title: "Lập trình Web với React",
    description: "Xây dựng ứng dụng web hiện đại với React, TypeScript và Tailwind CSS.",
    instructor: "ThS. Lê Thị C",
    thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=400&h=240&fit=crop",
    progress: 45,
    totalLessons: 32,
    completedLessons: 14,
    category: "Web Development",
    rating: 4.9,
    students: 890,
    duration: "8 tuần",
    status: "active",
  },
  {
    id: "3",
    title: "Cơ sở dữ liệu SQL",
    description: "Thiết kế và quản lý cơ sở dữ liệu quan hệ với PostgreSQL và MySQL.",
    instructor: "PGS.TS Phạm D",
    thumbnail: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=400&h=240&fit=crop",
    progress: 90,
    totalLessons: 24,
    completedLessons: 22,
    category: "Database",
    rating: 4.7,
    students: 2100,
    duration: "6 tuần",
    status: "active",
  },
  {
    id: "4",
    title: "Machine Learning cơ bản",
    description: "Giới thiệu các khái niệm và thuật toán Machine Learning phổ biến.",
    instructor: "TS. Hoàng E",
    thumbnail: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=400&h=240&fit=crop",
    progress: 15,
    totalLessons: 40,
    completedLessons: 6,
    category: "AI/ML",
    rating: 4.6,
    students: 650,
    duration: "10 tuần",
    status: "active",
  },
];

export const activities: Activity[] = [
  { id: "1", type: "lesson", title: "Hoàn thành bài Binary Search Tree", course: "Cấu trúc dữ liệu", timestamp: "2026-06-27T10:30:00" },
  { id: "2", type: "quiz", title: "Làm bài kiểm tra Chương 3", course: "React Web", timestamp: "2026-06-27T09:15:00" },
  { id: "3", type: "flashcard", title: "Ôn tập 20 flashcard SQL", course: "Cơ sở dữ liệu", timestamp: "2026-06-26T20:00:00" },
  { id: "4", type: "material", title: "Tải tài liệu Graph Algorithms", course: "Cấu trúc dữ liệu", timestamp: "2026-06-26T16:45:00" },
  { id: "5", type: "lesson", title: "Xem video React Hooks", course: "React Web", timestamp: "2026-06-26T14:20:00" },
];

export const notifications: Notification[] = [
  { id: "1", title: "Bài kiểm tra sắp đến hạn", message: "Quiz Chương 4 sẽ hết hạn vào ngày mai", read: false, timestamp: "2026-06-27T08:00:00", type: "warning" },
  { id: "2", title: "Khóa học mới", message: "Machine Learning nâng cao đã được mở đăng ký", read: false, timestamp: "2026-06-26T15:00:00", type: "info" },
  { id: "3", title: "Chúc mừng!", message: "Bạn đã hoàn thành 70% khóa Cấu trúc dữ liệu", read: true, timestamp: "2026-06-25T12:00:00", type: "success" },
];

export const quizQuestions: QuizQuestion[] = [
  {
    id: "1",
    question: "Độ phức tạp thời gian trung bình của QuickSort là gì?",
    options: ["O(n)", "O(n log n)", "O(n²)", "O(log n)"],
    correctAnswer: 1,
  },
  {
    id: "2",
    question: "Cấu trúc dữ liệu nào sử dụng nguyên lý LIFO?",
    options: ["Queue", "Stack", "Tree", "Graph"],
    correctAnswer: 1,
  },
  {
    id: "3",
    question: "BST là viết tắt của gì?",
    options: ["Binary Search Tree", "Basic Sort Tree", "Binary Sort Table", "Best Search Technique"],
    correctAnswer: 0,
  },
];

export const flashcards: Flashcard[] = [
  { id: "1", front: "BST là viết tắt của gì?", back: "Binary Search Tree — Cây tìm kiếm nhị phân", category: "Cây (Tree)", difficulty: "easy" },
  { id: "2", front: "Thuật toán Dijkstra dùng để làm gì?", back: "Tìm đường đi ngắn nhất từ một đỉnh đến tất cả các đỉnh còn lại trong đồ thị có trọng số không âm.", category: "Đồ thị (Graph)", difficulty: "medium" },
  { id: "3", front: "SELECT dùng để làm gì trong SQL?", back: "Truy vấn và lấy dữ liệu từ một hoặc nhiều bảng trong cơ sở dữ liệu.", category: "SQL", difficulty: "easy" },
  { id: "4", front: "Big O của Binary Search?", back: "O(log n) — Giảm một nửa không gian tìm kiếm mỗi bước.", category: "Giải thuật", difficulty: "medium" },
];

export const adminStats = {
  users: 2847,
  teachers: 156,
  students: 2650,
  courses: 89,
  lessons: 1240,
  activeToday: 342,
};

export const teacherStats = {
  courses: 8,
  lessons: 96,
  students: 420,
  quizzes: 24,
  materials: 156,
};

export const chartData = [
  { name: "T2", users: 120, activity: 85 },
  { name: "T3", users: 145, activity: 92 },
  { name: "T4", users: 132, activity: 78 },
  { name: "T5", users: 168, activity: 110 },
  { name: "T6", users: 189, activity: 125 },
  { name: "T7", users: 210, activity: 140 },
  { name: "CN", users: 175, activity: 98 },
];

export const systemLogs = [
  { id: "1", user: "admin@studyhub.vn", action: "Cập nhật cài đặt hệ thống", ip: "192.168.1.1", timestamp: "2026-06-27T11:00:00" },
  { id: "2", user: "teacher1@edu.vn", action: "Tạo khóa học mới", ip: "10.0.0.45", timestamp: "2026-06-27T10:30:00" },
  { id: "3", user: "student42@edu.vn", action: "Đăng nhập thành công", ip: "172.16.0.88", timestamp: "2026-06-27T10:15:00" },
  { id: "4", user: "admin@studyhub.vn", action: "Khóa tài khoản người dùng", ip: "192.168.1.1", timestamp: "2026-06-27T09:45:00" },
  { id: "5", user: "teacher2@edu.vn", action: "Upload tài liệu PDF", ip: "10.0.0.12", timestamp: "2026-06-27T09:00:00" },
];

export const users = [
  { id: "1", name: "Nguyễn Văn A", email: "nguyenvana@student.edu.vn", role: "student", avatar: "/default-avatar.svg", status: "active", joined: "2025-09-01" },
  { id: "2", name: "Trần Thị B", email: "tranthib@student.edu.vn", role: "student", avatar: "/default-avatar.svg", status: "active", joined: "2025-09-15" },
  { id: "3", name: "TS. Trần Minh C", email: "tranminhc@teacher.edu.vn", role: "teacher", avatar: "/default-avatar.svg", status: "active", joined: "2024-01-10" },
  { id: "4", name: "ThS. Lê Thị D", email: "lethid@teacher.edu.vn", role: "teacher", avatar: "/default-avatar.svg", status: "active", joined: "2024-03-20" },
  { id: "5", name: "Admin System", email: "admin@studyhub.vn", role: "admin", avatar: "/default-avatar.svg", status: "active", joined: "2023-06-01" },
  { id: "6", name: "Phạm Văn E", email: "phamvane@student.edu.vn", role: "student", avatar: "/default-avatar.svg", status: "locked", joined: "2025-10-01" },
];

export const questionBank = [
  { id: "1", question: "Độ phức tạp của QuickSort trong trường hợp trung bình?", subject: "Giải thuật", level: "Trung bình", difficulty: "medium", usage: 45 },
  { id: "2", question: "Cấu trúc dữ liệu nào phù hợp cho BFS?", subject: "Đồ thị", level: "Cơ bản", difficulty: "easy", usage: 32 },
  { id: "3", question: "Giải thích nguyên lý hoạt động của Hash Table", subject: "Cấu trúc dữ liệu", level: "Nâng cao", difficulty: "hard", usage: 18 },
  { id: "4", question: "Sự khác biệt giữa INNER JOIN và LEFT JOIN?", subject: "SQL", level: "Trung bình", difficulty: "medium", usage: 56 },
];
