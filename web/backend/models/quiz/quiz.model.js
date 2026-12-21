import mongoose from 'mongoose';

// Rubric criterion level schema
const rubricLevelSchema = new mongoose.Schema({
  label: { type: String, default: '' },
  score: { type: Number, default: 0 },
  description: { type: String, default: '' }
}, { _id: false });

// Rubric criterion
const rubricCriterionSchema = new mongoose.Schema({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  max_score: { type: Number, default: 1 },
  levels: { type: [rubricLevelSchema], default: [] }
}, { _id: false });

const quizQuestionSchema = new mongoose.Schema({
  question_type: {
    type: String,
    required: true,
    enum: ['multiple_choice', 'fill_blank', 'essay', 'project'],
    default: 'multiple_choice'
  },
  content: {
    type: String,
    required: [true, 'Nội dung câu hỏi là bắt buộc']
  },
  options: {
    type: [String],
    default: []
  },
  correct_answer: {
    type: String,
    default: ''
  },
  explanation: {
    type: String,
    default: ''
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium'
  },
  // Essay fields
  max_score: {
    type: Number,
    default: null
  },
  grading_guide: {
    type: String,
    default: ''
  },
  rubric: {
    type: [rubricCriterionSchema],
    default: []
  },
  // Project fields
  project_description: {
    type: String,
    default: ''
  },
  project_criteria: {
    type: [String],
    default: []
  },
  language: {
    type: String,
    default: 'JavaScript (Node.js)'
  },
  requirements: {
    type: [String],
    default: []
  },
  test_cases: {
    type: [{
      input: { type: String, default: '' },
      expected: { type: String, default: '' },
      score: { type: Number, default: 0 }
    }],
    default: []
  },
  criteria_breakdown: {
    functional: { type: Number, default: 40 },
    test_cases: { type: Number, default: 30 },
    edge_cases: { type: Number, default: 10 },
    code_quality: { type: Number, default: 10 },
    requirements_met: { type: Number, default: 10 }
  },
  auto_run_tests: {
    type: Boolean,
    default: true
  },
  ai_grading: {
    type: Boolean,
    default: true
  },
  ai_feedback: {
    type: Boolean,
    default: true
  },
  submission_methods: {
    type: [String],
    default: ['code_editor']
  }
});

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Tên bài thi là bắt buộc'],
      trim: true
    },
    project_code: {
      type: String,
      default: ''
    },
    description: {
      type: String,
      default: ''
    },
    quiz_type: {
      type: String,
      enum: ['multiple_choice', 'essay', 'project'],
      default: 'multiple_choice'
    },
    course_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null
    },
    duration: {
      type: Number,
      required: [true, 'Thời gian làm bài là bắt buộc'],
      default: 15
    },
    duration_unit: {
      type: String,
      default: 'Giờ'
    },
    max_score: {
      type: Number,
      default: 100
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'Dễ', 'Trung bình', 'Khó'],
      default: 'medium'
    },
    language: {
      type: String,
      default: 'JavaScript (Node.js)'
    },
    question_count: {
      type: Number,
      required: [true, 'Số câu thi là bắt buộc'],
      min: [1, 'Số câu thi phải lớn hơn 0'],
      default: 1
    },
    shuffle_questions: {
      type: Boolean,
      default: false
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open'
    },
    start_date: {
      type: Date,
      default: null
    },
    end_date: {
      type: Date,
      default: null
    },
    questions: [quizQuestionSchema],
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const Quiz = mongoose.model('Quiz', quizSchema);
export default Quiz;
