import Conversation from '../../models/chat/conversation.model.js';
import Message from '../../models/chat/message.model.js';
import Course from '../../models/course/course.model.js';
import User from '../../models/user/user.model.js';

// Online users map for sockets / status
export const onlineUsers = new Map();

/**
 * Cleanup function to purge dummy mock users, invalid role pairings, unenrolled & legacy duplicate conversations
 */
const cleanupDummyData = async () => {
  try {
    const dummyEmails = [
      'nguyenvana@gmail.com',
      'tranthibich@gmail.com',
      'leminhkhang@gmail.com',
      'phamhongnhung@gmail.com',
      'dogiahuy@gmail.com',
    ];
    const dummyUsers = await User.find({ email: { $in: dummyEmails } });
    if (dummyUsers.length > 0) {
      const dummyIds = dummyUsers.map((u) => u._id);

      const dummyConvs = await Conversation.find({ studentId: { $in: dummyIds } });
      const convIds = dummyConvs.map((c) => c._id);

      await Message.deleteMany({ conversationId: { $in: convIds } });
      await Conversation.deleteMany({ _id: { $in: convIds } });
      await User.deleteMany({ _id: { $in: dummyIds } });

      await Course.updateMany(
        {},
        { $pull: { enrolledStudents: { userId: { $in: dummyIds } } } }
      );
      console.log('🧹 Purged dummy mock data successfully!');
    }

    // Purge any invalid self-conversations (where teacherId === studentId)
    const selfConvs = await Conversation.find({ $expr: { $eq: ['$teacherId', '$studentId'] } });
    if (selfConvs.length > 0) {
      const selfIds = selfConvs.map((c) => c._id);
      await Message.deleteMany({ conversationId: { $in: selfIds } });
      await Conversation.deleteMany({ _id: { $in: selfIds } });
      console.log('🧹 Purged invalid self-conversations successfully!');
    }

    // Validate all conversations in DB for role compliance and course enrollment
    const allConvs = await Conversation.find({})
      .populate('studentId', 'role')
      .populate('teacherId', 'role');

    const convsToDelete = [];

    for (const c of allConvs) {
      const student = c.studentId;
      const teacher = c.teacherId;

      // Delete if student or teacher user missing, or roles do not match student/teacher
      if (!student || !teacher || student.role !== 'student' || teacher.role !== 'teacher') {
        convsToDelete.push(c._id);
        continue;
      }

      // Check enrollment: student must be enrolled in at least 1 course created by teacher
      const isEnrolled = await Course.exists({
        created_by: teacher._id,
        'enrolledStudents.userId': student._id,
      });

      if (!isEnrolled) {
        convsToDelete.push(c._id);
      }
    }

    if (convsToDelete.length > 0) {
      await Message.deleteMany({ conversationId: { $in: convsToDelete } });
      await Conversation.deleteMany({ _id: { $in: convsToDelete } });
      console.log(`🧹 Purged ${convsToDelete.length} invalid/unenrolled conversations successfully!`);
    }

    // Deduplicate conversations per (studentId, teacherId) pair
    const remainingConvs = await Conversation.find({}).sort({ updatedAt: -1 });
    const seenPairs = new Set();
    const duplicateIds = [];

    for (const c of remainingConvs) {
      if (!c.studentId || !c.teacherId) continue;
      const pairKey = `${c.studentId.toString()}_${c.teacherId.toString()}`;
      if (seenPairs.has(pairKey)) {
        duplicateIds.push(c._id);
      } else {
        seenPairs.add(pairKey);
      }
    }

    if (duplicateIds.length > 0) {
      await Message.deleteMany({ conversationId: { $in: duplicateIds } });
      await Conversation.deleteMany({ _id: { $in: duplicateIds } });
      console.log(`🧹 Purged ${duplicateIds.length} duplicate conversations!`);
    }

    // Clean up duplicate file text messages
    await cleanupDuplicateFileTextMessage();
  } catch (err) {
    console.error('Error cleaning up dummy data:', err);
  }
};

/**
 * Cleanup function to purge duplicate text messages generated when sending files/images
 */
export const cleanupDuplicateFileTextMessage = async () => {
  try {
    // 1. Clear text field for messages with attachments where text is duplicate preview
    await Message.updateMany(
      {
        attachments: { $exists: true, $not: { $size: 0 } },
        $or: [
          { text: '[Hình ảnh]' },
          { text: '[Video]' },
          { text: 'Đã gửi tệp đính kèm' },
          { text: { $regex: '^\\s*\\[Tệp:' } },
          { text: { $regex: '^\\s*\\[Tệp đính kèm\\]' } },
        ],
      },
      { $set: { text: '' } }
    );

    // 2. Delete orphan text-only messages created by legacy bug
    const orphanMessages = await Message.find({
      $or: [{ attachments: { $exists: false } }, { attachments: { $size: 0 } }],
      $or: [
        { text: '[Hình ảnh]' },
        { text: '[Video]' },
        { text: { $regex: '^\\s*\\[Tệp:' } },
      ],
    });

    if (orphanMessages.length > 0) {
      const orphanIds = orphanMessages.map((m) => m._id);
      await Message.deleteMany({ _id: { $in: orphanIds } });
      console.log(`🧹 Cleaned up ${orphanIds.length} orphan duplicate file text messages!`);
    }
  } catch (err) {
    console.error('Error cleaning up duplicate file text messages:', err);
  }
};

