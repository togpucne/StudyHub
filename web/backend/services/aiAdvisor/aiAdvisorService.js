import mongoose from 'mongoose';
import { beeknoeeClient } from './beeknoeeClient.js';
import {
  AI_TOOLS_DEFINITIONS,
  executeAITool,
  KNOWN_TOOL_NAMES,
  getCachedPublishedCourses,
  getCachedPublishedRoadmaps,
} from './tools.js';
import {
  getActiveCareerGoals,
  findSimilarRoadmapsService,
  createOrMergeRoadmapProposal,
} from './careerGoalService.js';
import AIChatConversation from '../../models/aiAdvisor/aiConversation.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import { Course } from '../../models/course/index.model.js';
import AdvisorLog from '../../models/aiAdvisor/advisorLog.model.js';
import { buildSystemPrompt, SYSTEM_PROMPT_VERSION } from './systemPrompt.js';

/**
 * Fast-path regex matcher for immediate responses (0 DB queries, 0 LLM calls)
 */
export function checkFastPathMessage(rawMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') return null;
  const msg = rawMessage.trim().toLowerCase();

  // 1. Chào hỏi
  const greetingRegex =
    /^(hi|hello|hey|alo|halo|chào|xin chào|chào bạn|chao ban|hi bạn|chào ad|alo ad|chào bạn nha|chào bot|hello bot)[\s!.,~?]*$/i;
  if (greetingRegex.test(msg)) {
    return `Chào bạn! Rất vui được đồng hành cùng bạn tại StudyHub! 😊
Tôi là Cố vấn Học tập AI của StudyHub. Tôi có thể hỗ trợ bạn:
- 🔍 **Tra cứu khóa học**: Tìm các khóa học phù hợp theo kỹ năng, công nghệ.
- 📊 **Tiến độ học tập**: Xem lại các môn bạn đã học và gợi ý môn học tiếp theo.
- 🚀 **Tư vấn lộ trình**: Thiết kế lộ trình học tập tối ưu từ cơ bản đến nâng cao.

Bạn đang quan tâm đến định hướng học tập hay công nghệ nào? Hãy chia sẻ với tôi nhé!`;
  }

  // 2. Cảm ơn
  const thanksRegex =
    /^(cảm ơn|cam on|thanks|thank you|cảm ơn bạn|thank|cảm ơn nhiều|tks|tkss|tks bạn|cảm ơn nha)[\s!.,~?]*$/i;
  if (thanksRegex.test(msg)) {
    return `Không có chi bạn nhé! Chúc bạn có những giờ học thật hiệu quả và thú vị tại StudyHub! 🚀
Nếu cần thêm thông tin về khóa học, lộ trình hay bài thi, bạn cứ nhắn cho tôi bất kỳ lúc nào nhé!`;
  }

  // 3. Tạm biệt
  const byeRegex =
    /^(tạm biệt|tam biet|bye|goodbye|bye bye|hẹn gặp lại)[\s!.,~?]*$/i;
  if (byeRegex.test(msg)) {
    return `Tạm biệt bạn! Chúc bạn một ngày học tập và làm việc thật tràn đầy năng lượng. Hẹn gặp lại bạn trên StudyHub! 👋`;
  }

  // 4. Bạn là ai
  const whoamiRegex =
    /^(bạn là ai|ban la ai|who are you|bạn là gì|giới thiệu về bạn|bạn có thể làm gì)[\s!.,~?]*$/i;
  if (whoamiRegex.test(msg)) {
    return `Tôi là **Cố vấn Học tập AI của StudyHub** (StudyHub Learning Advisor)! 🎓
Nhiệm vụ của tôi là đồng hành cùng bạn trên con đường phát triển kỹ năng:
1. **Kiểm tra tiến độ học tập cá nhân**: Xem lại các khóa học bạn đã tham gia, điểm số và bài thi gần đây.
2. **Tìm kiếm khóa học phù hợp**: Tra cứu các khóa học thực tế trên nền tảng (Lập trình, AI, Thiết kế, Kinh doanh...).
3. **Thiết kế lộ trình học tập**: Vạch ra từng bước học từ cơ bản đến chuyên sâu, giải thích lý do cụ thể và gửi đề xuất lộ trình tới Ban Quản Trị.

Bạn muốn bắt đầu với nội dung nào trước?`;
  }

  return null;
}

/**
 * Get friendly status text for tool invocation
 */
export function getToolStatusText(toolName, args = {}) {
  switch (toolName) {
    case 'get_student_profile':
      return '📊 Đang xem tiến độ học tập của bạn...';
    case 'search_courses':
      return `📚 Đang tìm kiếm khóa học phù hợp "${args.keyword || args.skill || ''}"...`;
    case 'get_course_detail':
      return '📖 Đang lấy thông tin chi tiết khóa học...';
    case 'get_approved_roadmap':
      return `🗺️ Đang tra cứu lộ trình chính thức cho "${args.goal || ''}"...`;
    case 'find_similar_roadmaps':
      return `🗺️ Đang đối chiếu các lộ trình và đề xuất hiện có cho mục tiêu "${args.parentGoal || ''}"...`;
    case 'propose_roadmap':
      return `✨ Đang tổng hợp và gửi đề xuất lộ trình "${args.title || ''}" tới Ban Quản Trị...`;
    case 'get_instructor_info':
      return `👨‍🏫 Đang tra cứu thông tin giảng viên "${args.keyword || ''}"...`;
    case 'get_certificate_info':
      return '🏆 Đang tra cứu điều kiện cấp chứng chỉ số...';
    case 'get_flashcards':
      return `🗂️ Đang tìm bộ thẻ Flashcard ôn tập "${args.keyword || ''}"...`;
    case 'search_knowledge_base':
      return `🔍 Đang tra cứu cơ sở tri thức (Vector RAG) "${args.query || ''}"...`;
    case 'final_answer':
      return '✨ Đang tổng hợp câu trả lời cho bạn...';
    default:
      return '⚡ AI Agent đang truy vấn dữ liệu...';
  }
}

/**
 * Robust tool-call extractor supporting standard OpenAI tool_calls and text/code-block fallbacks
 */
export function extractToolCallsFromAssistantMessage(assistantMessage) {
  if (!assistantMessage) return [];

  // 1. Standard OpenAI function call via tool_calls array
  if (Array.isArray(assistantMessage.tool_calls) && assistantMessage.tool_calls.length > 0) {
    return assistantMessage.tool_calls;
  }

  // 2. Parse text if model outputted tool call as code block / XML / text
  const content = (assistantMessage.content || assistantMessage.reasoning_content || '').trim();
  if (!content) return [];

  const extracted = [];

  // 2a. XML style: <tool_call>...</tool_call>
  const xmlMatches = [...content.matchAll(/(?:<tool_call>)?([\s\S]*?)<\/tool_call>/gi)];
  for (const m of xmlMatches) {
    const block = (m[1] || '').trim();
    if (!block) continue;

    try {
      const parsed = JSON.parse(block);
      if (parsed.name && KNOWN_TOOL_NAMES.includes(parsed.name)) {
        extracted.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'function',
          function: {
            name: parsed.name,
            arguments:
              typeof parsed.arguments === 'string'
                ? parsed.arguments
                : JSON.stringify(parsed.arguments || {}),
          },
        });
        continue;
      }
    } catch {}

    for (const toolName of KNOWN_TOOL_NAMES) {
      if (block.includes(toolName)) {
        const jsonMatch = block.match(/\{[\s\S]*\}/);
        let args = {};
        if (jsonMatch) {
          try {
            args = JSON.parse(jsonMatch[0]);
          } catch {}
        }
        extracted.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'function',
          function: {
            name: toolName,
            arguments: JSON.stringify(args),
          },
        });
        break;
      }
    }
  }

  if (extracted.length > 0) return extracted;

  // 2b. Code block or text function call: ```search_courses\n{"keyword": "..."}\n```
  for (const toolName of KNOWN_TOOL_NAMES) {
    const codeRegex = new RegExp(
      '```(?:' + toolName + '|json)?\\s*([\\s\\S]*?' + toolName + '[\\s\\S]*?)```',
      'gi'
    );
    const codeMatch = codeRegex.exec(content);
    if (codeMatch) {
      try {
        const jsonMatch = codeMatch[1].match(/\{[\s\S]*\}/);
        const args = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
        extracted.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'function',
          function: {
            name: toolName,
            arguments: JSON.stringify(args),
          },
        });
        return extracted;
      } catch {}
    }

    // 2c. Inline function format: toolName({"keyword": "..."})
    const inlineRegex = new RegExp(toolName + '\\s*\\(([\\s\\S]*?)\\)', 'i');
    const inlineMatch = inlineRegex.exec(content);
    if (inlineMatch) {
      try {
        const rawArgs = inlineMatch[1].trim();
        const jsonMatch = rawArgs.match(/\{[\s\S]*\}/);
        const argsObj = jsonMatch
          ? JSON.parse(jsonMatch[0])
          : { keyword: rawArgs.replace(/['"]/g, '') };
        extracted.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'function',
          function: {
            name: toolName,
            arguments: JSON.stringify(argsObj),
          },
        });
        return extracted;
      } catch {}
    }
  }

  return extracted;
}

/**
 * Sanitize text to remove leftover tool tokens
 */
