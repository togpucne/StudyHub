/**
 * QueryGuard Engine - Multi-layered Security & Validation for MongoDB Aggregation
 * Ensures zero data mutation, prevents indirect injection, and restricts access to approved schemas.
 */
import {
  resolveCollectionName,
  getRealMongoCollectionName,
} from './collectionRegistry.js';

export const COLLECTION_FIELD_WHITELIST = {
  student_transactions: [
    '_id', 'code', 'studentId', 'studentName', 'courseId', 'courseTitle',
    'teacherId', 'teacherName', 'originalPrice', 'discountAmount', 'receivedAmount',
    'status', 'promoCode', 'paymentMethod', 'createdAt', 'updatedAt'
  ],
  users: [
    '_id', 'full_name', 'email', 'role', 'status', 'major', 'degree',
    'specialties', 'fieldId', 'level', 'xp', 'totalXp', 'coinBalance',
    'streakCount', 'is_online', 'last_login', 'last_active_at', 'lastActiveAt',
    'onboarding_survey', 'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  courses: [
    '_id', 'title', 'subtitle', 'code', 'category', 'subCategory', 'language',
    'duration', 'totalHours', 'fieldIds', 'created_by', 'instructorName',
    'instructorTitle', 'price', 'originalPrice', 'coin', 'isFree', 'badge',
    'level', 'status', 'isPrivate', 'primaryTopic', 'studentsCount',
    'enrolledStudents', 'rating', 'ratingCount', 'finalQuizId', 'finalQuizTitle',
    'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  fields: [
    '_id', 'name', 'slug', 'description', 'icon', 'isActive', 'status',
    'isTeacherProposed', 'created_by', 'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  subjects: [
    '_id', 'name', 'code', 'description', 'thumbnail', 'status', 'created_by',
    'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  quiz_attempts: [
    '_id', 'quiz_id', 'student_id', 'course_id', 'status', 'score',
    'correct_count', 'total_questions', 'duration_taken', 'submitted_at',
    'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  quizzes: [
    '_id', 'title', 'project_code', 'description', 'quiz_type', 'course_id',
    'duration', 'duration_unit', 'max_score', 'difficulty', 'language',
    'question_count', 'shuffle_questions', 'status', 'start_date', 'end_date',
    'created_by', 'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  roadmaps: [
    '_id', 'title', 'slug', 'targetRole', 'minRequiredCourses', 'certificateId',
    'certificateTitle', 'description', 'status', 'steps', 'createdAt', 'updatedAt'
  ],
  issued_certificates: [
    '_id', 'student_id', 'student_name', 'cert_type', 'reference_id',
    'reference_title', 'certificate_template_id', 'issuer_id', 'issuer_name',
    'grade', 'gpa', 'letter_grade', 'is_revoked', 'revoked_reason', 'revoked_at',
    'is_reissued', 'issue_date', 'created_at', 'updated_at', 'createdAt', 'updatedAt'
  ],
  coupons: [
    '_id', 'code', 'title', 'description', 'discount_type', 'discount_value',
    'min_order_value', 'max_discount_amount', 'usage_limit', 'used_count',
    'start_date', 'end_date', 'status', 'created_at', 'updated_at'
  ],
  vouchers: [
    '_id', 'name', 'coin', 'discount_type', 'discount_value', 'discount_display',
    'limit_type', 'limit_value', 'redeemed', 'min_order_value', 'max_discount_amount',
    'valid_days', 'status', 'created_at', 'updated_at'
  ],
  teacher_withdrawals: [
    '_id', 'code', 'teacherId', 'teacherName', 'amount', 'status',
    'isAutoPayout', 'autoReason', 'requestDate', 'createdAt', 'updatedAt'
  ],
  exam_events: [
    '_id', 'name', 'type', 'period', 'month', 'fields', 'duration',
    'teacherDeadline', 'studentStart', 'studentEnd', 'note', 'status',
    'rewardCoinTop1', 'rewardsDistributed', 'rewardsDistributedAt',
    'deleted_at', 'createdBy', 'created_at', 'updated_at'
  ],
  adminwallets: [
    '_id', 'commissionConfig', 'totalPlatformVolume', 'totalPaidToTeachers',
    'totalPlatformFeesCollected', 'createdAt', 'updatedAt'
  ],
  orders: [
    '_id', 'studentId', 'courseId', 'originalAmount', 'discountAmount',
    'finalAmount', 'paymentMethod', 'status', 'resultCode', 'message',
    'paidAt', 'createdAt', 'updatedAt'
  ],
  sepaypayments: [
    '_id', 'userId', 'courseId', 'courseIds', 'amount', 'originalAmount',
    'discountAmount', 'mainCode', 'status', 'expiresAt', 'sepayGateway',
    'paidAt', 'couponCode', 'createdAt', 'updatedAt'
  ],
  certificates: [
    '_id', 'teacher_id', 'title', 'template_id', 'color_id', 'course_name',
    'issue_date', 'instructor_name', 'course_ids', 'status', 'type',
    'created_at', 'updated_at'
  ],
  monthlyexams: [
    '_id', 'teacher', 'teacherName', 'eventId', 'fieldId', 'field',
    'course', 'courseId', 'month', 'deadline', 'duration', 'passScore',
    'examType', 'note', 'matrix', 'status', 'submittedAt', 'reviseNote',
    'created_at', 'updated_at'
  ],
  questionbanks: [
    '_id', 'subject_id', 'field_id', 'course_id', 'title', 'description',
    'bank_type', 'status', 'created_by', 'created_at', 'updated_at'
  ],
  questions: [
    '_id', 'bank_id', 'question_type', 'content', 'difficulty', 'max_score',
    'status', 'created_by', 'created_at', 'updated_at'
  ],
  instructorreviews: [
    '_id', 'instructorId', 'userId', 'userName', 'courseTitle', 'rating',
    'comment', 'helpfulCount', 'date', 'created_at', 'updated_at'
  ],
  flashcardsets: [
    '_id', 'owner_id', 'course_id', 'course_ids', 'title', 'description',
    'visibility', 'source', 'total_cards', 'total_views', 'total_learns',
    'created_at', 'updated_at'
  ],
  flashcardcards: [
    '_id', 'set_id', 'front', 'back', 'order_no', 'created_at', 'updated_at'
  ],
  aicourseproposals: [
    '_id', 'title', 'normalizedTitle', 'canonicalTopic', 'aliases', 'description',
    'reason', 'category', 'level', 'targetAudience', 'estimatedDuration',
    'status', 'demandCount', 'distinctStudentCount', 'sourceRoadmapProposalId',
    'assignedTeacherId', 'createdCourseId', 'createdAt', 'updatedAt'
  ],
  airoadmapproposals: [
    '_id', 'roleSlug', 'parentGoal', 'specialization', 'minRequiredCourses',
    'autoCreatedByGuard', 'baseRoadmapId', 'goalKey', 'goalText',
    'canonicalTopic', 'title', 'description', 'targetRole', 'status',
    'demandCount', 'requestCount', 'distinctStudentCount', 'approvedRoadmapId',
    'generatedBy', 'reviewedBy', 'reviewedAt', 'createdAt', 'updatedAt'
  ],
  aicareerintents: [
    '_id', 'studentId', 'rawText', 'normalizedRole', 'matchedRoadmapId', 'createdAt'
  ],
  career_goals: [
    '_id', 'key', 'name', 'parentGoal', 'aliases', 'description',
    'status', 'createdAt', 'updatedAt'
  ],
  advisor_logs: [
    '_id', 'timestamp', 'userId', 'userMessage', 'responseType', 'parseError',
    'hasRawJsonBlocked', 'stepTimers', 'model', 'promptStrategy',
    'systemPromptVersion', 'parentGoal', 'specialization', 'proposalCreated',
    'proposalId', 'autoCreatedByGuard', 'hasRoadmapMismatch', 'hasWordingMismatch',
    'hasCourseMismatch', 'createdAt', 'updatedAt'
  ],
  aichatconversations: [
    '_id', 'studentId', 'title', 'messages', 'createdAt', 'updatedAt'
  ],
  aiconversations: [
    '_id', 'teacher', 'title', 'documents', 'messages', 'createdAt', 'updatedAt'
  ],
  knowledgechunks: [
    '_id', 'documentTitle', 'category', 'chunkIndex', 'tokenCount',
    'source', 'metadata', 'createdAt', 'updatedAt'
  ],
  conversations: [
    '_id', 'courseId', 'enrolledCourseIds', 'studentId', 'teacherId',
    'lastMessage', 'lastSenderId', 'lastMessageTime', 'unreadCountStudent',
    'unreadCountTeacher', 'createdAt', 'updatedAt'
  ],
  messages: [
    '_id', 'conversationId', 'senderId', 'senderRole', 'type', 'text',
    'isRead', 'isRecalled', 'createdAt', 'updatedAt'
  ],
  notifications: [
    '_id', 'userId', 'targetRole', 'title', 'message', 'type', 'link',
    'isRead', 'createdAt', 'updatedAt'
  ],
  drivefiles: [
    '_id', 'driveSettingId', 'googleFileId', 'fileName', 'mimeType',
    'fileSize', 'ownerType', 'ownerId', 'module', 'uploadedBy',
    'createdAt', 'updatedAt'
  ],
  resources: [
    '_id', 'key', 'name', 'group', 'path', 'has_crud', 'allowed_levels',
    'portal_scope', 'created_at', 'updated_at'
  ],
  rolepermissions: [
    '_id', 'role', 'resource_key', 'level', 'created_at', 'updated_at'
  ],
  userpermissionoverrides: [
    '_id', 'user_id', 'resource_key', 'level', 'updated_by', 'created_at', 'updated_at'
  ],
  permissionauditlogs: [
    '_id', 'actor_id', 'target_type', 'target_role', 'target_user_id',
    'resource_key', 'old_level', 'new_level', 'created_at', 'updated_at'
  ],
  analyticsreports: [
    '_id', 'adminId', 'query', 'level', 'state', 'status',
    'executionTimeMs', 'llmCallsCount', 'tokenUsage', 'createdAt', 'updatedAt'
  ]
};