// In-memory cache to throttle sync to at most once per 5 minutes per user
const syncThrottleMap = new Map();

const shouldSyncUser = (userId) => {
  const key = userId ? userId.toString() : '';
  if (!key) return false;
  const lastSync = syncThrottleMap.get(key);
  const now = Date.now();
  if (!lastSync || now - lastSync > 5 * 60 * 1000) {
    syncThrottleMap.set(key, now);
    return true;
  }
  return false;
};

/**
 * Sync real enrolled students from Course documents into 1 unified Conversation per (teacher, student)
 * Optimized with batching to avoid slow N+1 DB queries
 */
const syncRealEnrolledStudents = async (userId, userRole) => {
  try {
    if (userRole === 'teacher') {
      const teacherCourses = await Course.find({ created_by: userId }).select('enrolledStudents title _id');
      if (!teacherCourses || teacherCourses.length === 0) return;

      const studentCourseMap = new Map();
      for (const course of teacherCourses) {
        for (const item of (course.enrolledStudents || [])) {
          if (!item.userId || item.userId.toString() === userId.toString()) continue;
          const sId = item.userId.toString();
          if (!studentCourseMap.has(sId)) {
            studentCourseMap.set(sId, { courseId: course._id, enrolledAt: item.enrolledAt, allCourseIds: [course._id] });
          } else {
            studentCourseMap.get(sId).allCourseIds.push(course._id);
          }
        }
      }

      if (studentCourseMap.size === 0) return;

      const studentIds = Array.from(studentCourseMap.keys());
      const existingConvs = await Conversation.find({
        teacherId: userId,
        studentId: { $in: studentIds },
      }).select('studentId enrolledCourseIds');

      const existingStudentSet = new Set(existingConvs.map((c) => c.studentId.toString()));
      const missingStudentIds = studentIds.filter((id) => !existingStudentSet.has(id));

      // Update existing conversations that need new courseIds
      for (const conv of existingConvs) {
        const sInfo = studentCourseMap.get(conv.studentId.toString());
        if (sInfo && sInfo.allCourseIds) {
          let modified = false;
          sInfo.allCourseIds.forEach((cId) => {
            if (!conv.enrolledCourseIds.includes(cId)) {
              conv.enrolledCourseIds.push(cId);
              modified = true;
            }
          });
          if (modified) await conv.save();
        }
      }

      // Bulk create missing conversations
      if (missingStudentIds.length > 0) {
        const validStudents = await User.find({ _id: { $in: missingStudentIds }, role: 'student' }).select('_id');
        for (const st of validStudents) {
          const sId = st._id.toString();
          const info = studentCourseMap.get(sId);
          if (!info) continue;

          const conv = await Conversation.create({
            courseId: info.courseId,
            enrolledCourseIds: info.allCourseIds,
            studentId: st._id,
            teacherId: userId,
            lastMessage: 'Chào thầy, em vừa đăng ký khóa học này ạ!',
            lastSenderId: st._id,
            lastMessageTime: info.enrolledAt || new Date(),
            unreadCountTeacher: 1,
            unreadCountStudent: 0,
          });

          await Message.create({
            conversationId: conv._id,
            senderId: st._id,
            senderRole: 'student',
            text: 'Chào thầy, em vừa đăng ký khóa học này ạ!',
            isRead: false,
            createdAt: info.enrolledAt || new Date(),
          });
        }
      }
    } else if (userRole === 'student') {
      const enrolledCourses = await Course.find({ 'enrolledStudents.userId': userId }).select('created_by _id');
      const teacherCourseMap = new Map();
      for (const course of enrolledCourses) {
        if (!course.created_by || course.created_by.toString() === userId.toString()) continue;
        const tId = course.created_by.toString();
        if (!teacherCourseMap.has(tId)) {
          teacherCourseMap.set(tId, { courseId: course._id, allCourseIds: [course._id] });
        } else {
          teacherCourseMap.get(tId).allCourseIds.push(course._id);
        }
      }

      const teacherIds = Array.from(teacherCourseMap.keys());
      if (teacherIds.length === 0) return;

      const existingConvs = await Conversation.find({
        studentId: userId,
        teacherId: { $in: teacherIds },
      }).select('teacherId enrolledCourseIds');

      const existingTeacherSet = new Set(existingConvs.map((c) => c.teacherId.toString()));
      const missingTeacherIds = teacherIds.filter((id) => !existingTeacherSet.has(id));

      // Update existing
      for (const conv of existingConvs) {
        const tInfo = teacherCourseMap.get(conv.teacherId.toString());
        if (tInfo && tInfo.allCourseIds) {
          let modified = false;
          tInfo.allCourseIds.forEach((cId) => {
            if (!conv.enrolledCourseIds.includes(cId)) {
              conv.enrolledCourseIds.push(cId);
              modified = true;
            }
          });
          if (modified) await conv.save();
        }
      }

      // Bulk create missing
      if (missingTeacherIds.length > 0) {
        const validTeachers = await User.find({ _id: { $in: missingTeacherIds }, role: 'teacher' }).select('_id');
        for (const tc of validTeachers) {
          const tId = tc._id.toString();
          const info = teacherCourseMap.get(tId);
          if (!info) continue;

          const conv = await Conversation.create({
            courseId: info.courseId,
            enrolledCourseIds: info.allCourseIds,
            studentId: userId,
            teacherId: tc._id,
            lastMessage: 'Chào thầy, em đã tham gia khóa học!',
            lastSenderId: userId,
            lastMessageTime: new Date(),
            unreadCountTeacher: 1,
            unreadCountStudent: 0,
          });

          await Message.create({
            conversationId: conv._id,
            senderId: userId,
            senderRole: 'student',
            text: 'Chào thầy, em đã tham gia khóa học!',
            isRead: false,
            createdAt: new Date(),
          });
        }
      }
    }
  } catch (err) {
    console.error('Error in syncRealEnrolledStudents:', err);
  }
};