export function sanitizeAssistantText(text) {
  if (!text) return '';
  let clean = text;

  // Remove XML/JSON/Thought tool artifacts
  clean = clean.replace(/<\/?tool_call>/gi, '');
  clean = clean.replace(/<arg_key>[\s\S]*?<\/arg_value>/gi, '');
  clean = clean.replace(/<\/?arg_key>/gi, '');
  clean = clean.replace(/<\/?arg_value>/gi, '');
  clean = clean.replace(/<thought>[\s\S]*?<\/thought>/gi, '');
  clean = clean.replace(/<\/?thought>/gi, '');

  // Remove code blocks containing tool names
  KNOWN_TOOL_NAMES.forEach((toolName) => {
    const codeBlockRegex = new RegExp(
      '```[a-zA-Z0-9_-]*\\s*(\\{[\\s\\S]*?' + toolName + '[\\s\\S]*?\\}|' + toolName + '[\\s\\S]*?)```',
      'gi'
    );
    clean = clean.replace(codeBlockRegex, '');
    const singleCodeBlock = new RegExp('```\\s*' + toolName + '\\s*```', 'gi');
    clean = clean.replace(singleCodeBlock, '');
    const inlineRegex = new RegExp('`+' + toolName + '(\\([^`]*\\))?`+', 'gi');
    clean = clean.replace(inlineRegex, '');
    const standaloneRegex = new RegExp('^[ \\t]*' + toolName + '(\\([\\s\\S]*?\\))?[ \\t]*$', 'gim');
    clean = clean.replace(standaloneRegex, '');
  });

  clean = clean.replace(/<br\s*\/?>/gi, '\n');
  clean = clean.replace(/^(\s*[-*_]\s*){3,}$/gm, '');
  clean = clean.replace(/\n{3,}/g, '\n\n');

  return clean.trim();
}

/**
 * Normalizes any structured object into standard schema
 */
export function normalizeStructuredOutput(obj = {}) {
  const validTypes = [
    'advice',
    'chitchat',
    'clarify',
    'single_course',
    'roadmap_existing',
    'roadmap_generated',
    'roadmap_adapted',
    'out_of_scope',
  ];

  let response_type = (obj.response_type || '').toLowerCase().trim();
  if (!validTypes.includes(response_type)) {
    response_type = 'clarify';
  }

  let message = (obj.message || '').trim();
  let rawCourses = Array.isArray(obj.courses) ? obj.courses : [];
  let proposalId = obj.proposalId || null;

  // For advice, chitchat, out_of_scope: force empty courses and null proposal
  if (['advice', 'chitchat', 'out_of_scope'].includes(response_type)) {
    rawCourses = [];
    proposalId = null;
  }

  let intent = {
    parentGoal: null,
    specialization: '',
    studentLevel: 'Chưa rõ',
    hoursPerWeek: null,
    confidence: response_type === 'advice' ? 0.3 : 0.5,
  };

  if (obj.intent && typeof obj.intent === 'object') {
    const rawGoal = obj.intent.parentGoal ? String(obj.intent.parentGoal).trim() : null;
    intent = {
      parentGoal:
        rawGoal === 'null' || rawGoal === 'undefined' || rawGoal === '' || response_type === 'advice'
          ? null
          : rawGoal,
      specialization: obj.intent.specialization ? String(obj.intent.specialization).trim() : '',
      studentLevel: obj.intent.studentLevel ? String(obj.intent.studentLevel).trim() : 'Chưa rõ',
      hoursPerWeek: obj.intent.hoursPerWeek ? Number(obj.intent.hoursPerWeek) : null,
      confidence:
        typeof obj.intent.confidence === 'number'
          ? obj.intent.confidence
          : response_type === 'advice'
          ? 0.3
          : 0.8,
    };
  }

  if (response_type === 'advice') {
    intent.parentGoal = null;
    intent.confidence = Math.min(intent.confidence, 0.4);
  }

  return {
    intent,
    response_type,
    proposalId,
    message,
    courses: rawCourses,
    parsedSuccessfully: true,
  };
}

/**
 * Robust JSON parser for structured agent output
 */
