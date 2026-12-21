import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { searchSimilarKnowledge } from '../services/rag/vectorSearchService.js';
import { executeAITool } from '../services/aiAdvisor/tools.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function runRAGTest() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/studyhub';
    console.log('🔄 Đang kết nối CSDL để kiểm thử RAG...');
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ Đã kết nối CSDL thành công.\n');

    const testQueries = [
      {
        name: 'Test 1: Thuật toán QuickSort (DSA)',
        query: 'thuật toán QuickSort phân hoạch pivot độ phức tạp thời gian',
        category: 'DSA',
      },
      {
        name: 'Test 2: React Hooks (Web)',
        query: 'sự khác nhau giữa useEffect và useLayoutEffect',
        category: 'Web',
      },
      {
        name: 'Test 3: SQL JOIN (Database)',
        query: 'các loại SQL JOIN và INNER JOIN vs LEFT JOIN',
        category: 'Database',
      },
      {
        name: 'Test 4: Bảo mật Web (Security)',
        query: 'làm sao phòng chống tấn công SQL Injection và XSS',
        category: 'Security',
      },
    ];

    console.log('===========================================================');
    console.log('🎯 KIỂM THỬ TÌM KIẾM VECTOR (VECTOR SEARCH COSINE SIMILARITY)');
    console.log('===========================================================');

    for (const t of testQueries) {
      console.log(`\n📌 [${t.name}]`);
      console.log(`   Câu hỏi: "${t.query}"`);
      const results = await searchSimilarKnowledge(t.query, {
        topK: 3,
        category: t.category,
        minScore: 0.20,
      });

      console.log(`   Số chunk tìm thấy: ${results.length}`);
      results.forEach((r, idx) => {
        console.log(`   [Top ${idx + 1}] Điểm tương đồng: ${r.score} | Tài liệu: "${r.documentTitle}" (Chunk #${r.chunkIndex})`);
        console.log(`   Trích dẫn: ${r.content.slice(0, 150).replace(/\n/g, ' ')}...`);
      });

      if (results.length === 0 || results[0].score < 0.25) {
        throw new Error(`Điểm tương đồng quá thấp hoặc không tìm thấy kết quả cho câu hỏi "${t.query}"`);
      }
    }

    console.log('\n===========================================================');
    console.log('🤖 KIỂM THỬ TOOL AI AGENT: search_knowledge_base');
    console.log('===========================================================');

    const agentToolResult = await executeAITool('search_knowledge_base', {
      query: 'thuộc tính ACID trong CSDL là gì',
      topK: 2,
    });

    console.log(`Tool Result: Success = ${agentToolResult.success}, Count = ${agentToolResult.count}`);
    console.log(`Retrieved Documents:`, agentToolResult.retrieved_chunks?.map((c) => ({
      doc: c.document,
      score: c.similarity_score,
      snippet: c.content.slice(0, 100).replace(/\n/g, ' ') + '...',
    })));

    if (!agentToolResult.success || agentToolResult.count === 0) {
      throw new Error('Tool search_knowledge_base thực thi thất bại hoặc không trả về kết quả!');
    }

    console.log('\n🎉 TẤT CẢ CÁC BÀI TEST RAG & AGENT VECTOR ĐỀU VƯỢT QUA XUẤT SẮC! (ALL PASSED)\n');
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Kiểm thử RAG thất bại:', error);
    process.exit(1);
  }
}

runRAGTest();
