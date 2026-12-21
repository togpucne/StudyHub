import mongoose from 'mongoose';

const studentTransactionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    studentName: {
      type: String,
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
    },
    courseTitle: {
      type: String,
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    teacherName: {
      type: String,
      default: 'Nguyễn Giáo Viên',
    },
    originalPrice: {
      type: Number,
      required: true,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    receivedAmount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['paid', 'pending', 'failed'],
      default: 'paid',
    },
    promoCode: {
      type: String,
      default: null,
    },
    paymentMethod: {
      type: String,
      default: 'VietQR MBBank',
    },
  },
  {
    timestamps: true,
  }
);

const StudentTransaction =
  mongoose.models.StudentTransaction ||
  mongoose.model('StudentTransaction', studentTransactionSchema);

export default StudentTransaction;
