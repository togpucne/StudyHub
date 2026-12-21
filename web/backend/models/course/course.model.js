import mongoose from 'mongoose';

const lectureResourceSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  type: { type: String, default: 'file' },
  size: { type: String, default: '1.2 MB' },
  url: { type: String, default: '' }
});

const quizQuestionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String, enum: ['multiple_choice', 'essay'], default: 'multiple_choice' },
  question: { type: String, required: true },
  options: [{ type: String }],
  correctAnswer: { type: Number, default: 0 },
  explanation: { type: String, default: '' },
  sampleAnswer: { type: String, default: '' },
  rubric: { type: String, default: '' },
  points: { type: Number, default: 10 }
});

const roadmapSchema = new mongoose.Schema({
  id: { type: String, required: true },
  phase: { type: String, required: true },
  title: { type: String, required: true },
  duration: { type: String, default: '2 tuần' },
  objectives: [{ type: String }]
});

const lectureSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  duration: { type: String, default: '5:30' },
  durationSeconds: { type: Number, default: 330 },
  videoUrl: { type: String, default: '' },
  type: {
    type: String,
    enum: ['video', 'article', 'quiz', 'exercise', 'assignment'],
    default: 'video'
  },
  articleContent: { type: String, default: '' },
  quizId: { type: String, default: '' },
  quizTitle: { type: String, default: '' },
  flashcardId: { type: String, default: '' },
  flashcardTitle: { type: String, default: '' },
  isPreview: { type: Boolean, default: false },
  resources: [lectureResourceSchema],
  quizQuestions: [quizQuestionSchema]
});

const sectionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  order: { type: Number, default: 1 },
  lectures: [lectureSchema]
});

const reviewSchema = new mongoose.Schema({
  id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String, required: true },
  userAvatar: { type: String, default: '' },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() }
});

const completedQuizSchema = new mongoose.Schema({
  quizId: { type: String, required: true },
  score: { type: Number, default: 0 },
  completedAt: { type: Date, default: Date.now }
});

const downloadedDocSchema = new mongoose.Schema({
  docId: { type: String, required: true },
  downloadedAt: { type: Date, default: Date.now }
});

const enrolledStudentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  enrolledAt: { type: Date, default: Date.now },
  progress: { type: Number, default: 0 },
  completedLectures: [{ type: String }],
  lastLectureId: { type: String, default: '' },
  completedQuizzes: [completedQuizSchema],
  downloadedDocuments: [downloadedDocSchema],
  grade: { type: Number, default: null },
  gpa: { type: Number, default: null },
  letterGrade: { type: String, default: null },
  isGradeLocked: { type: Boolean, default: false }
});

const noteSchema = new mongoose.Schema({
  id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lectureId: { type: String, required: true },
  timestampSeconds: { type: Number, default: 0 },
  timestampFormatted: { type: String, default: '00:00' },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Tên khóa học là bắt buộc'],
      trim: true
    },
    subtitle: {
      type: String,
      default: ''
    },
    code: {
      type: String,
      required: [true, 'Mã khóa học là bắt buộc'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    category: {
      type: String,
      default: 'Chung'
    },
    subCategory: {
      type: String,
      default: ''
    },
    level: {
      type: String,
      enum: ['Tất cả cấp độ', 'Sơ cấp', 'Trung cấp', 'Nâng cao'],
      default: 'Tất cả cấp độ'
    },
    language: {
      type: String,
      default: 'Tiếng Việt'
    },
    duration: {
      type: String,
      default: '8 tuần'
    },
    totalHours: {
      type: String,
      default: '2.5 giờ'
    },
    // Pricing
    price: {
      type: Number,
      default: 399000
    },
    originalPrice: {
      type: Number,
      default: 1699000
    },
    coin: {
      type: Number,
      default: 50,
      min: 0
    },
    isFree: {
      type: Boolean,
      default: false
    },
    badge: {
      type: String,
      enum: ['', 'Bán chạy nhất', 'Cao cấp', 'Mới', 'Hot'],
      default: ''
    },
    rating: {
      type: Number,
      default: 0
    },
    ratingCount: {
      type: Number,
      default: 0
    },
    studentsCount: {
      type: Number,
      default: 0
    },
    thumbnail: {
      type: String,
      default: ''
    },
    previewVideoUrl: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'draft', 'published'],
      default: 'published'
    },
    isPrivate: {
      type: Boolean,
      default: false
    },
    inviteCode: {
      type: String,
      default: ''
    },
    icon: {
      type: String,
      default: 'KH'
    },
    iconColor: {
      type: String,
      default: '#0056D2'
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    certificate_id: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    certificateId: {
      type: String,
      default: ''
    },
    certificate_template: {
      type: String,
      default: ''
    },
    certificate_color: {
      type: String,
      default: ''
    },
    certificate_title: {
      type: String,
      default: ''
    },
    certificate_course_name: {
      type: String,
      default: ''
    },
    certificate_issue_date: {
      type: String,
      default: ''
    },
    certificate_instructor: {
      type: String,
      default: ''
    },

    instructorName: {
      type: String,
      default: 'StudyHub Academy'
    },
    instructorTitle: {
      type: String,
      default: 'Chuyên gia đào tạo'
    },
    instructorAvatar: {
      type: String,
      default: ''
    },
    instructorBio: {
      type: String,
      default: ''
    },
    // Udemy Course Messages & Topics
    welcomeMessage: {
      type: String,
      default: ''
    },
    congratulationsMessage: {
      type: String,
      default: ''
    },
    primaryTopic: {
      type: String,
      default: ''
    },
    // Udemy Learning Objectives & Details
    whatYouWillLearn: [{ type: String }],
    requirements: [{ type: String }],
    targetAudience: [{ type: String }],
    learningRoadmap: [roadmapSchema],
    // Udemy Curriculum Sections & Lectures
    sections: [sectionSchema],
    // Fields / Lĩnh vực (many-to-many: a course can belong to multiple fields)
    fieldIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Field' }],
    // Reviews & Students
    reviews: [reviewSchema],
    enrolledStudents: [enrolledStudentSchema],
    notes: [noteSchema],
    // Final Quiz only (no midterm - CK 80% + Regular Quiz 20%)
    finalQuizId: { type: String, default: '' },
    finalQuizTitle: { type: String, default: '' }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

// Performance indexes for AI Advisor & Student lookup
courseSchema.index({ status: 1, category: 1, level: 1 });
courseSchema.index({ title: 'text', description: 'text' });
courseSchema.index({ 'enrolledStudents.userId': 1 });

const Course = mongoose.model('Course', courseSchema);
export default Course;

