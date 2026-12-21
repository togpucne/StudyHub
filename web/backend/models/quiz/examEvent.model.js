import mongoose from 'mongoose';

const eventFieldSchema = new mongoose.Schema({
  field: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Field',
    required: false,
  },
  fieldName: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['unassigned', 'drafting', 'pending', 'approved', 'revise'],
    default: 'drafting',
  },
  deadline: {
    type: String,
    default: '',
  },
});

const examEventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      default: 'Đề thi Tháng 9/2026',
    },
    type: {
      type: String,
      enum: ['Tháng', 'Quý', 'Năm', 'Đặc biệt'],
      default: 'Tháng',
    },
    period: {
      type: String,
      required: true,
      default: 'Tháng 9/2026',
    },
    month: {
      type: String,
      default: '2026-09',
    },
    fields: [eventFieldSchema],
    duration: {
      type: Number,
      default: 60,
    },
    teacherDeadline: {
      type: String,
      required: true,
      default: '2026-09-25 23:59',
    },
    studentStart: {
      type: String,
      required: true,
      default: '2026-09-28 08:00',
    },
    studentEnd: {
      type: String,
      required: true,
      default: '2026-09-30 23:59',
    },
    note: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'upcoming', 'ongoing', 'completed', 'cancelled', 'draft'],
      default: 'upcoming',
    },
    rewardCoinTop1: {
      type: Number,
      default: 0,
    },
    rewardsDistributed: {
      type: Boolean,
      default: false,
    },
    rewardsDistributedAt: {
      type: Date,
      default: null,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

examEventSchema.index({ deleted_at: 1 });

const ExamEvent = mongoose.model('ExamEvent', examEventSchema);
export default ExamEvent;
