import express from 'express';
import {
  getTeacherCourses,
  getConversations,
  openConversation,
  getMessages,
  sendMessage,
  reactMessage,
  pinMessage,
  unpinMessage,
  getConversationMedia,
  recallMessage,
  deleteMessageForMe,
} from '../../controllers/chat/chat.controller.js';
import { protect } from '../../middleware/auth.middleware.js';

const router = express.Router();

// All chat routes require JWT authentication
router.use(protect);

router.get('/courses', getTeacherCourses);
router.get('/conversations', getConversations);
router.post('/conversations/open', openConversation);
router.get('/conversations/:id/messages', getMessages);
router.post('/conversations/send', sendMessage);
router.post('/messages', sendMessage);

// New chat routes for reactions, pinning, media info panel, recall, and delete-for-me
router.post('/messages/:id/react', reactMessage);
router.post('/conversations/:id/pin', pinMessage);
router.delete('/conversations/:id/pin/:messageId', unpinMessage);
router.get('/conversations/:id/media', getConversationMedia);
router.patch('/messages/:id/recall', recallMessage);
router.patch('/messages/:id/delete-for-me', deleteMessageForMe);

export default router;

