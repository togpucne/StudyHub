import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    teacher_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: [true, 'Tiêu đề chứng nhận là bắt buộc'],
      trim: true
    },
    template_id: {
      type: String,
      default: 'tpl-01'
    },
    color_id: {
      type: String,
      default: 'navy'
    },
    student_name: {
      type: String,
      default: 'Nguyễn Văn B'
    },
    course_name: {
      type: String,
      default: 'ReactJS cơ bản'
    },
    issue_date: {
      type: String,
      default: '20/08/2025'
    },
    instructor_name: {
      type: String,
      default: 'Nguyễn Văn A'
    },
    course_ids: [
      {
        type: String
      }
    ],
    status: {
      type: String,
      enum: ['active', 'draft', 'inactive'],
      default: 'active'
    },
    type: {
      type: String,
      enum: ['course', 'roadmap'],
      default: 'course'
    },
    advanced_settings: {
      type: Object,
      default: {}
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

// Search index
certificateSchema.index({ title: 'text', course_name: 'text' });

const Certificate = mongoose.model('Certificate', certificateSchema);
export default Certificate;
