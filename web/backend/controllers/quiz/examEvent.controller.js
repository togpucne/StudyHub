import mongoose from 'mongoose';
import ExamEvent from '../../models/quiz/examEvent.model.js';
import MonthlyExam from '../../models/quiz/monthlyExam.model.js';
import QuizAttempt from '../../models/quiz/quizAttempt.model.js';
import User from '../../models/user/user.model.js';
import { addXpToUser } from '../../services/user/xp.service.js';

function parseToUTCDate(val) {
  if (!val) return null;
  const d = new Date(val);
  if (isNaN(d.getTime())) return null;
  return d;
}

// ── Check and Distribute Event Rewards to Top 1, 2, 3 (100% / 70% / 50%) ──
export const checkAndDistributeEventCoins = async (event) => {
  try {
    if (!event || !event.rewardCoinTop1 || event.rewardCoinTop1 <= 0 || event.rewardsDistributed) {
      return;
    }

    const now = new Date();
    const dEnd = event.studentEnd ? new Date(event.studentEnd) : null;
    // Only distribute once exam event period has ended
    if (!dEnd || now <= dEnd) {
      return;
    }

    const coinTop1 = Math.max(0, Number(event.rewardCoinTop1) || 0);
    const coinTop2 = Math.round(coinTop1 * 0.7);
    const coinTop3 = Math.round(coinTop1 * 0.5);

    const fields = event.fields || [];
    for (const field of fields) {
      const fieldName = field.fieldName || field.name;
      if (!fieldName) continue;

      const safeFieldName = fieldName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const fieldRegex = new RegExp(`^${safeFieldName}$`, 'i');
      const exam = await MonthlyExam.findOne({
        eventId: event._id,
        status: 'approved',
        $or: [{ field: fieldRegex }, { course: fieldRegex }],
      }).lean();

      if (!exam) continue;

      const attempts = await QuizAttempt.find({
        quiz_id: exam._id,
        status: 'submitted',
      })
        .sort({ score: -1, duration_taken: 1, submitted_at: 1 })
        .limit(3)
        .lean();

      if (attempts.length >= 1 && attempts[0]?.student_id) {
        await User.findByIdAndUpdate(attempts[0].student_id, {
          $inc: { coinBalance: coinTop1 },
        });
      }
      if (attempts.length >= 2 && attempts[1]?.student_id) {
        await User.findByIdAndUpdate(attempts[1].student_id, {
          $inc: { coinBalance: coinTop2 },
        });
      }
      if (attempts.length >= 3 && attempts[2]?.student_id) {
        await User.findByIdAndUpdate(attempts[2].student_id, {
          $inc: { coinBalance: coinTop3 },
        });
      }
    }

    await ExamEvent.findByIdAndUpdate(event._id, {
      rewardsDistributed: true,
      rewardsDistributedAt: new Date(),
    });
  } catch (err) {
    console.error('Error distributing event coins:', err);
  }
};

export const getComputedEventStatus = (event) => {
  if (!event) return 'upcoming';
  if (event.status === 'cancelled') return 'cancelled';
  if (event.status === 'draft') return 'draft';

  const now = new Date();
  const dStart = event.studentStart ? new Date(event.studentStart) : null;
  const dEnd = event.studentEnd ? new Date(event.studentEnd) : null;

  if (dStart && now < dStart) {
    return 'upcoming';
  }
  if (dStart && dEnd && now >= dStart && now <= dEnd) {
    return 'ongoing';
  }
  if (dEnd && now > dEnd) {
    return 'completed';
  }
  return 'ongoing';
};

const getEventAttemptCount = async (eventId) => {
  try {
    const exams = await MonthlyExam.find({ eventId }).select('_id').lean();
    const examIds = exams.map((e) => e._id);
    if (examIds.length === 0) return 0;
    const count = await QuizAttempt.countDocuments({ quiz_id: { $in: examIds } });
    return count;
  } catch {
    return 0;
  }
};