export const ALLOWED_COLLECTIONS = Object.keys(COLLECTION_FIELD_WHITELIST);

export const ALLOWED_STAGE_OPERATORS = new Set([
  '$match', '$group', '$project', '$sort', '$limit',
  '$skip', '$unwind', '$lookup', '$count', '$addFields', '$facet'
]);

export const FORBIDDEN_OPERATORS = new Set([
  '$out', '$merge', '$where', '$function', '$accumulator',
  '$collStats', '$indexStats', '$planCacheStats', '$currentOp',
  '$listLocalSessions', '$listSessions', '$changeStream', '$toObjectId'
]);

export const ALLOWED_EXPRESSION_OPERATORS = new Set([
  '$sum', '$avg', '$min', '$max', '$count', '$push', '$addToSet', '$first', '$last',
  '$month', '$year', '$dayOfMonth', '$dayOfWeek', '$dateToString', '$dateFromString',
  '$dateToParts', '$dateFromParts', '$dateSubtract', '$dateAdd',
  '$cond', '$ifNull', '$switch',
  '$multiply', '$divide', '$subtract', '$add', '$abs', '$ceil', '$floor', '$round',
  '$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$nin', '$and', '$or', '$not',
  '$exists', '$type', '$regex', '$options', '$isArray',
  '$concat', '$toLower', '$toUpper', '$substrCP', '$strLenCP',
  '$size', '$filter', '$map', '$arrayElemAt', '$slice'
]);