/**
 * GET /api/chat/courses
 * Get list of courses taught by the current teacher
 */
export const getTeacherCourses = async (req, res) => {
  try {
    const teacherId = req.user._id;

    const courses = await Course.find({ created_by: teacherId }).select('title code _id');
    const formatted = (courses || []).map((c) => ({
      id: c._id.toString(),
      name: c.title,
      code: c.code,
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('getTeacherCourses error:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách khóa học' });
  }
};

/**
 * GET /api/chat/conversations
 * Get all unified student-teacher conversations for logged in user (Zalo style)
 */
export const getConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const { courseId, unread, query } = req.query;

    const filter = {
      $or: [{ teacherId: userId }, { studentId: userId }],
    };

    if (courseId && courseId !== 'all') {
      filter.$and = [
        { $or: [{ teacherId: userId }, { studentId: userId }] },
        { $or: [{ courseId: courseId }, { enrolledCourseIds: courseId }] },
      ];
      delete filter.$or;
    }

    if (unread === 'true') {
      if (userRole === 'teacher') {
        filter.unreadCountTeacher = { $gt: 0 };
      } else {
        filter.unreadCountStudent = { $gt: 0 };
      }
    }

    let conversations = await Conversation.find(filter)
      .populate('studentId', 'full_name avatar email status last_login role is_online last_active_at')
      .populate('teacherId', 'full_name avatar email last_login role is_online last_active_at')
      .populate('courseId', 'title code enrolledStudents')
      .populate('enrolledCourseIds', 'title code enrolledStudents')
      .populate({
        path: 'pinnedMessageIds',
        populate: { path: 'senderId', select: 'full_name avatar' },
      })
      .sort({ lastMessageTime: -1 });

    // If user has 0 conversations, perform a one-time initial sync synchronously
    if (conversations.length === 0 && shouldSyncUser(userId)) {
      await syncRealEnrolledStudents(userId, userRole);
      conversations = await Conversation.find(filter)
        .populate('studentId', 'full_name avatar email status last_login role is_online last_active_at')
        .populate('teacherId', 'full_name avatar email last_login role is_online last_active_at')
        .populate('courseId', 'title code enrolledStudents')
        .populate('enrolledCourseIds', 'title code enrolledStudents')
        .populate({
          path: 'pinnedMessageIds',
          populate: { path: 'senderId', select: 'full_name avatar' },
        })
        .sort({ lastMessageTime: -1 });
    } else if (shouldSyncUser(userId)) {
      // Run background sync without blocking the HTTP response
      syncRealEnrolledStudents(userId, userRole).catch((err) =>
        console.error('Background syncRealEnrolledStudents error:', err)
      );
    }

    // Deduplicate by partner ID to ensure 1 item per contact (Zalo style)
    const uniqueMap = new Map();

    for (const c of conversations) {
      const isTeacher = userRole === 'teacher';
      const partner = isTeacher ? c.studentId : c.teacherId;
      if (!partner || !partner._id) continue;

      // Strict role enforcement: partner must be student for teacher, teacher for student
      if (isTeacher && partner.role !== 'student') continue;
      if (!isTeacher && partner.role !== 'teacher') continue;

      // Skip self-conversations
      if (partner._id.toString() === userId.toString()) continue;
      if (c.teacherId && c.studentId && c.teacherId._id.toString() === c.studentId._id.toString()) continue;

      const partnerIdStr = partner._id.toString();
      if (uniqueMap.has(partnerIdStr)) continue;

      const studentDoc = c.studentId || {};
      const primaryCourse = c.courseId || {};

      // Calculate overall progress in primary course
      let progress = 0;
      if (primaryCourse.enrolledStudents && Array.isArray(primaryCourse.enrolledStudents)) {
        const enrollment = primaryCourse.enrolledStudents.find(
          (e) => e.userId && e.userId.toString() === (studentDoc._id ? studentDoc._id.toString() : '')
        );
        if (enrollment) progress = enrollment.progress || 0;
      }

      // Format timestamp
      const msgDate = new Date(c.lastMessageTime);
      const now = new Date();
      const isToday = msgDate.toDateString() === now.toDateString();
      const timeFormatted = isToday
        ? msgDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        : msgDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

      const isOnline = Boolean(partner.is_online);
      const lastActiveAt = partner.last_active_at || null;

      const formattedPinned = (c.pinnedMessageIds || []).map((m) => ({
        id: m._id ? m._id.toString() : '',
        text: m.text || '',
        type: m.type || 'text',
        attachments: m.attachments || [],
        senderName: m.senderId ? m.senderId.full_name : '',
        createdAt: m.createdAt,
      }));

      uniqueMap.set(partnerIdStr, {
        id: c._id.toString(),
        studentId: studentDoc._id ? studentDoc._id.toString() : '',
        student: partner.full_name || (isTeacher ? 'Học viên' : 'Giảng viên'),
        avatar: partner.avatar || '',
        courseId: primaryCourse._id ? primaryCourse._id.toString() : '',
        courseName: primaryCourse.title || 'Khóa học',
        progress: progress,
        lastMessage: c.lastMessage || '',
        time: timeFormatted,
        unread: isTeacher ? c.unreadCountTeacher : c.unreadCountStudent,
        mine: c.lastSenderId ? c.lastSenderId.toString() === userId.toString() : false,
        online: isOnline,
        is_online: isOnline,
        last_active_at: lastActiveAt,
        pinnedMessages: formattedPinned,
      });
    }

    let result = Array.from(uniqueMap.values());

    if (query && query.trim() !== '') {
      const q = query.toLowerCase().trim();
      result = result.filter((item) => item.student.toLowerCase().includes(q));
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('getConversations error:', error);
    return res.status(500).json({ message: 'Lỗi khi lấy danh sách cuộc trò chuyện' });
  }
};

/**
 * POST /api/chat/conversations/open
 * Open or create a chat conversation between student and teacher after enrollment check
 */
export const openConversation = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const userRole = req.user.role;

    let studentId = '';
    let teacherId = '';

    if (userRole === 'student') {
      studentId = userId;
      teacherId = (req.body.teacherId || req.body.partnerId || '').toString();
    } else if (userRole === 'teacher') {
      teacherId = userId;
      studentId = (req.body.studentId || req.body.partnerId || '').toString();
    } else {
      return res.status(400).json({ message: 'Trò chuyện chỉ được phép giữa Học viên và Giảng viên.' });
    }

    if (!studentId || !teacherId) {
      return res.status(400).json({ message: 'Vui lòng cung cấp ID đối phương' });
    }

    if (studentId === teacherId) {
      return res.status(400).json({ message: 'Không thể trò chuyện với chính mình' });
    }

    // Verify user roles
    const studentUser = await User.findById(studentId);
    const teacherUser = await User.findById(teacherId);

    if (!studentUser || studentUser.role !== 'student') {
      return res.status(400).json({ message: 'Tài khoản người dùng không phải là học viên hợp lệ' });
    }

    if (!teacherUser || teacherUser.role !== 'teacher') {
      return res.status(400).json({ message: 'Tài khoản người dùng không phải là giảng viên hợp lệ' });
    }

    // Check enrollment rule: student must be enrolled in at least 1 course of the teacher
    const enrolledCourse = await Course.findOne({
      created_by: teacherId,
      'enrolledStudents.userId': studentId,
    });

    if (!enrolledCourse) {
      return res.status(403).json({
        success: false,
        message: 'Bạn chưa đăng ký khóa học nào của giảng viên này',
      });
    }

    // Find existing conversation
    let conv = await Conversation.findOne({ studentId, teacherId });

    if (!conv) {
      conv = await Conversation.create({
        courseId: enrolledCourse._id,
        enrolledCourseIds: [enrolledCourse._id],
        studentId,
        teacherId,
        lastMessage: 'Cuộc trò chuyện đã được bắt đầu.',
        lastSenderId: userId,
        lastMessageTime: new Date(),
        unreadCountTeacher: userRole === 'student' ? 1 : 0,
        unreadCountStudent: userRole === 'teacher' ? 1 : 0,
      });

      await Message.create({
        conversationId: conv._id,
        senderId: userId,
        senderRole: userRole,
        text: 'Cuộc trò chuyện đã được bắt đầu.',
        isRead: false,
        createdAt: new Date(),
      });
    } else {
      if (!conv.enrolledCourseIds.includes(enrolledCourse._id)) {
        conv.enrolledCourseIds.push(enrolledCourse._id);
        await conv.save();
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        conversationId: conv._id.toString(),
        conversation: conv,
      },
    });
  } catch (error) {
    console.error('openConversation error:', error);
    return res.status(500).json({ message: 'Lỗi khi mở cuộc trò chuyện' });
  }
};

