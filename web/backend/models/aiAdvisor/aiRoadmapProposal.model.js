import mongoose from 'mongoose';

const aiRoadmapProposalItemSchema = new mongoose.Schema(
  {
    order: {
      type: Number,
      default: 1,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
    courseTitle: {
      type: String,
      default: '',
    },
    fieldCategory: {
      type: String,
      default: 'Chuyên môn',
    },
    isMissing: {
      type: Boolean,
      default: false,
    },
    missingCourseProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AICourseProposal',
      default: null,
    },
    missingCourseTitle: {
      type: String,
      default: '',
    },
    missingCourseDescription: {
      type: String,
      default: '',
    },
    reason: {
      type: String,
      default: '',
    },
    level: {
      type: String,
      default: 'Sơ cấp',
    },
  },
  { _id: true }
);

const aiRoadmapProposalSchema = new mongoose.Schema(
  {
    roleSlug: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    parentGoal: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    specialization: {
      type: String,
      default: '',
      trim: true,
    },
    originalQueries: {
      type: [String],
      default: [],
    },
    missingCourses: {
      type: [String],
      default: [],
    },
    minRequiredCourses: {
      type: Number,
      default: 3,
    },
    autoCreatedByGuard: {
      type: Boolean,
      default: false,
    },
    baseRoadmapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmap',
      default: null,
    },
    goalKey: {
      type: String,
      trim: true,
      index: true,
      default: function () {
        return this.parentGoal || this.roleSlug || '';
      },
    },
    goalText: {
      type: String,
      default: '',
      trim: true,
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
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    reasoning: {
      type: String,
      default: '',
    },
    targetRole: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
      set: (v) => (v ? v.toLowerCase() : 'pending'),
    },
    demandCount: {
      type: Number,
      default: 1,
    },
    requestCount: {
      type: Number,
      default: 1,
      index: -1,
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
    requestedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    items: [aiRoadmapProposalItemSchema],
    steps: [aiRoadmapProposalItemSchema],
    approvedRoadmapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmap',
      default: null,
    },
    generatedBy: {
      type: String,
      default: 'AI Agent',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewNote: {
      type: String,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook to keep items and steps, demandCount and requestCount, studentIds and requestedBy in sync
aiRoadmapProposalSchema.pre('save', function (next) {
  if (this.steps && this.steps.length > 0 && (!this.items || this.items.length === 0)) {
    this.items = this.steps;
  } else if (this.items && this.items.length > 0 && (!this.steps || this.steps.length === 0)) {
    this.steps = this.items;
  }
  if (!this.requestCount && this.demandCount) {
    this.requestCount = this.demandCount;
  } else if (this.requestCount && !this.demandCount) {
    this.demandCount = this.requestCount;
  }
  if (!this.requestedBy?.length && this.studentIds?.length) {
    this.requestedBy = this.studentIds;
  } else if (this.requestedBy?.length && !this.studentIds?.length) {
    this.studentIds = this.requestedBy;
  }
  if (!this.goalKey && this.roleSlug) {
    this.goalKey = this.roleSlug;
  }
  next();
});

const AIRoadmapProposal = mongoose.model('AIRoadmapProposal', aiRoadmapProposalSchema);
export const RoadmapProposal = AIRoadmapProposal;
export default AIRoadmapProposal;
