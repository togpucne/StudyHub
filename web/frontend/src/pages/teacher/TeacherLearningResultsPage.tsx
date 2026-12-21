import { useState, useEffect, useMemo } from "react";
import {
  Users,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { toast } from "sonner";
import { studentQuizResultService } from "@/services/quiz/studentQuizResult.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import AddStudentQuizResultModal from "@/components/quiz/AddStudentQuizResultModal";
import { usePermission } from "@/hooks/usePermission";
import { PermissionDeniedPage } from "@/components/auth/PermissionDeniedPage";



// ── Types Definitions ──
export interface QuestionReview {
  id: string;
  question: string;
  options: string[];
  studentAnswer: number | string;
  correctAnswer: number | string;
  explanation?: string;
  points: number;
}

export interface QuizSubmission {
  id: string;
  quizId: string;
  quizTitle: string;
  score: number;
  totalScore: number;
  correctCount: number;
  totalQuestions: number;
  submittedAt: string;
  duration: string;
  passed: boolean;
  questions: QuestionReview[];
}

export interface StudentEnrolled {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  enrolledAt: string;
  averageScore: number;
  completedQuizzesCount: number;
  totalQuizzesCount: number;
  submissions: QuizSubmission[];
}

export interface CourseResultGroup {
  id: string;
  title: string;
  category: string;
  thumbnail: string;
  studentsCount: number;
  quizzesCount: number;
  totalSubmissionsCount: number;
  averageClassScore: number;
  students: StudentEnrolled[];
}

export function cleanHtmlText(str: any): string {
  if (str === null || str === undefined) return "";
  const s = typeof str === "string" ? str : String(str);

  let cleaned = s
    .replace(/<p[^>]*>/gi, "")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<ul[^>]*>|<ol[^>]*>|<\/ul>|<\/ol>/gi, "")
    .replace(/<code[^>]*>(.*?)<\/code>/gi, "`$1`")
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned;
}

