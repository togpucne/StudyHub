import mongoose from 'mongoose';

const teacherWithdrawalSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    teacherName: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'rejected'],
      default: 'pending',
    },
    bankInfo: {
      bankName: String,
      accountNumber: String,
      accountName: String,
    },
    isAutoPayout: {
      type: Boolean,
      default: false,
    },
    autoReason: {
      type: String,
      default: '',
    },
    requestDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const TeacherWithdrawal =
  mongoose.models.TeacherWithdrawal ||
  mongoose.model('TeacherWithdrawal', teacherWithdrawalSchema);

export default TeacherWithdrawal;
