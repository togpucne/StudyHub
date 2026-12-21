import adminAiClient from '../core/adminAiClient.js';
import { DATA_ANALYST_SYSTEM_PROMPT } from '../prompts/dataAnalyst.prompt.js';
import { validateAndSanitizePipeline, QueryGuardError, ALLOWED_COLLECTIONS } from '../core/queryGuard.service.js';

// Import Mongoose Models for Read-Only Execution
import StudentTransaction from '../../../models/wallet/studentTransaction.model.js';
import User from '../../../models/user/user.model.js';
import { Course, Field, Subject } from '../../../models/course/index.model.js';
import { Quiz, QuizAttempt } from '../../../models/quiz/index.model.js';
import ExamEvent from '../../../models/quiz/examEvent.model.js';
import Roadmap from '../../../models/roadmap/roadmap.model.js';
import IssuedCertificate from '../../../models/certificate/issuedCertificate.model.js';
import Coupon from '../../../models/coupon/coupon.model.js';
import Voucher from '../../../models/coupon/voucher.model.js';
import TeacherWithdrawal from '../../../models/wallet/teacherWithdrawal.model.js';

const MODEL_MAP = {
  student_transactions: StudentTransaction,
  users: User,
  courses: Course,
  fields: Field,
  subjects: Subject,
  quiz_attempts: QuizAttempt,
  quizzes: Quiz,
  roadmaps: Roadmap,
  issued_certificates: IssuedCertificate,
  coupons: Coupon,
  vouchers: Voucher,
  teacher_withdrawals: TeacherWithdrawal,
  exam_events: ExamEvent,
};

/**
 * Mask sensitive strings (tokens, API keys) for safe debugging
 */
