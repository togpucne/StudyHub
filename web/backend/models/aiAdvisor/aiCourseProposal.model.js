import mongoose from 'mongoose';

const aiCourseProposalSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedTitle: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    canonicalTopic: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      default: '',
    },
    outline: {
      type: [String],
      default: [],
    },
    reason: {
      type: String,
      default: 'Thiếu trong lộ trình học nghề nghiệp do học viên yêu cầu',
    },
    category: {
      type: String,
      default: 'Lập trình Web',
    },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced', 'All Levels'],
      default: 'Beginner',
    },
    targetAudience: {
      type: String,
      default: 'Sinh viên và người mới bắt đầu',
    },
    learningObjectives: {
      type: [String],
      default: [],
    },
    suggestedModules: [
      {
        order: Number,
        title: String,
        lessons: [String],
      },
    ],
    prerequisites: {
      type: [String],
      default: [],
    },
    estimatedDuration: {
      type: String,
      default: '10-20 giờ',
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    demandCount: {
      type: Number,
      default: 1,
    },
    distinctStudentCount: {
      type: Number,
      default: 1,
    },
    studentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    sourceRoadmapProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIRoadmapProposal',
      default: null,
    },
    assignedTeacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdCourseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('AICourseProposal', aiCourseProposalSchema);