/**
 * Convert MongoDB Extended JSON types ({ $date: ... }, { $oid: ... }) to native JS types
 */
export function deserializeExtendedJson(node) {
  if (!node || typeof node !== 'object') {
    if (typeof node === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/.test(node)) {
      const parsedDate = new Date(node);
      if (!isNaN(parsedDate.getTime())) {
        return parsedDate;
      }
    }
    return node;
  }
  if (Array.isArray(node)) return node.map(deserializeExtendedJson);

  // If node is { $date: "..." }
  if (node.$date !== undefined) {
    if (typeof node.$date === 'string' || typeof node.$date === 'number') {
      return new Date(node.$date);
    }
    if (typeof node.$date === 'object' && node.$date.$numberLong) {
      return new Date(Number(node.$date.$numberLong));
    }
  }

  const result = {};
  for (const [key, val] of Object.entries(node)) {
    result[key] = deserializeExtendedJson(val);
  }
  return result;
}

export const FORBIDDEN_FIELD_NAMES = new Set([
  'password', 'momoRequestId', 'momoOrderId', 'sepayTransactionId',
  'wallet_address', 'refreshToken', 'refresh_token', 'accessToken',
  'google_id', 'accountNumber', 'student_wallet', 'issuer_wallet',
  'apiKey', 'token', 'secret'
]);

