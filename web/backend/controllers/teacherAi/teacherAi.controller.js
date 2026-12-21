import multer from 'multer';
import AiConversation from '../../models/ai/aiConversation.model.js';
import { extractTextFromFile, ExtractionError } from '../../utils/aiTextExtractor.js';
import { generateTeacherResponse } from '../../services/teacherAi/teacherAi.service.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_TOTAL_TEXT_CHARS = 300000; // ~300.000 characters
const CONVERSATION_RETENTION_DAYS = 7; // Keep chat history for the last 7 days only
const ENABLE_DAILY_MESSAGE_LIMIT = false; // Tạm thời tắt giới hạn 50 tin nhắn/ngày theo yêu cầu (đổi thành true khi muốn bật lại)
const DAILY_MESSAGE_LIMIT = 50; // 50 messages/day/teacher

function getConversationCutoffDate() {
  return new Date(Date.now() - CONVERSATION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

// ── Multer Config with Memory Storage ──────────────────────────────────────────
const storage = multer.memoryStorage();

const allowedMimes = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

const fileFilter = (req, file, cb) => {
  const originalName = (file.originalname || '').toLowerCase();
  const isAllowedExt =
    originalName.endsWith('.pdf') ||
    originalName.endsWith('.docx') ||
    originalName.endsWith('.doc') ||
    originalName.endsWith('.xlsx') ||
    originalName.endsWith('.xls');

  if (allowedMimes.includes(file.mimetype) || isAllowedExt) {
    cb(null, true);
  } else {
    cb(
      new Error(
        'Định dạng file không hợp lệ. Chỉ chấp nhận tệp PDF (.pdf), Word (.docx) hoặc Excel (.xlsx).'
      ),
      false
    );
  }
};

export const uploadDocumentMiddleware = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
}).single('file');

/**
 * Helper to check and enforce teacher daily message rate limit (50 messages/day)
 */
async function getTeacherDailyMessageCount(teacherId) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const aggregateResult = await AiConversation.aggregate([
    { $match: { teacher: teacherId } },
    { $unwind: '$messages' },
    {
      $match: {
        'messages.role': 'user',
        'messages.createdAt': { $gte: startOfDay },
      },
    },
    { $count: 'count' },
  ]);

  return aggregateResult[0]?.count || 0;
}

/**
 * POST /teacher/ai/conversations
 * Create a new conversation or return existing
 */
export const createConversation = async (req, res) => {
  try {
    const { title } = req.body;
    const teacherId = req.user._id;

    const conversation = await AiConversation.create({
      teacher: teacherId,
      title: title?.trim() || 'Hội thoại cùng Trợ lý AI',
      documents: [],
      messages: [],
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo hội thoại mới thành công',
      data: conversation,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi tạo hội thoại',
    });
  }
};

/**
 * GET /teacher/ai/conversations
 * Get all conversations of current teacher within the last 7 days (purge older ones)
 */
export const getTeacherConversations = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const cutoffDate = getConversationCutoffDate();

    // Immediately remove expired conversations older than 7 days
    await AiConversation.deleteMany({
      teacher: teacherId,
      updatedAt: { $lt: cutoffDate },
    });

    const conversations = await AiConversation.find({
      teacher: teacherId,
      updatedAt: { $gte: cutoffDate },
    })
      .sort({ updatedAt: -1 })
      .select('-documents.text') // omit large text from list view
      .limit(50)
      .lean();

    return res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi lấy danh sách hội thoại',
    });
  }
};

/**
 * GET /teacher/ai/conversations/:id
 * Get single conversation details (only if belongs to current teacher and within 7 days)
 */
export const getConversationById = async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user._id;
    const cutoffDate = getConversationCutoffDate();

    const conversation = await AiConversation.findOne({
      _id: id,
      teacher: teacherId,
    }).lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Hội thoại không tồn tại hoặc bạn không có quyền truy cập',
      });
    }

    if (conversation.updatedAt && new Date(conversation.updatedAt) < cutoffDate) {
      await AiConversation.deleteOne({ _id: id, teacher: teacherId });
      return res.status(404).json({
        success: false,
        message: 'Hội thoại đã quá 7 ngày và được tự động xóa',
      });
    }

    return res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi tải thông tin hội thoại',
    });
  }
};

/**
 * DELETE /teacher/ai/conversations/:id
 * Delete a conversation belonging to current teacher
 */
export const deleteConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user._id;

    const deleted = await AiConversation.findOneAndDelete({
      _id: id,
      teacher: teacherId,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Hội thoại không tồn tại hoặc bạn không có quyền xóa',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Đã xóa hội thoại thành công',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi xóa hội thoại',
    });
  }
};

/**
 * POST /teacher/ai/conversations/:id/documents
 * Upload document to conversation (Memory storage, max 10MB, parse text)
 */
