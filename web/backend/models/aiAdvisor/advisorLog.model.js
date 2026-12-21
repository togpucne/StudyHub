import mongoose from 'mongoose';

const AdvisorLogSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userMessage: {
      type: String,
      required: true,
    },
    responseType: {
      type: String,
      enum: [
        'chitchat',
        'clarify',
        'advice',
        'single_course',
        'roadmap_existing',
        'roadmap_generated',
        'roadmap_adapted',
        'out_of_scope',
      ],
      required: true,
      index: true,
    },
    parseError: {
      type: String,
      default: '',
    },
    hasRawJsonBlocked: {
      type: Boolean,
      default: false,
    },
    courses: [
      {
        courseId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Course',
          required: true,
        },
        order: {
          type: Number,
          required: true,
        },
        reason: {
          type: String,
          default: '',
        },
      },
    ],
    toolsCalled: [
      {
        name: { type: String, required: true },
        args: { type: mongoose.Schema.Types.Mixed },
        durationMs: { type: Number, default: 0 },
      },
    ],
    stepTimers: {
      llmCallsMs: { type: Number, default: 0 },
      toolsMs: { type: Number, default: 0 },
      totalMs: { type: Number, default: 0 },
    },
    model: {
      type: String,
      default: '',
    },
    promptStrategy: {
      type: String,
      enum: ['zero-shot', 'few-shot', 'decomposition'],
      default: 'few-shot',
      index: true,
    },
    systemPromptVersion: {
      type: String,
      default: 'v2.0-structured',
    },
    parentGoal: {
      type: String,
      default: '',
      index: true,
    },
    specialization: {
      type: String,
      default: '',
    },
    proposalCreated: {
      type: Boolean,
      default: false,
    },
    proposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIRoadmapProposal',
      default: null,
    },
    autoCreatedByGuard: {
      type: Boolean,
      default: false,
    },
    hasRoadmapMismatch: {
      type: Boolean,
      default: false,
    },
    hasWordingMismatch: {
      type: Boolean,
      default: false,
    },
    hasCourseMismatch: {
      type: Boolean,
      default: false,
    },
    rawAssistantResponse: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'advisor_logs',
  }
);

// Compound index for analytics & research
AdvisorLogSchema.index({ timestamp: -1, responseType: 1 });
AdvisorLogSchema.index({ promptStrategy: 1, responseType: 1 });

const AdvisorLog = mongoose.models.AdvisorLog || mongoose.model('AdvisorLog', AdvisorLogSchema);

export default AdvisorLog;
