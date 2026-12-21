import mongoose from 'mongoose';

const questionBankSchema = new mongoose.Schema(
  {
    subject_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: false
    },
    field_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Field',
      required: false
    },
    course_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: false
    },
    title: {
      type: String,
      required: [true, 'Question bank title is required'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    bank_type: {
      type: String,
      enum: ['multiple_choice', 'essay', 'project'],
      default: 'multiple_choice'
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

const QuestionBank = mongoose.model('QuestionBank', questionBankSchema);
export default QuestionBank;