export const uploadDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user._id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn tệp tài liệu để tải lên.',
      });
    }

    const conversation = await AiConversation.findOne({
      _id: id,
      teacher: teacherId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Hội thoại không tồn tại hoặc bạn không có quyền truy cập',
      });
    }

    // 1. Extract text and compute hash
    const extractionResult = await extractTextFromFile({
      buffer: req.file.buffer,
      mime: req.file.mimetype,
      filename: req.file.originalname,
    });

    const { text, hash, cached } = extractionResult;

    // 2. Check total documents text character limit (~300.000 characters)
    const existingChars = (conversation.documents || []).reduce(
      (sum, d) => sum + (d.text ? d.text.length : 0),
      0
    );

    if (existingChars + text.length > MAX_TOTAL_TEXT_CHARS) {
      return res.status(400).json({
        success: false,
        message: `Tổng dung lượng văn bản của các tài liệu trong hội thoại (${(existingChars + text.length).toLocaleString()} ký tự) vượt quá giới hạn cho phép (300.000 ký tự). Vui lòng tạo hội thoại mới hoặc giảm kích thước tài liệu.`,
      });
    }

    // 3. Add document to conversation
    const newDoc = {
      name: req.file.originalname,
      mime: req.file.mimetype,
      size: req.file.size,
      hash,
      text,
      createdAt: new Date(),
    };

    conversation.documents.push(newDoc);

    // Auto-update conversation title if it is still default
    if (conversation.title === 'Hội thoại mới' || conversation.title === 'Hội thoại cùng Trợ lý AI') {
      conversation.title = `Tài liệu: ${req.file.originalname}`;
    }

    await conversation.save();

    const savedDoc = conversation.documents[conversation.documents.length - 1];

    return res.status(200).json({
      success: true,
      message: cached
        ? 'Tài liệu đã được tải lên thành công (sử dụng cache).'
        : 'Tải lên và xử lý tài liệu thành công.',
      data: {
        _id: savedDoc._id,
        name: savedDoc.name,
        mime: savedDoc.mime,
        size: savedDoc.size,
        hash: savedDoc.hash,
        charCount: text.length,
        cached,
        createdAt: savedDoc.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi xử lý tải tài liệu',
    });
  }
};

/**
 * DELETE /teacher/ai/conversations/:id/documents/:docId
 * Remove document from conversation
 */
export const deleteDocument = async (req, res) => {
  try {
    const { id, docId } = req.params;
    const teacherId = req.user._id;

    const conversation = await AiConversation.findOne({
      _id: id,
      teacher: teacherId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Hội thoại không tồn tại hoặc bạn không có quyền truy cập',
      });
    }

    const docIndex = (conversation.documents || []).findIndex(
      (d) => d._id.toString() === docId
    );

    if (docIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Tài liệu không tồn tại trong hội thoại này',
      });
    }

    const removedDocName = conversation.documents[docIndex].name;
    conversation.documents.splice(docIndex, 1);
    await conversation.save();

    return res.status(200).json({
      success: true,
      message: `Đã xóa tài liệu "${removedDocName}" khỏi hội thoại.`,
      data: {
        removedDocId: docId,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi xóa tài liệu',
    });
  }
};

/**
 * POST /teacher/ai/conversations/:id/messages
 * Send message and get AI answer
 */
export const sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const teacherId = req.user._id;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung tin nhắn không được để trống.',
      });
    }

    const userQuestion = content.trim();

    // 1. Verify conversation ownership
    const conversation = await AiConversation.findOne({
      _id: id,
      teacher: teacherId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Hội thoại không tồn tại hoặc bạn không có quyền truy cập',
      });
    }

    // 2. Check Daily Rate Limit (50 messages/day/teacher - Tạm thời vô hiệu hóa theo yêu cầu)
    let dailyCount = 0;
    if (ENABLE_DAILY_MESSAGE_LIMIT) {
      dailyCount = await getTeacherDailyMessageCount(teacherId);
      if (dailyCount >= DAILY_MESSAGE_LIMIT) {
        return res.status(429).json({
          success: false,
          message: `Bạn đã sử dụng hết hạn mức ${DAILY_MESSAGE_LIMIT} tin nhắn AI trong ngày. Vui lòng quay lại vào ngày mai để tiếp tục.`,
        });
      }
    }

    // 3. Save User message to conversation
    const userMessage = {
      role: 'user',
      content: userQuestion,
      createdAt: new Date(),
    };
    conversation.messages.push(userMessage);

    // 4. Generate AI reply using Beeknoee AI_TEACHER_MODEL
    let aiReplyText = '';
    try {
      aiReplyText = await generateTeacherResponse({
        documents: conversation.documents || [],
        recentMessages: conversation.messages.slice(0, -1), // exclude just-added message
        userQuestion,
      });
    } catch (aiErr) {
      // Revert user message from DB if model completely fails to avoid burning message count
      conversation.messages.pop();
      await conversation.save().catch(() => {});

      return res.status(502).json({
        success: false,
        message: `Lỗi kết nối Trợ lý AI: ${aiErr.message || 'Dịch vụ AI tạm thời không khả dụng, vui lòng thử lại sau.'}`,
      });
    }

    // 5. Save AI message to conversation
    const aiMessage = {
      role: 'assistant',
      content: aiReplyText,
      createdAt: new Date(),
    };
    conversation.messages.push(aiMessage);

    await conversation.save();

    const savedUserMsg = conversation.messages[conversation.messages.length - 2];
    const savedAiMsg = conversation.messages[conversation.messages.length - 1];

    return res.status(200).json({
      success: true,
      data: {
        userMessage: savedUserMsg,
        aiMessage: savedAiMsg,
        remainingDailyMessages: ENABLE_DAILY_MESSAGE_LIMIT
          ? Math.max(0, DAILY_MESSAGE_LIMIT - (dailyCount + 1))
          : null,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi gửi tin nhắn cho AI',
    });
  }
};
