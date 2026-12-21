import 'dotenv/config';
import dns from 'dns';
import net from 'net';

// Prefer IPv4 & disable Happy Eyeballs multi-connect to prevent AggregateError [ETIMEDOUT]
// on Node.js 20+/24 Windows networks when calling Brevo / Google / LLM APIs
dns.setDefaultResultOrder('ipv4first');
if (typeof net.setDefaultAutoSelectFamily === 'function') {
  net.setDefaultAutoSelectFamily(false);
}

import http from 'http';
import { Server } from 'socket.io';
import app, { isOriginAllowed } from './app.js';
import { connectDB } from './config/db.js';
import { onlineUsers } from './controllers/chat/chat.controller.js';

// StudyHub Backend Server
const PORT = process.env.PORT || 5000;
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

app.set('io', io);

import jwt from 'jsonwebtoken';
import User from './models/user/user.model.js';
import Conversation from './models/chat/conversation.model.js';
import Message from './models/chat/message.model.js';

// Socket.IO authentication middleware
io.use(async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
      socket.handshake.query?.token ||
      socket.handshake.query?.userId;

    if (!token) {
      return next(new Error('Authentication error: Missing token'));
    }

    let userId = null;
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      userId = decoded.id;
    } catch {
      if (/^[0-9a-fA-F]{24}$/.test(token)) {
        userId = token;
      }
    }

    if (!userId) {
      return next(new Error('Authentication error: Invalid token'));
    }

    const user = await User.findById(userId).select('_id role status full_name avatar');
    if (!user || user.status === false) {
      return next(new Error('Authentication error: User inactive or not found'));
    }

    socket.userId = user._id.toString();
    socket.userRole = user.role;
    socket.userObj = user;

    next();
  } catch (err) {
    return next(new Error('Authentication error'));
  }
});

// Track active socket disconnect timers for 3s grace period
const disconnectTimers = new Map();

io.on('connection', async (socket) => {
  const userId = socket.userId;
  if (!userId) return;

  // Cancel pending offline timer if user reconnected within 3s
  if (disconnectTimers.has(userId)) {
    clearTimeout(disconnectTimers.get(userId));
    disconnectTimers.delete(userId);
  }

  // Automatically join personal room user_${userId}
  socket.join(`user_${userId}`);
  onlineUsers.set(userId, socket.id);

  // Update DB online status
  const now = new Date();
  await User.findByIdAndUpdate(userId, { is_online: true, last_active_at: now, lastActiveAt: now });
  io.emit('user_status', { userId, online: true, is_online: true, last_active_at: now });

  // Handle joining conversation room (with participant authorization check)
  socket.on('join_conversation', async (conversationId) => {
    try {
      if (!conversationId) return;
      const conv = await Conversation.findById(conversationId);
      if (!conv) return;

      const isParticipant =
        conv.studentId.toString() === userId || conv.teacherId.toString() === userId;

      if (!isParticipant) {
        return socket.emit('error', { message: 'Bạn không có quyền tham gia cuộc trò chuyện này' });
      }

      socket.join(`conversation_${conversationId}`);
    } catch (err) {
      console.error('join_conversation error:', err);
    }
  });

  // Handle leaving conversation room
  socket.on('leave_conversation', (conversationId) => {
    if (conversationId) {
      socket.leave(`conversation_${conversationId}`);
    }
  });

  // Handle typing indicator
  socket.on('typing', async ({ conversationId, isTyping }) => {
    try {
      if (!conversationId) return;
      const conv = await Conversation.findById(conversationId);
      if (!conv) return;

      const recipientId =
        conv.studentId.toString() === userId ? conv.teacherId.toString() : conv.studentId.toString();

      io.to(`conversation_${conversationId}`).to(`user_${recipientId}`).emit('user_typing', {
        conversationId,
        userId,
        isTyping: Boolean(isTyping),
      });
    } catch (err) {
      console.error('typing event error:', err);
    }
  });

  // Handle message read confirmation
  socket.on('message_read', async ({ conversationId }) => {
    try {
      if (!conversationId) return;
      const conv = await Conversation.findById(conversationId);
      if (!conv) return;

      const isTeacher = socket.userRole === 'teacher';
      if (isTeacher) {
        conv.unreadCountTeacher = 0;
      } else {
        conv.unreadCountStudent = 0;
      }
      await conv.save();

      await Message.updateMany(
        { conversationId, senderId: { $ne: userId }, isRead: false },
        { $set: { isRead: true } }
      );

      io.to(`conversation_${conversationId}`).emit('messages_read', {
        conversationId: conversationId.toString(),
        readerId: userId,
      });
    } catch (err) {
      console.error('message_read error:', err);
    }
  });

  // ── Challenge & Leaderboard Real-time Socket Rooms ──
  socket.on('join_leaderboard', (field) => {
    socket.join('leaderboard');
    if (field) socket.join(`leaderboard_${field}`);
  });

  socket.on('leave_leaderboard', (field) => {
    socket.leave('leaderboard');
    if (field) socket.leave(`leaderboard_${field}`);
  });

  socket.on('join_challenge_room', (examId) => {
    if (!examId) return;
    socket.join(`challenge_${examId}`);
    const roomSize = io.sockets.adapter.rooms.get(`challenge_${examId}`)?.size || 1;
    io.to(`challenge_${examId}`).emit('challenge_active_users', { examId, count: roomSize });
  });

  socket.on('leave_challenge_room', (examId) => {
    if (!examId) return;
    socket.leave(`challenge_${examId}`);
    const roomSize = io.sockets.adapter.rooms.get(`challenge_${examId}`)?.size || 0;
    io.to(`challenge_${examId}`).emit('challenge_active_users', { examId, count: roomSize });
  });

  // Handle disconnecting to update room counts in real-time
  socket.on('disconnecting', () => {
    for (const room of socket.rooms) {
      if (room.startsWith('challenge_')) {
        const examId = room.replace('challenge_', '');
        const currentSize = io.sockets.adapter.rooms.get(room)?.size || 1;
        const newSize = Math.max(0, currentSize - 1);
        io.to(room).emit('challenge_active_users', { examId, count: newSize });
      }
    }
  });

  // Handle disconnect with 3s grace period
  socket.on('disconnect', () => {
    onlineUsers.delete(userId);

    const timer = setTimeout(async () => {
      disconnectTimers.delete(userId);
      const offlineTime = new Date();
      await User.findByIdAndUpdate(userId, { is_online: false, last_active_at: offlineTime, lastActiveAt: offlineTime });
      io.emit('user_status', { userId, online: false, is_online: false, last_active_at: offlineTime });
    }, 3000);

    disconnectTimers.set(userId, timer);
  });
});

import { migrateUserOnlineStatus, startUserStatusCron } from './services/user/userStatusCron.js';
import { seedPermissions } from './seeders/seedPermissions.js';
import { initDefaultCareerGoals } from './services/aiAdvisor/careerGoalService.js';

connectDB().then(async () => {
  await migrateUserOnlineStatus();
  startUserStatusCron();
  await seedPermissions();
  await initDefaultCareerGoals();
  import('./config/seed.js').then((s) => s.seedInitialCourses());
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT} with Socket.IO`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received. Closing HTTP server gracefully...');
  server.close(() => process.exit(0));
});

process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  server.close(() => process.exit(1));
});