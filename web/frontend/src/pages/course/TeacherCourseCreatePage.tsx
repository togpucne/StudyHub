import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, Link, useLocation } from "react-router-dom";

import {
  Plus,
  Trash2,
  AlertCircle,
  Video,
  FileText,
  Layers,
  Sparkles,
  Info,
  List,
  CheckCircle2,
  Upload,
  Loader2,
  ArrowLeft,
  Check,
  Coins,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { resolveCourseVideoUrl } from "@/utils/courseVideoHelper";
import type { UdemyCourse, UdemySection, UdemyLecture } from "@/types";
import { fieldService, FieldData } from "@/services/course/field.service";
import { quizService, type QuizData } from "@/services/quiz/quiz.service";
import { flashcardService, type FlashcardSetData } from "@/services/flashcard/flashcard.service";
import { courseDocumentService } from "@/services/googleDrive/courseDocument.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";
import { certificateService, CertificateData } from "@/services/certificate/certificate.service";
import {
  CertificatePreview,
  TEMPLATES,
  COLORS,
  getColorHex,
} from "@/pages/teacher/certificate/CertificateDesignEditor";
import RichTextEditor from "@/components/ui/RichTextEditor";
import { parseArticleContent } from "@/lib/articleRenderer";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { aiAdvisorService } from "@/services/aiAdvisor/aiAdvisor.service";
import { clearTeacherCoursesCache } from "@/services/course/courseCache";

type StudioTabKey =
  | "goals"
  | "curriculum"
  | "basics"
  | "pricing"
  | "certificate"
  | "messages";

const DEFAULT_JS_ARTICLE = `# Lập trình JavaScript cơ bản

JavaScript là ngôn ngữ lập trình phổ biến được sử dụng để xây dựng các trang web có tính tương tác. Khóa học giúp người học làm quen với JavaScript từ những kiến thức nền tảng đến cách xây dựng các chương trình đơn giản.

## 1. Giới thiệu về JavaScript

JavaScript là ngôn ngữ lập trình được sử dụng phổ biến trong phát triển web. Người học sẽ tìm hiểu JavaScript là gì, được sử dụng ở đâu và cách thiết lập môi trường để bắt đầu lập trình.

## 2. Biến và kiểu dữ liệu

Trong JavaScript, biến được sử dụng để lưu trữ dữ liệu trong chương trình. Người học sẽ tìm hiểu cách khai báo biến với \`let\`, \`const\` và các kiểu dữ liệu cơ bản như String, Number, Boolean.

Ví dụ:

\`\`\`javascript
const name = "StudyHub";
let age = 20;
let isStudent = true;

console.log(name);
console.log(age);
console.log(isStudent);
\`\`\`

## 3. Câu điều kiện và vòng lặp

Câu điều kiện giúp chương trình đưa ra quyết định dựa trên một điều kiện cụ thể. Vòng lặp cho phép thực hiện một đoạn code nhiều lần mà không cần viết lại nhiều lần.

Ví dụ:

\`\`\`javascript
const score = 8;

if (score >= 5) {
    console.log("Bạn đã đạt!");
} else {
    console.log("Bạn chưa đạt!");
}

for (let i = 1; i <= 5; i++) {
    console.log("Lần lặp:", i);
}
\`\`\`
`;

// Generate a 24-char hex string matching MongoDB ObjectId
const generateObjectId = () => {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const randomHex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return timestamp + randomHex;
};

export default function TeacherCourseCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as {
    proposalId?: string;
    initialTitle?: string;
    initialDescription?: string;
    initialCategory?: string;
    initialOutline?: string[];
    aiCourseData?: any;
  }) || null;

  const aiData = locationState?.aiCourseData;

  const { courseId: paramCourseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<StudioTabKey>("goals");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditMode = Boolean(paramCourseId && paramCourseId !== "new" && paramCourseId !== "edit");
  const [courseId] = useState(() => (isEditMode ? paramCourseId! : generateObjectId()));
  const [, setIsLoadingCourse] = useState(() => isEditMode);
  const [hasEnrolledStudents, setHasEnrolledStudents] = useState(false);
  const [uploadingLectureId, setUploadingLectureId] = useState<string | null>(null);

  // Final Quiz course level quiz states (no midterm)
  const [finalQuizId, setFinalQuizId] = useState("");
  const [finalQuizTitle, setFinalQuizTitle] = useState("");
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  // Thông báo khi nạp dữ liệu từ AI
  useEffect(() => {
    if (aiData) {
      toast.success("✨ Đã tự động nạp toàn bộ cấu trúc khóa học từ Trợ lý AI! Bạn có thể kiểm tra và hoàn thiện các bước trước khi xuất bản.");
    }
  }, []);

  // ─────────────────────────────────────────────────────────────
  // 1. LÊN KẾ HOẠCH CHO KHÓA HỌC (Goals / Học viên mục tiêu)
  // ─────────────────────────────────────────────────────────────
  const [whatYouWillLearn, setWhatYouWillLearn] = useState<string[]>(() =>
    aiData?.whatYouWillLearn && aiData.whatYouWillLearn.length > 0
      ? aiData.whatYouWillLearn
      : locationState?.initialOutline && locationState.initialOutline.length > 0
      ? locationState.initialOutline
      : [
          "Xác định vai trò và trách nhiệm của người quản lý dự án",
          "Ước tính tiến độ và ngân sách dự án",
          "Xác định và quản lý rủi ro dự án",
          "Hoàn thành nghiên cứu điển hình để quản lý một dự án từ khâu ý tưởng đến khi hoàn thành"
        ]
  );

  const [requirements, setRequirements] = useState<string[]>(() =>
    aiData?.requirements && aiData.requirements.length > 0
      ? aiData.requirements
      : ["Không cần kinh nghiệm lập trình. Bạn sẽ học mọi thứ mà bạn cần biết"]
  );

  const [targetAudience, setTargetAudience] = useState<string[]>(() =>
    aiData?.targetAudience && aiData.targetAudience.length > 0
      ? aiData.targetAudience
      : ["Các nhà phát triển Python có trình độ sơ cấp muốn tìm hiểu về khoa học dữ liệu"]
  );

  // ─────────────────────────────────────────────────────────────
  // 2. TẠO NỘI DUNG (Khung chương trình / Curriculum)
  // ─────────────────────────────────────────────────────────────
  const [sections, setSections] = useState<UdemySection[]>(() =>
    aiData?.sections && aiData.sections.length > 0
      ? (() => {
          // Chỉ giữ đúng 1 bài giảng video cho toàn khóa học (ưu tiên bài đầu tiên có sẵn video, nếu chưa có thì chọn bài đầu tiên)
          let chosenVideoFlatIdx = -1;
          let scanIdx = 0;
          for (const sec of aiData.sections) {
            for (const lec of sec.lectures || []) {
              if (chosenVideoFlatIdx === -1 && (lec.type === "video" || Boolean(lec.videoUrl))) {
                chosenVideoFlatIdx = scanIdx;
              }
              scanIdx++;
            }
          }
          if (chosenVideoFlatIdx === -1 && scanIdx > 0) {
            chosenVideoFlatIdx = 0;
          }

          let flatIdx = 0;
          return aiData.sections.map((sec: any, sIdx: number) => ({
            ...sec,
            lectures: (sec.lectures || []).map((lec: any, lIdx: number) => {
              const currentFlat = flatIdx++;
              const isPickedVideo = currentFlat === chosenVideoFlatIdx;
              const resolvedVideoUrl = isPickedVideo
                ? resolveCourseVideoUrl(lec.videoUrl, aiData?.title, aiData?.primaryTopic)
                : "";
              return {
                ...lec,
                type: isPickedVideo ? "video" : "article",
                videoUrl: resolvedVideoUrl,
                isPreview: sIdx === 0 && lIdx === 0 ? true : Boolean(lec.isPreview),
                articleContent: lec.articleContent ? parseArticleContent(lec.articleContent) : lec.articleContent,
              };
            }),
          }));
        })()
      : [
          {
            id: "sec-1",
            title: "Phần 1: Giới thiệu",
            order: 1,
            lectures: [
              {
                id: "lec-1-1",
                title: "Bài giảng 1: Giới thiệu khóa học",
                duration: "4:15",
                durationSeconds: 255,
                videoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
                type: "video",
                isPreview: true,
                completed: false,
                resources: []
              },
              {
                id: "lec-1-2",
                title: "Bài giảng 2: HTML cơ bản và cấu trúc trang web",
                duration: "",
                durationSeconds: 0,
                videoUrl: "",
                type: "article",
                isPreview: false,
                completed: false,
                articleContent: parseArticleContent(DEFAULT_JS_ARTICLE),
                resources: []
              }
            ]
          }
        ]
  );

  // Section Creation Form
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [newSectionGoal, setNewSectionGoal] = useState("");
  const [showAddSectionForm, setShowAddSectionForm] = useState(false);

  const [quizzes, setQuizzes] = useState<QuizData[]>([]);
  const [flashcardSets, setFlashcardSets] = useState<FlashcardSetData[]>([]);
  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [selectedCertificateId, setSelectedCertificateId] = useState<string>("");
  const [certCourseName, setCertCourseName] = useState<string>("");
  const [expandedLectures, setExpandedLectures] = useState<Record<string, boolean>>({});
  const hasAutoSelectedCertRef = useRef(false);
  const hasAutoAssignedAiQuizzesRef = useRef(false);
  const finalQuizSectionRef = useRef<HTMLDivElement | null>(null);

  const toggleLectureExpand = (lectureId: string, currentIsExpanded?: boolean) => {
    setExpandedLectures((prev) => {
      const current = prev[lectureId] !== undefined ? prev[lectureId] : (currentIsExpanded ?? true);
      return { ...prev, [lectureId]: !current };
    });
  };

  const expandAllLectures = () => {
    const next: Record<string, boolean> = {};
    sections.forEach((s) => s.lectures.forEach((l) => (next[l.id] = true)));
    setExpandedLectures(next);
  };

  const collapseAllLectures = () => {
    const next: Record<string, boolean> = {};
    sections.forEach((s) => s.lectures.forEach((l) => (next[l.id] = false)));
    setExpandedLectures(next);
  };

  const getQuizTypeName = (quiz: QuizData) => {
    if (quiz.quiz_type === "essay") return "Tự luận";
    if (quiz.quiz_type === "project") return "Đồ án";
    return "Trắc nghiệm";
  };


  // ─────────────────────────────────────────────────────────────
  // 3. XUẤT BẢN KHÓA HỌC (Basics, Pricing, Messages)
  // ─────────────────────────────────────────────────────────────
  // Basics / Trang tổng quan
  const [title, setTitle] = useState(
    () => aiData?.title || locationState?.initialTitle || "Lập trình Web Frontend từ cơ bản đến nâng cao"
  );
  const [description, setDescription] = useState(
    () =>
      aiData?.description ||
      locationState?.initialDescription ||
      "Khóa học cung cấp toàn diện kiến thức nền tảng và thực hành làm chủ HTML, CSS cùng các kỹ thuật xây dựng giao diện hiện đại. Học viên được học qua cả bài giảng video trực quan lẫn bài viết tài liệu thực tế."
  );

  const [language, setLanguage] = useState(() => aiData?.language || "Tiếng Việt");
  const [level, setLevel] = useState(() => aiData?.level || "Sơ cấp");
  const [currency] = useState<"VND" | "USD">("VND");
  const [fields, setFields] = useState<FieldData[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [primaryTopic, setPrimaryTopic] = useState(() => aiData?.primaryTopic || "HTML & CSS");
  const [thumbnail, setThumbnail] = useState(
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80"
  );
  const [previewVideoUrl, setPreviewVideoUrl] = useState("https://www.youtube.com/watch?v=kUMe1FH4CHE");

  // Pricing / Định giá
  const [price, setPrice] = useState(() => (aiData?.price !== undefined ? aiData.price : 399000));
  const [coin, setCoin] = useState(() => (aiData?.coin !== undefined ? aiData.coin : 50));
  const [originalPrice] = useState(1699000);
  const [isFree, setIsFree] = useState(false);

  useEffect(() => {
    async function loadFields() {
      try {
        const data = await fieldService.getFields();
        setFields(data);
        setSelectedFields((prev) => (prev.length ? prev : data.map((f) => f.name).slice(0, 2)));
      } catch {
        toast.error("Không thể tải danh sách lĩnh vực từ database.");
      }
    }
    loadFields();
  }, []);

  useEffect(() => {
    async function loadQuizzes() {
      try {
        const data = await quizService.getQuizzes();
        setQuizzes(data);
      } catch {
        toast.error("Không thể tải danh sách Quiz.");
      }
    }
    async function loadFlashcards() {
      try {
        const data = await flashcardService.getSets({ my_only: true });
        setFlashcardSets(data);
      } catch {
        console.warn("Không thể tải danh sách Flashcards");
      }
    }
    async function loadCertificates() {
      try {
        const data = await certificateService.getCertificates({ status: "active", type: "course" });
        const myId = user?.id || (user as any)?._id;
        const myCerts = (data || []).filter((c: any) => {
          if (c.status !== "active") return false;
          const tId = typeof c.teacher_id === "object" ? c.teacher_id?._id : c.teacher_id;
          return !tId || String(tId) === String(myId);
        });
        const sortedCerts = [...myCerts].sort((a: any, b: any) => {
          const dateA = new Date(a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0).getTime();
          const dateB = new Date(b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0).getTime();
          return dateB - dateA;
        });
        setCertificates(sortedCerts);
      } catch {
        console.warn("Không thể tải danh sách Chứng nhận");
      }
    }
    loadQuizzes();
    loadFlashcards();
    loadCertificates();
  }, [user]);

  // Tự động mặc định chọn mẫu chứng nhận gần nhất (mới nhất / đầu tiên) khi tạo mới khóa học
  useEffect(() => {
    if (!isEditMode && !hasAutoSelectedCertRef.current && certificates.length > 0) {
      if (!selectedCertificateId) {
        const activeCerts = certificates.filter((c) => c.status === "active");
        if (activeCerts.length > 0) {
          const firstCert = activeCerts[0];
          const defaultId = firstCert._id || firstCert.id || "";
          if (defaultId) {
            hasAutoSelectedCertRef.current = true;
            setSelectedCertificateId(defaultId);
          }
        }
      } else {
        hasAutoSelectedCertRef.current = true;
      }
    }
  }, [certificates, isEditMode, selectedCertificateId]);

  // Tự động hủy chọn nếu mẫu chứng chỉ hiện tại không còn hoạt động hoặc đã bị xóa
  useEffect(() => {
    if (selectedCertificateId && certificates.length > 0) {
      const exists = certificates.some((c) => (c._id || c.id) === selectedCertificateId && c.status === "active");
      if (!exists) {
        setSelectedCertificateId("");
      }
    }
  }, [certificates, selectedCertificateId]);

  // Tự động gán Bài thi Cuối khóa & Quiz từng bài học khi tạo khóa học từ AI (sẵn sàng để học viên học ngay)
  useEffect(() => {
    if (isEditMode || !aiData || hasAutoAssignedAiQuizzesRef.current || quizzes.length === 0) return;
    hasAutoAssignedAiQuizzesRef.current = true;

    const courseKeywords = `${aiData.title || ""} ${aiData.primaryTopic || ""}`
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    const scoreQuiz = (q: QuizData) => {
      const qt = `${q.title || ""} ${q.description || ""}`.toLowerCase();
      return courseKeywords.reduce((acc, w) => (qt.includes(w) ? acc + 1 : acc), 0);
    };

    const rankedQuizzes = [...quizzes]
      .filter((q) => Boolean(q._id))
      .sort((a, b) => scoreQuiz(b) - scoreQuiz(a));
    const usedIds = new Set<string>();

    let chosenFinalId = finalQuizId;
    if (!chosenFinalId && rankedQuizzes.length > 0) {
      const finalCandidate =
        rankedQuizzes.find((q) => /cuối kỳ|cuối khóa|tổng kết|final/i.test(q.title || "")) ||
        rankedQuizzes[0];
      const fcId = finalCandidate._id || "";
      if (fcId) {
        chosenFinalId = fcId;
        setFinalQuizId(fcId);
        setFinalQuizTitle(finalCandidate.title);
      }
    }
    if (chosenFinalId) usedIds.add(chosenFinalId);

    setSections((prevSecs) =>
      prevSecs.map((sec) => ({
        ...sec,
        lectures: sec.lectures.map((lec) => {
          if (lec.quizId) {
            usedIds.add(lec.quizId);
            return lec;
          }
          const nextQuiz = rankedQuizzes.find((q) => q._id && !usedIds.has(q._id));
          if (!nextQuiz || !nextQuiz._id) return lec;
          usedIds.add(nextQuiz._id);
          return {
            ...lec,
            quizId: nextQuiz._id,
            quizTitle: nextQuiz.title,
          };
        }),
      }))
    );
  }, [aiData, isEditMode, quizzes, finalQuizId]);

  // Course Messages / Tin nhắn khóa học
  const [welcomeMessage, setWelcomeMessage] = useState(
    () =>
      aiData?.welcomeMessage ||
      "Chào mừng bạn đến với khóa học! Hãy bắt đầu với bài học đầu tiên trong chương trình và đừng ngần ngại trao đổi nếu gặp bất kỳ thắc mắc nào nhé."
  );
  const [congratulationsMessage, setCongratulationsMessage] = useState(
    () =>
      aiData?.congratulationsMessage ||
      "Chúc mừng bạn đã hoàn thành xuất sắc toàn bộ khóa học! Hãy tự hào về thành quả đạt được và tiếp tục vận dụng kiến thức vào các dự án thực tế."
  );

  // Fetch course data if editing
  useEffect(() => {
    async function loadExistingCourse() {
      if (!isEditMode || !paramCourseId || paramCourseId === "new" || paramCourseId === "edit") return;
      try {
        const c = await udemyCourseService.getTeacherCourseById(paramCourseId);
        if (c) {
          const hasStudents = Boolean(
            ((c as any).enrolledStudents && (c as any).enrolledStudents.length > 0) ||
            (Number((c as any).studentsCount) > 0)
          );
          if (hasStudents) {
            setHasEnrolledStudents(true);
          }
          setTitle(c.title || "");
          setDescription(c.description || "");
          setLanguage(c.language || "Tiếng Việt");
          setLevel(c.level || "Sơ cấp");
          setPrice(c.price ?? 399000);
          setCoin(c.coin ?? 50);
          setIsFree(c.isFree || false);
          setPrimaryTopic(c.primaryTopic || "");
          setThumbnail(c.thumbnail || "");
          setPreviewVideoUrl(c.previewVideoUrl || "");
          setWelcomeMessage(
            c.welcomeMessage ||
            "Chào mừng bạn đến với khóa học! Hãy bắt đầu với bài học đầu tiên trong chương trình và đừng ngần ngại trao đổi nếu gặp bất kỳ thắc mắc nào nhé."
          );
          setCongratulationsMessage(
            c.congratulationsMessage ||
            "Chúc mừng bạn đã hoàn thành xuất sắc toàn bộ khóa học! Hãy tự hào về thành quả đạt được và tiếp tục vận dụng kiến thức vào các dự án thực tế."
          );
          if (c.whatYouWillLearn) setWhatYouWillLearn(c.whatYouWillLearn);
          if (c.requirements) setRequirements(c.requirements);
          if (c.targetAudience) setTargetAudience(c.targetAudience);
          if (c.sections && c.sections.length > 0) setSections(c.sections);
          if ((c as any).finalQuizId) setFinalQuizId((c as any).finalQuizId);
          if ((c as any).certificate_id || (c as any).certificateId) {
            setSelectedCertificateId((c as any).certificate_id || (c as any).certificateId);
            setCertCourseName((c as any).certificate_course_name || c.title || "");
          }
        }
      } catch (err) {
        toast.error("Không thể tải thông tin khóa học để sửa.");
      } finally {
        setIsLoadingCourse(false);
      }
    }
    loadExistingCourse();
  }, [isEditMode, paramCourseId]);

  const handleUploadThumbnail = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingThumbnail(true);
    try {
      const url = await cloudinaryService.uploadImage(file);
      setThumbnail(url);
      toast.success("Tải ảnh đại diện lên Cloudinary thành công!");
    } catch (err: any) {
      toast.error(err.message || "Tải ảnh lên Cloudinary thất bại.");
    } finally {
      setUploadingThumbnail(false);
      if (e.target) e.target.value = "";
    }
  };

  // ─────────────────────────────────────────────────────────────
  // Helpers for Goal Inputs
  // ─────────────────────────────────────────────────────────────
  const handleUpdateWhatYouWillLearn = (index: number, value: string) => {
    const next = [...whatYouWillLearn];
    next[index] = value;
    setWhatYouWillLearn(next);
  };

  const handleAddWhatYouWillLearn = () => {
    setWhatYouWillLearn([...whatYouWillLearn, ""]);
  };

  const handleDeleteWhatYouWillLearn = (index: number) => {
    if (whatYouWillLearn.length <= 1) {
      toast.error("Phải có ít nhất 1 mục tiêu học tập.");
      return;
    }
    setWhatYouWillLearn(whatYouWillLearn.filter((_, i) => i !== index));
  };

  const handleUpdateRequirement = (index: number, value: string) => {
    const next = [...requirements];
    next[index] = value;
    setRequirements(next);
  };

  const handleAddRequirement = () => {
    setRequirements([...requirements, ""]);
  };

  const handleDeleteRequirement = (index: number) => {
    if (requirements.length <= 1) return;
    setRequirements(requirements.filter((_, i) => i !== index));
  };

  const handleUpdateTargetAudience = (index: number, value: string) => {
    const next = [...targetAudience];
    next[index] = value;
    setTargetAudience(next);
  };

  const handleAddTargetAudience = () => {
    setTargetAudience([...targetAudience, ""]);
  };

  const handleDeleteTargetAudience = (index: number) => {
    if (targetAudience.length <= 1) return;
    setTargetAudience(targetAudience.filter((_, i) => i !== index));
  };

  // ─────────────────────────────────────────────────────────────
  // Helpers for Curriculum (Section & Lecture Management)
  // ─────────────────────────────────────────────────────────────
  const handleAddNewSection = () => {
    if (!newSectionTitle.trim()) {
      toast.error("Vui lòng nhập tiêu đề phần.");
      return;
    }
    const nextOrder = sections.length + 1;
    const newSection: UdemySection = {
      id: `sec-${Date.now()}`,
      title: `Phần ${nextOrder}: ${newSectionTitle.trim()}`,
      order: nextOrder,
      lectures: [
        {
          id: `lec-${Date.now()}-1`,
          title: `Bài giảng 1: Giới thiệu phần ${nextOrder}`,
          duration: "5:00",
          durationSeconds: 300,
          videoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
          type: "video",
          isPreview: false,
          completed: false,
          resources: []
        }
      ]
    };
    setSections([...sections, newSection]);
    setNewSectionTitle("");
    setNewSectionGoal("");
    setShowAddSectionForm(false);
    toast.success(`Đã thêm Phần ${nextOrder} thành công!`);
  };

  const handleAddLectureToSection = (sectionId: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id === sectionId) {
          const lNum = sec.lectures.length + 1;
          const newLec: UdemyLecture = {
            id: `lec-${Date.now()}`,
            title: `Bài giảng ${lNum}: Bài học mới`,
            duration: "",
            durationSeconds: 0,
            videoUrl: "",
            type: "article",
            isPreview: false,
            completed: false,
            articleContent: `Nội dung bài học ${lNum}. Nhập kiến thức hoặc mã nguồn hướng dẫn học viên tại đây.`,
            resources: []
          };
          return { ...sec, lectures: [...sec.lectures, newLec] };
        }
        return sec;
      })
    );
    toast.success("Đã thêm bài giảng mới vào khung chương trình.");
  };

  const handleUpdateLecture = (sectionId: string, lectureId: string, updates: Partial<UdemyLecture>) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id === sectionId) {
          return {
            ...sec,
            lectures: sec.lectures.map((l) => (l.id === lectureId ? { ...l, ...updates } : l))
          };
        }
        return sec;
      })
    );
  };

  const handleUploadLectureResource = async (
    e: React.ChangeEvent<HTMLInputElement>,
    sectionId: string,
    lectureId: string
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingLectureId(lectureId);
    try {
      const { uploaded, errors } = await courseDocumentService.uploadDocuments(
        courseId,
        files
      );

      if (uploaded.length > 0) {
        const sec = sections.find((s) => s.id === sectionId);
        const lec = sec?.lectures.find((l) => l.id === lectureId);
        const currentResources = lec?.resources || [];

        const newResources = uploaded.map((file) => {
          const typeLabel = courseDocumentService.getFileTypeLabel(file.mimeType);
          return {
            id: file._id,
            title: file.fileName,
            type: typeLabel.toLowerCase(),
            size: courseDocumentService.formatSize(file.fileSize),
            url: file.fileUrl || undefined,
          };
        });

        handleUpdateLecture(sectionId, lectureId, {
          resources: [...currentResources, ...newResources],
        });

        toast.success(`Đã thêm ${uploaded.length} tài liệu đính kèm bài giảng.`);
      }

      if (errors.length > 0) {
        toast.error(`Có lỗi ở ${errors.length} file: ${errors.join(", ")}`);
      }
    } catch (err: any) {
      toast.error(err.message || "Tải tài liệu lên Google Drive thất bại.");
    } finally {
      setUploadingLectureId(null);
      if (e.target) e.target.value = "";
    }
  };

  const handleRemoveResource = (
    sectionId: string,
    lectureId: string,
    resourceId: string
  ) => {
    const sec = sections.find((s) => s.id === sectionId);
    const lec = sec?.lectures.find((l) => l.id === lectureId);
    if (!lec) return;

    const updatedResources = (lec.resources || []).filter((r) => r.id !== resourceId);
    handleUpdateLecture(sectionId, lectureId, {
      resources: updatedResources,
    });
    toast.success("Đã gỡ tài liệu khỏi bài học.");
  };


  const handleClearLectureQuiz = (sectionId: string, lectureId: string) => {
    const targetLecture = sections
      .find((sec) => sec.id === sectionId)
      ?.lectures.find((lec) => lec.id === lectureId);

    handleUpdateLecture(sectionId, lectureId, {
      type: targetLecture?.type === "quiz" ? "article" : targetLecture?.type || "article",
      quizId: undefined,
      quizTitle: undefined,
    });
  };

  // NEW: Inline quiz select handler (replaces modal)
  const handleInlineSelectQuiz = (sectionId: string, lectureId: string, quizId: string) => {
    if (!quizId) {
      handleClearLectureQuiz(sectionId, lectureId);
      return;
    }
    const selected = quizzes.find((q) => q._id === quizId);
    if (!selected) return;

    if (selected._id === finalQuizId) {
      toast.error("Quiz này đã được chọn làm bài kiểm tra Cuối kỳ của khóa học!");
      return;
    }
    let quizAlreadyUsed = false;
    sections.forEach((sec) => {
      sec.lectures.forEach((lec) => {
        if (lec.id !== lectureId && lec.quizId === selected._id) {
          quizAlreadyUsed = true;
        }
      });
    });
    if (quizAlreadyUsed) {
      toast.error("Quiz này đã được chọn trong một bài học khác!");
      return;
    }

    const targetLecture = sections
      .find((sec) => sec.id === sectionId)
      ?.lectures.find((lec) => lec.id === lectureId);

    handleUpdateLecture(sectionId, lectureId, {
      type: targetLecture?.type || "article",
      quizId: selected._id,
      quizTitle: selected.title,
    });
    toast.success(`Đã chọn Quiz "${selected.title}" cho bài học.`);
  };

  const handleInlineSelectFlashcard = (sectionId: string, lectureId: string, flashcardId: string) => {
    if (!flashcardId) {
      handleUpdateLecture(sectionId, lectureId, {
        flashcardId: undefined,
        flashcardTitle: undefined,
      });
      return;
    }
    const selected = flashcardSets.find((f) => (f._id || f.id) === flashcardId);
    const targetId = selected ? (selected._id || selected.id) : undefined;
    const targetTitle = selected ? selected.title : undefined;

    handleUpdateLecture(sectionId, lectureId, {
      flashcardId: targetId,
      flashcardTitle: targetTitle,
    });
    if (selected) {
      if (targetId) flashcardService.attachFlashcardToCourse(targetId, courseId || "course-1");
      if (targetTitle) flashcardService.attachFlashcardToCourse(targetTitle, courseId || "course-1");
      toast.success(`Đã đính kèm bộ thẻ ghi "${selected.title}" vào bài học.`);
    }
  };


  const handleDeleteLecture = (sectionId: string, lectureId: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id === sectionId) {
          return {
            ...sec,
            lectures: sec.lectures.filter((l) => l.id !== lectureId)
          };
        }
        return sec;
      })
    );
    toast.success("Đã xóa bài giảng.");
  };

  const handleDeleteSection = (sectionId: string) => {
    if (sections.length <= 1) {
      toast.error("Khóa học cần có ít nhất 1 phần chương trình.");
      return;
    }
    setSections(sections.filter((s) => s.id !== sectionId));
    toast.success("Đã xóa phần.");
  };

  // Quick HTML/JS Sample Filler
  const handleInsertHtmlSample = (sectionId: string, lectureId: string) => {
    handleUpdateLecture(sectionId, lectureId, {
      title: "Bài giảng: Lập trình JavaScript cơ bản",
      type: "article",
      articleContent: parseArticleContent(DEFAULT_JS_ARTICLE)
    });
    toast.success("Đã nạp bài viết mẫu Lập trình JavaScript cơ bản vào bài giảng!");
  };

  // ─────────────────────────────────────────────────────────────
  // Submit & Publish Course
  // ─────────────────────────────────────────────────────────────
  const handlePublishCourse = async () => {
    if (isSubmitting) return;

    if (isEditMode && hasEnrolledStudents) {
      toast.error("Khóa học đã có sinh viên học, không được sửa hoặc cập nhật!");
      return;
    }

    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề khóa học.");
      setActiveTab("basics");
      return;
    }

    if (!selectedFields.length) {
      toast.error("Vui lòng chọn ít nhất 1 lĩnh vực cho khóa học.");
      setActiveTab("basics");
      return;
    }

    if (!finalQuizId?.trim()) {
      toast.error(
        "Khóa học phải có ít nhất 1 bài tập / bài thi cuối kỳ mới được tạo hoặc cập nhật."
      );
      setActiveTab("curriculum");
      setTimeout(() => {
        finalQuizSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
      return;
    }

    setIsSubmitting(true);

    const selectedCertObj = certificates.find((c) => (c._id || c.id) === selectedCertificateId);

    const fieldIds: string[] = fields
      .filter((f) => Boolean(f._id) && (selectedFields.includes(f.name) || (f._id ? selectedFields.includes(f._id) : false)))
      .map((f) => f._id!)
      .filter((id) => /^[0-9a-fA-F]{24}$/.test(id));

    const chosenCertObj = certificates.find(
      (c) => c._id === selectedCertificateId || c.id === selectedCertificateId
    );

    const newCoursePayload: Partial<UdemyCourse> & { _id?: string; proposalId?: string } = {
      _id: courseId,
      proposalId: locationState?.proposalId,
      title: title.trim(),
      description: description.trim(),
      category: selectedFields.join(", "),
      fieldIds,
      level,
      language,
      currency,
      duration: `${sections.length} phần • ${sections.reduce((acc, s) => acc + s.lectures.length, 0)} bài giảng`,
      totalHours: "3.5 giờ",
      price: isFree ? 0 : Number(price),
      coin: Number(coin),
      originalPrice: isFree ? 0 : currency === "USD" ? Math.round(Number(price) * 1.4) : Number(originalPrice),
      isFree: Boolean(isFree),
      thumbnail,
      previewVideoUrl,
      status: "published",
      whatYouWillLearn: whatYouWillLearn.filter(Boolean),
      requirements: requirements.filter(Boolean),
      targetAudience: targetAudience.filter(Boolean),
      sections,
      welcomeMessage,
      congratulationsMessage,
      primaryTopic,
      finalQuizId: finalQuizId || undefined,
      finalQuizTitle: finalQuizTitle || undefined,
      certificate_id: selectedCertificateId || undefined,
      certificateId: selectedCertificateId || undefined,
      certificate_template: chosenCertObj?.template_id || "",
      certificate_color: chosenCertObj?.color_id || "",
      certificate_title: chosenCertObj?.title || "",
      certificate_course_name: selectedCertificateId ? title.trim() : "",
      certificate_issue_date: "",
      certificate_instructor: user?.name || (user as any)?.full_name || "Giảng viên"
    };

    console.log(
      "%c📜 [Studio Course Save] Đã gắn chứng nhận vào khóa học thành công:",
      "background: #0056D2; color: #ffffff; font-weight: bold; padding: 4px 8px; border-radius: 4px;",
      {
        courseId,
        courseTitle: title.trim(),
        certificate_id: selectedCertificateId || "Không cấp chứng nhận",
        certificate_title: selectedCertObj?.title || "N/A",
        template_id: selectedCertObj?.template_id || "N/A",
        color_id: selectedCertObj?.color_id || "N/A",
        custom_color: selectedCertObj?.custom_color || "N/A"
      }
    );

    try {
      let createdOrUpdated;
      if (isEditMode) {
        createdOrUpdated = await udemyCourseService.updateCourse(courseId, newCoursePayload);
        if (locationState?.proposalId) {
          try {
            await aiAdvisorService.acceptCourseProposal(locationState.proposalId, courseId);
          } catch (e) {
            console.warn("Could not mark proposal as accepted:", e);
          }
        }
        toast.success("Cập nhật khóa học thành công!");
      } else {
        createdOrUpdated = await udemyCourseService.teacherCreateCourse(newCoursePayload);
        const finalCourseId = createdOrUpdated?.id || courseId;
        if (locationState?.proposalId) {
          try {
            await aiAdvisorService.acceptCourseProposal(locationState.proposalId, finalCourseId);
          } catch (e) {
            console.warn("Could not mark proposal as accepted:", e);
          }
        }
        toast.success("Xuất bản khóa học thành công");
      }

      clearTeacherCoursesCache();
      const finalCourseId = createdOrUpdated?.id || courseId;

      // Persist course_id linkage for all attached flashcards to finalCourseId
      sections.forEach((sec) => {
        sec.lectures.forEach((lec) => {
          if (lec.flashcardId) flashcardService.attachFlashcardToCourse(lec.flashcardId, finalCourseId);
          if (lec.flashcardTitle) flashcardService.attachFlashcardToCourse(lec.flashcardTitle, finalCourseId);
        });
      });

      setIsSubmitting(false);
      setTimeout(() => {
        navigate("/teacher/courses");
      }, 800);
    } catch (err: any) {
      setIsSubmitting(false);
      toast.error(err?.message || "Có lỗi xảy ra khi lưu khóa học.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans -m-4 sm:-m-6 lg:-m-8">
      {/* ── Top Page Header ── */}
      <div className="px-4 sm:px-6 lg:px-8 pt-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/teacher/courses")}
              className="p-2 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shrink-0 shadow-2xs"
              title="Quay lại danh sách khóa học"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {isEditMode ? "Chỉnh sửa khóa học" : "Tạo khóa học"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEditMode
                  ? "Cập nhật thông tin, cấu trúc và nội dung của khóa học."
                  : "Nhập thông tin khóa học, chọn lĩnh vực và xuất bản ngay."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Studio Grid (Left Sidebar + Content Workspace) ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
        {hasEnrolledStudents && (
          <div className="bg-amber-50 border border-amber-200 rounded-[7px] p-4 flex items-start gap-3 text-amber-900 shadow-2xs">
            <div className="p-1 bg-amber-100 rounded-md text-amber-700 shrink-0 mt-0.5">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-900">Chế độ chỉnh sửa bị khóa</h4>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Khóa học này hiện đã có sinh viên tham gia học. Để bảo toàn tiến độ học tập và dữ liệu học tập của học viên, hệ thống không cho phép sửa đổi hoặc cập nhật khóa học này.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* ── Left Sidebar: 3-Section Navigation ── */}
        <aside className="w-full lg:w-72 shrink-0 bg-white rounded-[7px] border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-5 font-sans">
          {/* Group 1: LÊN KẾ HOẠCH */}
          <div className="space-y-1">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
              Bước 1: Lên kế hoạch cho khóa học
            </h3>
            <ul className="space-y-1 text-xs">
              <li>
                <button
                  onClick={() => setActiveTab("goals")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center gap-2.5 cursor-pointer ${activeTab === "goals"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeTab === "goals" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                  Học viên mục tiêu
                </button>
              </li>
            </ul>
          </div>

          {/* Group 2: TẠO NỘI DUNG */}
          <div className="space-y-1 pt-2 border-t border-slate-100">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
              Bước 2: Tạo nội dung của bạn
            </h3>
            <ul className="space-y-1 text-xs">
              <li>
                <button
                  onClick={() => setActiveTab("curriculum")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center justify-between gap-2 cursor-pointer ${activeTab === "curriculum"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${activeTab === "curriculum" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                    <span className="truncate">Khung chương trình</span>
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                      finalQuizId
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {finalQuizId ? "Đã có cuối kỳ" : "Thiếu cuối kỳ"}
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {/* Group 3: XUẤT BẢN KHÓA HỌC */}
          <div className="space-y-1 pt-2 border-t border-slate-100">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
              Bước 3: Xuất bản khóa học
            </h3>
            <ul className="space-y-1 text-xs">
              <li>
                <button
                  onClick={() => setActiveTab("basics")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center gap-2.5 cursor-pointer ${activeTab === "basics"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeTab === "basics" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                  Trang tổng quan khóa học
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab("pricing")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center gap-2.5 cursor-pointer ${activeTab === "pricing"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeTab === "pricing" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                  Định giá
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab("certificate")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center gap-2.5 cursor-pointer ${activeTab === "certificate"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeTab === "certificate" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                  Chứng nhận khóa học
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab("messages")}
                  className={`w-full text-left px-3 py-2 rounded-[7px] font-medium transition-all flex items-center gap-2.5 cursor-pointer ${activeTab === "messages"
                    ? "bg-[#0056D2]/10 text-[#0056D2] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeTab === "messages" ? "bg-[#0056D2]" : "bg-slate-300"}`} />
                  Tin nhắn khóa học
                </button>
              </li>
            </ul>
          </div>

          {/* Action Button at bottom */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            {!hasEnrolledStudents && !finalQuizId && (
              <div className="rounded-[7px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 leading-relaxed">
                <span>Cần chọn </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("curriculum");
                    setTimeout(() => {
                      finalQuizSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }, 100);
                  }}
                  className="font-bold underline hover:text-amber-950 cursor-pointer"
                >
                  Bài tập cuối kỳ ở Bước 2
                </button>
                <span> để xuất bản.</span>
              </div>
            )}
            <button
              onClick={handlePublishCourse}
              disabled={isSubmitting || hasEnrolledStudents}
              title={hasEnrolledStudents ? "Khóa học đã có sinh viên học, không thể chỉnh sửa" : undefined}
              className={`w-full font-bold py-2.5 px-4 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center justify-center gap-2 ${
                hasEnrolledStudents
                  ? "bg-slate-200 text-slate-500 border border-slate-300 cursor-not-allowed opacity-80"
                  : "bg-[#0056D2] hover:bg-[#0046b0] text-white disabled:opacity-50 cursor-pointer"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {hasEnrolledStudents
                ? "Đã khóa chỉnh sửa"
                : isSubmitting
                ? "Đang xử lý..."
                : isEditMode
                ? "Cập nhật khóa học"
                : "Tạo khóa học"}
            </button>
          </div>
        </aside>

        {/* ── Right Content Workspace ── */}
        <main className="flex-1 w-full bg-white rounded-[7px] border border-slate-200 p-6 sm:p-10 shadow-xs space-y-8 min-h-[600px]">
          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: HỌC VIÊN MỤC TIÊU (Image 1) */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "goals" && (
            <div className="space-y-8">
              <div className="border-b border-slate-200 pb-5">
                <h2 className="text-2xl font-bold text-slate-900">Học viên mục tiêu</h2>
                <p className="text-xs text-slate-600 leading-relaxed mt-2">
                  Các mô tả sau sẽ hiển thị công khai trên{" "}
                  <span className="text-[#0056D2] font-semibold underline cursor-pointer">
                    Trang tổng quan khóa học
                  </span>{" "}
                  của bạn và sẽ tác động trực tiếp đến thành tích khóa học, đồng thời giúp học viên quyết định xem khóa học đó có phù hợp với họ hay không.
                </p>
              </div>

              {/* Field 1: Học viên sẽ học được gì? (Tối thiểu 4 mục tiêu) */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Học viên sẽ học được gì trong khóa học của bạn?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bạn phải nhập ít nhất 4 <span className="underline font-medium text-slate-700">mục tiêu hoặc kết quả học tập</span> mà học viên có thể mong đợi đạt được sau khi hoàn thành khóa học.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {whatYouWillLearn.map((goal, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={160}
                          value={goal}
                          onChange={(e) => handleUpdateWhatYouWillLearn(idx, e.target.value)}
                          placeholder="Ví dụ: Xác định vai trò và trách nhiệm của người quản lý dự án"
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:border-transparent outline-none pr-12 transition-all font-medium"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold select-none">
                          {160 - (goal?.length || 0)}
                        </span>
                      </div>
                      {whatYouWillLearn.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteWhatYouWillLearn(idx)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-[7px] transition-colors cursor-pointer"
                          title="Xóa mục này"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddWhatYouWillLearn}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:text-[#0042a3] pt-1 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Thêm nội dung vào phản hồi của bạn
                </button>
              </div>

              {/* Field 2: Yêu cầu hoặc điều kiện tiên quyết */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Yêu cầu hoặc điều kiện tiên quyết để tham gia khóa học của bạn là gì?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Liệt kê các kỹ năng, kinh nghiệm, công cụ hoặc thiết bị mà học viên bắt buộc phải có trước khi tham gia khóa học.
                    <br />
                    Nếu bạn không có yêu cầu nào, hãy tận dụng phần này và coi đây là cơ hội để bạn hạ thấp tiêu chuẩn cho người mới bắt đầu.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {requirements.map((req, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={160}
                          value={req}
                          onChange={(e) => handleUpdateRequirement(idx, e.target.value)}
                          placeholder="Ví dụ: Không cần kinh nghiệm lập trình. Bạn sẽ học mọi thứ mà bạn cần biết"
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:border-transparent outline-none pr-12 transition-all font-medium"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold select-none">
                          {160 - (req?.length || 0)}
                        </span>
                      </div>
                      {requirements.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRequirement(idx)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-[7px] transition-colors cursor-pointer"
                          title="Xóa mục này"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddRequirement}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:text-[#0042a3] pt-1 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Thêm nội dung vào phản hồi của bạn
                </button>
              </div>

              {/* Field 3: Khóa học này dành cho đối tượng nào? */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Khóa học này dành cho đối tượng nào?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Viết mô tả rõ ràng về{" "}
                    <span className="underline font-medium text-slate-700">học viên mục tiêu</span> cho khóa học, tức là những người sẽ thấy nội dung khóa học có giá trị. Điều này sẽ giúp bạn thu hút học viên phù hợp tham gia khóa học.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {targetAudience.map((aud, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={160}
                          value={aud}
                          onChange={(e) => handleUpdateTargetAudience(idx, e.target.value)}
                          placeholder="Ví dụ: Các nhà phát triển Python có trình độ sơ cấp muốn tìm hiểu về khoa học dữ liệu"
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:border-transparent outline-none pr-12 transition-all font-medium"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold select-none">
                          {160 - (aud?.length || 0)}
                        </span>
                      </div>
                      {targetAudience.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTargetAudience(idx)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-[7px] transition-colors cursor-pointer"
                          title="Xóa mục này"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddTargetAudience}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:text-[#0042a3] pt-1 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Thêm nội dung vào phản hồi của bạn
                </button>
              </div>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: KHUNG CHƯƠNG TRÌNH (Image 2) */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "curriculum" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Khung chương trình</h2>
                  <p className="text-xs text-slate-500 mt-1 max-w-xl">
                    Hãy tạo khóa học của bạn theo từng phần, mỗi phần tập trung vào một mục tiêu học tập cụ thể. Sau đó thêm nội dung, hoạt động thực hành và các bài đánh giá.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={expandAllLectures}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[7px] text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Mở rộng tất cả</span>
                  </button>
                  <button
                    type="button"
                    onClick={collapseAllLectures}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[7px] text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Thu gọn tất cả</span>
                  </button>
                </div>
              </div>

              {/* Course-level Final Quiz Setting */}
              {(() => {
                const availableFinalQuizzes = quizzes.filter((q) => {
                  if (q._id === finalQuizId) return true;
                  const isUsedInLecture = sections.some((sec) =>
                    sec.lectures.some((lec) => lec.quizId === q._id)
                  );
                  return !isUsedInLecture;
                });
                return (
                  <div
                    ref={finalQuizSectionRef}
                    className={`border rounded-[7px] p-5 space-y-4 shadow-2xs transition-colors ${
                      finalQuizId
                        ? "bg-slate-50/80 border-slate-300"
                        : "bg-amber-50/40 border-amber-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                        Bài tập / Bài thi cuối kỳ <span className="text-rose-600">*</span>
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          finalQuizId
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {finalQuizId ? "Đã chọn" : "Bắt buộc"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                      Mỗi khóa học bắt buộc phải có ít nhất 1 bài tập / bài thi cuối kỳ. Điểm số từ bài này quyết định phần lớn tiến trình hoàn thành và kết quả xếp hạng học tập (GPA) của học viên.
                    </p>

                    <div className="max-w-md">
                      {/* Final Quiz Selection */}
                      <div className="space-y-1.5">
                        <select
                          value={finalQuizId}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val) {
                              // Prevent duplicate: quiz already used in a lecture
                              let quizAlreadyUsed = false;
                              sections.forEach((sec) => {
                                sec.lectures.forEach((lec) => {
                                  if (lec.quizId === val) {
                                    quizAlreadyUsed = true;
                                  }
                                });
                              });
                              if (quizAlreadyUsed) {
                                toast.error("Bài kiểm tra này đã được sử dụng trong bài học của chương trình học! Vui lòng chọn bài khác.");
                                return;
                              }
                            }
                            setFinalQuizId(val);
                            const found = quizzes.find((q) => q._id === val);
                            setFinalQuizTitle(found ? found.title : "");
                          }}
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none font-semibold cursor-pointer"
                        >
                          <option value="">-- Chọn bài tập / bài thi cuối kỳ --</option>
                          {availableFinalQuizzes.map((q) => (
                            <option key={q._id} value={q._id}>
                              {q.title} ({getQuizTypeName(q)})
                            </option>
                          ))}
                        </select>
                        {finalQuizId && (
                          <p className="text-[11px] text-[#0056D2] font-semibold flex items-center gap-1 pt-0.5">
                            Đã chọn "{finalQuizTitle || quizzes.find((q) => q._id === finalQuizId)?.title || "Bài tập cuối kỳ"}" cho bài cuối kỳ!
                          </p>
                        )}
                        {availableFinalQuizzes.length === 0 && (
                          <div className="rounded-[7px] border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 space-y-2 mt-2">
                            <p className="font-medium">
                              Hiện chưa có bài tập / bài thi khả dụng để chọn làm bài cuối kỳ (các bài hiện có có thể chưa được tạo hoặc đã gắn vào bài giảng).
                            </p>
                            <button
                              type="button"
                              onClick={() => navigate("/teacher/quizzes")}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              Tạo bài tập cuối kỳ mới
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Sections List */}
              <div className="space-y-6">
                {sections.map((section) => (
                  <div
                    key={section.id}
                    className="border border-slate-300 rounded-[7px] bg-white overflow-hidden shadow-xs"
                  >
                    {/* Section Header */}
                    <div className="bg-slate-50/80 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-bold text-slate-900">{section.title}</span>
                      </div>

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          onClick={() => handleDeleteSection(section.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-[7px] transition-colors cursor-pointer"
                          title="Xóa phần này"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Lectures Inside Section */}
                    <div className="p-4 sm:p-5 space-y-4">
                      {section.lectures.map((lecture, lIndex) => {
                        const isExpanded =
                          expandedLectures[lecture.id] !== undefined
                            ? expandedLectures[lecture.id]
                            : lIndex === 0;

                        return (
                          <div
                            key={lecture.id}
                            className="border border-slate-200 rounded-[7px] p-4 bg-white space-y-3.5 shadow-2xs hover:border-slate-300 transition-all"
                          >
                            <div className="flex flex-col gap-3">
                              {/* Lecture Header Row */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => toggleLectureExpand(lecture.id, isExpanded)}
                                    className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer shrink-0"
                                    title={isExpanded ? "Thu gọn bài giảng" : "Mở rộng bài giảng"}
                                  >
                                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                  </button>

                                  <input
                                    type="text"
                                    value={lecture.title}
                                    onChange={(e) =>
                                      handleUpdateLecture(section.id, lecture.id, { title: e.target.value })
                                    }
                                    placeholder="Tiêu đề bài giảng..."
                                    className="font-bold text-xs sm:text-sm text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#0056D2] outline-none px-1 py-0.5 flex-1"
                                  />
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <select
                                    value={lecture.type}
                                    onChange={(e) =>
                                      handleUpdateLecture(section.id, lecture.id, { type: e.target.value as "video" | "article" })
                                    }
                                    className="bg-slate-50 border border-slate-300 rounded-[7px] px-2.5 py-1 text-xs text-slate-700 font-semibold focus:ring-2 focus:ring-[#0056D2] outline-none cursor-pointer"
                                  >
                                    <option value="video">Bài giảng video</option>
                                    <option value="article">Bài viết</option>
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLecture(section.id, lecture.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                    title="Xóa bài giảng"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Collapsible Lecture Body Content */}
                              {isExpanded && (
                                <div className="space-y-3.5 pt-1">
                                  {/* IF VIDEO TYPE */}
                                  {lecture.type === "video" && (
                                    <div className="bg-slate-50/70 border border-slate-200 rounded-[7px] p-3.5 space-y-2.5">
                                      <div className="flex items-center justify-between text-xs text-slate-600">
                                        <span className="font-bold">Đường dẫn Video bài giảng (YouTube URL hoặc tải lên):</span>
                                        <span className="text-[10px] text-slate-400">Hỗ trợ youtube.com/watch?v=... hoặc mp4</span>
                                      </div>
                                      <div className="flex gap-2">
                                        <input
                                          type="text"
                                          placeholder="Ví dụ: https://www.youtube.com/watch?v=kUMe1FH4CHE"
                                          value={lecture.videoUrl || ""}
                                          onChange={(e) =>
                                            handleUpdateLecture(section.id, lecture.id, { videoUrl: e.target.value })
                                          }
                                          className="flex-1 bg-white border border-slate-300 rounded-[7px] px-3 py-1.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => toast.info("Đã chọn video bài giảng.")}
                                          className="px-3 py-1.5 bg-[#0056D2] hover:bg-[#0042a3] text-white rounded-[7px] text-xs font-bold cursor-pointer"
                                        >
                                          Chọn video
                                        </button>
                                      </div>

                                      {/* isPreview checkbox */}
                                      <div className="flex items-center gap-2 pt-1">
                                        <input
                                          type="checkbox"
                                          id={`preview-${lecture.id}`}
                                          checked={!!lecture.isPreview}
                                          onChange={(e) =>
                                            handleUpdateLecture(section.id, lecture.id, { isPreview: e.target.checked })
                                          }
                                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#0056D2] focus:ring-[#0056D2] cursor-pointer"
                                        />
                                        <label htmlFor={`preview-${lecture.id}`} className="text-xs font-medium text-slate-700 cursor-pointer select-none">
                                          Cho phép xem thử trước khi mua (Preview Video)
                                        </label>
                                      </div>

                                      <p className="text-[10px] text-slate-400 italic">
                                        Lưu ý: Tất cả các file phải có dung lượng ít nhất là 720p và nhỏ hơn 4 GB.
                                      </p>
                                    </div>
                                  )}

                                  {/* IF ARTICLE / BÀI VIẾT TYPE */}
                                  {lecture.type === "article" && (
                                    <div className="bg-slate-50/70 border border-slate-200 rounded-[7px] p-3.5 space-y-2.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-700">Văn bản & Nội dung bài viết:</span>
                                        <button
                                          type="button"
                                          onClick={() => handleInsertHtmlSample(section.id, lecture.id)}
                                          className="text-[11px] font-bold text-[#0056D2] hover:underline flex items-center gap-1 cursor-pointer"
                                        >
                                          <Sparkles className="h-3 w-3" /> Nạp bài viết mẫu JavaScript chuẩn
                                        </button>
                                      </div>

                                      <RichTextEditor
                                        value={lecture.articleContent || ""}
                                        onChange={(html) => handleUpdateLecture(section.id, lecture.id, { articleContent: html })}
                                        placeholder="Nhập nội dung bài viết hướng dẫn tại đây..."
                                      />

                                      <div className="flex items-center justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => toast.success("Đã lưu nội dung bài viết thành công!")}
                                          className="px-4 py-1.5 bg-[#0056D2] hover:bg-[#0042a3] text-white rounded-[7px] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                        >
                                          Lưu
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {/* Inline Quiz, Flashcards & Resources Section */}
                                  <div className="border-t border-slate-100 pt-3 mt-3 flex items-center gap-3 flex-wrap">
                                    {/* Quiz Select */}
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-xs font-bold text-slate-700 shrink-0">
                                        Quiz:
                                      </span>
                                      <select
                                        value={lecture.quizId || ""}
                                        onChange={(e) => handleInlineSelectQuiz(section.id, lecture.id, e.target.value)}
                                        className="text-xs font-semibold bg-white border border-slate-300 rounded-[7px] px-2.5 py-1.5 text-slate-800 focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] focus:outline-none cursor-pointer max-w-[150px] truncate hover:bg-slate-50 transition-all"
                                      >
                                        <option value="">— Chọn Quiz —</option>
                                        {quizzes
                                          .filter((quiz) => {
                                            if (quiz._id === lecture.quizId) return true;
                                            const isFinal = finalQuizId === quiz._id;
                                            const isUsedElsewhere = sections.some((sec) =>
                                              sec.lectures.some((lec) => lec.id !== lecture.id && lec.quizId === quiz._id)
                                            );
                                            return !isFinal && !isUsedElsewhere;
                                          })
                                          .map((quiz) => (
                                            <option key={quiz._id} value={quiz._id}>
                                              {quiz.title} ({getQuizTypeName(quiz)})
                                            </option>
                                          ))}
                                      </select>
                                    </div>

                                    {/* Flashcard Select */}
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-xs font-bold text-slate-700 shrink-0">
                                        Thẻ ghi:
                                      </span>
                                      <select
                                        value={lecture.flashcardId || ""}
                                        onChange={(e) => handleInlineSelectFlashcard(section.id, lecture.id, e.target.value)}
                                        className="text-xs font-semibold bg-white border border-slate-300 rounded-[7px] px-2.5 py-1.5 text-slate-800 focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] focus:outline-none cursor-pointer max-w-[150px] truncate hover:bg-slate-50 transition-all"
                                      >
                                        <option value="">— Chọn thẻ ghi —</option>
                                        {flashcardSets.map((fc) => {
                                          const fcId = fc._id || fc.id || "";
                                          return (
                                            <option key={fcId} value={fcId}>
                                              {fc.title} ({fc.total_cards || fc.cards?.length || 0} thẻ)
                                            </option>
                                          );
                                        })}
                                      </select>
                                    </div>

                                    {/* Resource Upload Button */}
                                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                                      <span className="text-xs font-bold text-slate-700 shrink-0">Tài liệu:</span>
                                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[7px] text-xs font-bold transition-all cursor-pointer shadow-2xs">
                                        <input
                                          type="file"
                                          multiple
                                          className="hidden"
                                          onChange={(e) => handleUploadLectureResource(e, section.id, lecture.id)}
                                          disabled={uploadingLectureId === lecture.id}
                                        />
                                        {uploadingLectureId === lecture.id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0056D2]" />
                                        ) : (
                                          <Upload className="h-3.5 w-3.5 text-[#0056D2]" />
                                        )}
                                        Tải lên tài liệu
                                      </label>
                                    </div>
                                  </div>

                                  {/* List of uploaded documents for this lecture */}
                                  {(lecture.resources || []).length > 0 && (
                                    <div className="rounded-[7px] border border-slate-200 bg-slate-50/70 p-3 space-y-2 mt-3 shadow-2xs">
                                      <div className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                                        <FileText className="h-3.5 w-3.5 text-[#0056D2]" />
                                        Danh sách tài liệu đính kèm ({lecture.resources!.length})
                                      </div>
                                      <div className="space-y-1.5">
                                        {lecture.resources!.map((res) => (
                                          <div
                                            key={res.id}
                                            className="flex items-center justify-between gap-3 bg-white rounded-[7px] border border-slate-200 px-3 py-2"
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              <span className={`shrink-0 text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${res.type === "pdf" ? "text-rose-600 bg-rose-50 border-rose-200"
                                                : res.type === "word" ? "text-blue-600 bg-blue-50 border-blue-200"
                                                  : res.type === "xls" ? "text-emerald-600 bg-emerald-50 border-emerald-200"
                                                    : "text-slate-600 bg-slate-50 border-slate-200"
                                                }`}>
                                                {res.type?.toUpperCase() ?? "FILE"}
                                              </span>
                                              <span className="text-xs text-slate-900 font-bold truncate">{res.title}</span>
                                              <span className="text-[10px] text-slate-400 shrink-0">{res.size}</span>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveResource(section.id, lecture.id, res.id)}
                                              className="shrink-0 p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                              title="Gỡ tài liệu"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}



                      {/* Add Lecture Button */}
                      <button
                        type="button"
                        onClick={() => handleAddLectureToSection(section.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:bg-blue-50 px-3 py-2 rounded-[7px] transition-colors cursor-pointer"
                      >
                        <Plus className="h-4 w-4" /> Mục trong khung chương trình
                      </button>
                    </div>
                  </div>
                ))}
              </div>


              {/* Section Creation Box below (Image 2) */}
              {showAddSectionForm ? (
                <div className="border border-slate-300 rounded-[7px] bg-white p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Thêm Phần mới</span>
                    <button
                      type="button"
                      onClick={() => setShowAddSectionForm(false)}
                      className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-700 shrink-0 w-20">Phần mới:</span>
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={80}
                          value={newSectionTitle}
                          onChange={(e) => setNewSectionTitle(e.target.value)}
                          placeholder="Nhập tiêu đề phần"
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none pr-10"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold">
                          {80 - newSectionTitle.length}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-slate-600">
                        Học viên có thể làm những gì khi phần này kết thúc?
                      </p>
                      <div className="relative">
                        <input
                          type="text"
                          maxLength={200}
                          value={newSectionGoal}
                          onChange={(e) => setNewSectionGoal(e.target.value)}
                          placeholder="Nhập mục tiêu học tập của phần này"
                          className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none pr-10"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold">
                          {200 - newSectionGoal.length}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddSectionForm(false)}
                        className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={handleAddNewSection}
                        className="px-5 py-2 text-xs font-bold bg-[#0056D2] hover:bg-[#0042a3] text-white rounded-[7px] shadow-xs transition-colors cursor-pointer"
                      >
                        Thêm phần
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAddSectionForm(true)}
                  className="w-full border-2 border-dashed border-slate-300 hover:border-[#0056D2] hover:bg-blue-50/50 rounded-[7px] py-4 text-xs font-bold text-[#0056D2] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Thêm Phần mới
                </button>
              )}
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: TRANG TỔNG QUAN KHÓA HỌC (Images 3 & 4) */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "basics" && (
            <div className="space-y-8">
              <div className="border-b border-slate-200 pb-5">
                <h2 className="text-2xl font-bold text-slate-900">Trang tổng quan khóa học</h2>
                <p className="text-xs text-slate-600 leading-relaxed mt-2">
                  Trang tổng quan khóa học của bạn rất quan trọng đối với thành công của bạn trên Udemy. Nếu được thực hiện đúng, trang này cũng có thể giúp bạn hiển thị trong các công cụ tìm kiếm như Google. Hãy nghĩ đến việc tạo Trang tổng quan khóa học hấp dẫn để học viên muốn ghi danh.
                </p>
              </div>

              {/* Course Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-900">Tiêu đề khóa học</label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={60}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nhập tiêu đề khóa học..."
                    className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none pr-12 font-medium"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-semibold select-none">
                    {60 - (title?.length || 0)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 italic">
                  Tiêu đề của bạn không những phải thu hút sự chú ý, chứa nhiều thông tin mà còn được tối ưu hóa để tìm kiếm.
                </p>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-900">Mô tả khóa học</label>
                <div className="border border-slate-300 rounded-[7px] overflow-hidden">
                  <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center gap-2 text-slate-600 text-xs">
                    <button type="button" className="font-bold px-1 hover:text-slate-900">B</button>
                    <button type="button" className="italic px-1 hover:text-slate-900">I</button>
                    <button type="button" className="px-1 hover:text-slate-900"><List className="h-3.5 w-3.5" /></button>
                  </div>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Chèn mô tả khóa học..."
                    className="w-full p-3 text-xs text-slate-900 outline-none resize-none leading-relaxed font-medium"
                  />
                </div>
                <p className="text-[11px] text-slate-500 italic">
                  Mô tả phải dài ít nhất 200 từ để cung cấp đầy đủ thông tin cho học viên.
                </p>
              </div>

              {/* Basic Info: Language, Level, Category */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-900">Thông tin cơ bản</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-[7px] px-3 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none font-semibold cursor-pointer"
                    >
                      <option value="Tiếng Việt">Tiếng Việt</option>
                      <option value="English">English</option>
                      <option value="Tiếng Nhật">Tiếng Nhật</option>
                      <option value="Tiếng Hàn">Tiếng Hàn</option>
                    </select>
                  </div>

                  <div>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-[7px] px-3 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none font-semibold cursor-pointer"
                    >
                      <option value="Tất cả cấp độ">-- Chọn trình độ --</option>
                      <option value="Sơ cấp">Sơ cấp</option>
                      <option value="Trung cấp">Trung cấp</option>
                      <option value="Nâng cao">Chuyên gia / Nâng cao</option>
                      <option value="Tất cả cấp độ">Tất cả các trình độ</option>
                    </select>
                  </div>
                </div>

                {/* Multi-Select Lĩnh vực (Fields of Study) */}
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <label className="text-xs font-bold text-slate-900 block">
                    Lĩnh vực đào tạo (Chọn 1 hoặc nhiều lĩnh vực) *
                  </label>
                  <p className="text-[11px] text-slate-500">Chọn các lĩnh vực đang có trong database.</p>
                  <div className="flex flex-wrap gap-2">
                    {fields.length > 0 ? (
                      fields.map((f) => {
                        const isSelected = selectedFields.includes(f.name);
                        return (
                          <button
                            key={f._id ?? f.name}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                if (selectedFields.length > 1) {
                                  setSelectedFields(selectedFields.filter((name) => name !== f.name));
                                }
                              } else {
                                setSelectedFields([...selectedFields, f.name]);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition-all cursor-pointer border ${isSelected
                              ? "bg-[#0056D2] text-white border-[#0056D2] shadow-2xs"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                              }`}
                          >
                            {isSelected ? "✓ " : "+ "}{f.name}
                          </button>
                        );
                      })
                    ) : (
                      <div className="text-xs text-slate-500">Đang tải danh sách lĩnh vực hoặc chưa có lĩnh vực nào.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Primary Topic */}
              <div className="space-y-1.5 pt-4 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  Khóa học của bạn chủ yếu giảng dạy nội dung nào? <Info className="h-3.5 w-3.5 text-slate-400" />
                </label>
                <input
                  type="text"
                  value={primaryTopic}
                  onChange={(e) => setPrimaryTopic(e.target.value)}
                  placeholder="Ví dụ: Nghệ thuật chụp ảnh phong cảnh / HTML & CSS"
                  className="w-full bg-white border border-slate-300 rounded-[7px] px-3.5 py-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none font-medium"
                />
              </div>

              {/* Course Image Upload Box (Image 3) */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-900">Hình ảnh khóa học</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                  <div className="relative aspect-video w-full bg-slate-100 border border-slate-200 rounded-[7px] overflow-hidden flex items-center justify-center shadow-2xs">
                    {thumbnail ? (
                      <img src={thumbnail} alt="Course preview" className="h-full w-full object-cover" />
                    ) : (
                      <div className="text-center p-4 text-slate-400">
                        <Layers className="h-10 w-10 mx-auto mb-2 text-slate-300" />
                        <span className="text-xs font-medium">Chưa có ảnh được chọn</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Tải hình ảnh khóa học lên tại đây. Để được chấp nhận, hình ảnh phải đáp ứng{" "}
                      <span className="text-[#0056D2] underline font-semibold cursor-pointer">
                        tiêu chuẩn chất lượng hình ảnh khóa học
                      </span>
                      .
                      <br />
                      Hướng dẫn quan trọng: 750x422 pixel; .jpg, .jpeg, .gif, hoặc .png, và không có chữ trên hình ảnh.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={thumbnail}
                        onChange={(e) => setThumbnail(e.target.value)}
                        placeholder="Dán link ảnh hoặc tải lên..."
                        className="flex-1 bg-white border border-slate-300 rounded-[7px] px-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] outline-none font-medium"
                      />
                      <label className="px-4 py-2 bg-[#0056D2] hover:bg-[#0042a3] text-white rounded-[7px] text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1.5">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleUploadThumbnail}
                          disabled={uploadingThumbnail}
                        />
                        {uploadingThumbnail ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Đang tải...</span>
                          </>
                        ) : (
                          "Tải file lên"
                        )}
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Promotional Video Upload Box (Video quảng cáo - Không bắt buộc) */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-900">
                  Video quảng cáo <span className="text-slate-400 font-normal">(Tùy chọn - không bắt buộc)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                  <div className="relative aspect-video w-full bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center shadow-2xs">
                    {previewVideoUrl ? (
                      (() => {
                        const ytMatch = previewVideoUrl.match(
                          /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
                        );
                        const ytId = ytMatch && ytMatch[2].length === 11 ? ytMatch[2] : null;
                        return ytId ? (
                          <iframe
                            src={`https://www.youtube.com/embed/${ytId}?rel=0`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full"
                          />
                        ) : (
                          <video src={previewVideoUrl} controls className="h-full w-full object-contain" />
                        );
                      })()
                    ) : (
                      <div className="text-center p-4 text-slate-400">
                        <Video className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                        <span className="text-xs font-medium">Chưa có video được chọn</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Video quảng cáo của bạn là một cách nhanh chóng và hấp dẫn để học viên xem trước những gì họ sẽ học trong khóa học của bạn.{" "}
                      <span className="text-[#a435f0] underline font-semibold cursor-pointer">
                        Tìm hiểu cách tạo video quảng cáo thu hút!
                      </span>
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={previewVideoUrl}
                        onChange={(e) => setPreviewVideoUrl(e.target.value)}
                        placeholder="Nhập link YouTube video quảng cáo..."
                        className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#a435f0] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => toast.info("Đã cập nhật video quảng cáo.")}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
                      >
                        Tải file lên
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hồ sơ giảng viên (Đồng bộ tài khoản thực tế) */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-900">Hồ sơ giảng viên phụ trách</label>
                  <Link
                    to="/profile"
                    className="text-xs font-bold text-[#0056D2] hover:underline cursor-pointer"
                  >
                    Hồ sơ cá nhân ↗
                  </Link>
                </div>

                {/* Status Alert Banner */}
                {user?.name && user?.email ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div className="text-xs text-emerald-900 font-bold">
                      Hồ sơ giảng viên của bạn đã đầy đủ thông tin & sẵn sàng xuất bản khóa học!
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 space-y-1">
                      <p className="font-bold">
                        Giảng viên tạo khóa học phải cập nhật đầy đủ Tên, Email và Hình ảnh đại diện trước khi xuất bản.
                      </p>
                      <p className="text-amber-700 font-medium">
                        Vui lòng hoàn thiện hồ sơ để đảm bảo quyền lợi và uy tín bài giảng đối với học viên.
                      </p>
                    </div>
                  </div>
                )}

                {/* Dynamic Teacher Card */}
                <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center gap-3">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="h-10 w-10 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-[#0056D2] text-white flex items-center justify-center font-extrabold text-xs shadow-2xs">
                        {(user?.name || "GV").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900">
                        {user?.name || "Nguyễn Giáo Viên"}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {user?.email || "giangvien@studyhub.edu.vn"} {user?.department ? `• ${user.department}` : "• Giảng viên Chuyên môn"}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-[#0056D2] border border-blue-200">
                    Giảng viên phụ trách
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: ĐỊNH GIÁ (Image 5) */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "pricing" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-xl font-extrabold text-slate-900">Định giá khóa học</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Đặt mức giá học phí (VNĐ) phù hợp cho khóa học của bạn. Hệ thống sẽ tự động cập nhật ngay lập tức.
                </p>
              </div>

              {/* Info Box (Basic Slate/Blue Theme) */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 leading-relaxed">
                Giá khóa học sẽ được lưu khi bạn nhấn nút <strong>Lưu mức giá</strong> hoặc <strong>Cập nhật khóa học</strong>. Đơn vị mặc định là <strong>VNĐ (Việt Nam Đồng)</strong>. Nhập <strong>0</strong> nếu bạn muốn phát hành khóa học miễn phí.
              </div>

              {/* Pricing Form */}
              <div className="space-y-4 max-w-xl">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>Giá khóa học (VNĐ) <span className="text-rose-500">*</span></span>
                    <span className="text-[11px] font-extrabold text-[#0056D2]">
                      {price === 0 ? "Miễn phí" : `${price.toLocaleString("vi-VN")} VNĐ`}
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={price === 0 ? "0" : price.toLocaleString("vi-VN")}
                      onChange={(e) => {
                        const rawVal = e.target.value.replace(/\D/g, "");
                        const parsed = rawVal ? parseInt(rawVal, 10) : 0;
                        setPrice(parsed);
                        setIsFree(parsed === 0);
                      }}
                      className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-[#0056D2]/20 focus:border-[#0056D2] outline-none transition-all"
                      placeholder="Nhập giá khóa học (ví dụ: 399.000)..."
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                      VNĐ
                    </span>
                  </div>
                </div>

                {/* Coin Reward Form */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Coins size={14} className="text-amber-500" />
                      <span>Số Coin thưởng cho học viên</span>
                      <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-[11px] font-bold text-amber-600 flex items-center gap-1">
                      <Coins size={12} /> {coin} Coin
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={coin}
                      min={0}
                      onChange={(e) => setCoin(Math.max(0, parseInt(e.target.value || "0", 10)))}
                      className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all"
                      placeholder="Nhập số coin thưởng (ví dụ: 50)..."
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-amber-500 font-bold text-xs flex items-center gap-1">
                      Coin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Học viên sẽ nhận được số coin này sau khi đăng ký hoặc hoàn thành khóa học để đổi Voucher giảm giá.
                  </p>
                </div>

                {/* Quick Price & Coin Buttons */}
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-400 font-medium">Gợi ý nhanh:</span>
                  {[0, 199000, 299000, 399000, 499000].map((pVal) => (
                    <button
                      key={pVal}
                      type="button"
                      onClick={() => {
                        setPrice(pVal);
                        setIsFree(pVal === 0);
                        if (pVal === 0) setCoin(0);
                        else setCoin(Math.round(pVal / 10000));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${price === pVal
                        ? "bg-[#0056D2] text-white border-[#0056D2]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                    >
                      {pVal === 0 ? "Miễn phí (0 Coin)" : `${pVal.toLocaleString("vi-VN")} VNĐ (+${Math.round(pVal / 10000)} Coin)`}
                    </button>
                  ))}
                </div>

                {/* Save Button */}
                <div className="pt-3">
                  <button
                    type="button"
                    onClick={() => toast.success(`Đã lưu mức giá khóa học: ${price === 0 ? "Miễn phí" : `${price.toLocaleString("vi-VN")} VNĐ`} và thưởng ${coin} Coin`)}
                    className="px-6 py-2.5 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
                  >
                    Lưu mức giá & Coin
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: CHỨNG NHẬN KHÓA HỌC */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "certificate" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    Chứng nhận hoàn thành khóa học
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Gán mẫu chứng nhận kỹ thuật số do bạn thiết kế. Hệ thống sẽ tự động cấp cho học viên sau khi hoàn thành 100% nội dung khóa học.
                  </p>
                </div>

                
              </div>

              {/* Alert box */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 leading-relaxed">
                Học viên sẽ được cấp chứng nhận kỹ thuật số có mã định danh xác thực khi hoàn thành tất cả các bài giảng và bài kiểm tra cuối khóa.
              </div>

              {/* Selection cards list */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 block">
                  Chọn mẫu chứng nhận gán cho khóa học này:
                </label>

                {/* Option: None */}
                <div
                  onClick={() => setSelectedCertificateId("")}
                  className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                    selectedCertificateId === ""
                      ? "border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        selectedCertificateId === ""
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {selectedCertificateId === "" && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Không cấp chứng nhận</h4>
                      <p className="text-[11px] text-slate-500">Khóa học này sẽ không phát hành chứng nhận khi hoàn thành.</p>
                    </div>
                  </div>
                </div>

                {/* Teacher's Certificates */}
                {certificates
                  .filter((cert) => cert.status === "active")
                  .map((cert) => {
                  const certId = cert._id || cert.id || "";
                  const isSelected = selectedCertificateId === certId;
                  const template = TEMPLATES.find((t) => t.id === cert.template_id) || TEMPLATES[0];
                  const color = COLORS.find((c) => c.id === cert.color_id) || COLORS[0];

                  return (
                    <div
                      key={certId}
                      onClick={() => {
                        setSelectedCertificateId(certId);
                        if (!certCourseName) {
                          setCertCourseName(title);
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-4 ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div
                          className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>

                        {/* Thumbnail */}
                        <div className="h-12 w-20 bg-slate-100 rounded border border-slate-200 overflow-hidden shrink-0 hidden sm:block">
                          <CertificatePreview
                            variant={template.variant}
                            color={color.hex}
                            studentName="Tên học viên"
                            courseName={title || "Tên khóa học"}
                            date="20/08/2025"
                            instructor={user?.name || "Giảng viên"}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-slate-900 truncate">{cert.title}</h4>
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Hoạt động
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Mẫu: {template.name} • Tông màu: <span className="font-semibold">{color.id}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {certificates.length === 0 && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                    <span>Bạn chưa có mẫu chứng nhận nào. Hãy thiết kế mẫu đầu tiên!</span>
                    <Link
                      to="/teacher/certificates/new"
                      target="_blank"
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shrink-0"
                    >
                      Tạo chứng nhận ngay
                    </Link>
                  </div>
                )}
              </div>

              {/* Selected Certificate Auto Info & Live Preview */}
              {selectedCertificateId && (
                <div className="pt-6 border-t border-slate-200 space-y-6">
                  <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 p-4 rounded-xl border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-[#0056D2] text-white">
                          Tự động đồng bộ
                        </span>
                        <h3 className="text-xs font-bold text-slate-900">
                          Thông tin chứng chỉ của khóa học
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 font-medium">
                        Khi cấp cho học viên, chứng chỉ sẽ tự động lấy: <strong>Tên khóa học ({title || "theo tiêu đề khóa học"})</strong>, <strong>Tên giảng viên ({user?.name || (user as any)?.full_name || "Giảng viên hiện tại"})</strong> và <strong>Ngày hoàn thành thực tế</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Live Certificate Preview */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Xem trước chứng nhận (Preview):
                      </h4>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Tên học viên: <strong className="text-indigo-600">Nguyễn Văn B (Mẫu học viên)</strong>
                      </span>
                    </div>

                    <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 max-w-3xl mx-auto shadow-inner">
                      {(() => {
                        const activeCert = certificates.find((c) => (c._id || c.id) === selectedCertificateId);
                        if (!activeCert) return null;
                        const template = TEMPLATES.find((t) => t.id === activeCert.template_id) || TEMPLATES[0];
                        const colorHex = getColorHex(activeCert.color_id, activeCert.custom_color);
                        return (
                          <CertificatePreview
                            variant={template.variant}
                            color={colorHex}
                            studentName="Nguyễn Văn B"
                            courseName={title || "Tên khóa học"}
                            date={new Date().toLocaleDateString("vi-VN")}
                            instructor={user?.name || (user as any)?.full_name || "Giảng viên"}
                          />
                        );
                      })()}
                    </div>
                    <p className="text-[11px] text-slate-500 text-center">
                      💡 Khi học viên hoàn thành 100% bài giảng và tất cả bài kiểm tra, hệ thống sẽ tự động cấp chứng chỉ với <strong>tên tài khoản thực tế của học viên</strong> và <strong>ngày hoàn thành thực tế</strong>.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════ */}
          {/* TAB: TIN NHẮN KHÓA HỌC */}
          {/* ═════════════════════════════════════════════════════════ */}
          {activeTab === "messages" && (
            <div className="space-y-8">
              <div className="border-b border-slate-200 pb-5">
                <h2 className="text-2xl font-bold text-slate-900">Tin nhắn khóa học</h2>
                <p className="text-xs text-slate-600 leading-relaxed mt-2">
                  Soạn tin nhắn tự động gửi đến học viên của bạn khi họ thực hiện các mốc quan trọng trong khóa học nhằm gia tăng tương tác và tạo sự gắn kết.
                </p>
              </div>

              {/* Textarea 1: Welcome Message */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  Tin nhắn chào mừng (Welcome message)
                </label>
                <p className="text-[11px] text-slate-500">
                  Tin nhắn này sẽ tự động được gửi tới hộp thư của học viên ngay khi họ ghi danh thành công vào khóa học.
                </p>
                <textarea
                  rows={4}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  placeholder="Nhập nội dung tin nhắn chào mừng..."
                  className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-xs text-slate-900 leading-relaxed focus:ring-2 focus:ring-[#a435f0] outline-none"
                />
              </div>

              {/* Textarea 2: Congratulations Message */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
                 Tin nhắn chúc mừng (Congratulations message)
                </label>
                <p className="text-[11px] text-slate-500">
                  Tin nhắn này sẽ tự động gửi chúc mừng học viên khi họ hoàn thành 100% tất cả các bài giảng trong khóa học.
                </p>
                <textarea
                  rows={4}
                  value={congratulationsMessage}
                  onChange={(e) => setCongratulationsMessage(e.target.value)}
                  placeholder="Nhập nội dung tin nhắn chúc mừng..."
                  className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-xs text-slate-900 leading-relaxed focus:ring-2 focus:ring-[#a435f0] outline-none"
                />
              </div>
            </div>
          )}
        </main>
        </div>
      </div>
    </div>
  );
}