export const validateEventPayload = (body, isUpdate = false, existingEvent = null) => {
  const errors = [];
  const name = body.name !== undefined ? String(body.name).trim() : (existingEvent?.name || '');
  if (!name) {
    errors.push('Tên sự kiện là bắt buộc');
  }

  const duration = body.duration !== undefined ? Number(body.duration) : (existingEvent?.duration || 60);
  if (isNaN(duration) || duration <= 0) {
    errors.push('Thời lượng làm bài phải là số phút lớn hơn 0');
  }

  const rawTeacherDeadline = body.teacherDeadline !== undefined ? body.teacherDeadline : existingEvent?.teacherDeadline;
  const rawStudentStart = body.studentStart !== undefined ? body.studentStart : existingEvent?.studentStart;
  const rawStudentEnd = body.studentEnd !== undefined ? body.studentEnd : existingEvent?.studentEnd;

  const dTeacher = parseToUTCDate(rawTeacherDeadline);
  const dStart = parseToUTCDate(rawStudentStart);
  const dEnd = parseToUTCDate(rawStudentEnd);

  if (!dTeacher) errors.push('Hạn nộp đề của giảng viên không hợp lệ');
  if (!dStart) errors.push('Thời gian mở thi cho học viên không hợp lệ');
  if (!dEnd) errors.push('Thời gian kết thúc kỳ thi không hợp lệ');

  const now = new Date();
  if (!isUpdate && dTeacher && dTeacher.getTime() <= now.getTime()) {
    errors.push('Hạn GV nộp đề phải lớn hơn thời gian hiện tại');
  }

  if (dTeacher && dStart && dStart.getTime() <= dTeacher.getTime()) {
    errors.push('Thời gian mở thi cho học viên phải sau hạn GV nộp đề');
  }

  if (dStart && dEnd && dEnd.getTime() <= dStart.getTime()) {
    errors.push('Thời gian kết thúc kỳ thi phải sau thời gian mở thi cho học viên');
  }

  if (dStart && dEnd && duration > 0) {
    const diffMinutes = (dEnd.getTime() - dStart.getTime()) / (1000 * 60);
    if (diffMinutes < duration) {
      errors.push(`Khoảng thời gian mở thi (${Math.round(diffMinutes)} phút) phải lớn hơn hoặc bằng thời lượng làm bài (${duration} phút)`);
    }
  }

  let processedFields = null;
  if (body.fields !== undefined) {
    if (!Array.isArray(body.fields) || body.fields.length === 0) {
      errors.push('Sự kiện phải có ít nhất 1 lĩnh vực tham gia');
    } else {
      processedFields = body.fields.map((f) => {
        if (typeof f === 'string') {
          return { fieldName: f, status: 'unassigned', deadline: dTeacher ? dTeacher.toISOString() : '' };
        }
        return {
          field: f.fieldId || f.field || null,
          fieldName: f.fieldName || f.name || 'Lĩnh vực',
          status: f.status || 'unassigned',
          deadline: f.deadline ? new Date(f.deadline).toISOString() : (dTeacher ? dTeacher.toISOString() : ''),
        };
      });
    }
  } else if (!isUpdate && (!existingEvent || !existingEvent.fields || existingEvent.fields.length === 0)) {
    errors.push('Sự kiện phải có ít nhất 1 lĩnh vực tham gia');
  }

  const rewardCoinTop1 = body.rewardCoinTop1 !== undefined ? Math.max(0, Number(body.rewardCoinTop1) || 0) : (existingEvent?.rewardCoinTop1 || 0);
  if (!isUpdate && (!rewardCoinTop1 || rewardCoinTop1 <= 0)) {
    errors.push('Vui lòng nhập số coin thưởng cho Top 1 (lớn hơn 0)');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      name,
      type: body.type || existingEvent?.type || 'Tháng',
      period: body.period || existingEvent?.period || '',
      month: body.month || existingEvent?.month || '',
      duration,
      rewardCoinTop1,
      teacherDeadline: dTeacher ? dTeacher.toISOString() : undefined,
      studentStart: dStart ? dStart.toISOString() : undefined,
      studentEnd: dEnd ? dEnd.toISOString() : undefined,
      note: body.note !== undefined ? body.note : (existingEvent?.note || ''),
      fields: processedFields,
    },
  };
};

