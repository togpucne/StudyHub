import mongoose from 'mongoose';

const flashcardCardSchema = new mongoose.Schema(
  {
    set_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FlashcardSet',
      required: true,
      index: true
    },
    front: {
      type: String,
      required: [true, 'Mặt trước của thẻ là bắt buộc'],
      trim: true
    },
    back: {
      type: String,
      required: [true, 'Mặt sau của thẻ là bắt buộc'],
      trim: true
    },
    image: {
      type: String,
      default: null
    },
    order_no: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const FlashcardCard = mongoose.model('FlashcardCard', flashcardCardSchema);
export default FlashcardCard;
