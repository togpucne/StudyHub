import mongoose from 'mongoose';

const aiDocumentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    mime: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    hash: {
      type: String,
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const aiMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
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
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Hội thoại mới',
      trim: true,
    },
    documents: [aiDocumentSchema],
    messages: [aiMessageSchema],
  },
  {
    timestamps: true,
  }
);

// Indexing teacher and updatedAt for fast lookup of latest conversation
aiConversationSchema.index({ teacher: 1, updatedAt: -1 });
// Automatically purge conversations inactive for more than 7 days
aiConversationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

const AiConversation = mongoose.model('AiConversation', aiConversationSchema);

export default AiConversation;
