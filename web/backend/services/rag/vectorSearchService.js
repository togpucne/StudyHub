/**
 * Vector Search Service using Cosine Similarity on Knowledge Chunks
 * Thực hiện tìm kiếm Vector tương đồng trên cơ sở dữ liệu MongoDB
 */

import KnowledgeChunk from '../../models/ai/knowledgeChunk.model.js';
import { embedText } from './embeddingService.js';

/**
 * Tính độ tương đồng Cosine Similarity giữa 2 vector số thực A và B
 * Formula: dot_product(A, B) / (norm(A) * norm(B))
 */
export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dotProduct += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;

  return dotProduct / denominator;
}

/**
 * Tìm kiếm các đoạn tri thức (Chunks) có vector gần nhất với câu hỏi
 * @param {string} query - Câu hỏi hoặc từ khóa của người dùng
 * @param {object} options - { topK, category, minScore }
 */
export async function searchSimilarKnowledge(query, options = {}) {
  const { topK = 3, category = null, minScore = 0.40 } = options;

  if (!query || typeof query !== 'string' || !query.trim()) {
    return [];
  }

  // 1. Chuyển đổi câu hỏi thành Vector Embedding 768 chiều
  const queryVector = await embedText(query.trim());

  // 2. Lấy danh sách các chunks ứng viên từ MongoDB
  const filter = {};
  if (category && category !== 'Tất cả' && category !== 'all') {
    filter.category = new RegExp(category, 'i');
  }

  const candidateChunks = await KnowledgeChunk.find(filter)
    .select('_id documentTitle category chunkIndex content embedding source metadata')
    .lean();

  if (!candidateChunks || candidateChunks.length === 0) {
    return [];
  }

  // 3. Tính toán Cosine Similarity cho từng chunk đối chiếu với queryVector
  const scoredChunks = candidateChunks
    .map((chunk) => {
      const score = cosineSimilarity(queryVector, chunk.embedding);
      return {
        id: chunk._id.toString(),
        documentTitle: chunk.documentTitle,
        category: chunk.category,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        source: chunk.source,
        score: parseFloat(score.toFixed(4)),
      };
    })
    .filter((chunk) => chunk.score >= minScore) // Chỉ giữ các đoạn đạt ngưỡng tương quan
    .sort((a, b) => b.score - a.score); // Sắp xếp giảm dần theo độ tương đồng

  // 4. Trả về Top-K kết quả xuất sắc nhất
  return scoredChunks.slice(0, topK);
}

