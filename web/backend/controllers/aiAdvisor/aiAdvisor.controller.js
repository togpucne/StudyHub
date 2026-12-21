import mongoose from 'mongoose';
import { runAIAdvisorChat } from '../../services/aiAdvisor/aiAdvisorService.js';
import AIChatConversation from '../../models/aiAdvisor/aiConversation.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import AICourseProposal from '../../models/aiAdvisor/aiCourseProposal.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import { Course } from '../../models/course/index.model.js';
import { slugify, deduplicateRoadmapProposals } from '../../services/aiAdvisor/demandService.js';

// Simple in-memory rate limiter per user (20 requests per minute)
const rateLimitMap = new Map();

function checkRateLimit(userId) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 20;

  let userData = rateLimitMap.get(userId);
  if (!userData || now - userData.startTime > windowMs) {
    userData = { startTime: now, count: 1 };
    rateLimitMap.set(userId, userData);
    return true;
  }

  if (userData.count >= maxRequests) {
    return false;
  }

  userData.count += 1;
  return true;
}

// ─────────────────────────────────────────────────────────────
// STUDENT CHAT STREAMING & CONVERSATIONS
// ─────────────────────────────────────────────────────────────

/**
 * Handle Streaming Chat for Student AI Career Advisor (SSE)
 */
export const chatAdvisorStream = async (req, res) => {
  const studentId = req.user?.id || req.user?._id;
  if (!studentId) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để sử dụng AI Advisor' });
  }

  if (!checkRateLimit(studentId)) {
    return res.status(429).json({ message: 'Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau 1 phút.' });
  }

  const { message, conversationId, history = [] } = req.body;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ message: 'Nội dung tin nhắn không được để trống' });
  }

  // Set headers for Server-Sent Events (SSE)
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendSSE = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const io = req.app.get('io');

  try {
    const result = await runAIAdvisorChat({
      studentId,
      conversationId: conversationId || null,
      userMessage: message.trim(),
      history,
      io,
      onToken: (token) => {
        sendSSE('token', { token });
      },
      onToolCall: (toolCall) => {
        sendSSE('tool_call', toolCall);
      },
      onCards: (cards) => {
        sendSSE('cards', { cards });
      },
      onStructuredData: (structured) => {
        sendSSE('structured_data', structured);
      },
    });

    sendSSE('done', {
      conversationId: result.conversationId,
      content: result.content,
      cards: result.cards || [],
      structuredData: result.structuredData,
    });
    res.end();
  } catch (error) {
    console.error('Chat Advisor Error:', error);
    sendSSE('error', {
      message: 'Có lỗi xảy ra khi kết nối với AI Assistant. Vui lòng thử lại sau.',
      details: error.message,
    });
    res.end();
  }
};

/**
 * Handle Non-Streaming Chat for Student AI Career Advisor (Fallback / Test endpoint)
 */
export const chatAdvisorNonStream = async (req, res) => {
  const studentId = req.user?.id || req.user?._id;
  if (!studentId) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để sử dụng AI Advisor' });
  }

  if (!checkRateLimit(studentId)) {
    return res.status(429).json({ message: 'Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau 1 phút.' });
  }

  const { message, conversationId, history = [] } = req.body;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ message: 'Nội dung tin nhắn không được để trống' });
  }

  const io = req.app.get('io');
  try {
    const result = await runAIAdvisorChat({
      studentId,
      conversationId: conversationId || null,
      userMessage: message.trim(),
      history,
      io,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error('Non-stream Chat Advisor Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi kết nối với AI Assistant. Vui lòng thử lại sau.',
      details: error.message,
    });
  }
};

/**
 * Get Student Conversations (within 7 days)
 */
export const getStudentConversations = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Clean up older than 7 days
    await AIChatConversation.deleteMany({ studentId, updatedAt: { $lt: sevenDaysAgo } });

    const conversations = await AIChatConversation.find({
      studentId,
      updatedAt: { $gte: sevenDaysAgo },
    })
      .select('_id title createdAt updatedAt messages')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const formatted = conversations.map((conv) => {
      const lastMsg = conv.messages?.[conv.messages.length - 1];
      return {
        id: conv._id.toString(),
        title: conv.title,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        messageCount: conv.messages?.length || 0,
        lastMessage: lastMsg ? lastMsg.content.slice(0, 80) : '',
      };
    });

    return res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get Conversation Detail with messages
 */