export function parseStructuredOutput(rawText) {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return {
      intent: {
        parentGoal: null,
        specialization: '',
        studentLevel: 'Chưa rõ',
        hoursPerWeek: null,
        confidence: 0.3,
      },
      response_type: 'clarify',
      proposalId: null,
      message: '',
      courses: [],
      parsedSuccessfully: false,
    };
  }

  const trimmed = rawText.trim();

  // 1. Try direct parse
  try {
    const obj = JSON.parse(trimmed);
    if (obj && typeof obj === 'object' && (obj.message || obj.response_type)) {
      return normalizeStructuredOutput(obj);
    }
  } catch {}

  // 2. Try extract from ```json ... ``` code block
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    try {
      const obj = JSON.parse(codeBlockMatch[1].trim());
      if (obj && typeof obj === 'object' && (obj.message || obj.response_type)) {
        return normalizeStructuredOutput(obj);
      }
    } catch {
      try {
        const fixed = codeBlockMatch[1]
          .trim()
          .replace(/\r/g, '')
          .replace(/\n(?!(?:[^"]*"[^"]*")*[^"]*$)/g, '\\n');
        const obj = JSON.parse(fixed);
        if (obj && typeof obj === 'object') {
          return normalizeStructuredOutput(obj);
        }
      } catch {}
    }
  }

  // 3. Try finding outermost { ... }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const substring = trimmed.slice(firstBrace, lastBrace + 1);
    try {
      const obj = JSON.parse(substring);
      if (obj && typeof obj === 'object' && (obj.message || obj.response_type)) {
        return normalizeStructuredOutput(obj);
      }
    } catch {
      try {
        const fixed = substring
          .replace(/\r/g, '')
          .replace(/\n(?!(?:[^"]*"[^"]*")*[^"]*$)/g, '\\n');
        const obj = JSON.parse(fixed);
        if (obj && typeof obj === 'object') {
          return normalizeStructuredOutput(obj);
        }
      } catch {}
    }
  }

  // 4. Try regex extraction of "message" field if JSON was malformed
  const msgRegex = /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/s;
  const match = msgRegex.exec(trimmed);
  if (match && match[1]) {
    try {
      const extractedMsg = JSON.parse(`"${match[1]}"`);
      if (extractedMsg && extractedMsg.trim()) {
        return normalizeStructuredOutput({
          message: extractedMsg.trim(),
          response_type: trimmed.includes('"advice"') ? 'advice' : 'clarify',
          courses: [],
        });
      }
    } catch {}
  }

  // 5. Fallback: treat text as plain message, but if text contains JSON signatures, don't leak it!
  const isLeakedJson =
    trimmed.startsWith('{') ||
    trimmed.startsWith('```json') ||
    trimmed.includes('"response_type"') ||
    trimmed.includes('"parentGoal"');

  const safeFallbackMessage = isLeakedJson
    ? 'Xin lỗi bạn, mình gặp chút trục trặc khi hiển thị phản hồi. Bạn gửi lại câu hỏi giúp mình nhé!'
    : sanitizeAssistantText(trimmed);

  return {
    intent: {
      parentGoal: null,
      specialization: '',
      studentLevel: 'Chưa rõ',
      hoursPerWeek: null,
      confidence: 0.3,
    },
    response_type: 'clarify',
    proposalId: null,
    message: safeFallbackMessage,
    courses: [],
    parsedSuccessfully: !isLeakedJson,
  };
}

/**
 * Output guard: if message starts with "{" or contains keys "response_type"/"parentGoal",
 * block raw JSON and rescue clean text or replace with safe message.
 */
export function applyOutputGuard(message) {
  if (!message || typeof message !== 'string') return '';
  let cleanMsg = message.trim();

  // 1. If text is wrapped in ```json ... ``` code block, strip the block
  const codeBlockMatch = cleanMsg.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    try {
      const obj = JSON.parse(codeBlockMatch[1]);
      if (obj && obj.message && typeof obj.message === 'string') {
        cleanMsg = obj.message.trim();
      }
    } catch {}
  }

  // 2. Check for JSON signatures
  const startsWithBrace = cleanMsg.startsWith('{');
  const containsJsonKeys =
    cleanMsg.includes('"response_type"') ||
    cleanMsg.includes('"parentGoal"') ||
    cleanMsg.includes('"intent"');

  if (startsWithBrace || containsJsonKeys) {
    console.warn('[Output Guard] Raw JSON detected in message! Rescuing...');
    // Attempt 2a: parse as JSON
    try {
      const jsonStart = cleanMsg.indexOf('{');
      const jsonEnd = cleanMsg.lastIndexOf('}');
      if (jsonStart !== -1 && jsonEnd > jsonStart) {
        const obj = JSON.parse(cleanMsg.slice(jsonStart, jsonEnd + 1));
        if (obj && obj.message && typeof obj.message === 'string') {
          const inner = obj.message.trim();
          if (
            !inner.startsWith('{') &&
            !inner.includes('"response_type"') &&
            !inner.includes('"parentGoal"')
          ) {
            return sanitizeAssistantText(inner);
          }
        }
      }
    } catch {}

    // Attempt 2b: regex extract "message"
    const msgRegex = /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/s;
    const match = msgRegex.exec(cleanMsg);
    if (match && match[1]) {
      try {
        const unescaped = JSON.parse(`"${match[1]}"`);
        if (
          !unescaped.startsWith('{') &&
          !unescaped.includes('"response_type"') &&
          !unescaped.includes('"parentGoal"')
        ) {
          return sanitizeAssistantText(unescaped);
        }
      } catch {}
    }

    // Complete block
    console.warn('[Output Guard BLOCKED] Could not safely rescue text from JSON. Returning fallback.');
    return 'Xin lỗi bạn, mình gặp chút trục trặc khi hiển thị câu trả lời. Bạn gửi lại câu hỏi giúp mình nhé!';
  }

  return sanitizeAssistantText(cleanMsg);
}

/**
 * Wording Consistency Enforcement
 * - Only say "đã được phê duyệt / chính thức" when get_approved_roadmap returns a real record.
 * - Only say "đã gửi đề xuất" when there is a real proposalId.
 * - NEVER say both!
 * - Backend checks and corrects the text, returns flags for AdvisorLog.
 */
export function fixWordingContradictions({
  message,
  hasApprovedRoadmap,
  currentProposalId,
  isAdvice = false,
}) {
  if (!message || typeof message !== 'string') {
    return { cleanMessage: '', hasWordingMismatch: false, hasRoadmapMismatch: false };
  }

  let text = message;
  let hasWordingMismatch = false;
  let hasRoadmapMismatch = false;

  const approvedPattern = /(?:lộ trình\s+)?(?:đã\s+được\s+(?:ban\s+quản\s+trị\s+)?phê\s+duyệt|chính\s+thức|đã\s+xác\s+nhận)/i;
  const proposedPattern = /(?:đã\s+gửi\s+đề\s+xuất|đang\s+chờ\s+(?:admin|ban\s+quản\s+trị)|gửi\s+đề\s+xuất\s+tới\s+ban\s+quản\s+trị)/i;

  const mentionsApproved = approvedPattern.test(text);
  const mentionsProposed = proposedPattern.test(text);

  // 1. CONTRADICTION: Both approved and proposed mentioned in the same message!
  if (mentionsApproved && mentionsProposed) {
    hasWordingMismatch = true;
    if (hasApprovedRoadmap) {
      // True official roadmap: remove all proposal remarks
      text = text.replace(
        /\n*\*?\s*\(?(?:lộ trình trên )?đã gửi đề xuất.*?phê duyệt(?: chính thức)?\)?\*?/gi,
        ''
      );
      text = text.replace(/đang chờ (?:admin|ban quản trị) (?:xác nhận|phê duyệt)/gi, '');
    } else {
      // Not official roadmap: remove false claims of official approval
      text = text.replace(/lộ trình đã được (?:Ban Quản Trị )?phê duyệt/gi, 'lộ trình do AI đề xuất');
      text = text.replace(/lộ trình chính thức/gi, 'lộ trình do AI gợi ý');
      text = text.replace(/đã được phê duyệt chính thức/gi, 'đang được đề xuất');
    }
  }

  // 2. Mentions approved/official but no approved roadmap exists
  if (approvedPattern.test(text) && !hasApprovedRoadmap) {
    hasRoadmapMismatch = true;
    text = text.replace(/lộ trình đã được (?:Ban Quản Trị )?phê duyệt/gi, 'lộ trình do AI đề xuất');
    text = text.replace(/lộ trình chính thức/gi, 'lộ trình do AI gợi ý');
    text = text.replace(/đã được phê duyệt/gi, 'do AI gợi ý');
  }

  // 3. Mentions proposal submitted/pending but no proposal exists
  if (proposedPattern.test(text) && !currentProposalId) {
    hasWordingMismatch = true;
    text = text.replace(
      /(?:đã gửi đề xuất.*?chờ (?:admin|ban quản trị) (?:xác nhận|phê duyệt)|đang chờ admin duyệt)/gi,
      'đang được hệ thống ghi nhận'
    );
    text = text.replace(/gửi đề xuất tới Ban Quản Trị.*?phê duyệt/gi, 'ghi nhận định hướng');
  }

  // 4. If a proposal was actually created and not approved and not advice, ensure proposal note is present
  if (currentProposalId && !hasApprovedRoadmap && !isAdvice) {
    const lower = text.toLowerCase();
    const isErrorOrShort =
      text.length < 60 ||
      text.includes('gián đoạn') ||
      text.includes('trục trặc') ||
      text.includes('Xin chào! Tôi có thể giúp gì cho bạn?');

    if (!isErrorOrShort && !lower.includes('đề xuất') && !lower.includes('chờ ban quản trị')) {
      text += `\n\n*(Lộ trình trên đã được AI ghi nhận và gửi đề xuất tới Ban Quản Trị StudyHub phê duyệt chính thức).*`;
    }
  }

  return {
    cleanMessage: text.trim(),
    hasWordingMismatch,
    hasRoadmapMismatch,
  };
}

/**
 * Clean & enforce beginner roadmap message rules:
 * 1. AI must NOT end with counter-questions when no roadmap was provided.
 * 2. If trailing diagnostic counter-questions exist, replace with at most 1 suggestion sentence.
 * 3. Keep tone simple, jargon-free, concise.
 */
export function cleanBeginnerRoadmapMessage(message, isBeginnerRoadmap = false) {
  if (!isBeginnerRoadmap || !message) return message;

  let text = message;

  // 1. Remove trailing survey / diagnostic questions like:
  // "Để tôi hỗ trợ bạn sát hơn, bạn có thể chia sẻ thêm:
  // - Bạn thấy khó nhất ở phần nào...?
  // - Bạn thích web hay data...?"
  const trailingDiagnosticBlockRegex =
    /(?:\n\s*)*([Đđ]ể (?:tôi|mình) (?:có thể )?hỗ trợ (?:bạn )?sát hơn[^\n]*\n(?:[-*•\d.]\s*[^\n]+\n?)+)/i;
  text = text.replace(trailingDiagnosticBlockRegex, '');

  // 2. Remove any trailing multiple question lines at the end of the text
  const trailingQuestionsRegex = /(?:\n\s*)*(?:[-*•\d.]\s*)?[^.\n?!]*\?[^.\n?!]*\?[\s\S]*$/i;
  if (trailingQuestionsRegex.test(text)) {
    text = text.replace(trailingQuestionsRegex, '');
  }

  // 3. Ensure at most 1 suggestion sentence at the very end
  const suggestionSentence =
    'Sau khi đã nắm vững các kiến thức nền tảng này, nếu bạn muốn nghiêng về lập trình web, phân tích dữ liệu hay hỗ trợ kỹ thuật, hãy nhắn để mình điều chỉnh lộ trình chuyên sâu hơn nhé!';

  const hasSuggestion =
    /nghiêng về (?:web|dữ liệu|hỗ trợ kỹ thuật|chuyên sâu)/i.test(text) ||
    /điều chỉnh lộ trình chuyên sâu/i.test(text);

  if (!hasSuggestion) {
    text = text.trim() + '\n\n' + suggestionSentence;
  }

  return text.trim();
}

const GENERIC_COURSE_STOPWORDS = new Set([
  'khoa', 'khóa', 'hoc', 'học', 'lap', 'lập', 'trinh', 'trình',
  'co', 'cơ', 'ban', 'bản', 'cho', 'nguoi', 'người', 'moi', 'mới',
  'bat', 'bắt', 'dau', 'đầu', 'tu', 'từ', 'den', 'đến', 'voi', 'với',
  'va', 'và', 'cac', 'các', 'trong', 'cua', 'của', 've', 'về',
  'nen', 'nền', 'tang', 'tảng', 'he', 'hệ', 'thong', 'thống',
  'ky', 'kỹ', 'nang', 'năng', 'thuc', 'thực', 'chien', 'chiến',
  'ung', 'ứng', 'dung', 'dụng', 'chuyen', 'chuyên', 'sau', 'sâu',
  'nhap', 'nhập', 'mon', 'môn', 'toan', 'toàn', 'dien', 'diện',
  'phan', 'phần', 'mem', 'mềm', 'quan', 'quản', 'ly', 'lý',
  'tich', 'tích', 'thiet', 'thiết', 'ke', 'kế', 'xay', 'xây',
  'dung', 'dựng', 'phat', 'phát', 'so', 'số', '0', '1', '2', '3',
]);

export function normalizeCourseTitle(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFC')
    .replace(/git\s*\/\s*github/gi, 'github')
    .replace(/reactjs/gi, 'reacjts')
    .replace(/[\u2013\u2014\-–—:,/()[\]"'`*•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGenericReason(reason = '') {
  const r = String(reason || '').trim().toLowerCase();
  if (!r || r.length < 10) return true;
  return (
    r === 'khóa học nền tảng phù hợp cho người mới bắt đầu' ||
    r === 'khóa học nền tảng phù hợp cho người mới bắt đầu.' ||
    r === 'khóa học phù hợp với lộ trình của bạn' ||
    r === 'khóa học phù hợp với lộ trình của bạn.'
  );
}

export function getDistinctiveCourseTokens(title = '') {
  const norm = normalizeCourseTitle(title);
  const words = norm.split(' ').filter((w) => w.length >= 2);
  const distinctive = words.filter((w) => !GENERIC_COURSE_STOPWORDS.has(w));
  return distinctive.length > 0 ? distinctive : words;
}

/**
 * Checks whether a course is genuinely referenced in a given text block
 */
export function isCourseRelevantToText(courseOrCard, text = '') {
  if (!courseOrCard || !text) return false;
  const title = courseOrCard.title || '';
  const normTitle = normalizeCourseTitle(title);
  const normText = normalizeCourseTitle(text);
  if (!normTitle || !normText) return false;

  // 1. Direct full normalized title match
  if (normText.includes(normTitle)) return true;

  // 2. Core title before colon/dash/parenthesis or stripping "cho người mới bắt đầu"
  const strippedBeginner = normTitle.replace(/\s*cho người mới bắt đầu\s*$/i, '').trim();
  if (strippedBeginner.length >= 6 && normText.includes(strippedBeginner)) {
    return true;
  }

  const rawCore = String(title)
    .split(/[:–—\-(\[]/)[0]
    .trim();
  const normCore = normalizeCourseTitle(rawCore);
  if (normCore.length >= 6 && getDistinctiveCourseTokens(normCore).length >= 1 && normText.includes(normCore)) {
    return true;
  }

  // 3. Distinctive tokens check: all technical/English tokens must match, and >= 60% of distinctive tokens must match
  const distinctive = getDistinctiveCourseTokens(title);
  if (distinctive.length === 0) return false;

  const techAnchors = distinctive.filter((t) =>
    /^(?:\.net|c#|asp|mlops|pytorch|scikit|learn|numpy|pandas|power|tableau|sql|golang|node|nodejs|java|python|php|html|react|reacjts|linux|network|engineer|cloud|github|pentester|automation|tester|scrum|master|iot|robotics|embedded|ux|designer|researcher|brd|srs|business|analyst)$/i.test(
      t
    )
  );

  // If course has specific technical anchor words, at least one anchor MUST be in text
  // and no conflicting technical anchor (like .net or mlops or pytorch) can be missing
  if (techAnchors.length > 0) {
    const matchedAnchors = techAnchors.filter((a) => normText.includes(a));
    if (matchedAnchors.length === 0) return false;
    // Specific single-technology courses must match their primary technology token
    const primaryTech = techAnchors[0];
    if (!normText.includes(primaryTech)) return false;
  }

  const matchedCount = distinctive.filter((t) => normText.includes(t)).length;
  return matchedCount / distinctive.length >= 0.6;
}

/**
 * Extracts ordered roadmap steps from the AI's Markdown message.
 */
export function extractRoadmapStepsFromMessage(message = '') {
  if (!message || typeof message !== 'string') return [];

  // Truncate trailing summary / note sections so the last step doesn't swallow footers
  const lines = message.split(/\r?\n/);
  const contentLines = [];
  for (const line of lines) {
    if (
      /^\s*(?:\*\*|###?\s*)?(?:Lưu ý|Ghi chú|Tổng thời gian|Thời gian hoàn thành|Kết luận|Tóm lại)\s*[:*]/i.test(
        line
      ) ||
      /^\s*Sau khi (?:đã )?(?:hoàn thành|nắm vững)/i.test(line) ||
      /^\s*\*?\(?(?:Lộ trình trên đã được|Đây là lộ trình do AI)/i.test(line)
    ) {
      // Only stop if we already collected at least 1 step line
      if (contentLines.some((l) => /^\s*(?:###?\s*)?(?:(?:Bước|Giai đoạn|Chặng|Phần)\s*)?\d+\s*[.:)\-–—]/i.test(l))) {
        break;
      }
    }
    contentLines.push(line);
  }

  const steps = [];
  let currentStep = null;

  const stepHeaderRegex1 =
    /^\s*(?:###?\s*)?(?:\*\*)?(?:(?:Bước|Giai đoạn|Chặng|Phần)\s*)?(\d+)\s*[.:)\-–—]\s+(.+)$/i;
  const stepHeaderRegex2 =
    /^\s*(?:[-*•]\s*)?\*\*(?:(?:Bước|Giai đoạn|Chặng|Phần)\s*)?(\d+)\s*[.:)\-–—]\s*([^*]+)\*\*(.*)$/i;

  for (const line of contentLines) {
    const m1 = stepHeaderRegex1.exec(line);
    const m2 = !m1 ? stepHeaderRegex2.exec(line) : null;

    if (m1 || m2) {
      const stepNum = Number((m1 || m2)[1]);
      const rawRest = m1 ? m1[2].trim() : `${m2[2].trim()} ${m2[3] || ''}`.trim();
      const headerRest = rawRest.replace(/^\*\*|\*\*$/g, '').trim();
      if (currentStep) {
        steps.push(currentStep);
      }
      currentStep = {
        stepNumber: stepNum,
        headerLine: line.trim(),
        headerText: headerRest,
        bodyLines: [],
      };
    } else if (currentStep) {
      currentStep.bodyLines.push(line);
    }
  }

  if (currentStep) {
    steps.push(currentStep);
  }

  return steps.map((s) => {
    const bodyText = s.bodyLines.join('\n').trim();
    return {
      stepNumber: s.stepNumber,
      headerLine: s.headerLine,
      headerText: s.headerText,
      bodyText,
      fullText: `${s.headerLine}\n${bodyText}`.trim(),
    };
  });
}

/**
 * Extracts a step-specific reason from a roadmap step's text in the AI message.
 */
export function extractReasonFromStepText(step, courseTitle = '') {
  if (!step) return '';
  const body = step.bodyText || '';

  // 1. Look for explicit "Vì sao...:", "Lý do...:", "Mục tiêu...:", "Vai trò...:"
  const explicitMatch = body.match(
    /(?:vì sao[^:\n]*|lý do[^:\n]*|vai trò[^:\n]*|mục tiêu[^:\n]*)\*?\s*:\s*\*?\s*([^\n]+)/i
  );
  if (explicitMatch && explicitMatch[1]) {
    const cleaned = explicitMatch[1].replace(/[*_`]+/g, '').trim();
    if (cleaned.length >= 12) return cleaned;
  }

  // 2. Look for "- **Khóa học gắn kèm**: **...** - <reason>"
  const attachedMatch = body.match(
    /khóa học(?:\s+gắn kèm|\s+đề xuất)?\*?\s*:\s*\*?\*?[^*\n]+\*?\*?\s*[-–—:]\s*([^\n]+)/i
  );
  if (attachedMatch && attachedMatch[1]) {
    const cleaned = attachedMatch[1].replace(/[*_`]+/g, '').trim();
    if (cleaned.length >= 12) return cleaned;
  }

  // 3. Look for "Kiến thức:" or any informative bullet line in body
  const bulletLines = body
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^\s*[-*•]\s*/, '')
        .replace(/^\*?(?:kiến thức|nội dung)\*?\s*:\s*\*?\s*/i, '')
        .replace(/[*_`]+/g, '')
        .trim()
    )
    .filter((l) => l.length >= 15 && !/^(?:thời gian|ước tính)/i.test(l));

  if (bulletLines.length > 0) {
    return bulletLines[bulletLines.length - 1];
  }

  // 4. Fallback to header description
  const cleanHeader = (step.headerText || '')
    .replace(/[*_`]+/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  if (cleanHeader && cleanHeader.toLowerCase() !== (courseTitle || '').toLowerCase()) {
    return `Bước ${step.stepNumber}: ${cleanHeader}`;
  }

  return `Bước ${step.stepNumber} trong lộ trình: Trang bị kiến thức ${courseTitle}`;
}

function buildEnrichedCard(matched, reason, order = 0) {
  const courseIdStr = matched._id.toString();
  const rawCat = matched.category || '';
  const isCorruptedCat = rawCat.includes('Kiểm thử phần mềm, Lập trình hướng đối tượng');
  const cleanCategory = isCorruptedCat ? '' : rawCat;

  const rawSub = matched.subtitle || '';
  const isCorruptedSub = rawSub.includes('Kiểm thử phần mềm, Lập trình hướng đối tượng');
  const cleanSubtitle = isCorruptedSub ? '' : rawSub;

  const lessonCount = matched.sections
    ? matched.sections.reduce((sum, s) => sum + (s.lectures?.length || s.lessons?.length || 0), 0)
    : 0;

  return {
    type: 'course',
    id: courseIdStr,
    title: matched.title,
    description: cleanSubtitle || cleanCategory || '',
    thumbnail: matched.thumbnail || '',
    level: matched.level || 'Sơ cấp',
    price: matched.price || 0,
    isFree: !!matched.isFree,
    duration: matched.duration || '',
    lessonCount,
    category: cleanCategory,
    order,
    reason: (reason || '').trim(),
    url: `/student/courses/${courseIdStr}/detail`,
  };
}

/**
 * Validate and enrich courses from MongoDB
 * - Strictly validates courseId against published courses in DB (no partial ID guessing)
 * - Aligns 1-1 and in exact step order with the roadmap written in AI's message
 * - Ensures every card has its own step-specific reason (never a generic shared reason)
 * - Rejects any LLM-returned courseId that does not exist or is unrelated to the roadmap steps
 * - Allows up to 8 courses for roadmaps (no hardcoded limit of 3)
 */
export async function validateAndEnrichCourses(
  rawCourses,
  responseType,
  allPublishedCourses = null,
  options = {}
) {
  if (['chitchat', 'out_of_scope', 'advice'].includes(responseType)) {
    return [];
  }

  const { message = '', proposedSteps = [] } = options;
  const published = allPublishedCourses || (await Course.find({ status: 'published' }).lean());

  const courseMapById = new Map();
  const courseMapByNormTitle = new Map();
  published.forEach((c) => {
    courseMapById.set(c._id.toString(), c);
    courseMapByNormTitle.set(normalizeCourseTitle(c.title), c);
  });

  // 1. Collect valid DB candidates from proposedSteps (propose_roadmap) and rawCourses (final_answer)
  const candidateMap = new Map(); // courseIdStr -> { course, reason, order }
  const combinedInput = [
    ...(Array.isArray(proposedSteps) ? proposedSteps : []),
    ...(Array.isArray(rawCourses) ? rawCourses : []),
  ];

  for (const item of combinedInput) {
    if (!item) continue;
    const requestedId = (item.courseId || item.id || '').toString().trim();
    const requestedTitle = normalizeCourseTitle(item.title || item.courseTitle || '');

    // Strict match: exact ObjectId or exact normalized title only
    let matched = courseMapById.get(requestedId);
    if (!matched && requestedTitle) {
      matched = courseMapByNormTitle.get(requestedTitle);
    }
    if (!matched) continue;

    const cid = matched._id.toString();
    const incomingReason = (item.reason || '').trim();
    const existing = candidateMap.get(cid);

    if (!existing) {
      candidateMap.set(cid, {
        course: matched,
        reason: isGenericReason(incomingReason) ? '' : incomingReason,
        order: Number(item.order) || 99,
      });
    } else if (isGenericReason(existing.reason) && !isGenericReason(incomingReason)) {
      existing.reason = incomingReason;
    }
  }

  // 2. If message has structured roadmap steps (e.g. 1..N), align 1-1 with those steps in order!
  const roadmapSteps = extractRoadmapStepsFromMessage(message);
  const validCards = [];
  const usedIds = new Set();
  const usedReasons = new Set();

  if (roadmapSteps.length >= 2) {
    for (const step of roadmapSteps) {
      // Check if step header explicitly says StudyHub does NOT have a course for this step
      const isMissingCourseStep =
        /(?:chưa có khóa|thiếu khóa|không có khóa này|tự học bên ngoài|tài liệu bên ngoài)/i.test(
          step.headerLine
        );
      if (isMissingCourseStep) {
        continue;
      }

      const normStepFull = normalizeCourseTitle(step.fullText);
      const normStepHeader = normalizeCourseTitle(step.headerText);

      // Find best matching published course for this step
      let matchedCourse = null;

      // Tier 1: Exact full normalized title match in step header or step body
      const tier1Matches = published.filter((c) => {
        if (usedIds.has(c._id.toString())) return false;
        const nt = normalizeCourseTitle(c.title);
        return nt.length >= 4 && normStepFull.includes(nt);
      });

      if (tier1Matches.length > 0) {
        // Prefer match in header, then longest title
        tier1Matches.sort((a, b) => {
          const aInHeader = normStepHeader.includes(normalizeCourseTitle(a.title)) ? 1 : 0;
          const bInHeader = normStepHeader.includes(normalizeCourseTitle(b.title)) ? 1 : 0;
          if (aInHeader !== bInHeader) return bInHeader - aInHeader;
          return normalizeCourseTitle(b.title).length - normalizeCourseTitle(a.title).length;
        });
        matchedCourse = tier1Matches[0];
      }

      // Tier 2: Bolded phrase / core title match in step
      if (!matchedCourse) {
        const tier2Matches = published.filter((c) => {
          if (usedIds.has(c._id.toString())) return false;
          return isCourseRelevantToText(c, step.headerLine) || isCourseRelevantToText(c, step.fullText);
        });

        if (tier2Matches.length > 0) {
          // Prefer courses that were also supplied by LLM in candidateMap
          tier2Matches.sort((a, b) => {
            const aCand = candidateMap.has(a._id.toString()) ? 1 : 0;
            const bCand = candidateMap.has(b._id.toString()) ? 1 : 0;
            if (aCand !== bCand) return bCand - aCand;
            const aHeader = isCourseRelevantToText(a, step.headerLine) ? 1 : 0;
            const bHeader = isCourseRelevantToText(b, step.headerLine) ? 1 : 0;
            return bHeader - aHeader;
          });
          matchedCourse = tier2Matches[0];
        }
      }

      if (!matchedCourse) continue;

      const cid = matchedCourse._id.toString();
      usedIds.add(cid);

      // Determine step-specific reason (never generic, never duplicated)
      const candInfo = candidateMap.get(cid);
      let stepReason = candInfo?.reason && !isGenericReason(candInfo.reason) ? candInfo.reason : '';
      const extractedReason = extractReasonFromStepText(step, matchedCourse.title);

      if (!stepReason || usedReasons.has(stepReason.toLowerCase())) {
        stepReason = extractedReason;
      }
      if (usedReasons.has(stepReason.toLowerCase())) {
        stepReason = `Bước ${validCards.length + 1}: ${extractedReason}`;
      }
      usedReasons.add(stepReason.toLowerCase());

      validCards.push(buildEnrichedCard(matchedCourse, stepReason, validCards.length + 1));
    }
  } else {
    // 3. Non-step message (e.g. single_course or paragraph text):
    // Keep only candidates that exist in DB AND are relevant to the message
    const candidatesList = Array.from(candidateMap.values());
    const relevantCandidates = message
      ? candidatesList.filter(({ course }) => isCourseRelevantToText(course, message))
      : candidatesList;

    // Sort by appearance position in message if message is present
    const normMsg = normalizeCourseTitle(message);
    relevantCandidates.sort((a, b) => {
      if (normMsg) {
        const posA = normMsg.indexOf(normalizeCourseTitle(a.course.title));
        const posB = normMsg.indexOf(normalizeCourseTitle(b.course.title));
        if (posA !== -1 && posB !== -1 && posA !== posB) return posA - posB;
      }
      return (a.order || 99) - (b.order || 99);
    });

    for (const cand of relevantCandidates) {
      const cid = cand.course._id.toString();
      if (usedIds.has(cid)) continue;
      usedIds.add(cid);

      let reason = cand.reason && !isGenericReason(cand.reason) ? cand.reason : '';
      if (!reason || usedReasons.has(reason.toLowerCase())) {
        reason = `Trang bị kiến thức thực tế từ khóa học ${cand.course.title}.`;
      }
      usedReasons.add(reason.toLowerCase());
      validCards.push(buildEnrichedCard(cand.course, reason, validCards.length + 1));
    }
  }

  // 4. Card count limits by responseType (max 8 for roadmaps, never 3)
  let finalCards = validCards;

  if (responseType === 'single_course') {
    finalCards = validCards.slice(0, 1);
  } else if (responseType === 'clarify') {
    finalCards = [];
  } else {
    // Roadmaps: match actual number of real courses in roadmap, up to max 8
    finalCards = validCards.slice(0, 8);
  }

  // Strictly re-index order 1..N continuously
  finalCards.forEach((card, idx) => {
    card.order = idx + 1;
  });

  return finalCards;
}

/**
 * Cross-check if course titles in message match the courses array
 */
export function checkCourseMismatch(message, validatedCards) {
  if (!message || validatedCards.length === 0) return false;

  for (const card of validatedCards) {
    if (!isCourseRelevantToText(card, message)) {
      return true;
    }
  }

  return false;
}

/**
 * Synthesizes a structured and detailed roadmap markdown text
 * from propose_roadmap arguments when LLM outputs plain text or times out.
 */
export function synthesizeRoadmapFromProposal(proposalArgs, coursesCatalog = []) {
  if (!proposalArgs) return '';

  const { title, specialization, parentGoal, reasoning, steps, missingCourses } = proposalArgs;
  const courseMap = new Map();
  if (Array.isArray(coursesCatalog)) {
    coursesCatalog.forEach((c) => {
      const idStr = c._id ? c._id.toString() : (c.id ? c.id.toString() : '');
      if (idStr) courseMap.set(idStr, c.title);
    });
  }

  let text = `Chào bạn! Dưới đây là lộ trình học tập được thiết kế chi tiết dành cho bạn:\n\n`;

  if (title) {
    text += `### 🎯 ${title}\n\n`;
  }

  if (reasoning && reasoning.trim()) {
    text += `### 💡 Nguyên tắc & Định hướng lộ trình:\n${reasoning.trim()}\n\n`;
  }

  if (Array.isArray(steps) && steps.length > 0) {
    text += `### 📚 Các giai đoạn học tập chi tiết:\n\n`;
    steps.forEach((st, idx) => {
      const stepNum = st.order || idx + 1;
      const dbCourseTitle = st.courseId ? courseMap.get(st.courseId.toString()) : null;
      const stepTitle = dbCourseTitle ? `**${dbCourseTitle}**` : (st.title || `Giai đoạn ${stepNum}`);
      const levelStr = st.level ? ` (${st.level})` : '';

      text += `#### Bước ${stepNum}: ${stepTitle}${levelStr}\n`;
      if (st.reason) {
        text += `- **Mục tiêu & Lý do:** ${st.reason}\n`;
      }
      text += `\n`;
    });
  }

  if (Array.isArray(missingCourses) && missingCourses.length > 0) {
    text += `> *Ghi chú: Một số học phần nâng cao (${missingCourses.join(', ')}) hiện đang được StudyHub tiếp tục xây dựng thêm.*\n\n`;
  }

  text += `Để lộ trình phù hợp nhất với thời gian của bạn, mỗi ngày bạn có thể dành bao nhiêu tiếng cho việc học? Hãy chia sẻ để mình cùng bạn lên kế hoạch chi tiết hơn nhé!`;

  return text.trim();
}

/**
 * Handle AI Career Advisor Multi-turn Tool & Chat Loop with Streaming
 */
export async function runAIAdvisorChat({
  studentId,
  conversationId = null,
  userMessage,
  history = [],
  io = null,
  onToken = () => {},
  onToolCall = () => {},
  onStructuredData = () => {},
  onCards = () => {},
}) {
  const requestStartTime = Date.now();
  const promptStrategy = process.env.PROMPT_STRATEGY || 'few-shot';

  // 1. Get or create conversation in MongoDB
  let conversation = null;
  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    conversation = await AIChatConversation.findOne({ _id: conversationId, studentId });
  }

  if (!conversation) {
    const previewTitle = userMessage.slice(0, 30).trim() || 'Tư vấn lộ trình học';
    conversation = await AIChatConversation.create({
      studentId: mongoose.Types.ObjectId.isValid(studentId) ? studentId : new mongoose.Types.ObjectId(),
      title: previewTitle,
      messages: [],
    });
  }

  // 2. FAST-PATH CHECK (Immediate, 0 LLM, 0 DB queries)
  const fastPathReply = checkFastPathMessage(userMessage);
  if (fastPathReply) {
    const fastTime = Date.now() - requestStartTime;
    console.log(`[TIMER] Fast-path hit: ${fastTime}ms`);

    conversation.messages.push({
      role: 'user',
      content: userMessage,
      createdAt: new Date(),
    });

    const chunks = fastPathReply.match(/[\s\S]{1,6}/g) || [fastPathReply];
    for (const chunk of chunks) {
      onToken(chunk);
      await new Promise((r) => setTimeout(r, 6));
    }

    conversation.messages.push({
      role: 'assistant',
      content: fastPathReply,
      cards: [],
      toolCalls: [],
      structuredData: null,
      createdAt: new Date(),
    });
    await conversation.save();

    // Log fast path
    try {
      await AdvisorLog.create({
        timestamp: new Date(),
        userId: mongoose.Types.ObjectId.isValid(studentId) ? studentId : null,
        userMessage,
        responseType: 'chitchat',
        courses: [],
        toolsCalled: [],
        stepTimers: { llmCallsMs: 0, toolsMs: 0, totalMs: fastTime },
        model: 'fast-path-regex',
        promptStrategy,
        systemPromptVersion: SYSTEM_PROMPT_VERSION,
        hasCourseMismatch: false,
        rawAssistantResponse: fastPathReply,
      });
    } catch (logErr) {
      console.warn('[AdvisorLog] Error saving fast-path log:', logErr.message);
    }

    return {
      conversationId: conversation._id.toString(),
      content: fastPathReply,
      cards: [],
      structuredData: null,
    };
  }

  // 3. PREPARE AGENT CONTEXT WITH CONDENSED CATALOG (Prefix cachable)
  const [allCourses, careerGoals, allRoadmaps, pendingProps] = await Promise.all([
    getCachedPublishedCourses(),
    getActiveCareerGoals(),
    getCachedPublishedRoadmaps(),
    AIRoadmapProposal.find({ status: 'pending' })
      .select('_id title parentGoal roleSlug requestCount')
      .lean(),
  ]);

  const coursesSummary = (allCourses || []).map((c) => {
    const isCorruptedCat = (c.category || '').includes('Kiểm thử phần mềm, Lập trình hướng đối tượng');
    const cleanCat = isCorruptedCat ? 'Chuyên môn' : c.category || 'Chuyên môn';
    return {
      id: c._id.toString(),
      title: c.title,
      level: c.level || 'Sơ cấp',
      category: cleanCat,
    };
  });

  const approvedRoadmapsSummary = (allRoadmaps || []).map((r) => ({
    id: r._id.toString(),
    title: r.title,
    targetRole: r.targetRole || r.title,
    slug: r.slug || '',
  }));

  const pendingProposalsSummary = (pendingProps || []).map((p) => ({
    id: p._id.toString(),
    title: p.title,
    parentGoal: p.parentGoal || p.roleSlug || '',
    requestCount: p.requestCount || 1,
  }));

  const systemPromptContent = buildSystemPrompt({
    coursesSummary,
    careerGoals,
    approvedRoadmaps: approvedRoadmapsSummary,
    pendingProposals: pendingProposalsSummary,
    strategy: promptStrategy,
  });

  const messages = [{ role: 'system', content: systemPromptContent }];

  const recentHistory = Array.isArray(history) && history.length > 0 ? history : conversation.messages || [];
  recentHistory.slice(-8).forEach((h) => {
    if (h.role === 'user' || h.role === 'assistant') {
      messages.push({ role: h.role, content: h.content || '' });
    }
  });

  messages.push({ role: 'user', content: userMessage });

  conversation.messages.push({
    role: 'user',
    content: userMessage,
    createdAt: new Date(),
  });
  await conversation.save();

  // 4. MULTI-TURN TOOL-CALLING AGENT LOOP
  const MAX_AGENT_LOOPS = 5;
  let loopCount = 0;
  let executedToolTurns = 0;
  const toolsCalled = [];
  let totalLlmMs = 0;
  let totalToolsMs = 0;
  let trackedProposalId = null;
  let trackedProposalArgs = null;
  let trackedRoadmapGoal = null;

  let parsedOutput = {
    intent: {
      parentGoal: null,
      specialization: '',
      studentLevel: 'Chưa rõ',
      hoursPerWeek: null,
      confidence: 0.5,
    },
    response_type: 'clarify',
    proposalId: null,
    message: '',
    courses: [],
  };
  let validatedCards = [];
  let rawAssistantContent = '';
  let parseErrorMsg = '';
  let isRawJsonBlocked = false;

  const TIMEOUT_MS = 75000;
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('AI Agent execution timeout (75s)')), TIMEOUT_MS)
  );

  const finalAnswerOnlyTools = AI_TOOLS_DEFINITIONS.filter(
    (t) => t.function?.name === 'final_answer'
  );

  const agentExecution = async () => {
    while (loopCount < MAX_AGENT_LOOPS) {
      loopCount++;
      console.log(`[AI Advisor] Loop ${loopCount}/${MAX_AGENT_LOOPS}: Querying LLM...`);

      // Giới hạn công cụ: Chỉ cho phép gọi domain tools tối đa 2 turns hoặc khi chưa có proposal
      const allowDomainTools = !trackedProposalArgs && executedToolTurns < 2 && loopCount < 3;
      const toolsToPass = allowDomainTools ? AI_TOOLS_DEFINITIONS : finalAnswerOnlyTools;

      if (!allowDomainTools && !messages.some((m) => m._isFinalPrompt)) {
        messages.push({
          role: 'system',
          content:
            'Dữ liệu tra cứu hệ thống đã đầy đủ. BÂY GIỜ BẮT BUỘC gọi công cụ final_answer (với đầy đủ intent, response_type, message, courses) để xuất câu trả lời hoàn chỉnh, chi tiết cho học viên. Tuyệt đối không gọi thêm công cụ tra cứu nào khác.',
          _isFinalPrompt: true,
        });
      }

      const llmCallStartTime = Date.now();
      const response = await beeknoeeClient.chatCompletion({
        messages,
        tools: toolsToPass,
        tool_choice: 'auto',
        stream: false,
        temperature: 0.2,
        max_tokens: 4096,
      });
      const llmDuration = Date.now() - llmCallStartTime;
      totalLlmMs += llmDuration;
      console.log(`[TIMER] Loop ${loopCount} - LLM call: ${llmDuration}ms`);

      const assistantMessage = response?.choices?.[0]?.message;
      console.log(`[AI Advisor] Loop ${loopCount} choice 0:`, JSON.stringify(response?.choices?.[0], null, 2));
      if (!assistantMessage) {
        console.warn(`[AI Advisor] No assistant message returned in Loop ${loopCount}`);
        break;
      }

      const toolCalls = extractToolCallsFromAssistantMessage(assistantMessage);

      // CASE A: Tool Calls requested
      if (toolCalls && Array.isArray(toolCalls) && toolCalls.length > 0) {
        // 1. Check if LLM called final_answer tool
        const finalAnswerCall = toolCalls.find(
          (tc) => (tc.function?.name || tc.name) === 'final_answer'
        );
        if (finalAnswerCall) {
          let rawArgs = finalAnswerCall.function?.arguments || finalAnswerCall.arguments || {};
          let parsedArgs = {};
          if (typeof rawArgs === 'string') {
            try {
              parsedArgs = JSON.parse(rawArgs);
            } catch {
              parsedArgs = parseStructuredOutput(rawArgs);
            }
          } else {
            parsedArgs = rawArgs;
          }

          parsedOutput = normalizeStructuredOutput(parsedArgs);
          rawAssistantContent = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs);
          break; // Final structured response achieved!
        }

        // 2. Otherwise execute standard domain tools
        executedToolTurns++;
        messages.push({
          role: 'assistant',
          content: assistantMessage.content || '',
          tool_calls: toolCalls,
        });

        const toolStartTimes = Date.now();
        console.log(`[AI Advisor] Executing ${toolCalls.length} tool(s) in parallel...`);

        const toolExecutionPromises = toolCalls.map(async (tCall) => {
          const fnName = tCall.function?.name;
          let fnArgs = {};
          try {
            fnArgs =
              typeof tCall.function?.arguments === 'string'
                ? JSON.parse(tCall.function?.arguments || '{}')
                : tCall.function?.arguments || {};
          } catch {
            fnArgs = {};
          }

          const statusText = getToolStatusText(fnName, fnArgs);
          onToolCall({ name: fnName, args: fnArgs, statusText });

          const tSingleStart = Date.now();
          let toolResult = {};
          try {
            toolResult = await executeAITool(fnName, fnArgs, { studentId, userMessage, io });
            if (fnName === 'propose_roadmap') {
              trackedProposalArgs = fnArgs;
              if (toolResult.proposalId) {
                trackedProposalId = toolResult.proposalId;
              }
            } else if (fnName === 'find_similar_roadmaps' && fnArgs.parentGoal) {
              trackedRoadmapGoal = fnArgs.parentGoal;
            }
          } catch (tErr) {
            console.error(`[AI Advisor] Tool execution error for "${fnName}":`, tErr.message);
            toolResult = { error: tErr.message || 'Lỗi khi thực thi công cụ' };
          }
          const tSingleDuration = Date.now() - tSingleStart;

          toolsCalled.push({
            name: fnName,
            args: fnArgs,
            durationMs: tSingleDuration,
          });

          return {
            tool_call_id: tCall.id || `call_${Date.now()}`,
            name: fnName,
            content: JSON.stringify(toolResult),
          };
        });

        const toolResults = await Promise.all(toolExecutionPromises);
        totalToolsMs += Date.now() - toolStartTimes;

        toolResults.forEach((tr) => {
          messages.push({
            role: 'tool',
            tool_call_id: tr.tool_call_id,
            name: tr.name,
            content: tr.content,
          });
        });

        continue;
      }

      // CASE B: LLM returned text instead of calling final_answer
      rawAssistantContent = (assistantMessage.content || assistantMessage.reasoning_content || '').trim();
      console.log(`[AI Advisor] Loop ${loopCount} CASE B rawAssistantContent (length: ${rawAssistantContent.length}):\n${rawAssistantContent.slice(0, 300)}...`);
      parsedOutput = parseStructuredOutput(rawAssistantContent);

      const isRawJsonInMessage =
        parsedOutput.message.trim().startsWith('{') ||
        parsedOutput.message.includes('"response_type"') ||
        parsedOutput.message.includes('"parentGoal"');

      // Nếu LLM đã viết câu trả lời phân tích tiếng Việt chi tiết (> 40 ký tự) không phải JSON thô:
      if (rawAssistantContent && !isRawJsonInMessage && rawAssistantContent.length > 40) {
        parsedOutput.message = sanitizeAssistantText(rawAssistantContent);
        parsedOutput.parsedSuccessfully = true;
        break; // Dùng trực tiếp câu trả lời của AI, không retry gây chậm/timeout!
      }

      if ((isRawJsonInMessage || !parsedOutput.parsedSuccessfully) && loopCount < MAX_AGENT_LOOPS) {
        console.warn(
          '[AI Advisor] LLM outputted text/raw JSON instead of final_answer. Retrying 1 time with strict instruction...'
        );
        messages.push({
          role: 'assistant',
          content: rawAssistantContent,
        });
        messages.push({
          role: 'user',
          content:
            'Hệ thống yêu cầu xuất kết quả theo schema chuẩn. BẮT BUỘC gọi công cụ final_answer với đầy đủ: intent, response_type, message, courses. Tuyệt đối không viết JSON thô trong text.',
        });

        try {
          const retryRes = await beeknoeeClient.chatCompletion({
            messages,
            tools: finalAnswerOnlyTools,
            tool_choice: 'auto',
            stream: false,
            temperature: 0.1,
            max_tokens: 4096,
          });
          const retryMsg = retryRes?.choices?.[0]?.message;
          const retryTools = extractToolCallsFromAssistantMessage(retryMsg);
          const retryFinalAnswer = retryTools?.find(
            (tc) => (tc.function?.name || tc.name) === 'final_answer'
          );
          if (retryFinalAnswer) {
            let rArgs = retryFinalAnswer.function?.arguments || retryFinalAnswer.arguments || {};
            let pArgs = typeof rArgs === 'string' ? JSON.parse(rArgs) : rArgs;
            parsedOutput = normalizeStructuredOutput(pArgs);
            rawAssistantContent = typeof rArgs === 'string' ? rArgs : JSON.stringify(rArgs);
          } else if (retryMsg?.content) {
            const retryParsed = parseStructuredOutput(retryMsg.content);
            if (retryParsed.parsedSuccessfully) {
              parsedOutput = retryParsed;
              rawAssistantContent = retryMsg.content;
            } else {
              parseErrorMsg = 'Failed to parse JSON after 1-time retry';
            }
          }
        } catch (retryErr) {
          console.warn('[AI Advisor] 1-time retry failed:', retryErr.message);
          parseErrorMsg = retryErr.message;
        }
      }

      break;
    }
  };

  try {
    await Promise.race([agentExecution(), timeoutPromise]);
  } catch (err) {
    console.error('[AI Advisor] Agent execution error:', err.message);
  }

  const totalDuration = Date.now() - requestStartTime;

  // Phục hồi lộ trình từ propose_roadmap nếu parsedOutput.message rỗng hoặc là câu chào hoặc quá ngắn
  const isMessageInvalidOrGreeting =
    !parsedOutput.message ||
    !parsedOutput.message.trim() ||
    parsedOutput.message.includes('Xin chào! Tôi có thể giúp gì cho bạn?') ||
    parsedOutput.message.length < 50;

  if (isMessageInvalidOrGreeting && trackedProposalArgs) {
    console.log('[AI Advisor] Rescuing detailed roadmap message from trackedProposalArgs...');
    const allPublishedCourses = await Course.find({ status: 'published' }).lean();
    parsedOutput.message = synthesizeRoadmapFromProposal(trackedProposalArgs, allPublishedCourses);
    parsedOutput.response_type = 'roadmap_generated';
    if (!parsedOutput.courses || parsedOutput.courses.length === 0) {
      parsedOutput.courses = trackedProposalArgs.steps || [];
    }
  }

  if (!parsedOutput.message.trim()) {
    parsedOutput.message =
      'Xin lỗi bạn, trợ lý AI đang gặp gián đoạn tạm thời khi xử lý dữ liệu. Bạn vui lòng gửi lại câu hỏi giúp mình nhé!';
    parsedOutput.response_type = 'clarify';
  }

  // ── 1. OUTPUT GUARD (Chặn và xử lý lại nếu message bắt đầu bằng "{" hoặc chứa key JSON) ──
  const preGuardMessage = parsedOutput.message;
  parsedOutput.message = applyOutputGuard(parsedOutput.message);
  if (preGuardMessage !== parsedOutput.message && parsedOutput.message.includes('trục trặc')) {
    isRawJsonBlocked = true;
    if (!parseErrorMsg) parseErrorMsg = 'Blocked raw JSON in message via Output Guard';
  }

  // ── 1b. HYDRATE INTENT, RESPONSE_TYPE & COURSES FROM TOOL CALLS IF LLM RETURNED PLAIN TEXT ──
  if (!parsedOutput.intent) {
    parsedOutput.intent = {
      parentGoal: null,
      specialization: '',
      studentLevel: 'Chưa rõ',
      hoursPerWeek: null,
      confidence: 0.5,
    };
  }
  if (!parsedOutput.intent.parentGoal || parsedOutput.intent.parentGoal === 'null') {
    const recoveredGoal = trackedProposalArgs?.parentGoal || trackedRoadmapGoal || null;
    if (recoveredGoal) {
      parsedOutput.intent.parentGoal = recoveredGoal;
      parsedOutput.intent.confidence = Math.max(parsedOutput.intent.confidence || 0.5, 0.9);
    }
  }
  if (!parsedOutput.intent.specialization && trackedProposalArgs?.specialization) {
    parsedOutput.intent.specialization = trackedProposalArgs.specialization;
  }
  if (
    (!parsedOutput.courses || parsedOutput.courses.length === 0) &&
    Array.isArray(trackedProposalArgs?.steps) &&
    trackedProposalArgs.steps.length > 0
  ) {
    parsedOutput.courses = trackedProposalArgs.steps;
  }

  // ── 2. ADVICE & VAGUE CAPABILITY QUERY IDENTIFICATION (LỖI 2) ──
  const userMsgLower = userMessage.toLowerCase();
  const isRoadmapRequest = /(lộ trình|roadmap|road map|từ con số 0|từ số 0|bắt đầu từ 0)/i.test(userMsgLower);
  const isAdviceQuery =
    !isRoadmapRequest &&
    (parsedOutput.response_type === 'advice' ||
      /(yếu code|sợ lập trình|học không vào|gõ code sao cho nhớ|mỗi ngày \d+ tiếng|nản khi học|phương pháp học|tập luyện ra sao|học code hoài)/i.test(
        userMsgLower
      ));

  const specificDomainRegex =
    /\b(cloud|aws|azure|gcp|devops|docker|kubernetes|linux|network|mạng máy tính|kỹ sư mạng|sysadmin|system admin|frontend|front-end|backend|back-end|fullstack|full-stack|react|reactjs|vue|angular|nextjs|node\.?js|javascript|typescript|html|css|java|spring|python|django|flask|fastapi|golang|php|laravel|\.net|c#|asp\.net|c\+\+|mobile|android|ios|flutter|react native|data|dữ liệu|sql|power\s*bi|tableau|data analyst|data engineer|data science|machine learning|deep learning|ai|trí tuệ nhân tạo|mlops|nlp|computer vision|pytorch|scikit|pandas|numpy|security|cyber|bảo mật|an toàn thông tin|pentest|pentester|soc|tester|testing|kiểm thử|qa|qc|automation test|manual test|selenium|business analyst|\bba\b|phân tích nghiệp vụ|product manager|product owner|\bpm\b|\bpo\b|scrum|agile|brd|srs|ui|ux|figma|thiết kế giao diện|iot|embedded|nhúng|robotics|robot|vi điều khiển|phần cứng|game|unity|unreal)\b/i;
  const hasSpecificDomainInQuery = specificDomainRegex.test(userMsgLower);
  const effectiveGoal = parsedOutput.intent?.parentGoal;

  const isGeneralBeginner =
    !isAdviceQuery &&
    !hasSpecificDomainInQuery &&
    (isRoadmapRequest ||
      parsedOutput.response_type.startsWith('roadmap_') ||
      /chưa biết gì|người mới|bắt đầu từ đâu|mất gốc/i.test(userMsgLower)) &&
    (!effectiveGoal ||
      effectiveGoal === 'it-fundamentals' ||
      effectiveGoal === 'null' ||
      effectiveGoal === 'general-it');

  if (isAdviceQuery) {
    if (parsedOutput.response_type !== 'chitchat' && parsedOutput.response_type !== 'out_of_scope') {
      parsedOutput.response_type = 'advice';
    }
    parsedOutput.intent = {
      parentGoal: null,
      specialization: '',
      studentLevel: parsedOutput.intent?.studentLevel || 'Sơ cấp',
      hoursPerWeek: parsedOutput.intent?.hoursPerWeek || null,
      confidence: 0.3,
    };
    parsedOutput.courses = [];
    parsedOutput.proposalId = null;
    trackedProposalId = null;
    validatedCards = [];
  } else {
    // If roadmap steps exist in message or propose_roadmap was called, ensure response_type is roadmap_*
    const hasStepsInText = extractRoadmapStepsFromMessage(parsedOutput.message).length >= 2;
    if (
      (isGeneralBeginner || isRoadmapRequest || trackedProposalArgs || hasStepsInText) &&
      (parsedOutput.response_type === 'advice' || parsedOutput.response_type === 'clarify')
    ) {
      parsedOutput.response_type = 'roadmap_generated';
    }

    if (isGeneralBeginner) {
      parsedOutput.intent.parentGoal = parsedOutput.intent.parentGoal || 'it-fundamentals';
      parsedOutput.intent.specialization = parsedOutput.intent.specialization || 'IT Nền tảng';
      parsedOutput.intent.confidence = 0.85;
    }

    // Validate & enrich courses from DB (strict 1-1 step alignment, no random fallback)
    const allPublished = await Course.find({ status: 'published' }).lean();
    validatedCards = await validateAndEnrichCourses(
      parsedOutput.courses,
      parsedOutput.response_type,
      allPublished,
      {
        message: parsedOutput.message,
        proposedSteps: trackedProposalArgs?.steps || [],
      }
    );
  }

  // ── 3. BACKEND PROPOSAL GUARD (Chỉ gửi proposal khi student nêu rõ mục tiêu nghề nghiệp hoặc cần lộ trình người mới) ──
  let autoCreatedByGuard = false;
  let hasApprovedRoadmap = false;

  if (!isAdviceQuery) {
    let parentGoal = parsedOutput.intent?.parentGoal || '';
    if ((!parentGoal || parentGoal === 'null') && parsedOutput.response_type.startsWith('roadmap_')) {
      const combinedText = `${userMessage} ${parsedOutput.message}`.toLowerCase();
      const GOAL_INFER_MAP = [
        { key: 'business-analysis', name: 'Business Analyst', re: /\b(business analyst|phân tích nghiệp vụ|brd|srs|user stories)\b/i },
        { key: 'data-analytics', name: 'Data Analyst', re: /\b(data analyst|data analytics|phân tích dữ liệu|power bi|tableau)\b/i },
        { key: 'web-development', name: 'Lập trình Web', re: /\b(fullstack|full-stack|frontend|backend|lập trình web|react|node\.?js)\b/i },
        { key: 'artificial-intelligence', name: 'Trí tuệ Nhân tạo (AI)', re: /\b(machine learning|deep learning|trí tuệ nhân tạo|data science|\bai\b)\b/i },
        { key: 'mobile-development', name: 'Lập trình Di động', re: /\b(mobile|android|ios|flutter|react native)\b/i },
        { key: 'devops-cloud', name: 'DevOps & Cloud', re: /\b(devops|cloud|docker|kubernetes|aws)\b/i },
        { key: 'cyber-security', name: 'An toàn Thông tin', re: /\b(cyber security|an toàn thông tin|an ninh mạng|bảo mật|pentest)\b/i },
        { key: 'software-testing', name: 'Kiểm thử Phần mềm (QA/QC)', re: /\b(tester|kiểm thử|qa|qc|automation test)\b/i },
        { key: 'ui-ux-design', name: 'Thiết kế UI/UX', re: /\b(ui\/ux|ui ux|figma|thiết kế giao diện)\b/i },
        { key: 'game-development', name: 'Lập trình Game', re: /\b(game|unity|unreal)\b/i },
      ];
      const matchedGoal = GOAL_INFER_MAP.find((g) => g.re.test(combinedText));
      if (matchedGoal) {
        parentGoal = matchedGoal.key;
        parsedOutput.intent.parentGoal = matchedGoal.key;
        if (!parsedOutput.intent.specialization) {
          parsedOutput.intent.specialization = matchedGoal.name;
        }
        if (!parsedOutput.intent.confidence || parsedOutput.intent.confidence < 0.7) {
          parsedOutput.intent.confidence = 0.85;
        }
      }
    }
    const confidence = parsedOutput.intent?.confidence ?? 0.8;

    if (parentGoal && parentGoal !== 'null') {
      const approvedMatches = await findSimilarRoadmapsService(parentGoal);
      if (approvedMatches.approvedRoadmaps && approvedMatches.approvedRoadmaps.length > 0) {
        hasApprovedRoadmap = true;
      }
    } else if (isGeneralBeginner) {
      const approvedMatches = await findSimilarRoadmapsService('it-fundamentals');
      if (approvedMatches.approvedRoadmaps && approvedMatches.approvedRoadmaps.length > 0) {
        hasApprovedRoadmap = true;
      }
    }

    if (hasApprovedRoadmap) {
      if (parsedOutput.response_type === 'roadmap_generated') {
        parsedOutput.response_type = 'roadmap_existing';
      }
      parsedOutput.proposalId = null;
      trackedProposalId = null;
    } else if (
      (isGeneralBeginner || (parentGoal && parentGoal !== 'null' && confidence >= 0.7)) &&
      parsedOutput.response_type.startsWith('roadmap_')
    ) {
      const hasCards = validatedCards.length > 0;
      if (hasCards && !parsedOutput.proposalId && !trackedProposalId) {
        console.log(`[Backend Guard] Auto-creating proposal for ${isGeneralBeginner ? 'general beginner roadmap' : `parentGoal "${parentGoal}"`}...`);
        try {
          const guardResult = await createOrMergeRoadmapProposal({
            parentGoal: isGeneralBeginner ? (parentGoal || 'it-fundamentals') : parentGoal,
            specialization: parsedOutput.intent?.specialization || (isGeneralBeginner ? 'IT Nền tảng' : ''),
            title: isGeneralBeginner
              ? 'Lộ trình IT Nền tảng Cho Người Mới Bắt Đầu'
              : `Lộ trình ${parsedOutput.intent?.specialization || parentGoal}`,
            description: parsedOutput.message || '',
            steps: validatedCards,
            studentId,
            userMessage,
            autoCreatedByGuard: true,
          });
          parsedOutput.proposalId = guardResult.proposalId;
          trackedProposalId = guardResult.proposalId;
          autoCreatedByGuard = true;
        } catch (guardErr) {
          console.warn('[Backend Guard] Failed to auto-create proposal:', guardErr.message);
        }
      }
    }
  }

  // ── 4. WORDING CONSISTENCY ENFORCEMENT & BEGINNER CLEANUP ──
  if (isGeneralBeginner) {
    parsedOutput.message = cleanBeginnerRoadmapMessage(parsedOutput.message, true);
  }

  const currentProposalId = parsedOutput.proposalId || trackedProposalId || null;
  const wordingResult = fixWordingContradictions({
    message: parsedOutput.message,
    hasApprovedRoadmap,
    currentProposalId,
    isAdvice: isAdviceQuery,
  });
  parsedOutput.message = wordingResult.cleanMessage;
  const hasWordingMismatch = wordingResult.hasWordingMismatch;
  const hasRoadmapMismatch = wordingResult.hasRoadmapMismatch;

  // Cross-check course mismatch
  const hasCourseMismatch = checkCourseMismatch(parsedOutput.message, validatedCards);

  // ── 5. STREAM CLEAN TEXT TO FRONTEND (Guaranteed NO raw JSON ever sent) ──
  const streamChunks = parsedOutput.message.match(/[\s\S]{1,8}/g) || [parsedOutput.message];
  for (const ch of streamChunks) {
    onToken(ch);
    await new Promise((r) => setTimeout(r, 6));
  }

  // Emit cards and structured data
  onCards(validatedCards);
  onStructuredData({
    type: parsedOutput.response_type,
    proposalId: currentProposalId,
    parentGoal: parsedOutput.intent?.parentGoal || null,
    courses: validatedCards,
  });

  // ── 6. LOG INTO AdvisorLog (Với parseError, rawAssistantResponse, hasRawJsonBlocked) ──
  try {
    await AdvisorLog.create({
      timestamp: new Date(),
      userId: mongoose.Types.ObjectId.isValid(studentId) ? studentId : null,
      userMessage,
      responseType: parsedOutput.response_type,
      parentGoal: parsedOutput.intent?.parentGoal || '',
      specialization: parsedOutput.intent?.specialization || '',
      proposalCreated: !!currentProposalId,
      proposalId:
        currentProposalId && mongoose.Types.ObjectId.isValid(currentProposalId)
          ? currentProposalId
          : null,
      autoCreatedByGuard,
      hasRoadmapMismatch,
      hasWordingMismatch,
      hasCourseMismatch,
      hasRawJsonBlocked: isRawJsonBlocked,
      parseError: parseErrorMsg || '',
      courses: validatedCards.map((c) => ({
        courseId: c.id,
        order: c.order,
        reason: c.reason,
      })),
      toolsCalled,
      stepTimers: {
        llmCallsMs: totalLlmMs,
        toolsMs: totalToolsMs,
        totalMs: totalDuration,
      },
      model: process.env.AI_MODEL || 'claude-haiku-5-5',
      promptStrategy,
      systemPromptVersion: SYSTEM_PROMPT_VERSION,
      rawAssistantResponse: rawAssistantContent,
    });
  } catch (logErr) {
    console.warn('[AdvisorLog] Failed to save log:', logErr.message);
  }

  // Save assistant message to conversation
  conversation.messages.push({
    role: 'assistant',
    content: parsedOutput.message,
    cards: validatedCards,
    toolCalls: toolsCalled,
    structuredData: {
      type: parsedOutput.response_type,
      proposalId: currentProposalId,
      parentGoal: parsedOutput.intent?.parentGoal || null,
      courses: validatedCards,
    },
    createdAt: new Date(),
  });
  await conversation.save();

  return {
    conversationId: conversation._id.toString(),
    content: parsedOutput.message,
    cards: validatedCards,
    proposalId: currentProposalId,
    intent: parsedOutput.intent,
    structuredData: {
      type: parsedOutput.response_type,
      proposalId: currentProposalId,
      parentGoal: parsedOutput.intent?.parentGoal || null,
      courses: validatedCards,
    },
  };
}

export default {
  runAIAdvisorChat,
  synthesizeRoadmapFromProposal,
  checkFastPathMessage,
  extractToolCallsFromAssistantMessage,
  sanitizeAssistantText,
  normalizeStructuredOutput,
  parseStructuredOutput,
  applyOutputGuard,
  fixWordingContradictions,
  validateAndEnrichCourses,
  checkCourseMismatch,
};