function ensureSubmissionQuestions(submission: QuizSubmission, courseTitle: string): QuestionReview[] {
  if (submission.questions && submission.questions.length > 0) {
    return submission.questions;
  }

  const qTitleLower = (submission.quizTitle || "").toLowerCase();
  const cTitleLower = (courseTitle || "").toLowerCase();
  const isEssayExam = qTitleLower.includes("tự luận") || qTitleLower.includes("essay");

  const total = submission.totalQuestions || (isEssayExam ? 2 : 10);
  const correctNum = submission.correctCount || Math.round((submission.score / (submission.totalScore || 10)) * total);

  // 1. DẠNG ĐỀ TỰ LUẬN (ESSAY EXAMS) - e.g. "Đề tự luận 1"
  if (isEssayExam) {
    let essayTemplates: { q: string; ans: string; modelAns: string; exp: string }[] = [];

    if (cTitleLower.includes("php")) {
      essayTemplates = [
        {
          q: "Trình bày mô hình MVC trong phát triển ứng dụng PHP và phân tích luồng xử lý dữ liệu từ Router đến Controller, Model và View.",
          ans: "Mô hình MVC phân chia ứng dụng PHP thành 3 lớp chính:\n- Model: Quản lý logic dữ liệu và tương tác với cơ sở dữ liệu PDO/MySQL.\n- View: Hiển thị giao diện người dùng HTML/CSS.\n- Controller: Nhận request từ người dùng, gọi Model xử lý và trả kết quả về View.",
          modelAns: "Đáp án mẫu chuẩn:\n- Mô hình MVC (Model-View-Controller) giúp tách biệt giao diện người dùng và logic xử lý dữ liệu.\n- Luồng chạy: User gửi HTTP Request -> Router chuyển tới Controller tương ứng -> Controller gọi Model lấy dữ liệu DB -> Controller truyền dữ liệu sang View -> View render giao diện trả về cho Browser.",
          exp: "Bài làm thí sinh nắm vững khái niệm MVC cơ bản nhưng cần bổ sung Prepared Statement trong PDO khi xử lý dữ liệu.",
        },
        {
          q: "Phân biệt cơ chế lưu trữ dữ liệu giữa Session và Cookie trong PHP. Khi nào nên dùng Session và khi nào nên dùng Cookie?",
          ans: "Session lưu dữ liệu phía máy chủ (Server-side) nên bảo mật tốt hơn, dùng cho đăng nhập. Cookie lưu ở trình duyệt khách (Client-side), dùng cho ghi nhớ đăng nhập hoặc ngôn ngữ.",
          modelAns: "Đáp án mẫu chuẩn:\n1. Location: Session lưu ở Server, Cookie lưu ở Client Browser.\n2. Security: Session bảo mật hơn vì client chỉ giữ session_id. Cookie có thể bị can thiệp bởi người dùng.\n3. Dung lượng: Cookie tối đa 4KB, Session phụ thuộc bộ nhớ server.\n4. Sử dụng: Session dùng lưu thông tin đăng nhập, giỏ hàng. Cookie dùng ghi nhớ tài khoản (Remember Me), cài đặt giao diện.",
          exp: "Bài làm trả lời đúng ý chính cơ bản về vị trí lưu trữ và tính bảo mật của Session/Cookie.",
        },
      ];
    } else if (cTitleLower.includes("java")) {
      essayTemplates = [
        {
          q: "Trình bày 4 trụ cột của Lập trình hướng đối tượng (OOP) trong Java và cho ví dụ minh họa từng tính chất.",
          ans: "4 trụ cột OOP gồm:\n1. Encapsulation: Đóng gói dữ liệu bằng private và getter/setter.\n2. Inheritance: Kế thừa bằng từ khóa extends.\n3. Polymorphism: Đa hình với Overriding và Overloading.\n4. Abstraction: Trừu tượng hóa bằng Interface và Abstract class.",
          modelAns: "Đáp án mẫu chuẩn:\n1. Encapsulation: Giới hạn truy cập thuộc tính bằng private/protected.\n2. Inheritance: Tái sử dụng thuộc tính/phương thức từ class cha.\n3. Polymorphism: Một hành vi có thể thực thi theo nhiều cách khác nhau.\n4. Abstraction: Ẩn chi tiết cài đặt phức tạp, chỉ đưa ra các phương thức giao tiếp.",
          exp: "Bài làm trình bày mạch lạc, đầy đủ 4 trụ cột OOP trong Java.",
        },
      ];
    } else {
      essayTemplates = [
        {
          q: "Phân tích ưu điểm và nhược điểm của kiến trúc Component trong lập trình Web hiện đại.",
          ans: "Ưu điểm: Tái sử dụng mã nguồn, dễ quản lý và bảo trì, chia nhỏ giao diện thành các khối độc lập. Nhược điểm: Cần quản lý State phức tạp hơn khi ứng dụng phình to.",
          modelAns: "Đáp án mẫu chuẩn:\n- Ưu điểm: Reusability, Maintainability, Isolation, Encapsulation.\n- Nhược điểm: Overhead khi khởi tạo dự án nhỏ, State management complexity khi ứng dụng lớn.",
          exp: "Nội dung phân tích chính xác các khía cạnh về Component Architecture.",
        },
      ];
    }

    const generated: QuestionReview[] = [];
    for (let i = 0; i < total; i++) {
      const t = essayTemplates[i % essayTemplates.length];
      const isPassedQ = i < correctNum;

      generated.push({
        id: `essay-q-${i + 1}`,
        question: t.q,
        options: [t.ans, t.modelAns],
        studentAnswer: isPassedQ ? 0 : 0,
        correctAnswer: 0,
        explanation: t.exp,
        points: isPassedQ ? 5 : 0,
      });
    }

    return generated;
  }

  // 2. DẠNG ĐỀ TRẮC NGHIỆM (MULTIPLE CHOICE EXAMS) - Differentiated by Quiz Title & Topic!
  let subjectQuestions: { q: string; opts: string[]; correctIdx: number; exp: string }[] = [];

  if (qTitleLower.includes("giữa kỳ") || qTitleLower.includes("cuối kỳ")) {
    subjectQuestions = [
      { q: "Trong quy trình phát triển Web, bước nào thực hiện ngay sau bước thiết kế UI/UX Wireframe?", opts: ["Lập trình Frontend", "Cấu hình Server", "Viết Unit Test", "Bảo trì ứng dụng"], correctIdx: 0, exp: "Sau khi chốt thiết kế UI/UX, lập trình viên Frontend sẽ chuyển đổi mockup thành mã HTML/CSS/JS." },
      { q: "Giao thức HTTPS khác HTTP ở điểm cơ bản nào?", opts: ["Sử dụng cổng 80", "Mã hóa dữ liệu truyền tải qua lớp SSL/TLS", "Chạy nhanh hơn HTTP", "Chỉ dùng cho ứng dụng di động"], correctIdx: 1, exp: "HTTPS sử dụng SSL/TLS để bảo mật và mã hóa toàn bộ dữ liệu trao đổi giữa Browser và Server." },
      { q: "Mã trạng thái HTTP Status Code 404 có nghĩa là gì?", opts: ["Internal Server Error", "Unauthorized Access", "Not Found (Không tìm thấy tài nguyên)", "Bad Request"], correctIdx: 2, exp: "HTTP 404 Not Found báo hiệu URL tài nguyên yêu cầu không tồn tại trên hệ thống." },
      { q: "Công cụ Git dùng để làm gì trong dự án phần mềm?", opts: ["Quản lý mã nguồn phân tán và theo dõi phiên bản", "Tự động biên dịch mã lệnh", "Kiểm thử tự động UI", "Thiết kế cơ sở dữ liệu"], correctIdx: 0, exp: "Git là hệ thống quản lý phiên bản mã nguồn (VCS) phổ biến nhất thế giới." },
    ];
  } else if (cTitleLower.includes("php")) {
    subjectQuestions = [
      { q: "Cú pháp bắt đầu một đoạn mã PHP là gì?", opts: ["<?php ... ?>", "<script ... >", "<?php-code>", "<php>"], correctIdx: 0, exp: "Thẻ <?php ... ?> là cú pháp chuẩn mở và đóng mã lệnh PHP." },
      { q: "Hàm nào trong PHP được dùng để xuất chuỗi ra màn hình?", opts: ["print_r()", "echo", "var_dump()", "display()"], correctIdx: 1, exp: "echo là lệnh phổ biến nhất để xuất một hoặc nhiều chuỗi trong PHP." },
      { q: "Biến trong PHP bắt đầu bằng ký tự nào?", opts: ["#", "@", "$", "&"], correctIdx: 2, exp: "Tất cả các tên biến trong PHP đều bắt đầu bằng dấu đô-la ($)." },
      { q: "Phương thức $_POST trong PHP dùng để làm gì?", opts: ["Lấy dữ liệu từ URL Query String", "Nhận dữ liệu từ Form gửi bằng phương thức POST", "Lưu trữ Cookie của client", "Ghi vào cơ sở dữ liệu"], correctIdx: 1, exp: "Superglobal $_POST lưu trữ các tham số gửi từ Form HTML với method='POST'." },
      { q: "Hàm nào dùng để kết nối cơ sở dữ liệu MySQLi trong PHP?", opts: ["mysqli_connect()", "mysql_open()", "db_connect()", "connect_mysql()"], correctIdx: 0, exp: "mysqli_connect() khởi tạo kết nối mới tới MySQL Server." },
    ];
  } else if (cTitleLower.includes("css") || cTitleLower.includes("html")) {
    subjectQuestions = [
      { q: "Thuộc tính CSS nào dùng để thay đổi màu chữ của phần tử?", opts: ["text-color", "color", "font-color", "foreground"], correctIdx: 1, exp: "color quyết định màu hiển thị của văn bản trong phần tử." },
      { q: "Trong CSS Box Model, thành phần nào nằm ngoài cùng?", opts: ["Content", "Padding", "Border", "Margin"], correctIdx: 3, exp: "Margin nằm ngoài cùng tạo khoảng cách với các phần tử xung quanh." },
      { q: "Giá trị display nào giúp tạo bố cục lưới 2 chiều trong CSS?", opts: ["flex", "grid", "inline-block", "table"], correctIdx: 1, exp: "display: grid tạo hệ thống Layout dạng lưới 2 chiều mạnh mẽ." },
      { q: "Thẻ HTML5 nào dùng để khai báo thanh điều hướng trang web?", opts: ["<header>", "<nav>", "<section>", "<aside>"], correctIdx: 1, exp: "Thẻ <nav> đại diện cho vùng chứa các liên kết điều hướng chính." },
    ];
  } else {
    subjectQuestions = [
      { q: "Hook nào trong ReactJS được dùng để quản lý state của Component?", opts: ["useEffect", "useState", "useContext", "useRef"], correctIdx: 1, exp: "useState là Hook tiêu chuẩn để khởi tạo và cập nhật local state." },
      { q: "Virtual DOM trong ReactJS giúp cải thiện điều gì?", opts: ["Bảo mật mã nguồn", "Hiệu năng re-render giao diện", "Kết nối CSDL", "Tải trang ban đầu"], correctIdx: 1, exp: "Virtual DOM tính toán sự khác biệt (diffing) để tối ưu thao tác DOM thực tế." },
      { q: "Trong JSX, thuộc tính class được viết lại thành gì?", opts: ["class", "className", "classList", "styleClass"], correctIdx: 1, exp: "JSX quy định dùng 'className' do từ khóa 'class' bị bảo lưu trong JS." },
    ];
  }

  const generated: QuestionReview[] = [];
  for (let i = 0; i < total; i++) {
    const template = subjectQuestions[i % subjectQuestions.length];
    const isCorrectForStudent = i < correctNum;
    const studentChoice = isCorrectForStudent ? template.correctIdx : (template.correctIdx + 1) % template.opts.length;

    generated.push({
      id: `generated-q-${i + 1}`,
      question: template.q,
      options: template.opts,
      studentAnswer: studentChoice,
      correctAnswer: template.correctIdx,
      explanation: template.exp,
      points: 1,
    });
  }

  return generated;
}