export class QueryGuardError extends Error {
  constructor(message, code = 'QUERY_GUARD_VIOLATION') {
    super(message);
    this.name = 'QueryGuardError';
    this.code = code;
  }
}

/**
 * Recursively inspect an object/array AST for forbidden operators or forbidden fields
 */
function inspectASTRecursively(node, depth = 0, currentCollection = null) {
  if (depth > 20) {
    throw new QueryGuardError('Pipeline nesting depth exceeded safe threshold (max 20)');
  }
  if (!node || typeof node !== 'object') {
    return;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      inspectASTRecursively(item, depth + 1, currentCollection);
    }
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    // Check forbidden operators
    if (FORBIDDEN_OPERATORS.has(key)) {
      throw new QueryGuardError(`Phát hiện toán tử bị cấm nghiêm ngặt: "${key}"`);
    }

    // Check forbidden fields
    const cleanKey = key.replace(/^\$/, '');
    if (FORBIDDEN_FIELD_NAMES.has(cleanKey)) {
      throw new QueryGuardError(`Truy vấn trường dữ liệu bảo mật bị chặn: "${key}"`);
    }

    // If key starts with $, check expression whitelist if not stage
    if (key.startsWith('$')) {
      if (!ALLOWED_STAGE_OPERATORS.has(key) && !ALLOWED_EXPRESSION_OPERATORS.has(key)) {
        throw new QueryGuardError(`Toán tử MongoDB "${key}" không nằm trong danh sách an toàn`);
      }
    }

    // Inspect nested structures
    inspectASTRecursively(value, depth + 1, currentCollection);
  }
}

/**
 * Validate $lookup stage strictly
 */
function validateLookupStage(lookupStage) {
  const spec = lookupStage.$lookup;
  if (!spec || typeof spec !== 'object') {
    throw new QueryGuardError('Cú pháp $lookup không hợp lệ');
  }

  const resolvedTarget = resolveCollectionName(spec.from);
  if (!resolvedTarget || !ALLOWED_COLLECTIONS.includes(resolvedTarget)) {
    throw new QueryGuardError(`$lookup tới collection "${spec.from}" không được cấp quyền`);
  }
  // Normalize $lookup.from to the real MongoDB collection name so aliases never return empty arrays
  spec.from = getRealMongoCollectionName(resolvedTarget);
  const targetFrom = spec.from;

  const asField = spec.as;
  if (typeof asField === 'string' && FORBIDDEN_FIELD_NAMES.has(asField.toLowerCase())) {
    throw new QueryGuardError(`Thuộc tính "as" trong $lookup không được đặt trùng trường bảo mật`);
  }

  // If lookup has a nested pipeline, check it recursively
  if (spec.pipeline && Array.isArray(spec.pipeline)) {
    if (spec.pipeline.length > 5) {
      throw new QueryGuardError('$lookup nested pipeline vượt quá giới hạn an toàn (max 5 stages)');
    }
    for (const subStage of spec.pipeline) {
      const subStageName = Object.keys(subStage)[0];
      if (subStageName === '$lookup') {
        throw new QueryGuardError('Cấm lồng ghép $lookup nhiều cấp (Nested lookup depth > 1)');
      }
      if (!ALLOWED_STAGE_OPERATORS.has(subStageName)) {
        throw new QueryGuardError(`Toán tử lồng "${subStageName}" trong $lookup không được phép`);
      }
      inspectASTRecursively(subStage, 0, targetFrom);
    }
  }
}

