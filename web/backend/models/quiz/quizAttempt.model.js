import mongoose from 'mongoose';

const quizAttemptSchema = new mongoose.Schema(
  {
    quiz_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true
    },
    student_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    course_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null
    },
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    flagged_questions: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    time_left: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted'],
      default: 'in_progress'
    },
    score: {
      type: Number,
      default: 0
    },
    correct_count: {
      type: Number,
      default: 0
    },
    total_questions: {
      type: Number,
      default: 0
    },
    duration_taken: {
      type: Number,
      default: 0
    },
    submitted_at: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'quizattempts'
  }
);

// Indexes for fast lookup
quizAttemptSchema.index({ student_id: 1, quiz_id: 1, status: 1 });
quizAttemptSchema.index({ student_id: 1, course_id: 1 });

const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);
export default QuizAttempt;
