import adminAiClient from '../core/adminAiClient.js';
import { DATA_ANALYST_SYSTEM_PROMPT } from '../prompts/dataAnalyst.prompt.js';
import { validateAndSanitizePipeline, QueryGuardError } from '../core/queryGuard.service.js';
import { MODEL_MAP, resolveCollectionName } from '../core/collectionRegistry.js';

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
function cleanJsonCandidate(raw) {
  return raw
    // Only strip // comments at line start or after structural delimiters (never inside http:// strings)
    .replace(/(^|[\r\n,\[{])[ \t]*\/\/[^\r\n]*/g, '$1')
    // Remove multi-line block comments
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // Normalize MongoDB shell literals
    .replace(/ISODate\s*\(\s*(['"][^'"]+['"])\s*\)/g, '$1')
    .replace(/new\s+Date\s*\(\s*(['"][^'"]+['"])\s*\)/g, '$1')
    .replace(/ObjectId\s*\(\s*(['"][^'"]+['"])\s*\)/g, '$1')
    .replace(/NumberLong\s*\(\s*(['"]?-?\d+['"]?)\s*\)/g, (_, n) => n.replace(/['"]/g, ''))
    .replace(/NumberInt\s*\(\s*(['"]?-?\d+['"]?)\s*\)/g, (_, n) => n.replace(/['"]/g, ''))
    // Remove trailing commas before } or ]
    .replace(/,\s*([}\]])/g, '$1')
    .trim();
}

function tryParseJsonCandidate(cleaned) {
  if (!cleaned) return { parsed: null, parseMethod: null };
  try {
    return { parsed: JSON.parse(cleaned), parseMethod: 'direct' };
  } catch (err1) {
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');

    if (firstBracket !== -1 && lastBracket > firstBracket && (firstBrace === -1 || firstBracket < firstBrace)) {
      try {
        return { parsed: JSON.parse(cleaned.substring(firstBracket, lastBracket + 1)), parseMethod: 'array_slice' };
      } catch (err2) {}
    }

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return { parsed: JSON.parse(cleaned.substring(firstBrace, lastBrace + 1)), parseMethod: 'object_slice' };
      } catch (err3) {}
    }

    if (firstBracket !== -1 && lastBracket > firstBracket) {
      try {
        return { parsed: JSON.parse(cleaned.substring(firstBracket, lastBracket + 1)), parseMethod: 'array_slice' };
      } catch (err4) {}
    }
  }
  return { parsed: null, parseMethod: null };
}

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

  // 1. Collect all fenced code blocks (json/javascript/js/bare) plus full text as fallback
  const candidates = [];
  for (const match of text.matchAll(/```(?:json|javascript|js)?\s*([\s\S]*?)```/gi)) {
    if (match[1] && match[1].trim()) {
      candidates.push(match[1].trim());
    }
  }
  // Handle unclosed fence when LLM output hits max_tokens
  const unclosedFence = text.match(/```(?:json|javascript|js)?\s*([\s\S]+)$/i);
  if (unclosedFence && unclosedFence[1] && unclosedFence[1].trim()) {
    candidates.push(unclosedFence[1].trim());
  }
  candidates.push(text.trim());

  let parsed = null;
  let parseMethod = 'direct';
  let lastCleaned = '';

  // 2. Clean and attempt to parse each candidate until one yields a valid object/array
  for (const candidate of candidates) {
    const cleaned = cleanJsonCandidate(candidate);
    lastCleaned = cleaned;
    const attempt = tryParseJsonCandidate(cleaned);
    if (attempt.parsed && typeof attempt.parsed === 'object') {
      parsed = attempt.parsed;
      parseMethod = attempt.parseMethod;
      break;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      success: false,
      error: 'Không thể giải mã cú pháp JSON từ phản hồi của AI',
      rawText: maskSensitiveContent(text),
      cleanedText: maskSensitiveContent(lastCleaned),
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
      const resolvedCol = resolveCollectionName(parsed.collection);
      if (resolvedCol) {
        collection = resolvedCol;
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
export async function runDataAnalystAgent({ analysisPlan, maxRetries = 1 }) {
  if (!analysisPlan || !analysisPlan.primaryCollection) {
    throw new Error('Data Analyst Agent requires a valid Analysis Plan');
  }

  const canonicalPrimary = resolveCollectionName(analysisPlan.primaryCollection) || analysisPlan.primaryCollection;

  // Safe fast-path for multi-collection schemas ('fields', 'roadmaps') where
  // MathCrossChecker Ground Truth always performs authoritative cross-collection joins.
  const fastPathPipelines = {
    fields: [{ $match: { isActive: { $ne: false } } }, { $limit: 50 }],
    roadmaps: [{ $limit: 50 }],
  };
  if (fastPathPipelines[canonicalPrimary]) {
    try {
      const guardResult = validateAndSanitizePipeline({
        collection: canonicalPrimary,
        pipeline: fastPathPipelines[canonicalPrimary],
      });
      const TargetModel = MODEL_MAP[guardResult.collection];
      if (TargetModel) {
        console.log(`[DataAnalystAgent] Fast-path read-only query on "${guardResult.collection}" (Ground Truth handles multi-collection join).`);
        const queryResult = await TargetModel.aggregate(guardResult.sanitizedPipeline).option(guardResult.enforcedOptions);
        return {
          success: true,
          collection: guardResult.collection,
          pipeline: guardResult.sanitizedPipeline,
          explanation: `Truy vấn nhanh dữ liệu ${guardResult.collection} (đối soát chéo chi tiết bởi Cross-Checker)`,
          data: queryResult,
          attempts: 0,
        };
      }
    } catch (fastErr) {
      console.warn(`[DataAnalystAgent] Fast-path warning for "${canonicalPrimary}":`, fastErr.message);
    }
  }

  const promptPayload = `
BẢN KẾ HOẠCH PHÂN TÍCH TỪ RESEARCH AGENT:
${JSON.stringify(analysisPlan, null, 2)}

BẮT BUỘC:
1. CHỈ trả về DUY NHẤT một khối JSON hợp lệ trong \`\`\`json ... \`\`\`.
2. TUYỆT ĐỐI KHÔNG viết lời giải thích hay văn bản bên ngoài khối JSON.
3. CẤM dùng ISODate(...), new Date(...), ObjectId(...) hay comment // trong JSON.
4. Định dạng đầu ra bắt buộc:
{
  "collection": "${canonicalPrimary}",
  "pipeline": [
    { "$match": { "status": "paid" } }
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
    let replyContent = '';
    try {
      console.log(`[DataAnalystAgent] [DEBUG] Generating aggregation pipeline (attempt ${attempt + 1}/${maxRetries + 1})...`);
      const response = await adminAiClient.chatCompletion({
        messages,
        temperature: 0.1,
        max_tokens: 3500,
      });

      // Extract raw response text safely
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

      const resolvedCollection =
        resolveCollectionName(parseResult.collection) ||
        resolveCollectionName(analysisPlan.primaryCollection) ||
        'student_transactions';
      const pipeline = parseResult.pipeline;

      // ── STEP 2: QUERYGUARD STRICT VALIDATION ────────────────────────────
      console.log(`[DataAnalystAgent] [DEBUG] Running QueryGuard on collection: "${resolvedCollection}" with ${pipeline.length} stages...`);
      const guardResult = validateAndSanitizePipeline({
        collection: resolvedCollection,
        pipeline: pipeline, // Fixed: Pass the extracted pipeline array, never undefined!
      });

      const collectionName = guardResult.collection;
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
        if (replyContent && replyContent.trim()) {
          messages.push({
            role: 'assistant',
            content: replyContent.slice(0, 1500),
          });
        }
        messages.push({
          role: 'user',
          content: `TRUY VẤN VỪA SINH BỊ TỪ CHỐI HOẶC GẶP LỖI:
"${err.message}"

Yêu cầu sửa lại:
1. Đảm bảo trả về đúng 1 khối JSON hợp lệ duy nhất trong \`\`\`json ... \`\`\`.
2. Phải có trường "pipeline" là một MẢNG các stage objects của MongoDB:
{
  "collection": "${canonicalPrimary}",
  "pipeline": [
    { "$match": { "status": "paid" } }
  ]
}
3. TUYỆT ĐỐI KHÔNG viết lời giải thích bên ngoài JSON.
4. CẤM dùng ISODate(...), new Date(...), ObjectId(...) hay comment //, chỉ dùng chuỗi ISO 8601.`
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