/**
 * GET /api/chat/conversations/:id/messages
 * Get thread messages for active conversation & reset unread count for current user
 */
export const getMessages = async (req, res) => {
  try {
    const { id: conversationId } = req.params;
    const userId = req.user._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Bạn không có quyền xem cuộc trò chuyện này' });
    }

    // Reset unread count for reader
    if (req.user.role === 'teacher') {
      conversation.unreadCountTeacher = 0;
    } else {
      conversation.unreadCountStudent = 0;
    }
    await conversation.save();

    await Message.updateMany(
      { conversationId, senderId: { $ne: userId }, isRead: false },
      { $set: { isRead: true } }
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId.toString()}`).emit('conversation_updated', {
        conversationId: conversationId.toString(),
        unreadCleared: true,
      });
      io.to(`conversation_${conversationId}`).emit('messages_read', {
        conversationId: conversationId.toString(),
        readerId: userId.toString(),
      });
    }

    const { page, limit } = req.query;
    const msgFilter = { conversationId, deletedFor: { $ne: userId } };
    let baseQuery = Message.find(msgFilter);

    let messages = [];
    let paginationMeta = null;

    if (page && limit) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, parseInt(limit, 10) || 50);
      const totalMessages = await Message.countDocuments(msgFilter);
      const totalPages = Math.ceil(totalMessages / limitNum);

      const messagesDesc = await baseQuery
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('senderId', 'full_name avatar role')
        .populate({
          path: 'replyToMessageId',
          populate: { path: 'senderId', select: 'full_name' },
        });

      messages = messagesDesc.reverse();
      paginationMeta = {
        page: pageNum,
        limit: limitNum,
        total: totalMessages,
        totalPages: totalPages,
      };
    } else {
      messages = await baseQuery
        .sort({ createdAt: 1 })
        .populate('senderId', 'full_name avatar role')
        .populate({
          path: 'replyToMessageId',
          populate: { path: 'senderId', select: 'full_name' },
        });
    }

    const formatted = messages.map((m) => {
      const msgDate = new Date(m.createdAt);
      const timeFormatted = msgDate.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const isRecalled = Boolean(m.isRecalled);

      return {
        id: m._id.toString(),
        conversationId: conversationId.toString(),
        from: m.senderRole,
        senderId: m.senderId ? m.senderId._id.toString() : '',
        senderName: m.senderId ? m.senderId.full_name : '',
        senderAvatar: m.senderId ? m.senderId.avatar : '',
        type: isRecalled ? 'text' : (m.type || 'text'),
        text: isRecalled ? 'Tin nhắn đã được thu hồi' : m.text,
        attachments: isRecalled ? [] : (m.attachments || []),
        isRecalled: isRecalled,
        reactions: isRecalled ? [] : ((m.reactions || []).map((r) => ({
          userId: r.userId ? r.userId.toString() : '',
          emoji: r.emoji,
        }))),
        replyTo: m.replyToMessageId
          ? {
              id: m.replyToMessageId._id.toString(),
              text: m.replyToMessageId.isRecalled
                ? 'Tin nhắn đã được thu hồi'
                : m.replyToMessageId.text,
              type: m.replyToMessageId.isRecalled ? 'text' : (m.replyToMessageId.type || 'text'),
              senderName: m.replyToMessageId.senderId ? m.replyToMessageId.senderId.full_name : '',
            }
          : null,
        time: timeFormatted,
        isRead: m.isRead,
        createdAt: m.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      data: formatted,
      ...(paginationMeta ? { pagination: paginationMeta } : {}),
    });
  } catch (error) {
    console.error('getMessages error:', error);
    return res.status(500).json({ message: 'Lỗi khi lấy danh sách tin nhắn' });
  }
};

/**
 * POST /api/chat/conversations/send
 * Send a new chat message in a conversation
 */
export const sendMessage = async (req, res) => {
  try {
    const { conversationId, text, attachments, replyToMessageId } = req.body;
    const userId = req.user._id;
    const userRole = req.user.role;

    // Run cleanup silently
    cleanupDuplicateFileTextMessage().catch(() => {});

    const rawText = text ? text.trim() : '';
    const hasAttachments = Boolean(attachments && attachments.length > 0);

    // Filter out dummy preview strings sent as message text
    const isDummyText =
      rawText === 'Đã gửi tệp đính kèm' ||
      rawText === '[Hình ảnh]' ||
      rawText === '[Video]' ||
      rawText.startsWith('[Tệp:');

    const hasRealText = Boolean(rawText.length > 0 && !isDummyText);

    if (!hasRealText && !hasAttachments) {
      return res.status(400).json({ message: 'Nội dung tin nhắn hoặc tệp đính kèm không được để trống' });
    }

    let conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    // Verify user is participant
    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Bạn không có quyền gửi tin nhắn trong cuộc trò chuyện này' });
    }

    // Determine message type
    let msgType = 'text';
    if (hasAttachments) {
      const first = attachments[0];
      if (
        first.type === 'image' ||
        first.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) ||
        first.url?.startsWith('data:image/')
      ) {
        msgType = 'image';
      } else if (
        first.type === 'video' ||
        first.url?.match(/\.(mp4|webm|ogg|mov)/i) ||
        first.url?.startsWith('data:video/')
      ) {
        msgType = 'video';
      } else {
        msgType = 'file';
      }
    }

    // Determine preview text exclusively for conversation.lastMessage
    let previewText = '';
    if (hasRealText) {
      previewText = rawText;
    } else if (msgType === 'image') {
      previewText = '[Hình ảnh]';
    } else if (msgType === 'video') {
      previewText = '[Video]';
    } else if (msgType === 'file') {
      const filename = attachments && attachments[0] && attachments[0].name ? attachments[0].name : '';
      previewText = filename ? `[Tệp: ${filename}]` : '[Tệp đính kèm]';
    } else {
      previewText = rawText;
    }

    // messageText is stored ONLY if user actually typed real text, otherwise empty string ""
    const messageText = hasRealText ? rawText : '';

    let newMessage = await Message.create({
      conversationId: conversation._id,
      senderId: userId,
      senderRole: userRole,
      type: msgType,
      text: messageText,
      attachments: attachments || [],
      replyToMessageId: replyToMessageId || null,
      isRead: false,
    });

    if (replyToMessageId) {
      await newMessage.populate({
        path: 'replyToMessageId',
        populate: { path: 'senderId', select: 'full_name' },
      });
    }

    conversation.lastMessage = previewText;
    conversation.lastSenderId = userId;
    conversation.lastMessageTime = new Date();

    if (userRole === 'teacher') {
      conversation.unreadCountStudent += 1;
    } else {
      conversation.unreadCountTeacher += 1;
    }
    await conversation.save();

    const recipientId =
      userRole === 'teacher'
        ? conversation.studentId.toString()
        : conversation.teacherId.toString();

    const timeFormatted = new Date(newMessage.createdAt).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const formattedMsg = {
      id: newMessage._id.toString(),
      conversationId: conversationId.toString(),
      from: newMessage.senderRole,
      senderId: userId.toString(),
      senderName: req.user.full_name,
      senderAvatar: req.user.avatar,
      type: msgType,
      text: newMessage.text,
      attachments: newMessage.attachments || [],
      reactions: [],
      replyTo: newMessage.replyToMessageId
        ? {
            id: newMessage.replyToMessageId._id.toString(),
            text: newMessage.replyToMessageId.text,
            type: newMessage.replyToMessageId.type || 'text',
            senderName: newMessage.replyToMessageId.senderId ? newMessage.replyToMessageId.senderId.full_name : '',
          }
        : null,
      time: timeFormatted,
      isRead: false,
      createdAt: newMessage.createdAt,
    };

    const io = req.app.get('io');
    if (io) {
      // 1. Emit to conversation room
      io.to(`conversation_${conversationId}`).emit('new_message', formattedMsg);

      // 2. Direct emit to recipient personal room
      io.to(`user_${recipientId}`).emit('new_message', formattedMsg);

      // 3. Emit updated conversation metadata to both participants
      const updateDataForSender = {
        conversationId: conversationId.toString(),
        lastMessage: previewText,
        time: timeFormatted,
        unread: userRole === 'teacher' ? conversation.unreadCountTeacher : conversation.unreadCountStudent,
        mine: true,
      };

      const updateDataForRecipient = {
        conversationId: conversationId.toString(),
        lastMessage: previewText,
        time: timeFormatted,
        unread: userRole === 'teacher' ? conversation.unreadCountStudent : conversation.unreadCountTeacher,
        mine: false,
      };

      io.to(`user_${userId.toString()}`).emit('conversation_updated', updateDataForSender);
      io.to(`user_${recipientId}`).emit('conversation_updated', updateDataForRecipient);
    }

    return res.status(201).json({
      success: true,
      data: formattedMsg,
    });
  } catch (error) {
    console.error('sendMessage error:', error);
    return res.status(500).json({ message: 'Lỗi khi gửi tin nhắn' });
  }
};

/**
 * POST /api/chat/messages/:id/react
 * React to a message with emoji
 */
export const reactMessage = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;

    if (!emoji) {
      return res.status(400).json({ message: 'Vui lòng cung cấp emoji' });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Không tìm thấy tin nhắn' });
    }

    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Không có quyền thả cảm xúc' });
    }

    if (!message.reactions) message.reactions = [];

    const existingIndex = message.reactions.findIndex(
      (r) => r.userId && r.userId.toString() === userId.toString()
    );

    if (existingIndex > -1) {
      if (message.reactions[existingIndex].emoji === emoji) {
        // Toggle off
        message.reactions.splice(existingIndex, 1);
      } else {
        // Change emoji
        message.reactions[existingIndex].emoji = emoji;
      }
    } else {
      message.reactions.push({ userId, emoji });
    }

    await message.save();

    const formattedReactions = message.reactions.map((r) => ({
      userId: r.userId ? r.userId.toString() : '',
      emoji: r.emoji,
    }));

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation_${conversation._id.toString()}`).emit('message_reacted', {
        messageId: message._id.toString(),
        conversationId: conversation._id.toString(),
        reactions: formattedReactions,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        messageId: message._id.toString(),
        reactions: formattedReactions,
      },
    });
  } catch (error) {
    console.error('reactMessage error:', error);
    return res.status(500).json({ message: 'Lỗi khi thả cảm xúc' });
  }
};