function maskSensitiveContent(str, maxLen = 300) {
  if (!str || typeof str !== 'string') return '';
  const masked = str
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1***MASKED_TOKEN***')
    .replace(/(sk-[A-Za-z0-9_-]{8})[A-Za-z0-9_-]+/gi, '$1***MASKED_KEY***')
    .replace(/(password["':\s]+)[^,}\s]+/gi, '$1"***MASKED***"');
  return masked.length > maxLen ? masked.slice(0, maxLen) + '... [TRUNCATED]' : masked;
}

/**
 * Safely parse MongoDB Aggregation Pipeline and Collection from LLM response.
 * Handles:
 * 1. Pure JSON array: [ { "$match": ... } ]
 * 2. Object with pipeline: { collection: "...", pipeline: [ ... ] }
 * 3. Object with alternatives: { aggregation: [ ... ] }, { stages: [ ... ] }, { query: [ ... ] }
 * 4. Markdown code fences: ```json, ```javascript, ```js, or bare ```
 * 5. Cleans inline comments (// ...) and block comments (/* ... *\/)
 * 6. Converts ISODate("...") and new Date("...") to ISO date strings
 * 7. Removes trailing commas before } or ]
 */
export function extractPipelineFromResponse(text, defaultCollection = 'student_transactions') {
  if (!text || typeof text !== 'string') {
    return {
      success: false,
      error: 'Phản hồi từ AI rỗng hoặc không phải định dạng chuỗi',
      rawText: '',
      pipeline: null,
      collection: defaultCollection,
    };
  }

  // 1. Extract content from Markdown code fences if present
  let extracted = text.trim();
  const fenceMatch = text.match(/```(?:json|javascript|js)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    extracted = fenceMatch[1].trim();
  }

  // 2. Pre-clean: strip comments, ISODate, new Date, and trailing commas
  let cleaned = extracted
    // Remove single-line comments
    .replace(/\/\/[^\r\n]*/g, '')
    // Remove multi-line comments
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // Normalize ISODate("...") and new Date("...")
    .replace(/ISODate\s*\(\s*(['"][^'"]+['"])\s*\)/g, '$1')
    .replace(/new\s+Date\s*\(\s*(['"][^'"]+['"])\s*\)/g, '$1')
    // Remove trailing commas before } or ]
    .replace(/,\s*([}\]])/g, '$1')
    .trim();

  let parsed = null;
  let parseMethod = 'direct';

  // 3. Attempt direct JSON.parse
  try {
    parsed = JSON.parse(cleaned);
  } catch (err1) {
    // 4. Fallback: Search for outer-most [ ... ] or { ... }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');

    // Prioritize array if [ comes before {
    if (firstBracket !== -1 && lastBracket > firstBracket && (firstBrace === -1 || firstBracket < firstBrace)) {
      try {
        parsed = JSON.parse(cleaned.substring(firstBracket, lastBracket + 1));
        parseMethod = 'array_slice';
      } catch (err2) {}
    }

    if (!parsed && firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
        parseMethod = 'object_slice';
      } catch (err3) {}
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      success: false,
      error: 'Không thể giải mã cú pháp JSON từ phản hồi của AI',
      rawText: maskSensitiveContent(text),
      cleanedText: maskSensitiveContent(cleaned),
      pipeline: null,
      collection: defaultCollection,
    };
  }

  // 5. Extract pipeline and collection
  let pipeline = null;
  let collection = defaultCollection;
  let explanation = '';

  if (Array.isArray(parsed)) {
    pipeline = parsed;
  } else {
    pipeline = parsed.pipeline || parsed.aggregation || parsed.stages || parsed.query || null;
    if (parsed.collection && typeof parsed.collection === 'string') {
      const colCandidate = parsed.collection.trim();
      if (ALLOWED_COLLECTIONS.includes(colCandidate)) {
        collection = colCandidate;
      }
    }
    if (parsed.explanation && typeof parsed.explanation === 'string') {
      explanation = parsed.explanation;
    }
  }

  if (!Array.isArray(pipeline)) {
    return {
      success: false,
      error: 'Phản hồi JSON không chứa mảng pipeline hợp lệ (các trường tìm kiếm: pipeline, aggregation, stages)',
      parsedKeys: Object.keys(parsed),
      parsedType: typeof parsed,
      pipeline: null,
      collection,
      explanation,
    };
  }

  if (pipeline.length === 0) {
    return {
      success: false,
      error: 'Pipeline là một mảng rỗng (không có stage nào)',
      pipeline: [],
      collection,
      explanation,
    };
  }

  return {
    success: true,
    pipeline,
    collection,
    explanation,
    parseMethod,
  };
}

/**
 * Run Data Analyst Agent with Automatic QueryGuard Feedback Loop (Max 2 retries)
 */
export async function runDataAnalystAgent({ analysisPlan, maxRetries = 2 }) {
  if (!analysisPlan || !analysisPlan.primaryCollection) {
    throw new Error('Data Analyst Agent requires a valid Analysis Plan');
  }

  const promptPayload = `
BẢN KẾ HOẠCH PHÂN TÍCH TỪ RESEARCH AGENT:
${JSON.stringify(analysisPlan, null, 2)}

BẮT BUỘC:
1. CHỈ trả về DUY NHẤT một khối JSON hợp lệ trong \`\`\`json ... \`\`\`.
2. TUYỆT ĐỐI KHÔNG viết lời giải thích hay văn bản bên ngoài khối JSON.
3. CẤM dùng ISODate(...), new Date(...) hay comment // trong JSON.
4. Định dạng đầu ra bắt buộc:
{
  "collection": "${analysisPlan.primaryCollection}",
  "pipeline": [
    { "$match": { "status": "paid" } }
    // các stage tiếp theo
  ],
  "explanation": "Giải thích ngắn gọn 1 câu"
}
`;

  const messages = [
    { role: 'system', content: DATA_ANALYST_SYSTEM_PROMPT },
    { role: 'user', content: promptPayload }
  ];

  let attempt = 0;
  let lastError = null;

  while (attempt <= maxRetries) {
    try {
      console.log(`[DataAnalystAgent] [DEBUG] Generating aggregation pipeline (attempt ${attempt + 1}/${maxRetries + 1})...`);
      const response = await adminAiClient.chatCompletion({
        messages,
        temperature: 0.1,
        max_tokens: 3500,
      });

      // Extract raw response text safely
      let replyContent = '';
      const rawMessageContent = response?.choices?.[0]?.message?.content;
      if (typeof rawMessageContent === 'string') {
        replyContent = rawMessageContent;
      } else if (Array.isArray(rawMessageContent)) {
        replyContent = rawMessageContent.map((c) => c.text || '').join('');
      }

      console.log(`[DataAnalystAgent] [DEBUG] AI Response received (length: ${replyContent.length} chars)`);
      console.log(`[DataAnalystAgent] [DEBUG] Raw snippet: ${maskSensitiveContent(replyContent, 180)}`);

      // ── STEP 1: ROBUST PIPELINE EXTRACTION ────────────────────────────
      const parseResult = extractPipelineFromResponse(replyContent, analysisPlan.primaryCollection);

      console.log(`[DataAnalystAgent] [DEBUG] Parse outcome:`, {
        success: parseResult.success,
        collection: parseResult.collection,
        hasPipeline: Array.isArray(parseResult.pipeline),
        stagesCount: Array.isArray(parseResult.pipeline) ? parseResult.pipeline.length : 0,
        parseMethod: parseResult.parseMethod,
        error: parseResult.error || null,
      });

      if (!parseResult.success || !Array.isArray(parseResult.pipeline)) {
        throw new Error(parseResult.error || 'Data Analyst Agent không trả về pipeline dạng mảng hợp lệ');
      }

      const collectionName = parseResult.collection || analysisPlan.primaryCollection;
      const pipeline = parseResult.pipeline;

      // ── STEP 2: QUERYGUARD STRICT VALIDATION ────────────────────────────
      console.log(`[DataAnalystAgent] [DEBUG] Running QueryGuard on collection: "${collectionName}" with ${pipeline.length} stages...`);
      const guardResult = validateAndSanitizePipeline({
        collection: collectionName,
        pipeline: pipeline, // Fixed: Pass the extracted pipeline array, never undefined!
      });

      console.log(`[DataAnalystAgent] [DEBUG] QueryGuard PASS! Enforced limit: ${guardResult.enforcedOptions?.maxTimeMS}ms`);

      // ── STEP 3: EXECUTE PIPELINE ON READ-ONLY MONGOOSE MODEL ─────────────
      const TargetModel = MODEL_MAP[collectionName];
      if (!TargetModel) {
        throw new Error(`Model tương ứng với collection "${collectionName}" chưa được đăng ký trong hệ thống`);
      }

      console.log(`[DataAnalystAgent] Executing query on MongoDB Atlas (${collectionName})...`);
      const queryResult = await TargetModel.aggregate(guardResult.sanitizedPipeline).option(guardResult.enforcedOptions);

      console.log(`[DataAnalystAgent] Query successful! Returned ${queryResult.length} documents.`);

      return {
        success: true,
        collection: collectionName,
        pipeline: guardResult.sanitizedPipeline,
        explanation: parseResult.explanation || 'Truy vấn thành công',
        data: queryResult,
        attempts: attempt + 1,
      };
    } catch (err) {
      lastError = err;
      attempt++;

      console.warn(`[DataAnalystAgent] [DEBUG] Attempt ${attempt} failed: ${err.message}`);

      if (attempt <= maxRetries) {
        console.warn(`[DataAnalystAgent] Retrying with error feedback to AI model...`);
        messages.push({
          role: 'user',
          content: `TRUY VẤN VỪA SINH BỊ TỪ CHỐI HOẶC GẶP LỖI:
"${err.message}"

Yêu cầu sửa lại:
1. Đảm bảo trả về đúng 1 khối JSON hợp lệ duy nhất trong \`\`\`json ... \`\`\`.
2. Phải có trường "pipeline" là một MẢNG các stage objects của MongoDB:
{
  "collection": "${analysisPlan.primaryCollection}",
  "pipeline": [
    { "$match": { "status": "paid" } }
  ]
}
3. TUYỆT ĐỐI KHÔNG viết lời giải thích bên ngoài JSON.
4. CẤM dùng ISODate(...) hay new Date(...), chỉ dùng chuỗi ISO 8601.`
        });
      }
    }
  }

  console.error(`[DataAnalystAgent] All ${maxRetries + 1} attempts failed. Last error:`, lastError.message);
  return {
    success: false,
    error: lastError.message,
    collection: analysisPlan.primaryCollection,
    pipeline: [],
    data: [],
    attempts: attempt,
  };
}

export default { runDataAnalystAgent, extractPipelineFromResponse };