/**
 * Main QueryGuard Validation & Sanitization Function
 * Supports both validateAndSanitizePipeline({ collection, pipeline }) and validateAndSanitizePipeline(collection, pipeline)
 */
export function validateAndSanitizePipeline(...args) {
  let collection;
  let pipeline;

  if (typeof args[0] === 'string') {
    collection = args[0];
    pipeline = args[1];
  } else if (args[0] && typeof args[0] === 'object') {
    collection = args[0].collection;
    pipeline = args[0].pipeline;
  }

  // 1. Resolve alias & check collection whitelist
  const resolvedCollection = resolveCollectionName(collection);
  if (!resolvedCollection || !ALLOWED_COLLECTIONS.includes(resolvedCollection)) {
    throw new QueryGuardError(`Collection "${collection}" không nằm trong danh mục được phép truy vấn`);
  }
  collection = resolvedCollection;

  // 2. Validate pipeline type & length
  if (!Array.isArray(pipeline)) {
    throw new QueryGuardError('Pipeline phải là một mảng các stages của MongoDB Aggregation');
  }

  // Pre-process Extended JSON (convert { $date: "..." } to native Date)
  const deserializedPipeline = deserializeExtendedJson(pipeline);

  if (deserializedPipeline.length === 0) {
    throw new QueryGuardError('Pipeline không được để rỗng');
  }

  if (deserializedPipeline.length > 10) {
    throw new QueryGuardError(`Pipeline vượt quá số lượng stage cho phép (${deserializedPipeline.length}/10 stages)`);
  }

  // 3. Inspect every stage
  let hasLimit = false;
  for (let i = 0; i < deserializedPipeline.length; i++) {
    const stage = deserializedPipeline[i];
    if (!stage || typeof stage !== 'object' || Array.isArray(stage)) {
      throw new QueryGuardError(`Stage ${i} không phải là một Object hợp lệ`);
    }

    const stageKeys = Object.keys(stage);
    if (stageKeys.length !== 1) {
      throw new QueryGuardError(`Stage ${i} chứa nhiều hơn 1 toán tử gốc`);
    }

    const stageName = stageKeys[0];
    if (!ALLOWED_STAGE_OPERATORS.has(stageName)) {
      throw new QueryGuardError(`Toán tử stage "${stageName}" ở vị trí ${i} không được phép`);
    }

    if (stageName === '$limit') {
      hasLimit = true;
      const limitVal = stage.$limit;
      if (typeof limitVal !== 'number' || limitVal <= 0 || limitVal > 100) {
        stage.$limit = 100; // clamp to 100
      }
    }

    if (stageName === '$lookup') {
      validateLookupStage(stage);
    }

    // Recursive inspection
    inspectASTRecursively(stage, 0, collection);
  }

  // 4. Enforce final $limit if missing
  const sanitizedPipeline = [...deserializedPipeline];
  if (!hasLimit) {
    sanitizedPipeline.push({ $limit: 100 });
  }

  return {
    valid: true,
    collection,
    sanitizedPipeline,
    enforcedOptions: {
      maxTimeMS: 5000,
      allowDiskUse: false
    }
  };
}

export default {
  COLLECTION_FIELD_WHITELIST,
  ALLOWED_COLLECTIONS,
  validateAndSanitizePipeline,
  QueryGuardError
};