/**
 * POST /api/chat/conversations/:id/pin
 * Pin a message in conversation
 */
export const pinMessage = async (req, res) => {
  try {
    const { id: conversationId } = req.params;
    const { messageId } = req.body;
    const userId = req.user._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Không có quyền thực hiện' });
    }

    if (!conversation.pinnedMessageIds) conversation.pinnedMessageIds = [];

    const msgIdStr = messageId.toString();
    const alreadyPinned = conversation.pinnedMessageIds.some(
      (id) => id.toString() === msgIdStr
    );

    if (!alreadyPinned) {
      if (conversation.pinnedMessageIds.length >= 5) {
        return res.status(400).json({ message: 'Chỉ được ghim tối đa 5 tin nhắn' });
      }
      conversation.pinnedMessageIds.push(messageId);
      await conversation.save();
    }

    await conversation.populate({
      path: 'pinnedMessageIds',
      populate: { path: 'senderId', select: 'full_name avatar' },
    });

    const formattedPinned = conversation.pinnedMessageIds.map((m) => ({
      id: m._id ? m._id.toString() : '',
      text: m.text || '',
      type: m.type || 'text',
      attachments: m.attachments || [],
      senderName: m.senderId ? m.senderId.full_name : '',
      createdAt: m.createdAt,
    }));

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation_${conversationId}`).emit('message_pinned', {
        conversationId,
        pinnedMessages: formattedPinned,
      });
    }

    return res.status(200).json({
      success: true,
      data: formattedPinned,
    });
  } catch (error) {
    console.error('pinMessage error:', error);
    return res.status(500).json({ message: 'Lỗi khi ghim tin nhắn' });
  }
};

/**
 * DELETE /api/chat/conversations/:id/pin/:messageId
 * Unpin a message in conversation
 */
export const unpinMessage = async (req, res) => {
  try {
    const { id: conversationId, messageId } = req.params;
    const userId = req.user._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Không có quyền thực hiện' });
    }

    if (conversation.pinnedMessageIds) {
      conversation.pinnedMessageIds = conversation.pinnedMessageIds.filter(
        (id) => id.toString() !== messageId.toString()
      );
      await conversation.save();
    }

    await conversation.populate({
      path: 'pinnedMessageIds',
      populate: { path: 'senderId', select: 'full_name avatar' },
    });

    const formattedPinned = (conversation.pinnedMessageIds || []).map((m) => ({
      id: m._id ? m._id.toString() : '',
      text: m.text || '',
      type: m.type || 'text',
      attachments: m.attachments || [],
      senderName: m.senderId ? m.senderId.full_name : '',
      createdAt: m.createdAt,
    }));

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation_${conversationId}`).emit('message_unpinned', {
        conversationId,
        pinnedMessages: formattedPinned,
      });
    }

    return res.status(200).json({
      success: true,
      data: formattedPinned,
    });
  } catch (error) {
    console.error('unpinMessage error:', error);
    return res.status(500).json({ message: 'Lỗi khi bỏ ghim tin nhắn' });
  }
};

