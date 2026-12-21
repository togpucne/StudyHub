import mongoose from 'mongoose';

const instructorReviewSchema = new mongoose.Schema(
  {
    instructorId: {
      type: String,
      required: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    },
    userName: {
      type: String,
      required: true
    },
    userAvatar: {
      type: String,
      default: null
    },
    courseTitle: {
      type: String,
      default: ''
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      required: true,
      trim: true
    },
    images: [
      {
        type: String
      }
    ],
    helpfulCount: {
      type: Number,
      default: 0
    },
    date: {
      type: String,
      default: () => new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const InstructorReview = mongoose.model('InstructorReview', instructorReviewSchema);
export default InstructorReview;
