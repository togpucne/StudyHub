import express from 'express';
import {
  createConversation,
  getTeacherConversations,
  getConversationById,
  deleteConversation,
  uploadDocument,
  uploadDocumentMiddleware,
  deleteDocument,
  sendMessage,
} from '../../controllers/teacherAi/teacherAi.controller.js';
import { verifyToken, checkRole } from '../../middleware/auth.middleware.js';

const router = express.Router();

// Multer error handling wrapper
const handleUpload = (req, res, next) => {
  uploadDocumentMiddleware(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Kích thước tệp vượt quá giới hạn tối đa 10MB.',
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Lỗi khi tải tệp lên.',
      });
    }
    next();
  });
};

// ── Teacher AI Guard: Only authenticated teachers can access their own conversations ─
router.use('/teacher/ai', verifyToken, checkRole(['teacher']));

// Conversations
router.post('/teacher/ai/conversations', createConversation);
router.get('/teacher/ai/conversations', getTeacherConversations);
router.get('/teacher/ai/conversations/:id', getConversationById);
router.delete('/teacher/ai/conversations/:id', deleteConversation);

// Documents
router.post('/teacher/ai/conversations/:id/documents', handleUpload, uploadDocument);
router.delete('/teacher/ai/conversations/:id/documents/:docId', deleteDocument);

// Messages
router.post('/teacher/ai/conversations/:id/messages', sendMessage);

export default router;