/**
 * GET /api/chat/conversations/:id/media
 * Aggregate images/videos, files, links and pinned messages for Conversation Info panel
 */
export const getConversationMedia = async (req, res) => {
  try {
    const { id: conversationId } = req.params;
    const { type: filterType } = req.query;
    const userId = req.user._id;

    const conversation = await Conversation.findById(conversationId).populate({
      path: 'pinnedMessageIds',
      populate: { path: 'senderId', select: 'full_name avatar' },
    });

    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Không có quyền thực hiện' });
    }

    const messages = await Message.find({
      conversationId,
      deletedFor: { $ne: userId },
      isRecalled: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .populate('senderId', 'full_name avatar');

    const mediaList = [];
    const fileList = [];
    const linkList = [];

    const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/gi;

    for (const m of messages) {
      if (m.attachments && m.attachments.length > 0) {
        for (const att of m.attachments) {
          const isImg =
            att.type === 'image' ||
            att.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) ||
            att.url?.startsWith('data:image/');
          const isVid =
            att.type === 'video' ||
            att.url?.match(/\.(mp4|webm|ogg|mov)/i) ||
            att.url?.startsWith('data:video/');

          if (isImg || isVid) {
            mediaList.push({
              id: m._id.toString(),
              url: att.url,
              name: att.name || 'Media',
              type: isImg ? 'image' : 'video',
              senderName: m.senderId ? m.senderId.full_name : '',
              createdAt: m.createdAt,
            });
          } else {
            fileList.push({
              id: m._id.toString(),
              url: att.url,
              name: att.name || 'Tệp đính kèm',
              type: att.type || 'document',
              senderName: m.senderId ? m.senderId.full_name : '',
              createdAt: m.createdAt,
            });
          }
        }
      }

      if (m.text && m.text.trim() !== '') {
        const matches = m.text.match(urlRegex);
        if (matches) {
          for (const rawUrl of matches) {
            const cleanUrl = rawUrl.replace(/[.,;!?)]+$/, '');
            if (!cleanUrl.startsWith('data:')) {
              const fullUrl = cleanUrl.toLowerCase().startsWith('www.') ? `https://${cleanUrl}` : cleanUrl;
              linkList.push({
                id: m._id.toString(),
                url: fullUrl,
                senderName: m.senderId ? m.senderId.full_name : '',
                createdAt: m.createdAt,
              });
            }
          }
        }
      }
    }

    const formattedPinned = (conversation.pinnedMessageIds || []).map((m) => ({
      id: m._id ? m._id.toString() : '',
      text: m.text || '',
      type: m.type || 'text',
      attachments: m.attachments || [],
      senderName: m.senderId ? m.senderId.full_name : '',
      createdAt: m.createdAt,
    }));

    const fullPayload = {
      pinnedMessages: formattedPinned,
      media: mediaList,
      files: fileList,
      links: linkList,
    };

    let responseData = fullPayload;
    if (filterType === 'file' || filterType === 'document') {
      responseData = fileList;
    } else if (filterType === 'image' || filterType === 'video' || filterType === 'media') {
      responseData = mediaList;
    } else if (filterType === 'link' || filterType === 'url') {
      responseData = linkList;
    } else if (filterType === 'pinned') {
      responseData = formattedPinned;
    }

    return res.status(200).json({
      success: true,
      data: responseData,
      pinnedMessages: formattedPinned,
      media: mediaList,
      files: fileList,
      links: linkList,
    });
  } catch (error) {
    console.error('getConversationMedia error:', error);
    return res.status(500).json({ message: 'Lỗi khi lấy media cuộc trò chuyện' });
  }
};

