import mongoose from 'mongoose';
import MonthlyExam from '../../models/quiz/monthlyExam.model.js';
import ExamEvent from '../../models/quiz/examEvent.model.js';
import User from '../../models/user/user.model.js';
import Course from '../../models/course/course.model.js';

// ── GET /api/monthly-exams ───────────────────────────────────────────────────
export const getMonthlyExams = async (req, res) => {
  try {
    const { month, field, status, search, teacherId, eventId, fieldId } = req.query;

    const query = {};
    if (eventId && eventId !== 'all') query.eventId = eventId;
    if (fieldId && fieldId !== 'all') query.fieldId = fieldId;
    if (month && month !== 'all') query.month = month;
    if (field && field !== 'all') query.field = field;
    if (status && status !== 'all') query.status = status;
    if (teacherId) query.teacher = teacherId;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ teacherName: regex }, { course: regex }];
    }

    const [exams, deletedEventIds] = await Promise.all([
      MonthlyExam.find(query).sort({ created_at: -1 }),
      ExamEvent.find({ deleted_at: { $ne: null } }).distinct('_id'),
    ]);

    const deletedSet = new Set(deletedEventIds.map((id) => id.toString()));
    const visibleExams = exams.filter(
      (exam) => !exam.eventId || !deletedSet.has(exam.eventId.toString())
    );

    return res.status(200).json({
      success: true,
      count: visibleExams.length,
      data: visibleExams,
    });
  } catch (error) {
    console.error('getMonthlyExams error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── GET /api/monthly-exams/:id ───────────────────────────────────────────────
export const getMonthlyExamById = async (req, res) => {
  try {
    const exam = await MonthlyExam.findById(req.params.id).populate('teacher', 'full_name email avatar');
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu đề thi' });
    }
    return res.status(200).json({ success: true, data: exam });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── POST /api/monthly-exams ──────────────────────────────────────────────────
export const createMonthlyExam = async (req, res) => {
  try {
    const {
      teacherId,
      teacherName,
      field,
      fieldId,
      eventId,
      course,
      courseId,
      month,
      deadline,
      duration,
      passScore,
      matrix,
      note,
      examType,
      history,
    } = req.body;

    if (!course || !deadline) {
      return res.status(400).json({ success: false, message: 'Khóa học và Hạn nộp là bắt buộc' });
    }

    let finalTeacherId = teacherId;
    if (!finalTeacherId) {
      const defaultTeacher = await User.findOne({ role: 'teacher' });
      finalTeacherId = defaultTeacher ? defaultTeacher._id : (req.user?._id || new mongoose.Types.ObjectId());
    }

    const exam = new MonthlyExam({
      teacher: finalTeacherId,
      teacherName: teacherName || 'Giảng viên',
      field: field || 'Lập trình Web',
      fieldId: fieldId || null,
      eventId: eventId || null,
      course,
      courseId,
      month: month || '2026-09',
      deadline,
      duration: duration || 30,
      passScore: passScore || 70,
      examType: examType || 'trắc nghiệm',
      matrix: matrix || { total: 20, easy: 8, medium: 8, hard: 4, single: 13, multi: 3, tf: 4, essay: 0 },
      note: note || '',
      status: 'assigned',
      history: history && history.length > 0 ? history : [
        {
          t: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
          who: req.user?.full_name || 'Quản Trị Viên',
          ev: `Giao yêu cầu ra đề tháng ${month || '09/2026'}`,
          tone: 'gray',
        },
      ],
    });

    await exam.save();
    return res.status(201).json({ success: true, data: exam, message: 'Giao yêu cầu ra đề thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── PUT /api/monthly-exams/:id ───────────────────────────────────────────────
export const updateMonthlyExam = async (req, res) => {
  try {
    const {
      status,
      questions,
      flags,
      comments,
      reviseNote,
      matrix,
      deadline,
      duration,
      passScore,
      examType,
      note,
      teacher,
      teacherId,
      teacherName,
      field,
      course,
      history,
    } = req.body;
    const exam = await MonthlyExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu đề thi' });

    if (status !== undefined) exam.status = status;
    if (questions !== undefined) exam.questions = questions;
    if (flags !== undefined) exam.flags = flags;
    if (comments !== undefined) exam.comments = comments;
    if (reviseNote !== undefined) exam.reviseNote = reviseNote;
    if (matrix !== undefined) exam.matrix = matrix;
    if (deadline !== undefined) exam.deadline = deadline;
    if (duration !== undefined) exam.duration = duration;
    if (passScore !== undefined) exam.passScore = passScore;
    if (examType !== undefined) exam.examType = examType;
    if (note !== undefined) exam.note = note;
    if (teacher !== undefined) exam.teacher = teacher;
    else if (teacherId !== undefined) exam.teacher = teacherId;
    if (teacherName !== undefined) exam.teacherName = teacherName;
    if (field !== undefined) exam.field = field;
    if (course !== undefined) exam.course = course;
    if (history !== undefined) exam.history = history;

    await exam.save();
    return res.status(200).json({ success: true, data: exam, message: 'Cập nhật đề thi thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── POST /api/monthly-exams/:id/submit (Teacher submits compiled exam) ────────
export const submitMonthlyExam = async (req, res) => {
  try {
    const { questions } = req.body;
    const exam = await MonthlyExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu đề thi' });

    const nowStr = new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    exam.questions = questions || exam.questions;
    exam.status = 'pending';
    exam.submittedAt = nowStr;
    exam.history.unshift({
      t: nowStr,
      who: req.user?.full_name || exam.teacherName || 'Giảng viên',
      ev: `Gửi duyệt đề (${exam.questions.length} câu)`,
      tone: 'blue',
    });

    await exam.save();
    return res.status(200).json({ success: true, data: exam, message: 'Đã gửi duyệt đề thi thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── POST /api/monthly-exams/:id/review (Admin approves, requests revision, or rejects) ──
export const reviewMonthlyExam = async (req, res) => {
  try {
    const { action, reviseNote, flags, comments } = req.body;
    const exam = await MonthlyExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu đề thi' });

    const nowStr = new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const adminName = req.user?.full_name || 'Quản Trị Viên';

    if (flags) exam.flags = flags;
    if (comments) exam.comments = comments;

    if (action === 'approve') {
      // Enforce only 1 approved exam per field/event: revert any previously approved exam in the same field to 'revise'
      const query = { _id: { $ne: exam._id }, status: 'approved' };
      if (exam.eventId) query.eventId = exam.eventId;
      if (exam.field) query.field = exam.field;

      const previousApprovedExams = await MonthlyExam.find(query);
      for (const prevExam of previousApprovedExams) {
        prevExam.status = 'revise';
        prevExam.reviseNote = `Đã được thay thế bởi bộ đề thi được duyệt của ${exam.teacherName || 'giảng viên khác'}`;
        prevExam.history.unshift({
          t: nowStr,
          who: adminName,
          ev: `Chuyển sang trạng thái Cần chỉnh sửa do Quản trị viên đã chọn duyệt đề thi của ${exam.teacherName || 'giảng viên khác'}`,
          tone: 'amber',
        });
        await prevExam.save();
      }

      exam.status = 'approved';
      exam.history.unshift({
        t: nowStr,
        who: adminName,
        ev: `Đã duyệt đề thi tháng ${exam.month}`,
        tone: 'green',
      });
    } else if (action === 'revise') {
      exam.status = 'revise';
      exam.reviseNote = reviseNote || 'Cần điều chỉnh theo yêu cầu';
      exam.history.unshift({
        t: nowStr,
        who: adminName,
        ev: `Yêu cầu chỉnh sửa đề: ${reviseNote || 'Cần bổ sung/sửa đổi'}`,
        tone: 'amber',
      });
    } else if (action === 'reject') {
      exam.status = 'rejected';
      exam.reviseNote = reviseNote || 'Từ chối đề thi';
      exam.history.unshift({
        t: nowStr,
        who: adminName,
        ev: `Từ chối đề thi`,
        tone: 'red',
      });
    }

    await exam.save();
    return res.status(200).json({ success: true, data: exam, message: 'Đã xử lý duyệt đề thi thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── DELETE /api/monthly-exams/:id ─────────────────────────────────────────────
export const deleteMonthlyExam = async (req, res) => {
  try {
    const exam = await MonthlyExam.findByIdAndDelete(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu đề thi cần xóa' });
    }
    return res.status(200).json({ success: true, message: 'Đã xóa yêu cầu đề thi thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
