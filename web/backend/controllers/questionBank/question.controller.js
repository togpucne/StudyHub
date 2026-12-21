import Question from '../../models/questionBank/question.model.js';
import QuestionBank from '../../models/questionBank/questionBank.model.js';
import multer from 'multer';
import xlsx from 'xlsx';
import mammoth from 'mammoth';
import { createRequire } from 'module';
import { parseQuestionsFromText, convertExcelRowsToText } from '../../utils/questionParser/index.util.js';

const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');

async function parsePdfBuffer(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const data = await parser.getText();
    return data.text || '';
  } finally {
    await parser.destroy();
  }
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
export const bankUploadMiddleware = upload.single('file');


// Get questions (can filter by bank_id)
export const getQuestions = async (req, res) => {
  try {
    const { bank_id } = req.query;
    const filter = {};
    if (bank_id) {
      filter.bank_id = bank_id;
    }

    if (req.user?.role !== 'admin') {
      const teacherBanks = await QuestionBank.find({ created_by: req.user._id }).select('_id');
      const teacherBankIds = teacherBanks.map((b) => b._id);
      if (bank_id) {
        filter.bank_id = bank_id;
      } else {
        filter.bank_id = { $in: teacherBankIds };
      }
    }

    const questions = await Question.find(filter)
      .populate('bank_id', 'title')
      .populate('created_by', 'full_name email');

    res.status(200).json({ success: true, count: questions.length, data: questions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Get single question
export const getQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id)
      .populate('bank_id', 'title')
      .populate('created_by', 'full_name email');

    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }
    res.status(200).json({ success: true, data: question });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Create question
export const createQuestion = async (req, res) => {
  try {
    const {
      bank_id,
      question_type,
      content,
      options,
      correct_answer,
      explanation,
      difficulty,
      status,
      max_score,
      grading_guide,
      rubric,
      project_description,
      project_criteria
    } = req.body;

    if (!bank_id || !content) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin câu hỏi' });
    }

    // Verify bank exists
    const bank = await QuestionBank.findById(bank_id);
    if (!bank) {
      return res.status(404).json({ success: false, message: 'Question bank not found' });
    }

    const question = await Question.create({
      bank_id,
      question_type: question_type || 'multiple_choice',
      content,
      options: options || [],
      correct_answer: correct_answer || '',
      explanation: explanation || '',
      difficulty: difficulty || 'medium',
      max_score: max_score !== undefined ? max_score : null,
      grading_guide: grading_guide || '',
      rubric: rubric || [],
      project_description: project_description || '',
      project_criteria: project_criteria || [],
      status: status !== undefined ? status : true,
      created_by: req.user._id
    });

    res.status(201).json({ success: true, data: question });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Update question
export const updateQuestion = async (req, res) => {
  try {
    const {
      question_type,
      content,
      options,
      correct_answer,
      explanation,
      difficulty,
      status,
      max_score,
      grading_guide,
      rubric,
      project_description,
      project_criteria
    } = req.body;

    let question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    question = await Question.findByIdAndUpdate(
      req.params.id,
      {
        question_type,
        content,
        options,
        correct_answer,
        explanation,
        difficulty,
        status,
        max_score,
        grading_guide,
        rubric,
        project_description,
        project_criteria
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: question });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Delete question
export const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    await question.deleteOne();
    res.status(200).json({ success: true, message: 'Question deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// ─── Import questions from file into a bank ───────────────────────────────
export const importBankQuestionsFile = async (req, res) => {
  try {
    const bank = await QuestionBank.findById(req.params.bankId);
    if (!bank) {
      return res.status(404).json({ success: false, message: 'Ngân hàng câu hỏi không tồn tại' });
    }
    if (bank.created_by.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Không có quyền' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn file để import' });
    }

    const { originalname, buffer, mimetype } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();
    let rawText = '';

    if (ext === 'xlsx' || ext === 'xls' || mimetype.includes('spreadsheet') || mimetype.includes('excel')) {
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });
      rawText = convertExcelRowsToText(rows);
    } else if (ext === 'docx' || mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
    } else if (ext === 'pdf' || mimetype === 'application/pdf') {
      rawText = await parsePdfBuffer(buffer);
    } else {
      return res.status(400).json({ success: false, message: 'Định dạng không hỗ trợ. Dùng .xlsx, .docx hoặc .pdf' });
    }

    const parsed = parseQuestionsFromText(rawText);
    if (parsed.length === 0) {
      return res.status(422).json({ success: false, message: 'Không tìm thấy câu hỏi hợp lệ trong file. Kiểm tra lại định dạng.' });
    }

    const targetType = bank.bank_type || 'multiple_choice';
    const validQuestions = parsed.filter((q) => {
      if (targetType === 'essay') {
        return q.question_type === 'essay';
      } else if (targetType === 'project') {
        return q.question_type === 'project';
      } else {
        return q.question_type === 'multiple_choice' || q.question_type === 'fill_blank';
      }
    });

    if (validQuestions.length === 0) {
      return res.status(422).json({
        success: false,
        message: `Không tìm thấy câu hỏi dạng ${targetType === 'essay' ? 'Tự luận' : targetType === 'project' ? 'Project' : 'Trắc nghiệm'} phù hợp với ngân hàng này trong file.`
      });
    }

    // Load existing question content for this bank to deduplicate
    const existingQuestions = await Question.find({ bank_id: req.params.bankId }).select('content');
    const existingContents = new Set(existingQuestions.map(q => q.content.trim().toLowerCase()));

    const toCreate = [];
    let skippedCount = 0;
    for (const q of validQuestions) {
      if (existingContents.has(q.content.trim().toLowerCase())) {
        skippedCount++;
      } else {
        toCreate.push({ ...q, bank_id: req.params.bankId, created_by: req.user._id });
        existingContents.add(q.content.trim().toLowerCase());
      }
    }

    if (toCreate.length > 0) {
      await Question.insertMany(toCreate);
    }

    res.status(200).json({
      success: true,
      added: toCreate.length,
      skipped: skippedCount,
      message: `Đã thêm ${toCreate.length} câu hỏi${skippedCount > 0 ? `, bỏ qua ${skippedCount} câu trùng` : ''}.`,
    });
  } catch (error) {
    console.error('[importBankQuestionsFile]', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