/**
 * PATCH /api/chat/messages/:id/recall
 * Recall a message sent by current user (for both sides)
 */
export const recallMessage = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Không tìm thấy tin nhắn' });
    }

    // Permission check: ONLY sender can recall their own message
    if (message.senderId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Bạn chỉ có thể thu hồi tin nhắn của chính mình' });
    }

    // Mark message as recalled
    message.isRecalled = true;
    await message.save();

    // Remove from conversation pinned messages if pinned
    const conversation = await Conversation.findById(message.conversationId);
    let updatedPinned = [];
    if (conversation) {
      if (conversation.pinnedMessageIds && conversation.pinnedMessageIds.length > 0) {
        const initialCount = conversation.pinnedMessageIds.length;
        conversation.pinnedMessageIds = conversation.pinnedMessageIds.filter(
          (pId) => pId.toString() !== messageId.toString()
        );
        if (conversation.pinnedMessageIds.length !== initialCount) {
          await conversation.save();
        }
      }

      await conversation.populate({
        path: 'pinnedMessageIds',
        populate: { path: 'senderId', select: 'full_name avatar' },
      });

      updatedPinned = (conversation.pinnedMessageIds || []).map((m) => ({
        id: m._id ? m._id.toString() : '',
        text: m.isRecalled ? 'Tin nhắn đã được thu hồi' : (m.text || ''),
        type: m.isRecalled ? 'text' : (m.type || 'text'),
        attachments: m.isRecalled ? [] : (m.attachments || []),
        senderName: m.senderId ? m.senderId.full_name : '',
        createdAt: m.createdAt,
      }));
    }

    // Emit socket event to both participants
    const io = req.app.get('io');
    if (io) {
      io.to(`conversation_${message.conversationId.toString()}`).emit('message_recalled', {
        messageId: message._id.toString(),
        conversationId: message.conversationId.toString(),
        isRecalled: true,
        text: 'Tin nhắn đã được thu hồi',
        pinnedMessages: updatedPinned,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        messageId: message._id.toString(),
        conversationId: message.conversationId.toString(),
        isRecalled: true,
        text: 'Tin nhắn đã được thu hồi',
      },
    });
  } catch (error) {
    console.error('recallMessage error:', error);
    return res.status(500).json({ message: 'Lỗi khi thu hồi tin nhắn' });
  }
};

/**
 * PATCH /api/chat/messages/:id/delete-for-me
 * Hide/delete message for current user only
 */
export const deleteMessageForMe = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Không tìm thấy tin nhắn' });
    }

    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc trò chuyện' });
    }

    const isParticipant =
      conversation.studentId.toString() === userId.toString() ||
      conversation.teacherId.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({ message: 'Không có quyền xóa tin nhắn trong cuộc trò chuyện này' });
    }

    // Add userId to deletedFor array
    await Message.findByIdAndUpdate(messageId, {
      $addToSet: { deletedFor: userId },
    });

    return res.status(200).json({
      success: true,
      message: 'Đã xóa tin nhắn ở phía bạn',
      data: {
        messageId: messageId.toString(),
      },
    });
  } catch (error) {
    console.error('deleteMessageForMe error:', error);
    return res.status(500).json({ message: 'Lỗi khi xóa tin nhắn' });
  }
};


