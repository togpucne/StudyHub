import mongoose from 'mongoose';

const knowledgeChunkSchema = new mongoose.Schema(
  {
    documentTitle: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      default: 'Chung',
      trim: true,
      index: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    tokenCount: {
      type: Number,
      default: 0,
    },
    // Mảng Vector Float (768 chiều từ Google text-embedding-004)
    embedding: {
      type: [Number],
      required: true,
    },
    source: {
      type: String,
      default: 'Giáo trình StudyHub',
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Tạo Index tổng hợp để truy vấn danh mục và văn bản nhanh
knowledgeChunkSchema.index({ category: 1, documentTitle: 1 });

const KnowledgeChunk = mongoose.model('KnowledgeChunk', knowledgeChunkSchema);
export default KnowledgeChunk;

