import mongoose from 'mongoose';

const analyticsReportSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    query: {
      type: String,
      required: true,
      trim: true,
    },
    level: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 3,
    },
    state: {
      type: String,
      enum: [
        'idle',
        'classifying',
        'researching',
        'analyzing',
        'validating',
        'executing',
        'visualizing',
        'generating_insights',
        'completed',
        'completed_with_warnings',
        'failed',
      ],
      default: 'idle',
    },
    status: {
      type: String,
      enum: ['completed', 'completed_with_warnings', 'failed'],
      required: true,
    },
    analysisPlan: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    pipeline: {
      type: Array,
      default: [],
    },
    queryData: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },
    verifiedMetrics: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    crossCheckResult: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    dashboardConfig: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    insights: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    directAnswer: {
      type: String,
      default: null,
    },
    warnings: {
      type: [String],
      default: [],
    },
    error: {
      type: String,
      default: null,
    },
    executionTimeMs: {
      type: Number,
      default: 0,
    },
    llmCallsCount: {
      type: Number,
      default: 0,
    },
    tokenUsage: {
      promptTokens: { type: Number, default: 0 },
      completionTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
      estimatedCostVND: { type: Number, default: 0 },
    },
    agentExecutionLogs: [
      {
        agent: { type: String, required: true },
        status: { type: String, enum: ['success', 'warning', 'failed', 'skipped'], default: 'success' },
        startTime: { type: Date },
        endTime: { type: Date },
        durationMs: { type: Number, default: 0 },
        error: { type: String, default: null },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient user-level report pagination
analyticsReportSchema.index({ adminId: 1, createdAt: -1 });

export const AnalyticsReport = mongoose.model('AnalyticsReport', analyticsReportSchema);
export default AnalyticsReport;

