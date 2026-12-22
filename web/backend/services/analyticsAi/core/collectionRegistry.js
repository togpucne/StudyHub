/**
 * Centralized Collection Registry for StudyHub Admin AI Analytics.
 * Single source of truth for all 40 read-only reporting collections.
 * Intentionally excludes `googledrivesettings` (stores OAuth refreshToken/accessToken).
 */

import StudentTransaction from '../../../models/wallet/studentTransaction.model.js';
import User from '../../../models/user/user.model.js';
import Course from '../../../models/course/course.model.js';
import Field from '../../../models/course/field.model.js';
import Subject from '../../../models/course/subject.model.js';
import QuizAttempt from '../../../models/quiz/quizAttempt.model.js';
import Quiz from '../../../models/quiz/quiz.model.js';
import Roadmap from '../../../models/roadmap/roadmap.model.js';
import IssuedCertificate from '../../../models/certificate/issuedCertificate.model.js';
import Coupon from '../../../models/coupon/coupon.model.js';
import Voucher from '../../../models/coupon/voucher.model.js';
import TeacherWithdrawal from '../../../models/wallet/teacherWithdrawal.model.js';
import ExamEvent from '../../../models/quiz/examEvent.model.js';
import AdminWallet from '../../../models/wallet/adminWallet.model.js';
import Order from '../../../models/payment/order.model.js';
import SepayPayment from '../../../models/payment/sepayPayment.model.js';
import Certificate from '../../../models/certificate/certificate.model.js';
import MonthlyExam from '../../../models/quiz/monthlyExam.model.js';
import QuestionBank from '../../../models/questionBank/questionBank.model.js';
import Question from '../../../models/questionBank/question.model.js';
import InstructorReview from '../../../models/user/instructorReview.model.js';
import FlashcardSet from '../../../models/flashcard/flashcardSet.model.js';
import FlashcardCard from '../../../models/flashcard/flashcardCard.model.js';
import AICourseProposal from '../../../models/aiAdvisor/aiCourseProposal.model.js';
import AIRoadmapProposal from '../../../models/aiAdvisor/aiRoadmapProposal.model.js';
import AICareerIntent from '../../../models/aiAdvisor/aiCareerIntent.model.js';
import CareerGoal from '../../../models/aiAdvisor/careerGoal.model.js';
import AdvisorLog from '../../../models/aiAdvisor/advisorLog.model.js';
import AIChatConversation from '../../../models/aiAdvisor/aiConversation.model.js';
import AiConversation from '../../../models/ai/aiConversation.model.js';
import KnowledgeChunk from '../../../models/ai/knowledgeChunk.model.js';
import Conversation from '../../../models/chat/conversation.model.js';
import Message from '../../../models/chat/message.model.js';
import Notification from '../../../models/notification/index.model.js';
import DriveFile from '../../../models/googleDrive/driveFile.model.js';
import Resource from '../../../models/permission/resource.model.js';
import RolePermission from '../../../models/permission/rolePermission.model.js';
import UserPermissionOverride from '../../../models/permission/userPermissionOverride.model.js';
import PermissionAuditLog from '../../../models/permission/permissionAuditLog.model.js';
import AnalyticsReport from '../../../models/analyticsAi/analyticsReport.model.js';

export const MODEL_MAP = {
  student_transactions: StudentTransaction,
  users: User,
  courses: Course,
  fields: Field,
  subjects: Subject,
  quiz_attempts: QuizAttempt,
  quizzes: Quiz,
  roadmaps: Roadmap,
  issued_certificates: IssuedCertificate,
  coupons: Coupon,
  vouchers: Voucher,
  teacher_withdrawals: TeacherWithdrawal,
  exam_events: ExamEvent,
  adminwallets: AdminWallet,
  orders: Order,
  sepaypayments: SepayPayment,
  certificates: Certificate,
  monthlyexams: MonthlyExam,
  questionbanks: QuestionBank,
  questions: Question,
  instructorreviews: InstructorReview,
  flashcardsets: FlashcardSet,
  flashcardcards: FlashcardCard,
  aicourseproposals: AICourseProposal,
  airoadmapproposals: AIRoadmapProposal,
  aicareerintents: AICareerIntent,
  career_goals: CareerGoal,
  advisor_logs: AdvisorLog,
  aichatconversations: AIChatConversation,
  aiconversations: AiConversation,
  knowledgechunks: KnowledgeChunk,
  conversations: Conversation,
  messages: Message,
  notifications: Notification,
  drivefiles: DriveFile,
  resources: Resource,
  rolepermissions: RolePermission,
  userpermissionoverrides: UserPermissionOverride,
  permissionauditlogs: PermissionAuditLog,
  analyticsreports: AnalyticsReport,
};

