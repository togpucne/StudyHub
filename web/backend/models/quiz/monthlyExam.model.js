import mongoose from 'mongoose';

const monthlyExamSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    teacherName: {
      type: String,
      required: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamEvent',
      required: false,
    },
    fieldId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Field',
      required: false,
    },
    field: {
      type: String,
      default: 'Lập trình Web',
    },
    course: {
      type: String,
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
    },
    month: {
      type: String,
      default: '2026-09',
    },
    deadline: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      default: 30,
    },
    passScore: {
      type: Number,
      default: 70,
    },
    examType: {
      type: String,
      default: 'trắc nghiệm',
    },
    note: {
      type: String,
      default: '',
    },
    matrix: {
      total: { type: Number, default: 20 },
      easy: { type: Number, default: 8 },
      medium: { type: Number, default: 8 },
      hard: { type: Number, default: 4 },
      single: { type: Number, default: 13 },
      multi: { type: Number, default: 3 },
      tf: { type: Number, default: 4 },
      essay: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ['assigned', 'drafting', 'pending', 'revise', 'approved', 'rejected', 'overdue'],
      default: 'assigned',
    },
    submittedAt: {
      type: String,
      default: null,
    },
    reviseNote: {
      type: String,
      default: '',
    },
    questions: [
      {
        n: { type: Number },
        d: { type: String, default: 'easy' },
        t: { type: String, default: 'single' },
        topic: { type: String, default: 'Tổng quan' },
        q: { type: String, required: true },
        o: [{ type: String }],
        a: [{ type: Number }],
        ex: { type: String, default: '' },
        grading_guide: { type: String, default: '' },
        max_score: { type: Number, default: 10 },
        answerText: { type: String, default: '' },
        rubric: [
          {
            title: { type: String },
            description: { type: String },
            max_score: { type: Number },
            levels: [
              {
                label: { type: String },
                score: { type: Number },
                description: { type: String },
              },
            ],
          },
        ],
      },
    ],
    flags: {
      type: Map,
      of: Boolean,
      default: {},
    },
    comments: {
      type: Map,
      of: Array,
      default: {},
    },
    history: [
      {
        t: { type: String },
        who: { type: String },
        ev: { type: String },
        tone: { type: String, default: 'gray' },
      },
    ],
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

const MonthlyExam = mongoose.model('MonthlyExam', monthlyExamSchema);
export default MonthlyExam;
