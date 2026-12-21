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

const questionSchema = new mongoose.Schema(
  {
    bank_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuestionBank',
      required: [true, 'Question bank is required']
    },
    question_type: {
      type: String,
      required: true,
      enum: ['multiple_choice', 'fill_blank', 'essay', 'project'],
      default: 'multiple_choice'
    },
    content: {
      type: String,
      required: [true, 'Question content is required']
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
    project_description: {
      type: String,
      default: ''
    },
    project_criteria: {
      type: [String],
      default: []
    },
    status: {
      type: Boolean,
      default: true
    },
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

const Question = mongoose.model('Question', questionSchema);
export default Question;
