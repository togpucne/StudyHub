import mongoose from 'mongoose';

const flashcardSetSchema = new mongoose.Schema(
  {
    owner_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    course_id: {
      type: String, // Can be ObjectId if Course is created later, or null
      default: null
    },
    course_ids: [{
      type: String
    }],
    title: {
      type: String,
      required: [true, 'Tiêu đề bộ thẻ là bắt buộc'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    visibility: {
      type: String,
      enum: ['public', 'private', 'course'],
      default: 'public'
    },
    source: {
      type: String,
      enum: ['manual', 'import', 'ai'],
      default: 'manual'
    },
    total_cards: {
      type: Number,
      default: 0
    },
    total_views: {
      type: Number,
      default: 0
    },
    total_learns: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

// Index for search
flashcardSetSchema.index({ title: 'text', description: 'text' });

const FlashcardSet = mongoose.model('FlashcardSet', flashcardSetSchema);
export default FlashcardSet;
