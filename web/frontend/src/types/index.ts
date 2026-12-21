export type UserRole = "student" | "teacher" | "admin";

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  department?: string;
  major?: string;
  degree?: string;
  specialties?: string[];
  fieldId?: string;
  bio?: string;
  experience?: string;
  location?: string;
  website?: string;
  phone?: string;
  level?: number;
  xp?: number;
  totalXp?: number;
  coinBalance?: number;
}

export type AttachmentType = "pdf" | "word" | "excel" | "pptx" | "video" | "image" | "zip" | "code";

export interface Attachment {
  id: string;
  name: string;
  type: AttachmentType;
  size: string;
  url?: string;
}

export type ChapterItemType = "lesson" | "flashcard" | "quiz" | "document" | "assignment";

export interface ChapterItem {
  id: string;
  title: string;
  type: ChapterItemType;
  completed?: boolean;
  locked?: boolean;
}

export interface Chapter {
  id: string;
  title: string;
  order: number;
  items: ChapterItem[];
}

export interface Comment {
  id: string;
  author: string;
  avatar?: string;
  content: string;
  timestamp: string;
  likes: number;
  replies?: Comment[];
}

export interface LessonSection {
  id: string;
  heading?: string;
  content: string;
  codeBlock?: string;
  table?: string;
}

export interface LessonPost {
  id: string;
  chapterId: string;
  title: string;
  content: string;
  sections?: LessonSection[];
  codeBlock?: string;
  attachments: Attachment[];
  author: string;
  authorAvatar?: string;
  publishedAt: string;
  bookmarked?: boolean;
  postType?: "lesson" | "announcement" | "assignment";
  tags?: string[];
  videoUrl?: string;
  lectureType?: "video" | "article" | "quiz";
  duration?: string;
  quizId?: string;
  quizTitle?: string;
}

export interface CourseMember {
  id: string;
  name: string;
  avatar?: string;
  role: "teacher" | "student";
}

export interface CourseSchedule {
  id: string;
  title: string;
  date: string;
  time: string;
  type: "live" | "flashcard" | "quiz" | "deadline";
}

export interface CourseDetail {
  id: string;
  title: string;
  description: string;
  instructor: string;
  instructorAvatar?: string;
  icon: string;
  iconColor: string;
  thumbnail: string;
  progress: number;
  totalLessons: number;
  completedLessons: number;
  category: string;
  students: number;
  duration: string;
  status: "active" | "completed" | "draft";
  isPrivate: boolean;
  inviteCode: string;
  chapters: Chapter[];
  posts: LessonPost[];
  members: CourseMember[];
  schedule: CourseSchedule[];
  midtermQuizId?: string;
  midtermQuizTitle?: string;
  finalQuizId?: string;
  finalQuizTitle?: string;
  completedQuizzes?: { quizId: string; score: number; completedAt: string }[];
  completedLectures?: string[];
  downloadedDocuments?: { docId: string; downloadedAt: string }[];
  grade?: number | null;
  gpa?: number | null;
  letterGrade?: string | null;
  sections?: UdemySection[];
  welcomeMessage?: string;
  congratulationsMessage?: string;
  certificate_id?: string | null;
  certificateId?: string | null;
  certificate_template?: string;
  certificate_color?: string;
  certificate_title?: string;
  certificate_course_name?: string;
  certificate_issue_date?: string;
  certificate_instructor?: string;
  canReceiveCertificate?: boolean;
  allQuizzesDone?: boolean;
  whatYouWillLearn?: string[];
  requirements?: string[];
  targetAudience?: string[];
  instructorTitle?: string;
  instructorBio?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  instructor: string;
  thumbnail: string;
  progress: number;
  totalLessons: number;
  completedLessons: number;
  category: string;
  rating: number;
  students: number;
  duration: string;
  status: "active" | "completed" | "draft";
  isPrivate?: boolean;
  icon?: string;
  iconColor?: string;
}

export interface Activity {
  id: string;
  type: "lesson" | "quiz" | "flashcard" | "material";
  title: string;
  course: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  timestamp: string;
  type: "info" | "success" | "warning";
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  type?: "multiple_choice" | "true_false" | "fill_blank" | "matching" | "short_answer";
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  image?: string;
  hint?: string;
  isPersonal?: boolean;
}

export interface UdemyResource {
  id: string;
  title: string;
  type: string;
  size: string;
  url?: string;
}

export interface UdemyQuizQuestion {
  id: string;
  type?: "multiple_choice" | "essay";
  question: string;
  options?: string[];
  correctAnswer?: number;
  explanation?: string;
  sampleAnswer?: string;
  rubric?: string;
  points?: number;
}

export interface UdemyRoadmapPhase {
  id: string;
  phase: string;
  title: string;
  duration: string;
  objectives: string[];
}

export interface UdemyLecture {
  id: string;
  title: string;
  duration: string;
  durationSeconds?: number;
  videoUrl: string;
  type: "video" | "article" | "quiz" | "exercise";
  articleContent?: string;
  quizId?: string;
  quizTitle?: string;
  flashcardId?: string;
  flashcardTitle?: string;
  isPreview?: boolean;
  completed?: boolean;
  resources?: UdemyResource[];
  quizQuestions?: UdemyQuizQuestion[];
}

export interface UdemySection {
  id: string;
  title: string;
  order: number;
  lectures: UdemyLecture[];
}

export interface UdemyReview {
  id: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface UdemyNote {
  id: string;
  lectureId: string;
  timestampSeconds: number;
  timestampFormatted: string;
  content: string;
  createdAt: string;
}

export interface UdemyCourse {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  category: string;
  subCategory?: string;
  level: string;
  language: string;
  duration: string;
  totalHours: string;
  price: number;
  coin?: number;
  currency?: "VND" | "USD";
  originalPrice: number;
  isFree?: boolean;
  badge?: string;
  rating: number;
  ratingCount: number;
  studentsCount: number;
  enrolledStudents?: any[];
  enrolledCount?: number;
  thumbnail: string;
  previewVideoUrl: string;
  status: "published" | "draft" | "active" | "completed";
  instructorName: string;
  instructorTitle: string;
  instructorAvatar?: string;
  instructorBio: string;
  welcomeMessage?: string;
  congratulationsMessage?: string;
  primaryTopic?: string;
  fieldIds?: string[];
  certificate_id?: string;
  certificateId?: string;
  certificate_template?: string;
  certificate_color?: string;
  certificate_title?: string;
  certificate_course_name?: string;
  certificate_issue_date?: string;
  certificate_instructor?: string;

  whatYouWillLearn: string[];
  requirements: string[];
  targetAudience: string[];
  learningRoadmap?: UdemyRoadmapPhase[];
  sections: UdemySection[];
  reviews?: UdemyReview[];
  progress?: number;
  completedLectures?: string[];
  isEnrolled?: boolean;
  lastLectureId?: string;
  midtermQuizId?: string;
  midtermQuizTitle?: string;
  finalQuizId?: string;
  finalQuizTitle?: string;
  completedQuizzes?: { quizId: string; score: number; completedAt: string }[];
  downloadedDocuments?: { docId: string; downloadedAt: string }[];
  grade?: number | null;
  gpa?: number | null;
  letterGrade?: string | null;
}

export interface UdemyCheckoutPayload {
  courseId: string;
  paymentMethod: "card" | "qr_bank" | "momo";
  couponCode?: string;
  discountAmount?: number;
  discountApplied?: number;
  billingOption: "onetime" | "monthly" | "yearly";
}
