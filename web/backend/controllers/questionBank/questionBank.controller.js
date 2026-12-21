import QuestionBank from '../../models/questionBank/questionBank.model.js';
import Question from '../../models/questionBank/question.model.js';

// Get all question banks
export const getQuestionBanks = async (req, res) => {
  try {
    let filter = {};
    if (req.user?.role === 'admin') {
      filter = {}; // Admin can view all banks
    } else if (req.user) {
      filter = { created_by: req.user._id }; // Teacher ONLY sees their own banks
    }

    const questionBanks = await QuestionBank.find(filter)
      .sort({ created_at: -1 })
      .populate('subject_id', 'name code')
      .populate('field_id', 'name slug')
      .populate('course_id', 'title')
      .populate('created_by', 'full_name email');

    // Attach question counts & question types
    const data = await Promise.all(
      questionBanks.map(async (bank) => {
        const count = await Question.countDocuments({ bank_id: bank._id });
        const types = await Question.distinct('question_type', { bank_id: bank._id });
        let bankType = bank.bank_type;
        const lowerTitle = (bank.title || '').toLowerCase();
        if (!bankType || bankType === 'multiple_choice') {
          if (types.includes('essay') || lowerTitle.includes('tự luận') || lowerTitle.includes('tu luan') || lowerTitle.includes('essay')) {
            bankType = 'essay';
          } else if (types.includes('project') || lowerTitle.includes('project') || lowerTitle.includes('dự án') || lowerTitle.includes('du an')) {
            bankType = 'project';
          } else if (types.includes('multiple_choice') || types.includes('fill_blank')) {
            bankType = 'multiple_choice';
          }
        }
        return {
          ...bank.toObject(),
          bank_type: bankType,
          questionCount: count,
          questionTypes: types.length > 0 ? types : [bankType]
        };
      })
    );

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Get single question bank
export const getQuestionBank = async (req, res) => {
  try {
    const bank = await QuestionBank.findById(req.params.id)
      .populate('subject_id', 'name code')
      .populate('field_id', 'name slug')
      .populate('course_id', 'title')
      .populate('created_by', 'full_name email');

    if (!bank) {
      return res.status(404).json({ success: false, message: 'Question bank not found' });
    }

    if (req.user.role !== 'admin' && bank.created_by?._id?.toString() !== req.user._id?.toString() && bank.created_by?.toString() !== req.user._id?.toString()) {
      return res.status(403).json({ success: false, message: 'Không có quyền truy cập' });
    }

    const questionCount = await Question.countDocuments({ bank_id: bank._id });

    res.status(200).json({
      success: true,
      data: {
        ...bank.toObject(),
        questionCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Create question bank
export const createQuestionBank = async (req, res) => {
  try {
    const { subject_id, field_id, course_id, title, description, bank_type, status } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền Tên ngân hàng' });
    }

    const bank = await QuestionBank.create({
      subject_id: subject_id || null,
      field_id: field_id || null,
      course_id: course_id || null,
      title,
      description,
      bank_type: bank_type || 'multiple_choice',
      status: status !== undefined ? status : true,
      created_by: req.user._id
    });

    const populated = await QuestionBank.findById(bank._id)
      .populate('subject_id', 'name code')
      .populate('field_id', 'name slug')
      .populate('course_id', 'title')
      .populate('created_by', 'full_name email');

    res.status(201).json({
      success: true,
      data: {
        ...populated.toObject(),
        questionCount: 0
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Update question bank
export const updateQuestionBank = async (req, res) => {
  try {
    const { subject_id, field_id, course_id, title, description, bank_type, status } = req.body;

    let bank = await QuestionBank.findById(req.params.id);
    if (!bank) {
      return res.status(404).json({ success: false, message: 'Question bank not found' });
    }

    if (req.user.role !== 'admin' && bank.created_by?.toString() !== req.user._id?.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa ngân hàng câu hỏi này' });
    }

    if (bank_type && bank_type !== bank.bank_type) {
      const qCount = await Question.countDocuments({ bank_id: bank._id });
      if (qCount > 0) {
        return res.status(400).json({
          success: false,
          message: 'Ngân hàng đã có câu hỏi, không thể thay đổi loại ngân hàng.'
        });
      }
    }

    bank = await QuestionBank.findByIdAndUpdate(
      req.params.id,
      {
        subject_id: subject_id || null,
        field_id: field_id || null,
        course_id: course_id || null,
        title,
        description,
        bank_type: bank_type || 'multiple_choice',
        status
      },
      { new: true, runValidators: true }
    )
      .populate('subject_id', 'name code')
      .populate('field_id', 'name slug')
      .populate('course_id', 'title')
      .populate('created_by', 'full_name email');

    const questionCount = await Question.countDocuments({ bank_id: bank._id });

    res.status(200).json({
      success: true,
      data: {
        ...bank.toObject(),
        questionCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Delete question bank and its questions
export const deleteQuestionBank = async (req, res) => {
  try {
    const bank = await QuestionBank.findById(req.params.id);
    if (!bank) {
      return res.status(404).json({ success: false, message: 'Question bank not found' });
    }

    if (req.user.role !== 'admin' && bank.created_by?.toString() !== req.user._id?.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa ngân hàng câu hỏi này' });
    }

    // Cascade delete questions
    await Question.deleteMany({ bank_id: bank._id });
    await bank.deleteOne();

    res.status(200).json({ success: true, message: 'Question bank and all its questions deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