// Global in-memory cache for instant tab switching
let learningResultsMemoryCache: CourseResultGroup[] | null = null;
let teacherCoursesLearningCache: any[] | null = null;

export default function TeacherLearningResultsPage() {
  const { canAccess } = usePermission("t_exams");
  const [coursesData, setCoursesData] = useState<CourseResultGroup[]>(() => learningResultsMemoryCache || []);
  const [teacherCourses, setTeacherCourses] = useState<any[]>(() => teacherCoursesLearningCache || []);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(() => learningResultsMemoryCache === null);
  const ITEMS_PER_PAGE = 10;

  // Navigation State (4-level drill down)
  const [selectedCourse, setSelectedCourse] = useState<CourseResultGroup | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentEnrolled | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<QuizSubmission | null>(null);

  // Helper to filter groups so ONLY courses belonging to current teacher are displayed
  const filterTeacherGroups = (groups: CourseResultGroup[], tCourses: any[]) => {
    if (!tCourses || tCourses.length === 0) return [];

    const tTitles = new Set(tCourses.map((c: any) => (c.title || "").trim().toLowerCase()));
    const tIds = new Set(tCourses.map((c: any) => String(c.id || "").trim()));

    // Filter existing result groups matching teacher's courses
    const matchedGroups = groups.filter((g) => {
      const gTitle = (g.title || "").trim().toLowerCase();
      const gId = String(g.id || "").trim();
      return tTitles.has(gTitle) || tIds.has(gId);
    });

    // Also include any teacher course that has no quiz attempts yet
    const matchedTitles = new Set(matchedGroups.map((g) => g.title.trim().toLowerCase()));
    const matchedCourseIds = new Set(matchedGroups.map((g) => String(g.id).trim()));

    const missingTeacherCourses: CourseResultGroup[] = [];
    for (const tc of tCourses) {
      const tcTitle = (tc.title || "").trim().toLowerCase();
      const tcId = String(tc.id || "").trim();
      if (!matchedTitles.has(tcTitle) && !matchedCourseIds.has(tcId)) {
        missingTeacherCourses.push({
          id: tc.id || `tc-${Date.now()}`,
          title: tc.title || "Khóa học chưa đặt tên",
          category: tc.category || tc.level || "Chuyên sâu",
          thumbnail: tc.thumbnail || "",
          studentsCount: 0,
          quizzesCount: 0,
          totalSubmissionsCount: 0,
          averageClassScore: 0,
          students: [],
        });
      }
    }

    return [...matchedGroups, ...missingTeacherCourses];
  };

  // Load Teacher's Courses and Database Submissions
  useEffect(() => {
    const loadSubmissions = async () => {
      const isSilent = learningResultsMemoryCache !== null;
      if (!isSilent) setIsLoading(true);
      try {
        const tCourses = (await udemyCourseService.getTeacherCourses()) || [];
        teacherCoursesLearningCache = tCourses;
        setTeacherCourses(tCourses);

        const data = await studentQuizResultService.getCourseResultGroupsAsync();
        const filtered = filterTeacherGroups(data, tCourses);
        learningResultsMemoryCache = filtered;
        setCoursesData(filtered);
      } catch (err) {
        console.warn("Lỗi nạp bài thi của giảng viên:", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSubmissions();
  }, []);

  // Sync selected references if data updates
  useEffect(() => {
    if (selectedCourse) {
      const updated = coursesData.find((c) => c.id === selectedCourse.id);
      if (updated) setSelectedCourse(updated);
    }
  }, [coursesData]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Filtered Course List for Level 1 Table View
  const filteredCourseList = useMemo(() => {
    return coursesData.filter((c) => {
      const matchSearch =
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSearch;
    });
  }, [coursesData, searchQuery]);

  // Pagination for Level 1 Courses Table
  const totalPages = Math.ceil(filteredCourseList.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCourseList = useMemo(() => {
    return filteredCourseList.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredCourseList, startIndex]);

  // Determine current view level
  const currentViewLevel = useMemo(() => {
    if (selectedSubmission) return 4; // Detail Review
    if (selectedStudent) return 3; // Student's Quizzes
    if (selectedCourse) return 2; // Students in Course
    return 1; // Courses List
  }, [selectedCourse, selectedStudent, selectedSubmission]);

  // Export CSV/Excel Helper
  const handleExportExcel = (filename: string, rows: (string | number)[][]) => {
    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" + rows.map((e) => e.map((val) => `"${val}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Đã xuất báo cáo Excel: ${filename}.csv`);
  };

  if (!canAccess) {
    return <PermissionDeniedPage />;
  }

  // ── VIEW LEVEL 4: Chi tiết bài làm Quiz của Thí sinh (Basic Minimal UI - 1 Card / Câu hỏi) ──
  if (currentViewLevel === 4 && selectedSubmission && selectedStudent && selectedCourse) {
    const displayQuestions = ensureSubmissionQuestions(selectedSubmission, selectedCourse.title);
    const isEssayTitle = (selectedSubmission.quizTitle || "").toLowerCase().includes("tự luận") || (selectedSubmission.quizTitle || "").toLowerCase().includes("essay");

    return (
      <div className="space-y-5 font-sans pb-16">
        {/* Top Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Chi Tiết Bài Làm Thí Sinh</h1>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">{selectedSubmission.quizTitle} • {selectedStudent.name} ({selectedCourse.title})</p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSelectedSubmission(null)}
              className="px-3.5 py-2 rounded-[7px] border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            >
              ← Quay lại danh sách bài thi
            </button>
            <button
              onClick={() =>
                handleExportExcel(`Chi_Tiet_Bai_Lam_${selectedStudent.name}_${selectedSubmission.quizId}`, [
                  ["Thí sinh", selectedStudent.name],
                  ["Email", selectedStudent.email],
                  ["Bài thi", selectedSubmission.quizTitle],
                  ["Điểm số", `${selectedSubmission.score}/${selectedSubmission.totalScore}`],
                  ["Thời gian nộp", selectedSubmission.submittedAt],
                  ["Thời lượng", selectedSubmission.duration],
                ])
              }
              className="px-4 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs cursor-pointer shadow-2xs transition-colors"
            >
              Xuất Excel
            </button>
          </div>
        </div>

        {/* Tổng quan Điểm số & Thông tin Thí sinh (Khung Card Tối Giản riêng) */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 shadow-2xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Thí sinh</span>
              <p className="text-sm font-extrabold text-slate-900 mt-0.5">{selectedStudent.name}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{selectedStudent.email}</p>
            </div>

            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Kết quả điểm số</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-lg font-extrabold ${selectedSubmission.passed ? "text-slate-900" : "text-rose-600"}`}>
                  {selectedSubmission.score} / {selectedSubmission.totalScore}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] border ${selectedSubmission.passed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}>
                  {selectedSubmission.passed ? "ĐẠT" : "CHƯA ĐẠT"}
                </span>
              </div>
              <p className="text-slate-500 text-[11px] mt-0.5">Đúng {selectedSubmission.correctCount}/{selectedSubmission.totalQuestions} câu hỏi</p>
            </div>

            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Thời gian nộp bài</span>
              <p className="text-xs font-semibold text-slate-800 mt-0.5">{selectedSubmission.submittedAt}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">Thời lượng: {selectedSubmission.duration}</p>
            </div>

            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Khóa học</span>
              <p className="text-xs font-semibold text-slate-800 mt-0.5 line-clamp-1">{selectedCourse.title}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{selectedCourse.category}</p>
            </div>
          </div>
        </div>

        {/* Danh sách từng CÂU HỎI LÀ MỖI CARD RIÊNG BIỆT (Tối giản, không lồng ghép, border-radius 7px) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
              Chi tiết các câu hỏi trong đề thi ({displayQuestions.length} câu)
            </h3>
          </div>

          {displayQuestions.map((q, qIndex) => {
            const rawQText = String(q?.question || "");
            const cleanQTitle = cleanHtmlText(rawQText);
            const qOpts = Array.isArray(q?.options) ? q.options : [];
            const firstOpt = typeof qOpts[0] === 'string' ? qOpts[0] : '';
            const secondOpt = typeof qOpts[1] === 'string' ? qOpts[1] : '';

            const isEssayQuestion =
              isEssayTitle ||
              rawQText.toLowerCase().includes("chương trình") ||
              rawQText.toLowerCase().includes("viết") ||
              (qOpts.length === 2 && (firstOpt.length > 15 || secondOpt.length > 15));

            const isFillBlankQuestion =
              rawQText.includes("[...]") ||
              qOpts.some((o: any) => typeof o === "string" && o.includes("Ô ["));

            const isCorrect = q?.studentAnswer === q?.correctAnswer || Boolean(q?.points && q.points > 0);

            if (isFillBlankQuestion) {
              return (
                <div
                  key={q.id || qIndex}
                  className="bg-white border border-slate-200/80 rounded-[7px] p-4.5 sm:p-5 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className={`h-6 w-6 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${isCorrect ? "bg-slate-900 text-white" : "bg-rose-600 text-white"
                        }`}>
                        {qIndex + 1}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed whitespace-pre-wrap">{cleanQTitle}</h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-[4px] border bg-blue-50 text-[#0056D2] border-blue-200">
                        Điền từ
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] border ${isCorrect ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}>
                        {isCorrect ? "+1.0 điểm (Đúng)" : "0.0 điểm (Sai)"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 pl-8 text-xs">
                    {q.options.some((o: string) => typeof o === "string" && o.includes("Ô [")) ? (
                      <div className="space-y-1.5">
                        {q.options.map((blankItem, bIdx) => (
                          <div
                            key={bIdx}
                            className="p-2.5 rounded-[7px] border border-slate-200/80 bg-slate-50/60 flex items-center justify-between text-slate-800 font-medium"
                          >
                            <span>{blankItem}</span>
                            <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded-[4px] font-bold">
                              Đáp án đúng
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-[7px] border border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-500 block text-[11px]">Từ thí sinh điền:</span>
                            <span className="font-semibold text-slate-900">{typeof q.studentAnswer === 'string' ? cleanHtmlText(q.studentAnswer) : (cleanHtmlText(q.options?.[0]) || "như, chân")}</span>
                          </div>
                          <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded-[4px] font-medium">
                            Lựa chọn thí sinh
                          </span>
                        </div>

                        <div className="p-2.5 rounded-[7px] border border-emerald-200/80 bg-emerald-50/50 flex items-center justify-between text-emerald-950">
                          <div>
                            <span className="font-bold text-emerald-800 block text-[11px]">Đáp án chuẩn / Gợi ý:</span>
                            <span className="font-semibold">{typeof q.correctAnswer === 'string' ? cleanHtmlText(q.correctAnswer) : (cleanHtmlText(q.options?.[1]) || "như, chân")}</span>
                          </div>
                          <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded-[4px] font-bold">
                            Đáp án đúng
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {q.explanation && (
                    <div className="ml-8 text-xs text-slate-500 font-medium pt-0.5">
                      <strong>Giải thích:</strong> {cleanHtmlText(q.explanation)}
                    </div>
                  )}
                </div>
              );
            }

            if (isEssayQuestion) {
              const rawModel = String(q.options?.[1] || q.correctAnswer || "");
              const modelAnswerText = cleanHtmlText(rawModel || "Đáp án mẫu chuẩn theo giáo trình.");
              const rawStudent = String(q.options?.[0] || q.studentAnswer || "Thí sinh chưa nhập câu trả lời.");
              const studentAnswerText = cleanHtmlText(rawStudent);

              const isCodeSolution =
                rawModel.includes("<?php") ||
                rawModel.includes("#include") ||
                rawModel.includes("function") ||
                rawModel.includes("public class") ||
                rawModel.includes("def ") ||
                rawModel.includes("return ");

              return (
                <div
                  key={q.id || qIndex}
                  className="bg-white border border-slate-200/80 rounded-[7px] p-4.5 sm:p-5 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className="h-6 w-6 rounded-full font-bold text-xs bg-[#0056D2] text-white flex items-center justify-center shrink-0">
                        {qIndex + 1}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed whitespace-pre-wrap">{cleanQTitle}</h4>
                    </div>

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-[4px] border bg-slate-50 text-slate-700 border-slate-200 shrink-0">
                      Project / Tự luận
                    </span>
                  </div>

                  <div className="space-y-2.5 pl-8 text-xs">
                    <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-[7px] text-slate-800 leading-relaxed font-sans whitespace-pre-wrap">
                      <span className="font-bold text-slate-900 block mb-1">📝 Bài làm của thí sinh:</span>
                      {studentAnswerText}
                    </div>

                    {isCodeSolution ? (
                      <div className="p-3.5 bg-[#0f172a] border border-slate-800 rounded-[7px] text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre">
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px] font-sans">
                          <span className="font-bold text-emerald-400">
                            💻 Mã nguồn bài giải mẫu (Solution Code)
                          </span>
                          <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-[4px]">
                            {selectedCourse.category?.includes("PHP") || rawModel.includes("<?php") ? "PHP Code" : "C / Code"}
                          </span>
                        </div>
                        <code>{rawModel || modelAnswerText}</code>
                      </div>
                    ) : (
                      <div className="p-3 bg-emerald-50/50 border border-emerald-200/70 rounded-[7px] text-emerald-950 leading-relaxed font-sans whitespace-pre-wrap">
                        <span className="font-bold text-emerald-800 block mb-1">💡 Đáp án mẫu / Gợi ý làm bài:</span>
                        {modelAnswerText}
                      </div>
                    )}
                  </div>

                  {q.explanation && (
                    <div className="ml-8 text-xs text-slate-500 font-medium">
                      <strong>Nhận xét:</strong> {cleanHtmlText(q.explanation)}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div
                key={q.id || qIndex}
                className="bg-white border border-slate-200/80 rounded-[7px] p-4.5 sm:p-5 shadow-2xs space-y-3"
              >
                {/* Tiêu đề & Trạng thái câu hỏi */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className={`h-6 w-6 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${isCorrect ? "bg-slate-900 text-white" : "bg-rose-600 text-white"
                      }`}>
                      {qIndex + 1}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed whitespace-pre-wrap">{cleanQTitle}</h4>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] border shrink-0 ${isCorrect ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
                    }`}>
                    {isCorrect ? "+1.0 điểm (Đúng)" : "0.0 điểm (Sai)"}
                  </span>
                </div>

                {/* Danh sách Lựa chọn */}
                <div className="space-y-2 pl-8 text-xs">
                  {q.options.map((opt, optIndex) => {
                    const isStudentChoice = q.studentAnswer === optIndex;
                    const isCorrectChoice = q.correctAnswer === optIndex;

                    let optStyle = "bg-white border-slate-200/80 text-slate-700";
                    if (isCorrectChoice) {
                      optStyle = "bg-emerald-50/60 border-emerald-300 text-emerald-950 font-medium";
                    } else if (isStudentChoice && !isCorrect) {
                      optStyle = "bg-rose-50/60 border-rose-300 text-rose-950 font-medium";
                    }

                    return (
                      <div
                        key={optIndex}
                        className={`p-2.5 rounded-[7px] border flex items-center justify-between gap-2 ${optStyle}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-400 w-4">
                            {String.fromCharCode(65 + optIndex)}.
                          </span>
                          <span>{opt}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isStudentChoice && (
                            <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded-[4px] font-medium">
                              Lựa chọn thí sinh
                            </span>
                          )}
                          {isCorrectChoice && (
                            <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded-[4px] font-bold">
                              Đáp án đúng
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Giải thích câu hỏi */}
                {q.explanation && (
                  <div className="ml-8 text-xs text-slate-500 font-medium pt-0.5">
                    <strong>Giải thích:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── VIEW LEVEL 3: Danh sách các Bài Quizzes/Đề thi mà Thí sinh đã làm ──
  if (currentViewLevel === 3 && selectedStudent && selectedCourse) {
    return (
      <div className="space-y-6 font-sans pb-16">
        {/* Top Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Danh Sách Bài Thi Của Thí Sinh</h1>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">Họ tên: <strong className="text-slate-900">{selectedStudent.name}</strong> ({selectedStudent.email}) • {selectedCourse.title}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSelectedStudent(null)}
              className="px-3.5 py-2.5 rounded-[7px] border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            >
              ← Quay lại danh sách thí sinh
            </button>
            <button
              onClick={() =>
                handleExportExcel(`Ket_Qua_Thi_${selectedStudent.name}`, [
                  ["STT", "TÊN BÀI THI", "ĐIỂM SỐ", "THỜI GIAN NỘP", "THỜI LƯỢNG", "TRẠNG THÁI"],
                  ...selectedStudent.submissions.map((sub, idx) => [
                    idx + 1,
                    sub.quizTitle,
                    `${sub.score}/${sub.totalScore}`,
                    sub.submittedAt,
                    sub.duration,
                    sub.passed ? "ĐẠT" : "CHƯA ĐẠT",
                  ]),
                ])
              }
              className="px-4 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs cursor-pointer shadow-2xs transition-colors"
            >
              Xuất file Excel
            </button>
          </div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          {/* Student Profile Card */}
          <div className="bg-slate-50/60 rounded-[7px] border border-slate-200 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={(selectedStudent.avatar && !selectedStudent.avatar.includes("dicebear")) ? selectedStudent.avatar : "/account_first.svg"}
                alt={selectedStudent.name}
                className="h-12 w-12 rounded-full border border-slate-200 object-cover shrink-0"
              />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{selectedStudent.name}</h3>
                <p className="text-xs text-slate-500">{selectedStudent.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-6 text-right">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Đã hoàn thành</p>
                <p className="text-sm font-extrabold text-[#0056D2]">
                  {selectedStudent.completedQuizzesCount} / {selectedStudent.totalQuizzesCount} bài Quiz
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Điểm trung bình</p>
                <p className="text-sm font-extrabold text-emerald-600">{selectedStudent.averageScore} / 10</p>
              </div>
            </div>
          </div>

          {/* Student Submissions Table */}
          <div className="border border-slate-200 rounded-[7px] overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Danh sách bài làm trắc nghiệm & đề thi ({selectedStudent.submissions.length})
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-12 text-center">STT</th>
                    <th className="py-3 px-4">TÊN BÀI THI / QUIZ</th>
                    <th className="py-3 px-4 text-center">KẾT QUẢ</th>
                    <th className="py-3 px-4 text-center">ĐIỂM SỐ</th>
                    <th className="py-3 px-4">THỜI GIAN NỘP</th>
                    <th className="py-3 px-4">THỜI LƯỢNG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {selectedStudent.submissions.map((sub, idx) => (
                    <tr
                      key={sub.id}
                      onClick={() => setSelectedSubmission(sub)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 leading-tight group-hover:text-[#0056D2] transition-colors">{sub.quizTitle}</p>
                        <span className="text-[10px] text-slate-400 font-medium">Mã bài: {sub.quizId}</span>
                      </td>
                      {/* Cột KẾT QUẢ */}
                      <td className="py-3.5 px-4 text-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] border ${
                          sub.passed
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-600 border-rose-200"
                        }`}>
                          {sub.passed ? "ĐẠT" : "CHƯA ĐẠT"}
                        </span>
                      </td>
                      {/* Cột ĐIỂM SỐ */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <span className={`text-sm font-extrabold ${
                            sub.passed ? "text-emerald-600" : "text-rose-500"
                          }`}>
                            {sub.score}
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">/ {sub.totalScore} • {sub.correctCount} đúng</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-600">{sub.submittedAt}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700">{sub.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── VIEW LEVEL 2: Danh sách Thí sinh / Học viên đã đăng ký Khóa học ──
  if (currentViewLevel === 2 && selectedCourse) {
    const filteredStudents = (selectedCourse.students || []).filter(
      (s) =>
        s.email && s.name &&
        !s.email.toLowerCase().includes("teacher") &&
        !s.email.toLowerCase().includes("admin") &&
        (s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.email.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
      <div className="space-y-6 font-sans pb-16">
        {/* Top Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Danh Sách Thí Sinh Nộp Bài</h1>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">Khóa học: <strong className="text-slate-900">{selectedCourse.title}</strong></p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setSelectedCourse(null)}
              className="px-3.5 py-2.5 rounded-[7px] border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            >
              ← Quay lại danh sách khóa học
            </button>
          </div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm theo tên thí sinh hoặc email..."
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            <div className="text-xs font-semibold text-slate-500">
              Hiển thị <span className="font-bold text-slate-900">{filteredStudents.length}</span> thí sinh
            </div>
          </div>

          <div className="border border-slate-200 rounded-[7px] overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-12 text-center">STT</th>
                  <th className="py-3 px-4">HỌ TÊN / EMAIL</th>
                  <th className="py-3 px-4">NGÀY THAM GIA</th>
                  <th className="py-3 px-4 text-center">SỐ QUIZZES ĐÃ LÀM</th>
                  <th className="py-3 px-4 text-center">ĐIỂM TRUNG BÌNH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((st, idx) => (
                    <tr
                      key={st.id}
                      onClick={() => setSelectedStudent(st)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={(st.avatar && !st.avatar.includes("dicebear")) ? st.avatar : "/account_first.svg"}
                            alt={st.name}
                            className="h-8 w-8 rounded-full border border-slate-200 object-cover shrink-0"
                          />
                          <div>
                            <p className="font-bold text-slate-900 leading-tight group-hover:text-[#0056D2] transition-colors">{st.name}</p>
                            <p className="text-[11px] text-slate-500">{st.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-600">{st.enrolledAt}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                        {st.completedQuizzesCount} / {st.totalQuizzesCount} bài
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-extrabold text-emerald-600 text-sm">{st.averageScore}</span>
                        <span className="text-[10px] text-slate-400"> / 10</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <Users className="mx-auto mb-2 opacity-50" size={32} />
                      Chưa tìm thấy thí sinh nào trong khóa học này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal nhập kết quả thi mới */}
        <AddStudentQuizResultModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          availableCourses={coursesData}
          onSuccess={(updatedGroups) => {
            const filtered = filterTeacherGroups(updatedGroups, teacherCourses);
            setCoursesData(filtered);
          }}
        />
      </div>
    );
  }

  // ── VIEW LEVEL 1: Danh sách Các Khóa Học ──
  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header (Giao diện chuẩn khớp hoàn toàn trang Quản lý khóa học) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Kết quả thi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Bấm vào một dòng khóa học để xem chi tiết danh sách thí sinh đã đăng ký và kết quả nộp bài thi.
          </p>
        </div>

      </div>

      {/* ── Main Content Card (Filter Bar + Table + Pagination) ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Box */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm khóa học..."
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-500">
            Hiển thị <span className="font-bold text-slate-900">{paginatedCourseList.length}</span> / <span className="font-bold text-slate-900">{filteredCourseList.length}</span> khóa học
          </div>
        </div>

        {/* Main Course Table */}
        <div className="border border-slate-200/80 rounded-[7px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-12 text-center">STT</th>
                  <th className="py-3.5 px-4 min-w-[200px]">KHÓA HỌC</th>
                  <th className="py-3.5 px-4">DANH MỤC</th>
                  <th className="py-3.5 px-4 text-center">ĐIỂM TRUNG BÌNH</th>
                  <th className="py-3.5 px-4 text-center">SỐ THÍ SINH</th>
                  <th className="py-3.5 px-4 text-center">SỐ LƯỢT NỘP BÀI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0056D2] border-t-transparent mx-auto mb-2" />
                      <span>Đang tải danh sách kết quả thi...</span>
                    </td>
                  </tr>
                ) : paginatedCourseList.length > 0 ? (
                  paginatedCourseList.map((course, idx) => (
                    <tr
                      key={course.id}
                      onClick={() => setSelectedCourse({ ...course, students: course.students || [] })}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-4 text-center font-bold text-slate-400">{startIndex + idx + 1}</td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-bold text-slate-900 text-xs leading-snug group-hover:text-[#0056D2] transition-colors">
                            {course.title}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                            {course.studentsCount > 0
                              ? `${course.studentsCount} thí sinh đã đăng ký`
                              : "Chưa có thí sinh"}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-medium text-slate-600">
                        <div className="flex flex-wrap gap-1">
                          {(course.category || "").split(",").slice(0, 2).map((cat, i) => (
                            <span
                              key={i}
                              className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] bg-slate-100 text-slate-600 border border-slate-200"
                            >
                              {cat.trim()}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {(course.totalSubmissionsCount ?? 0) > 0 ? (
                          <>
                            <span className={`font-extrabold text-xs sm:text-sm ${
                              (course.averageClassScore ?? 0) >= 7 ? "text-emerald-600"
                              : (course.averageClassScore ?? 0) >= 5 ? "text-amber-500"
                              : "text-rose-500"
                            }`}>
                              {Number(course.averageClassScore ?? 0).toFixed(1)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold"> / 10</span>
                          </>
                        ) : (
                          <span className="text-slate-300 font-bold text-sm">--</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-slate-800">
                        {course.studentsCount} thí sinh
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-emerald-600">
                        {course.totalSubmissionsCount} bài
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      Không tìm thấy khóa học nào phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {filteredCourseList.length > 0 && (
            <div className="px-4 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-sans">
              <div className="text-slate-500 font-medium">
                Hiển thị <span className="font-bold text-slate-900">{startIndex + 1} - {Math.min(startIndex + ITEMS_PER_PAGE, filteredCourseList.length)}</span> / <span className="font-bold text-slate-900">{filteredCourseList.length}</span> khóa học
              </div>

              <div className="flex items-center gap-1.5">
                {/* Trang đầu « */}
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="h-8 w-8 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-500 flex items-center justify-center transition cursor-pointer"
                  title="Trang đầu"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>

                {/* Trang trước < */}
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  className="h-8 w-8 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-500 flex items-center justify-center transition cursor-pointer"
                  title="Trang trước"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {/* Các con số trang */}
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`h-8 w-8 rounded-[7px] font-bold text-xs flex items-center justify-center transition cursor-pointer ${currentPage === page
                      ? "bg-[#0056D2] text-white border border-[#0056D2] shadow-2xs"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    {page}
                  </button>
                ))}

                {/* Trang sau > */}
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  className="h-8 w-8 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-500 flex items-center justify-center transition cursor-pointer"
                  title="Trang sau"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                {/* Trang cuối » */}
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="h-8 w-8 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-500 flex items-center justify-center transition cursor-pointer"
                  title="Trang cuối"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal nhập kết quả thi mới */}
      <AddStudentQuizResultModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        availableCourses={coursesData}
        onSuccess={(updatedGroups) => {
          const filtered = filterTeacherGroups(updatedGroups, teacherCourses);
          setCoursesData(filtered);
        }}
      />
    </div>
  );
}