export const getConversationDetail = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { id } = req.params;

    const conversation = await AIChatConversation.findOne({ _id: id, studentId }).lean();
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy cuộc hội thoại' });
    }

    const formattedMessages = (conversation.messages || []).map((m) => ({
      id: m._id ? m._id.toString() : `msg-${Date.now()}`,
      role: m.role,
      content: m.content,
      cards: m.cards || [],
      structuredData: m.structuredData || null,
      timestamp: m.createdAt
        ? new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        : new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    }));

    return res.status(200).json({
      success: true,
      data: {
        id: conversation._id.toString(),
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: formattedMessages,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Conversation
 */
export const deleteConversation = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { id } = req.params;

    await AIChatConversation.findOneAndDelete({ _id: id, studentId });
    return res.status(200).json({ success: true, message: 'Đã xóa cuộc hội thoại' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────
// ADMIN ROADMAP PROPOSALS MANAGEMENT
// ─────────────────────────────────────────────────────────────

/**
 * Get all Roadmap Proposals for Admin
 */
export const getAdminRoadmapProposals = async (req, res) => {
  try {
    // Automatically merge and deduplicate pending proposals into unified canonical clusters
    await deduplicateRoadmapProposals();

    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'ALL') {
      const lowerStatus = status.toLowerCase();
      query.status = { $in: [lowerStatus, lowerStatus.toUpperCase()] };
    }

    if (search) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { roleSlug: regex }, { parentGoal: regex }, { targetRole: regex }, { description: regex }];
    }

    const proposals = await AIRoadmapProposal.find(query)
      .populate('studentIds', '_id full_name email avatar')
      .populate('requestedBy', '_id full_name email avatar')
      .populate('items.courseId', '_id title category duration level thumbnail price isFree')
      .populate('steps.courseId', '_id title category duration level thumbnail price isFree')
      .populate('items.missingCourseProposalId', '_id title demandCount status createdCourseId')
      .populate('approvedRoadmapId', '_id title slug status')
      .populate('reviewedBy', '_id full_name email')
      .sort({ requestCount: -1, demandCount: -1, distinctStudentCount: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, data: proposals });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Approve Roadmap Proposal (Creates official Roadmap in DB)
 */
export const approveRoadmapProposal = async (req, res) => {
  try {
    const adminId = req.user.id || req.user._id;
    const { id } = req.params;
    const {
      title,
      targetRole,
      description,
      minRequiredCourses = 3,
      certificateId = '',
      certificateTitle = '',
      steps = [],
    } = req.body;

    const proposal = await AIRoadmapProposal.findById(id);
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất lộ trình' });
    }

    // Format steps for Roadmap model
    const roadmapSteps = steps.map((s, idx) => ({
      id: `step-${idx + 1}-${Date.now()}-${idx}`,
      courseId: s.courseId?.toString() || s.course_id || '',
      courseTitle: s.courseTitle || s.course_title || 'Khóa học',
      fieldCategory: s.fieldCategory || s.field_category || 'Chuyên môn',
      order: s.order || idx + 1,
      description: s.description || '',
      certificateId: s.certificateId || '',
      certificateTitle: s.certificateTitle || '',
    }));

    // Validation: Cannot publish roadmap if any step course has not been created yet in StudyHub
    const uncreatedSteps = roadmapSteps.filter((s) => !s.courseId);
    if (uncreatedSteps.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Chưa thể xuất bản lộ trình: Còn ${uncreatedSteps.length} khóa học ở dạng đề xuất chưa được Giảng viên tạo trên hệ thống StudyHub. Vui lòng chờ Giảng viên tạo đủ khóa trước khi duyệt!`,
      });
    }

    const roadmapSlug = slugify(targetRole || proposal.roleSlug || title);

    // Create official Roadmap
    const newRoadmap = await Roadmap.create({
      title: title || proposal.title,
      slug: roadmapSlug,
      targetRole: targetRole || proposal.targetRole || proposal.title,
      minRequiredCourses: Number(minRequiredCourses) || 3,
      certificateId,
      certificateTitle,
      description: description || proposal.description,
      status: 'published',
      steps: roadmapSteps,
    });

    // Mark proposal as approved
    proposal.status = 'approved';
    proposal.approvedRoadmapId = newRoadmap._id;
    proposal.reviewedBy = new mongoose.Types.ObjectId(adminId);
    proposal.reviewedAt = new Date();
    await proposal.save();

    return res.status(200).json({
      success: true,
      message: 'Đã duyệt và tạo lộ trình chính thức thành công!',
      data: {
        roadmap: newRoadmap,
        proposal,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Reject Roadmap Proposal
 */
export const rejectRoadmapProposal = async (req, res) => {
  try {
    const adminId = req.user.id || req.user._id;
    const { id } = req.params;
    const { reviewNote = '' } = req.body;

    const proposal = await AIRoadmapProposal.findById(id);
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất' });
    }

    proposal.status = 'rejected';
    if (reviewNote) {
      proposal.reviewNote = reviewNote;
    }
    proposal.reviewedBy = new mongoose.Types.ObjectId(adminId);
    proposal.reviewedAt = new Date();
    await proposal.save();

    return res.status(200).json({ success: true, message: 'Đã từ chối đề xuất lộ trình', data: proposal });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Update Roadmap Proposal (Draft edits)
 */
export const updateRoadmapProposal = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, targetRole, items } = req.body;

    const proposal = await AIRoadmapProposal.findById(id);
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất' });
    }

    if (title) proposal.title = title;
    if (description) proposal.description = description;
    if (targetRole) proposal.targetRole = targetRole;
    if (items && Array.isArray(items)) proposal.items = items;

    await proposal.save();

    return res.status(200).json({ success: true, message: 'Đã cập nhật đề xuất', data: proposal });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Roadmap Proposals in Bulk
 */
export const deleteRoadmapProposals = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách ID không hợp lệ' });
    }

    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có ID hợp lệ nào để xóa' });
    }

    const result = await AIRoadmapProposal.deleteMany({ _id: { $in: validIds } });

    return res.status(200).json({
      success: true,
      message: `Đã xóa thành công ${result.deletedCount} đề xuất lộ trình`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Single Roadmap Proposal
 */
export const deleteSingleRoadmapProposal = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'ID đề xuất không hợp lệ' });
    }

    const deleted = await AIRoadmapProposal.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất lộ trình' });
    }

    return res.status(200).json({
      success: true,
      message: 'Đã xóa đề xuất lộ trình thành công',
      data: deleted,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────
// TEACHER COURSE PROPOSALS MANAGEMENT
// ─────────────────────────────────────────────────────────────

/**
 * Get Course Proposals for Teachers
 */
export const getTeacherCourseProposals = async (req, res) => {
  try {
    const { status, category, search } = req.query;

    // Auto-sync any PENDING proposals that already have a matching Course in DB
    try {
      const pendingProposals = await AICourseProposal.find({ status: 'PENDING' });
      for (const prop of pendingProposals) {
        const normTitle = prop.normalizedTitle || (slugify ? slugify(prop.title) : prop.title.toLowerCase());
        const safePropTitle = prop.title.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const existingCourse = await Course.findOne({
          $or: [
            { title: new RegExp(`^${safePropTitle}$`, 'i') },
            { title: new RegExp(safePropTitle, 'i') },
          ]
        });

        if (existingCourse) {
          prop.status = 'ACCEPTED';
          prop.createdCourseId = existingCourse._id;
          if (existingCourse.created_by) {
            prop.assignedTeacherId = existingCourse.created_by;
          }
          await prop.save();

          await AIRoadmapProposal.updateMany(
            { 'items.missingCourseProposalId': prop._id },
            {
              $set: {
                'items.$[elem].courseId': existingCourse._id,
              },
            },
            {
              arrayFilters: [{ 'elem.missingCourseProposalId': prop._id }],
            }
          );
        }
      }
    } catch (syncErr) {
      console.warn('Auto sync proposals error:', syncErr);
    }

    const query = {};

    if (status && ['PENDING', 'ACCEPTED', 'REJECTED'].includes(status)) {
      query.status = status;
    }

    if (category) {
      query.category = category;
    }

    if (search) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { description: regex }, { reason: regex }];
    }

    const proposals = await AICourseProposal.find(query)
      .populate('sourceRoadmapProposalId', '_id title targetRole roleSlug')
      .populate('assignedTeacherId', '_id full_name email avatar')
      .populate('createdCourseId', '_id title category status thumbnail')
      .sort({ distinctStudentCount: -1, demandCount: -1, createdAt: -1 })
      .lean();

    const pendingCount = await AICourseProposal.countDocuments({ status: 'PENDING' });
    const acceptedCount = await AICourseProposal.countDocuments({ status: 'ACCEPTED' });
    const rejectedCount = await AICourseProposal.countDocuments({ status: 'REJECTED' });

    return res.status(200).json({
      success: true,
      data: proposals,
      counts: {
        pending: pendingCount,
        accepted: acceptedCount,
        rejected: rejectedCount,
        total: pendingCount + acceptedCount + rejectedCount
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Accept Course Proposal (Teacher claims it to create)
 */
export const acceptCourseProposal = async (req, res) => {
  try {
    const teacherId = req.user.id || req.user._id;
    const { id } = req.params;
    const { createdCourseId } = req.body;

    const proposal = await AICourseProposal.findById(id);
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất khóa học' });
    }

    if (teacherId && mongoose.Types.ObjectId.isValid(teacherId)) {
      proposal.assignedTeacherId = new mongoose.Types.ObjectId(teacherId);
    }
    if (createdCourseId && mongoose.Types.ObjectId.isValid(createdCourseId)) {
      proposal.createdCourseId = new mongoose.Types.ObjectId(createdCourseId);
    }
    proposal.status = 'ACCEPTED';

    await proposal.save();

    if (proposal.createdCourseId) {
      await AIRoadmapProposal.updateMany(
        { 'items.missingCourseProposalId': proposal._id },
        {
          $set: {
            'items.$[elem].courseId': proposal.createdCourseId,
            'items.$[elem].isMissing': false,
          },
        },
        {
          arrayFilters: [{ 'elem.missingCourseProposalId': proposal._id }],
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Đã nhận tạo khóa học từ đề xuất!',
      data: proposal,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Reject Course Proposal
 */
export const rejectCourseProposal = async (req, res) => {
  try {
    const { id } = req.params;

    const proposal = await AICourseProposal.findById(id);
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất khóa học' });
    }

    proposal.status = 'REJECTED';
    await proposal.save();

    return res.status(200).json({ success: true, message: 'Đã từ chối đề xuất khóa học', data: proposal });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Course Proposals in Bulk
 */
export const deleteCourseProposals = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách ID không hợp lệ' });
    }

    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có ID hợp lệ nào để xóa' });
    }

    // Clean up references in AIRoadmapProposal items
    try {
      await AIRoadmapProposal.updateMany(
        { 'items.missingCourseProposalId': { $in: validIds } },
        {
          $set: {
            'items.$[elem].missingCourseProposalId': null,
          },
        },
        {
          arrayFilters: [{ 'elem.missingCourseProposalId': { $in: validIds } }],
        }
      );
    } catch (cleanErr) {
      console.warn('Could not clean missingCourseProposalId in roadmap items:', cleanErr);
    }

    const result = await AICourseProposal.deleteMany({ _id: { $in: validIds } });

    return res.status(200).json({
      success: true,
      message: `Đã xóa thành công ${result.deletedCount} đề xuất khóa học`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Single Course Proposal
 */
export const deleteSingleCourseProposal = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'ID đề xuất không hợp lệ' });
    }

    try {
      await AIRoadmapProposal.updateMany(
        { 'items.missingCourseProposalId': id },
        {
          $set: {
            'items.$[elem].missingCourseProposalId': null,
          },
        },
        {
          arrayFilters: [{ 'elem.missingCourseProposalId': id }],
        }
      );
    } catch (cleanErr) {
      console.warn('Could not clean missingCourseProposalId in roadmap items:', cleanErr);
    }

    const deleted = await AICourseProposal.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề xuất khóa học' });
    }

    return res.status(200).json({
      success: true,
      message: 'Đã xóa đề xuất khóa học thành công',
      data: deleted,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get all Career Goals for Admin
 */
export const getAdminCareerGoals = async (req, res) => {
  try {
    const CareerGoal = (await import('../../models/aiAdvisor/careerGoal.model.js')).default;
    const goals = await CareerGoal.find().sort({ createdAt: 1 }).lean();
    return res.status(200).json({ success: true, data: goals });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Update Career Goal (aliases, name, description)
 */
export const updateAdminCareerGoal = async (req, res) => {
  try {
    const { key } = req.params;
    const { name, aliases, description, status } = req.body;
    const CareerGoal = (await import('../../models/aiAdvisor/careerGoal.model.js')).default;
    const goal = await CareerGoal.findOne({ key: key.toLowerCase().trim() });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mục tiêu nghề nghiệp' });
    }
    if (name) goal.name = name;
    if (description !== undefined) goal.description = description;
    if (Array.isArray(aliases)) goal.aliases = aliases;
    if (status) goal.status = status;
    await goal.save();
    return res.status(200).json({ success: true, data: goal });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