export const COLLECTION_ALIASES = {
  // Real MongoDB collection names -> canonical keys
  studenttransactions: 'student_transactions',
  quizattempts: 'quiz_attempts',
  issuedcertificates: 'issued_certificates',
  teacherwithdrawals: 'teacher_withdrawals',
  examevents: 'exam_events',
  careergoals: 'career_goals',
  advisorlogs: 'advisor_logs',
  // snake_case aliases -> canonical keys
  admin_wallets: 'adminwallets',
  sepay_payments: 'sepaypayments',
  monthly_exams: 'monthlyexams',
  question_banks: 'questionbanks',
  instructor_reviews: 'instructorreviews',
  flashcard_sets: 'flashcardsets',
  flashcard_cards: 'flashcardcards',
  ai_course_proposals: 'aicourseproposals',
  ai_roadmap_proposals: 'airoadmapproposals',
  ai_career_intents: 'aicareerintents',
  ai_chat_conversations: 'aichatconversations',
  ai_conversations: 'aiconversations',
  knowledge_chunks: 'knowledgechunks',
  drive_files: 'drivefiles',
  role_permissions: 'rolepermissions',
  user_permission_overrides: 'userpermissionoverrides',
  permission_audit_logs: 'permissionauditlogs',
  analytics_reports: 'analyticsreports',
};

export const COLLECTION_DISPLAY_NAMES = {
  student_transactions: 'Lịch sử giao dịch đã thanh toán',
  users: 'Danh sách người dùng',
  courses: 'Danh sách khóa học',
  fields: 'Danh mục lĩnh vực',
  subjects: 'Danh mục môn học',
  quiz_attempts: 'Kết quả làm bài kiểm tra',
  quizzes: 'Danh sách bài kiểm tra',
  roadmaps: 'Lộ trình học tập',
  issued_certificates: 'Danh sách chứng chỉ đã cấp',
  coupons: 'Mã giảm giá',
  vouchers: 'Voucher đổi điểm',
  teacher_withdrawals: 'Yêu cầu rút tiền giảng viên',
  exam_events: 'Sự kiện kỳ thi',
  adminwallets: 'Ví tổng nền tảng',
  orders: 'Đơn hàng thanh toán',
  sepaypayments: 'Giao dịch thanh toán SePay',
  certificates: 'Mẫu chứng chỉ',
  monthlyexams: 'Đề thi định kỳ theo tháng',
  questionbanks: 'Ngân hàng câu hỏi',
  questions: 'Danh sách câu hỏi',
  instructorreviews: 'Đánh giá giảng viên',
  flashcardsets: 'Bộ thẻ ghi nhớ Flashcard',
  flashcardcards: 'Thẻ ghi nhớ Flashcard',
  aicourseproposals: 'Đề xuất khóa học mới từ AI',
  airoadmapproposals: 'Đề xuất lộ trình mới từ AI',
  aicareerintents: 'Nhu cầu nghề nghiệp học viên',
  career_goals: 'Danh mục mục tiêu nghề nghiệp',
  advisor_logs: 'Nhật ký tư vấn AI',
  aichatconversations: 'Hội thoại AI học viên',
  aiconversations: 'Hội thoại AI giảng viên',
  knowledgechunks: 'Kho tri thức AI',
  conversations: 'Cuộc trò chuyện học viên - giảng viên',
  messages: 'Tin nhắn trao đổi',
  notifications: 'Thông báo hệ thống',
  drivefiles: 'Tệp tài liệu Google Drive',
  resources: 'Danh mục tài nguyên phân quyền',
  rolepermissions: 'Phân quyền theo vai trò',
  userpermissionoverrides: 'Phân quyền riêng theo tài khoản',
  permissionauditlogs: 'Nhật ký thay đổi phân quyền',
  analyticsreports: 'Lịch sử báo cáo AI quản trị',
};

/**
 * Resolve a raw collection name or alias (snake_case or real MongoDB name)
 * to its canonical key in MODEL_MAP. Returns null if unknown or forbidden.
 */
export function resolveCollectionName(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(MODEL_MAP, key)) return key;
  if (Object.prototype.hasOwnProperty.call(COLLECTION_ALIASES, key)) {
    return COLLECTION_ALIASES[key];
  }
  return null;
}

/**
 * Return the real MongoDB collection name for use in $lookup.from.
 */
export function getRealMongoCollectionName(raw) {
  const canonical = resolveCollectionName(raw);
  if (!canonical) return null;
  const model = MODEL_MAP[canonical];
  return model?.collection?.collectionName || canonical;
}

/**
 * Detect the creation timestamp field used by a collection's Mongoose schema.
 * Returns 'createdAt', 'created_at', or null if neither exists.
 */
export function getTimestampField(collectionName) {
  const canonical = resolveCollectionName(collectionName);
  if (!canonical) return null;
  const paths = MODEL_MAP[canonical]?.schema?.paths || {};
  if (Object.prototype.hasOwnProperty.call(paths, 'createdAt')) return 'createdAt';
  if (Object.prototype.hasOwnProperty.call(paths, 'created_at')) return 'created_at';
  return null;
}

export const ALL_CANONICAL_COLLECTIONS = Object.keys(MODEL_MAP);

export default {
  MODEL_MAP,
  COLLECTION_ALIASES,
  COLLECTION_DISPLAY_NAMES,
  ALL_CANONICAL_COLLECTIONS,
  resolveCollectionName,
  getRealMongoCollectionName,
  getTimestampField,
};