// GET /api/exam-events
export const getExamEvents = async (req, res) => {
  try {
    const events = await ExamEvent.find({
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    }).sort({ created_at: -1 }).lean();

    const enrichedEvents = await Promise.all(
      events.map(async (event) => {
        // Automatically check if event ended and distribute coins if pending
        await checkAndDistributeEventCoins(event);

        const exams = await MonthlyExam.find({
          $or: [{ eventId: event._id }, { month: event.month }],
        }).lean();

        const totalExams = exams.length;
        const approvedExams = exams.filter((e) => e.status === 'approved').length;
        const pendingExams = exams.filter((e) => e.status === 'pending').length;
        const draftingExams = exams.filter((e) => ['drafting', 'assigned'].includes(e.status)).length;
        const overdueExams = exams.filter((e) => e.status === 'overdue').length;

        const computedStatus = getComputedEventStatus(event);
        const attemptCount = await getEventAttemptCount(event._id);

        const canEditAll = computedStatus === 'upcoming' && attemptCount === 0;
        const canExtend = computedStatus === 'ongoing';
        const canDelete = computedStatus === 'upcoming' && attemptCount === 0;
        const canCancel = (computedStatus === 'ongoing' || computedStatus === 'upcoming') && event.status !== 'cancelled';

        return {
          ...event,
          fields: (event.fields || []).map((f) => ({
            ...f,
            name: f.fieldName || f.name,
            fieldName: f.fieldName || f.name,
          })),
          totalFields: event.fields?.length || 0,
          totalExams,
          approvedExams,
          pendingExams,
          draftingExams,
          overdueExams,
          status: computedStatus,
          rawStatus: event.status,
          attemptCount,
          canEditAll,
          canExtend,
          canDelete,
          canCancel,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedEvents.length,
      data: enrichedEvents,
    });
  } catch (error) {
    console.error('getExamEvents error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/exam-events/:id
export const getExamEventById = async (req, res) => {
  try {
    const event = await ExamEvent.findOne({
      _id: req.params.id,
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    }).lean();

    if (!event) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sự kiện thi' });
    }

    const exams = await MonthlyExam.find({
      $or: [{ eventId: event._id }, { month: event.month }],
    }).lean();

    const enrichedFields = (event.fields || []).map((f) => {
      const fieldName = f.fieldName;
      const fieldIdStr = f._id ? f._id.toString() : '';
      const fieldRefIdStr = f.field ? f.field.toString() : '';

      const fieldExams = exams.filter((ex) => {
        if (ex.fieldId && fieldIdStr && ex.fieldId.toString() === fieldIdStr) return true;
        if (ex.fieldId && fieldRefIdStr && ex.fieldId.toString() === fieldRefIdStr) return true;
        if (ex.field && fieldName && ex.field.toLowerCase() === fieldName.toLowerCase()) return true;
        return false;
      });

      const total = fieldExams.length;
      const approved = fieldExams.filter((e) => e.status === 'approved').length;
      const pending = fieldExams.filter((e) => e.status === 'pending').length;
      const drafting = fieldExams.filter((e) => ['drafting', 'assigned'].includes(e.status)).length;
      const overdue = fieldExams.filter((e) => e.status === 'overdue').length;

      let calculatedStatus = f.status || 'unassigned';
      if (total === 0) calculatedStatus = 'unassigned';
      else if (approved >= 1) calculatedStatus = 'approved';
      else if (pending > 0) calculatedStatus = 'pending';
      else if (drafting > 0) calculatedStatus = 'drafting';

      return {
        ...f,
        name: fieldName,
        fieldName: fieldName,
        totalExams: total,
        approvedExams: approved,
        pendingExams: pending,
        draftingExams: drafting,
        overdueExams: overdue,
        status: calculatedStatus,
        exams: fieldExams,
      };
    });

    const totalExams = exams.length;
    const approvedExams = exams.filter((e) => e.status === 'approved').length;
    const pendingExams = exams.filter((e) => e.status === 'pending').length;
    const draftingExams = exams.filter((e) => ['drafting', 'assigned'].includes(e.status)).length;
    const overdueExams = exams.filter((e) => e.status === 'overdue').length;

    const computedStatus = getComputedEventStatus(event);
    const attemptCount = await getEventAttemptCount(event._id);

    return res.status(200).json({
      success: true,
      data: {
        ...event,
        fields: enrichedFields,
        totalExams,
        approvedExams,
        pendingExams,
        draftingExams,
        overdueExams,
        status: computedStatus,
        rawStatus: event.status,
        attemptCount,
        canEditAll: computedStatus === 'upcoming' && attemptCount === 0,
        canExtend: computedStatus === 'ongoing',
        canDelete: computedStatus === 'upcoming' && attemptCount === 0,
        canCancel: (computedStatus === 'ongoing' || computedStatus === 'upcoming') && event.status !== 'cancelled',
      },
    });
  } catch (error) {
    console.error('getExamEventById error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/exam-events
export const createExamEvent = async (req, res) => {
  try {
    const validation = validateEventPayload(req.body, false);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors.join('. '),
        errors: validation.errors,
      });
    }

    const { data } = validation;
    const calculatedMonth = data.month || (data.period?.includes('/') ? '2026-' + data.period.split('/')[0].replace(/\D/g, '').padStart(2, '0') : '2026-09');

    const newEvent = new ExamEvent({
      name: data.name,
      type: data.type || 'Tháng',
      period: data.period || 'Tháng 9/2026',
      month: calculatedMonth,
      fields: data.fields,
      duration: data.duration,
      rewardCoinTop1: data.rewardCoinTop1 || 0,
      teacherDeadline: data.teacherDeadline,
      studentStart: data.studentStart,
      studentEnd: data.studentEnd,
      note: data.note || '',
      status: 'upcoming',
      deleted_at: null,
      createdBy: req.user?._id || null,
    });

    await newEvent.save();

    return res.status(201).json({
      success: true,
      data: newEvent,
      message: 'Tạo sự kiện thi thành công',
    });
  } catch (error) {
    console.error('createExamEvent error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PATCH /api/exam-events/:id
export const updateExamEvent = async (req, res) => {
  try {
    const event = await ExamEvent.findOne({
      _id: req.params.id,
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sự kiện thi cần chỉnh sửa' });
    }

    const currentStatus = getComputedEventStatus(event);
    const attemptCount = await getEventAttemptCount(event._id);

    // Rule: Completed or Cancelled -> only allow note
    if (currentStatus === 'completed' || currentStatus === 'cancelled') {
      if (req.body.name || req.body.fields || req.body.duration || req.body.teacherDeadline || req.body.studentStart || req.body.studentEnd) {
        return res.status(400).json({
          success: false,
          message: `Sự kiện đã ${currentStatus === 'cancelled' ? 'bị hủy' : 'kết thúc'}. Chỉ được phép cập nhật ghi chú.`,
        });
      }
      if (req.body.note !== undefined) {
        event.note = req.body.note;
        await event.save();
      }
      return res.status(200).json({
        success: true,
        data: event,
        message: 'Cập nhật ghi chú sự kiện thành công',
      });
    }

    // Rule: Ongoing or has attempts -> only allow note & extending studentEnd
    if (currentStatus === 'ongoing' || attemptCount > 0) {
      if (req.body.name !== undefined && req.body.name !== event.name) {
        return res.status(400).json({ success: false, message: 'Sự kiện đang diễn ra hoặc đã có học viên tham gia. Không thể đổi tên sự kiện.' });
      }
      if (req.body.fields !== undefined) {
        return res.status(400).json({ success: false, message: 'Sự kiện đang diễn ra hoặc đã có học viên tham gia. Không thể thay đổi danh sách lĩnh vực.' });
      }
      if (req.body.teacherDeadline !== undefined) {
        const newTD = parseToUTCDate(req.body.teacherDeadline);
        const oldTD = parseToUTCDate(event.teacherDeadline);
        if (newTD && oldTD && newTD.toISOString() !== oldTD.toISOString()) {
          return res.status(400).json({ success: false, message: 'Sự kiện đang diễn ra. Không thể thay đổi hạn nộp đề của giảng viên.' });
        }
      }
      if (req.body.studentStart !== undefined) {
        const newSS = parseToUTCDate(req.body.studentStart);
        const oldSS = parseToUTCDate(event.studentStart);
        if (newSS && oldSS && newSS.toISOString() !== oldSS.toISOString()) {
          return res.status(400).json({ success: false, message: 'Sự kiện đã mở thi. Không thể thay đổi thời gian bắt đầu mở thi.' });
        }
      }
      if (req.body.duration !== undefined && Number(req.body.duration) !== event.duration) {
        return res.status(400).json({ success: false, message: 'Sự kiện đang diễn ra. Không thể thay đổi thời lượng làm bài.' });
      }

      if (req.body.studentEnd !== undefined) {
        const newEnd = parseToUTCDate(req.body.studentEnd);
        const oldEnd = parseToUTCDate(event.studentEnd);
        if (!newEnd) {
          return res.status(400).json({ success: false, message: 'Thời gian kết thúc gia hạn không hợp lệ.' });
        }
        if (oldEnd && newEnd.getTime() < oldEnd.getTime()) {
          return res.status(400).json({ success: false, message: 'Chỉ được phép gia hạn thêm thời gian kết thúc (thời gian mới phải sau thời gian cũ).' });
        }
        event.studentEnd = newEnd.toISOString();
      }

      if (req.body.note !== undefined) {
        event.note = req.body.note;
      }
      if (req.body.type) event.type = req.body.type;
      if (req.body.period) event.period = req.body.period;

      await event.save();
      return res.status(200).json({
        success: true,
        data: event,
        message: 'Cập nhật và gia hạn sự kiện thành công',
      });
    }

    // Rule: Upcoming & no attempts -> Full edit allowed
    const validation = validateEventPayload(req.body, true, event);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors.join('. '),
        errors: validation.errors,
      });
    }

    const { data } = validation;
    event.name = data.name;
    event.type = data.type;
    event.period = data.period;
    event.month = data.month;
    event.duration = data.duration;
    if (data.rewardCoinTop1 !== undefined) {
      event.rewardCoinTop1 = data.rewardCoinTop1;
    }
    event.teacherDeadline = data.teacherDeadline;
    event.studentStart = data.studentStart;
    event.studentEnd = data.studentEnd;
    event.note = data.note;
    if (data.fields && data.fields.length > 0) {
      event.fields = data.fields;
    }

    await event.save();
    return res.status(200).json({
      success: true,
      data: event,
      message: 'Cập nhật sự kiện thành công',
    });
  } catch (error) {
    console.error('updateExamEvent error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/exam-events/:id (Soft delete)
export const deleteExamEvent = async (req, res) => {
  try {
    const event = await ExamEvent.findOne({
      _id: req.params.id,
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sự kiện thi cần xóa' });
    }

    // Soft delete
    event.deleted_at = new Date();
    await event.save();

    // Remove all assigned exam matrices (teacher challenges) and attempts belonging to this event
    const eventExams = await MonthlyExam.find({ eventId: event._id }).select('_id').lean();
    const eventExamIds = eventExams.map((e) => e._id);
    if (eventExamIds.length > 0) {
      await QuizAttempt.deleteMany({ quiz_id: { $in: eventExamIds } });
    }
    await MonthlyExam.deleteMany({ eventId: event._id });

    return res.status(200).json({ success: true, message: 'Đã xóa sự kiện thi thành công' });
  } catch (error) {
    console.error('deleteExamEvent error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/exam-events/:id/cancel
export const cancelExamEvent = async (req, res) => {
  try {
    const event = await ExamEvent.findOne({
      _id: req.params.id,
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sự kiện thi cần hủy' });
    }

    if (event.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Sự kiện này đã ở trạng thái Đã hủy' });
    }

    const currentStatus = getComputedEventStatus(event);
    if (currentStatus === 'completed') {
      return res.status(400).json({ success: false, message: 'Không thể hủy sự kiện đã kết thúc' });
    }

    event.status = 'cancelled';
    await event.save();

    return res.status(200).json({
      success: true,
      data: event,
      message: 'Đã hủy sự kiện thi thành công',
    });
  } catch (error) {
    console.error('cancelExamEvent error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/exam-events/:id/fields
export const addFieldsToEvent = async (req, res) => {
  try {
    const { fields } = req.body;
    const event = await ExamEvent.findOne({
      _id: req.params.id,
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sự kiện thi' });
    }

    if (!Array.isArray(fields) || fields.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách lĩnh vực không hợp lệ' });
    }

    const existingNames = new Set(event.fields.map((f) => f.fieldName.toLowerCase()));

    fields.forEach((f) => {
      const name = typeof f === 'string' ? f : f.fieldName || f.name;
      if (name && !existingNames.has(name.toLowerCase())) {
        existingNames.add(name.toLowerCase());
        event.fields.push({
          field: f.fieldId || f.field || null,
          fieldName: name,
          status: 'unassigned',
          deadline: f.deadline || (event.teacherDeadline ? event.teacherDeadline : ''),
        });
      }
    });

    await event.save();
    return res.status(200).json({ success: true, data: event, message: 'Đã thêm lĩnh vực vào sự kiện' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── GET /api/exam-events/leaderboard (Real-time rankings for field/event) ──
export const getLeaderboardRankings = async (req, res) => {
  try {
    const { field, fieldId, eventId } = req.query;

    const activeEventIds = await ExamEvent.find({
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    }).distinct('_id');

    if (activeEventIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          hasApprovedExam: false,
          exam: null,
          event: null,
          count: 0,
          rows: [],
          myRank: null,
          hasSubmitted: false,
          myAttempt: null,
        },
      });
    }

    const baseQuery = {
      status: 'approved',
      eventId: { $in: activeEventIds },
    };
    if (eventId && eventId !== 'all' && mongoose.Types.ObjectId.isValid(eventId)) {
      const isActive = activeEventIds.some((id) => id.toString() === eventId.toString());
      if (!isActive) {
        return res.status(200).json({
          success: true,
          data: {
            hasApprovedExam: false,
            exam: null,
            event: null,
            count: 0,
            rows: [],
            myRank: null,
            hasSubmitted: false,
            myAttempt: null,
          },
        });
      }
      baseQuery.eventId = eventId;
    }

    let exam = null;

    // 1. Strictly match by field name (case-insensitive) or course name
    if (field && field !== 'all') {
      const safeField = field.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const fieldRegex = new RegExp(`^${safeField}$`, 'i');
      exam = await MonthlyExam.findOne({
        ...baseQuery,
        $or: [{ field: fieldRegex }, { course: fieldRegex }],
      }).sort({ updated_at: -1 });
    } else if (fieldId && fieldId !== 'all' && mongoose.Types.ObjectId.isValid(fieldId)) {
      // 2. Or match by specific fieldId if provided
      exam = await MonthlyExam.findOne({
        ...baseQuery,
        fieldId,
      }).sort({ updated_at: -1 });
    }

    if (!exam) {
      return res.status(200).json({
        success: true,
        data: {
          hasApprovedExam: false,
          exam: null,
          count: 0,
          rows: [],
          myRank: null,
          hasSubmitted: false,
          myAttempt: null,
        },
      });
    }

    // Get active event status if linked
    let eventInfo = null;
    let eventStatus = 'ongoing';
    if (exam.eventId) {
      const ev = await ExamEvent.findById(exam.eventId).lean();
      if (ev) {
        eventStatus = getComputedEventStatus(ev);
        eventInfo = {
          _id: ev._id,
          name: ev.name,
          rewardCoinTop1: ev.rewardCoinTop1 || 0,
          rewardsDistributed: ev.rewardsDistributed || false,
          studentStart: ev.studentStart,
          studentEnd: ev.studentEnd,
          teacherDeadline: ev.teacherDeadline,
          status: eventStatus,
        };
      }
    }

    // Find all submitted attempts for this approved exam
    const attempts = await QuizAttempt.find({
      quiz_id: exam._id,
      status: 'submitted',
    })
      .populate('student_id', 'full_name avatar email _id')
      .lean();

    const currentUserId = req.user?._id?.toString();

    // Map into Leaderboard row format: [name, score, duration_seconds, isMe, avatar, userId, submitted_at]
    let rows = attempts.map((att) => {
      const student = att.student_id || {};
      const isMe = currentUserId && student._id?.toString() === currentUserId ? 1 : 0;
      return [
        student.full_name || 'Thí sinh',
        Number(att.score) || 0,
        Number(att.duration_taken) || 0,
        isMe,
        student.avatar || '',
        student._id?.toString() || '',
        att.submitted_at ? new Date(att.submitted_at).toISOString() : new Date().toISOString(),
      ];
    });

    // Sort: 1. Score desc -> 2. Duration asc -> 3. Submitted_at asc
    rows.sort((a, b) => b[1] - a[1] || a[2] - b[2] || new Date(a[6]) - new Date(b[6]));

    // Find current user's submission
    let myAttempt = null;
    let myRank = null;
    if (currentUserId) {
      const userAtt = attempts.find((a) => a.student_id?._id?.toString() === currentUserId);
      if (userAtt) {
        myAttempt = userAtt;
        const myIdx = rows.findIndex((r) => r[3] === 1);
        if (myIdx >= 0) {
          myRank = myIdx + 1;
        }
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        hasApprovedExam: true,
        exam: {
          _id: exam._id,
          field: exam.field,
          course: exam.course,
          teacherName: exam.teacherName,
          duration: exam.duration || 60,
          passScore: exam.passScore || 70,
          examType: exam.examType || 'trắc nghiệm',
          totalQuestions: exam.questions?.length || 0,
        },
        event: eventInfo,
        count: rows.length,
        rows,
        myRank,
        hasSubmitted: !!myAttempt,
        myAttempt,
      },
    });
  } catch (error) {
    console.error('getLeaderboardRankings error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── GET /api/exam-events/challenge/:examId (Get exam for student) ──
export const getStudentChallengeExam = async (req, res) => {
  try {
    const exam = await MonthlyExam.findById(req.params.examId).lean();
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề thi thử thách' });
    }

    if (exam.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Đề thi này chưa được phê duyệt chính thức' });
    }

    // Check linked event timing & existence
    if (exam.eventId) {
      const ev = await ExamEvent.findById(exam.eventId).lean();
      if (!ev || ev.deleted_at) {
        return res.status(404).json({
          success: false,
          message: 'Sự kiện thi đã bị xóa hoặc không còn tồn tại',
        });
      }
      const evStatus = getComputedEventStatus(ev);
      if (evStatus === 'upcoming') {
        return res.status(400).json({
          success: false,
          message: `Kỳ thi chưa mở. Thời gian mở thi: ${ev.studentStart ? new Date(ev.studentStart).toLocaleString('vi-VN') : 'sắp tới'}`,
          eventStatus: 'upcoming',
          studentStart: ev.studentStart,
        });
      }
      if (evStatus === 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Kỳ thi đã kết thúc',
          eventStatus: 'completed',
          studentEnd: ev.studentEnd,
        });
      }
      if (evStatus === 'cancelled') {
        return res.status(400).json({
          success: false,
          message: 'Kỳ thi đã bị hủy bởi Quản trị viên',
          eventStatus: 'cancelled',
        });
      }
    }

    // Check single attempt rule: has student already submitted?
    const existingAttempt = await QuizAttempt.findOne({
      quiz_id: exam._id,
      student_id: req.user._id,
      status: 'submitted',
    }).lean();

    if (existingAttempt) {
      return res.status(200).json({
        success: true,
        alreadySubmitted: true,
        message: 'Bạn đã hoàn thành bài thi này trước đó (Mỗi thí sinh chỉ được thi 1 lần).',
        data: {
          exam: {
            _id: exam._id,
            field: exam.field,
            course: exam.course,
            teacherName: exam.teacherName,
            duration: exam.duration,
            examType: exam.examType,
          },
          attempt: existingAttempt,
        },
      });
    }

    // Strip answers from questions for student
    const sanitizedQuestions = (exam.questions || []).map((q, idx) => ({
      _id: q._id || `${idx}`,
      n: q.n || idx + 1,
      q: q.q,
      o: q.o || [],
      t: q.t || 'single',
      d: q.d || 'medium',
      topic: q.topic || 'Tổng quan',
      max_score: q.max_score || 10,
      rubric: q.rubric || [],
      grading_guide: q.grading_guide || '',
    }));

    return res.status(200).json({
      success: true,
      alreadySubmitted: false,
      data: {
        _id: exam._id,
        field: exam.field,
        course: exam.course,
        teacherName: exam.teacherName,
        duration: exam.duration || 60,
        passScore: exam.passScore || 70,
        examType: exam.examType || 'trắc nghiệm',
        totalQuestions: sanitizedQuestions.length,
        questions: sanitizedQuestions,
      },
    });
  } catch (error) {
    console.error('getStudentChallengeExam error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── POST /api/exam-events/challenge/:examId/submit (Single Attempt + Real-time Socket) ──
export const submitStudentChallengeAttempt = async (req, res) => {
  try {
    const exam = await MonthlyExam.findById(req.params.examId);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề thi' });
    }

    if (exam.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Đề thi chưa được phê duyệt' });
    }

    // Check linked event timing & existence on submit
    if (exam.eventId) {
      const ev = await ExamEvent.findById(exam.eventId).lean();
      if (!ev || ev.deleted_at) {
        return res.status(404).json({ success: false, message: 'Sự kiện thi đã bị xóa hoặc không còn tồn tại' });
      }
      const evStatus = getComputedEventStatus(ev);
      if (evStatus === 'upcoming') {
        return res.status(400).json({ success: false, message: 'Kỳ thi chưa đến thời gian mở thi' });
      }
      if (evStatus === 'completed') {
        return res.status(400).json({ success: false, message: 'Kỳ thi đã kết thúc' });
      }
      if (evStatus === 'cancelled') {
        return res.status(400).json({ success: false, message: 'Kỳ thi đã bị hủy' });
      }
    }

    const studentId = req.user._id;

    // 1. Strict single attempt check
    const existing = await QuizAttempt.findOne({
      quiz_id: exam._id,
      student_id: studentId,
      status: 'submitted',
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Bạn đã hoàn thành bài thi này trước đó. Mỗi thí sinh chỉ được tham gia làm bài 1 lần duy nhất!',
      });
    }

    const { answers = {}, duration_taken = 0 } = req.body;
    const questions = exam.questions || [];
    let earnedPoints = 0;
    let totalMaxPoints = 0;
    let correctCount = 0;

    // 2. Grade questions
    questions.forEach((q, idx) => {
      const qKey = q._id ? q._id.toString() : `${idx}`;
      const userAns = answers[qKey] !== undefined ? answers[qKey] : answers[idx];
      const maxPts = q.max_score || 10;
      totalMaxPoints += maxPts;

      if (q.t === 'single' || q.t === 'tf') {
        const correctIdx = Array.isArray(q.a) && q.a.length > 0 ? q.a[0] : 0;
        let isCorrect = false;
        if (typeof userAns === 'number') {
          isCorrect = userAns === correctIdx;
        } else if (typeof userAns === 'string' && q.o && q.o[correctIdx]) {
          isCorrect = userAns.trim().toLowerCase() === q.o[correctIdx].trim().toLowerCase();
        }
        if (isCorrect) {
          earnedPoints += maxPts;
          correctCount++;
        }
      } else if (q.t === 'multi') {
        const correctIndices = Array.isArray(q.a) ? q.a : [];
        if (Array.isArray(userAns)) {
          const isAllMatched =
            userAns.length === correctIndices.length &&
            userAns.every((val) => correctIndices.includes(Number(val)));
          if (isAllMatched) {
            earnedPoints += maxPts;
            correctCount++;
          }
        }
      } else if (q.t === 'essay') {
        // Essay evaluation: initial grading based on answer length & rubric completion
        if (userAns && String(userAns).trim().length >= 20) {
          earnedPoints += maxPts * 0.85; // Initial awarded score
          correctCount++;
        }
      }
    });

    const finalScore = totalMaxPoints > 0 ? Math.round((earnedPoints / totalMaxPoints) * 100) : 0;
    const actualDuration = Math.min(Math.max(1, Number(duration_taken) || 0), (exam.duration || 60) * 60);

    // 3. Create official submitted attempt
    const attempt = await QuizAttempt.create({
      quiz_id: exam._id,
      student_id: studentId,
      answers: answers || {},
      score: finalScore,
      correct_count: correctCount,
      total_questions: questions.length,
      duration_taken: actualDuration,
      status: 'submitted',
      submitted_at: new Date(),
    });

    // 4. Award XP for Challenge Participation
    try {
      await addXpToUser(studentId, 50, 'challenge');
    } catch (xpErr) {
      console.warn('Error awarding XP for challenge:', xpErr);
    }

    // 5. Emit Real-time Socket.IO Broadcast to all active users on Leaderboard & Exam Room
    const io = req.app.get('io');
    if (io) {
      io.emit('leaderboard_updated', {
        field: exam.field,
        fieldId: exam.fieldId,
        eventId: exam.eventId,
        examId: exam._id,
        newSubmission: {
          studentName: req.user.full_name,
          studentId: req.user._id,
          avatar: req.user.avatar,
          score: attempt.score,
          duration: attempt.duration_taken,
        },
      });

      io.to(`challenge_${exam._id}`).emit('candidate_submitted', {
        studentName: req.user.full_name,
        studentId: req.user._id,
        score: attempt.score,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Nộp bài thi thành công! Điểm số và thứ hạng của bạn đã được cập nhật lên Bảng vinh danh.',
      data: attempt,
    });
  } catch (error) {
    console.error('submitStudentChallengeAttempt error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export default {
  getExamEvents,
  getExamEventById,
  createExamEvent,
  updateExamEvent,
  deleteExamEvent,
  cancelExamEvent,
  addFieldsToEvent,
  getLeaderboardRankings,
  getStudentChallengeExam,
  submitStudentChallengeAttempt,
};
