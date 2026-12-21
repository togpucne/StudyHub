import mongoose from 'mongoose';

const aiCareerIntentSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rawText: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedRole: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    matchedRoadmapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmap',
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

// Compound index to easily aggregate intents in 30 days
aiCareerIntentSchema.index({ normalizedRole: 1, createdAt: -1 });
aiCareerIntentSchema.index({ studentId: 1, normalizedRole: 1 });

export default mongoose.model('AICareerIntent', aiCareerIntentSchema);
