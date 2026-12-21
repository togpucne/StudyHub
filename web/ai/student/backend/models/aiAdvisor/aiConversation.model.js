import mongoose from 'mongoose';

const aiMessageItemSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true,
    },
    content: {
      type: String,
      default: '',
    },
    toolCalls: {
      type: Array,
      default: [],
    },
    structuredData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    cards: {
      type: Array,
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const aiConversationSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Tư vấn lộ trình học',
      trim: true,
    },
    messages: [aiMessageItemSchema],
  },
  {
    timestamps: true,
  }
);

// TTL index: Automatically delete conversations that have not been updated for 7 days (604800s)
aiConversationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default mongoose.model('AIChatConversation', aiConversationSchema);
