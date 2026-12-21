import Quiz from '../../models/quiz/quiz.model.js';
import QuizAttempt from '../../models/quiz/quizAttempt.model.js';
import { addXpToUser } from '../../services/user/xp.service.js';
import multer from 'multer';
import xlsx from 'xlsx';
import mammoth from 'mammoth';
import { createRequire } from 'module';
import { parseQuestionsFromText, convertExcelRowsToText } from '../../utils/questionParser/index.util.js';

// pdf-parse v2 is CommonJS and exports { PDFParse } class (not a default function)
const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');

// Helper: parse PDF buffer → raw text using v2 class API
async function parsePdfBuffer(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const data = await parser.getText();
    return data.text || '';
  } finally {
    await parser.destroy();
  }
}

// Multer: memory storage, 10 MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

export const uploadMiddleware = upload.single('file');

function normalizeQuestionContent(content = '') {
  return content.trim().replace(/\s+/g, ' ').toLowerCase();
}

function validateQuestionLimitAndDuplicates(questions = [], maxQuestions = 0) {
  if (questions.length > maxQuestions) {
    return `Đề thi chỉ được tối đa ${maxQuestions} câu hỏi`;
  }

  const seen = new Set();
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    const key = normalizeQuestionContent(question.content);
    if (key && seen.has(key)) {
      return `Câu hỏi bị trùng: ${question.content}`;
    }
    if (key) seen.add(key);

    // Auto-generate Rubric for Essay questions if missing
    if (question.question_type === 'essay') {
      if (!question.rubric || !Array.isArray(question.rubric) || question.rubric.length === 0) {
        const score = Number(question.max_score) || 10;
        const guideText = question.grading_guide ? String(question.grading_guide).replace(/<[^>]*>/g, '').trim() : '';
        question.rubric = [
          {
            title: "Tiêu chí chấm điểm tổng quát",
            description: guideText || "Đánh giá nội dung câu trả lời tự luận",
            max_score: score,
            levels: [
              { label: "Xuất sắc", score: score, description: "Trả lời đầy đủ và chính xác tất cả các ý." },
              { label: "Tốt", score: Math.round(score * 0.75 * 10) / 10, description: "Trả lời đúng hầu hết các ý chính." },
              { label: "Đạt", score: Math.round(score * 0.5 * 10) / 10, description: "Nêu được ý chính cơ bản." },
              { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
            ]
          }
        ];
      }
    }
  }

  return '';
}

async function isQuizLinkedToCourse(quiz) {
  if (!quiz) return false;
  if (quiz.course_id && (typeof quiz.course_id === 'object' ? quiz.course_id._id : quiz.course_id)) {
    return true;
  }
  try {
    const Course = (await import('../../models/course/course.model.js')).default;
    const quizIdStr = String(quiz._id);
    const linkedCourse = await Course.findOne({
      $or: [
        { 'sections.lectures.quizId': quizIdStr },
        { finalQuizId: quizIdStr }
      ]
    }).select('_id title');
    return Boolean(linkedCourse);
  } catch (err) {
    console.warn('Error checking quiz course linkage:', err);
    return false;
  }
}

// Get all quizzes
export const getQuizzes = async (req, res) => {
  try {
    const filter = {};
    if (req.user && req.user.role === 'teacher') {
      filter.created_by = req.user._id;
    } else if (req.user && req.user.role === 'student') {
      filter.status = 'open';
    }
    const quizzes = await Quiz.find(filter)
      .populate('course_id', 'title code')
      .sort({ created_at: -1 });

    let courseQuizMap = new Map();
    try {
      const Course = (await import('../../models/course/course.model.js')).default;
      const courses = await Course.find({
        $or: [
          { 'sections.lectures.quizId': { $exists: true, $ne: '' } },
          { finalQuizId: { $exists: true, $ne: '' } }
        ]
      }).select('title sections finalQuizId');

      for (const c of courses) {
        if (c.finalQuizId) {
          courseQuizMap.set(String(c.finalQuizId), c.title);
        }
        if (Array.isArray(c.sections)) {
          for (const sec of c.sections) {
            if (Array.isArray(sec.lectures)) {
              for (const lec of sec.lectures) {
                if (lec.quizId) {
                  courseQuizMap.set(String(lec.quizId), c.title);
                }
              }
            }
          }
        }
      }
    } catch (cErr) {
      console.warn('Error fetching course quiz map:', cErr);
    }

    const quizzesWithLink = quizzes.map((q) => {
      const qObj = q.toObject();
      const linkedCourseTitle = courseQuizMap.get(String(q._id));
      const hasCourseId = !!(q.course_id && (typeof q.course_id === 'object' ? q.course_id._id : q.course_id));
      qObj.is_linked_to_course = hasCourseId || Boolean(linkedCourseTitle);
      if (linkedCourseTitle && !qObj.linked_course_title) {
        qObj.linked_course_title = linkedCourseTitle;
      }
      return qObj;
    });

    res.status(200).json({ success: true, count: quizzesWithLink.length, data: quizzesWithLink });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Get single quiz
export const getQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id)
      .populate('course_id', 'title code');

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Bài thi không tồn tại' });
    }

    let linkedCourseTitle = '';
    try {
      const Course = (await import('../../models/course/course.model.js')).default;
      const linkedCourse = await Course.findOne({
        $or: [
          { 'sections.lectures.quizId': String(quiz._id) },
          { finalQuizId: String(quiz._id) }
        ]
      }).select('title');
      if (linkedCourse) {
        linkedCourseTitle = linkedCourse.title;
      }
    } catch (cErr) {
      console.warn('Error checking linked course:', cErr);
    }

    const qObj = quiz.toObject();
    const hasCourseId = !!(quiz.course_id && (typeof quiz.course_id === 'object' ? quiz.course_id._id : quiz.course_id));
    qObj.is_linked_to_course = hasCourseId || Boolean(linkedCourseTitle);
    if (linkedCourseTitle && !qObj.linked_course_title) {
      qObj.linked_course_title = linkedCourseTitle;
    }

    res.status(200).json({ success: true, data: qObj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Create quiz
export const createQuiz = async (req, res) => {
  try {
    const {
      title,
      project_code,
      description,
      quiz_type,
      course_id,
      question_count,
      duration,
      duration_unit,
      max_score,
      difficulty,
      language,
      shuffle_questions,
      status,
      start_date,
      end_date,
      questions
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ success: false, message: 'Tên bài thi là bắt buộc' });
    }

    if (!Number.isFinite(Number(question_count)) || Number(question_count) < 1) {
      return res.status(400).json({ success: false, message: 'Số câu thi là bắt buộc' });
    }
    if (!Number.isFinite(Number(duration)) || Number(duration) < 1) {
      return res.status(400).json({ success: false, message: 'Thời gian làm bài là bắt buộc' });
    }

    const quiz = await Quiz.create({
      title: title.trim(),
      project_code: project_code || '',
      description: description?.trim() || '',
      quiz_type: quiz_type || 'multiple_choice',
      course_id: course_id || null,
      question_count: Number(question_count),
      duration: Number(duration),
      duration_unit: duration_unit || 'Giờ',
      max_score: max_score !== undefined ? Number(max_score) : 100,
      difficulty: difficulty || 'medium',
      language: language || 'JavaScript (Node.js)',
      shuffle_questions: !!shuffle_questions,
      status: status || 'open',
      start_date: start_date || null,
      end_date: end_date || null,
      questions: questions || [],
      created_by: req.user._id
    });

    const populated = await Quiz.findById(quiz._id).populate('course_id', 'title code');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Update quiz
export const updateQuiz = async (req, res) => {
  try {
    const {
      title,
      project_code,
      description,
      quiz_type,
      course_id,
      question_count,
      duration,
      duration_unit,
      max_score,
      difficulty,
      language,
      shuffle_questions,
      status,
      start_date,
      end_date,
      questions
    } = req.body;

    let quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Bài thi không tồn tại' });
    }

    // Check ownership
    if (quiz.created_by.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Không có quyền cập nhật bài thi này' });
    }

    // Constraint: đề thi tạo xong và được thêm vào khóa học thì không được sửa nữa
    const isLinked = await isQuizLinkedToCourse(quiz);
    if (isLinked) {
      return res.status(400).json({
        success: false,
        message: 'Đề thi đã được thêm vào khóa học, không được phép chỉnh sửa nữa.'
      });
    }

    const nextTitle = title !== undefined ? title : quiz.title;
    const nextDescription = description !== undefined ? description : quiz.description;
    const nextQuizType = quiz_type !== undefined ? quiz_type : quiz.quiz_type;
    const nextQuestionCount = question_count !== undefined ? question_count : quiz.question_count;
    const nextDuration = duration !== undefined ? duration : quiz.duration;

    if (!nextTitle?.trim()) {
      return res.status(400).json({ success: false, message: 'Tên bài thi là bắt buộc' });
    }
    if (!Number.isFinite(Number(nextQuestionCount)) || Number(nextQuestionCount) < 1) {
      return res.status(400).json({ success: false, message: 'Số câu thi là bắt buộc' });
    }
    if (!Number.isFinite(Number(nextDuration)) || Number(nextDuration) < 1) {
      return res.status(400).json({ success: false, message: 'Thời gian làm bài là bắt buộc' });
    }

    const nextQuestions = questions || quiz.questions || [];
    const questionError = validateQuestionLimitAndDuplicates(nextQuestions, Number(nextQuestionCount));
    if (questionError) {
      return res.status(400).json({ success: false, message: questionError });
    }

    quiz = await Quiz.findByIdAndUpdate(
      req.params.id,
      {
        title: nextTitle.trim(),
        project_code: project_code !== undefined ? project_code : quiz.project_code,
        description: nextDescription?.trim() || '',
        quiz_type: nextQuizType || 'multiple_choice',
        course_id: course_id !== undefined ? (course_id || null) : quiz.course_id,
        question_count: Number(nextQuestionCount),
        duration: Number(nextDuration),
        duration_unit: duration_unit !== undefined ? duration_unit : quiz.duration_unit,
        max_score: max_score !== undefined ? Number(max_score) : quiz.max_score,
        difficulty: difficulty !== undefined ? difficulty : quiz.difficulty,
        language: language !== undefined ? language : quiz.language,
        shuffle_questions: shuffle_questions !== undefined ? !!shuffle_questions : quiz.shuffle_questions,
        status: status || quiz.status || 'open',
        start_date: start_date !== undefined ? (start_date || null) : quiz.start_date,
        end_date: end_date !== undefined ? (end_date || null) : quiz.end_date,
        questions: nextQuestions
      },
      { new: true, runValidators: true }
    ).populate('course_id', 'title code');

    res.status(200).json({ success: true, data: quiz });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Delete quiz
export const deleteQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Bài thi không tồn tại' });
    }

    // Check ownership: cho phép người tạo bài thi hoặc Admin
    const isOwner = quiz.created_by && req.user?._id && quiz.created_by.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === 'admin';
    if (!isOwner && !isAdmin && quiz.created_by) {
      return res.status(403).json({ success: false, message: 'Không có quyền xóa bài thi này' });
    }

    await Quiz.findByIdAndDelete(req.params.id);

    return res.status(200).json({ success: true, message: 'Xóa bài thi thành công' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// ─── Standalone File Parser (returns parsed question/rubric objects) ──────────
export const parseUploadedFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn file để import' });
    }

    const { originalname, buffer, mimetype } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();
    let rawText = '';

    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv' || mimetype.includes('spreadsheet') || mimetype.includes('excel')) {
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });
      rawText = convertExcelRowsToText(rows);
    } else if (ext === 'docx' || mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
    } else if (ext === 'pdf' || mimetype === 'application/pdf') {
      rawText = await parsePdfBuffer(buffer);
    } else {
      return res.status(400).json({ success: false, message: 'Định dạng file không hỗ trợ. Hãy dùng .xlsx, .docx hoặc .pdf' });
    }

    const parsed = parseQuestionsFromText(rawText);
    if (!parsed || parsed.length === 0) {
      return res.status(422).json({ success: false, message: 'Không tìm thấy câu hỏi hoặc bảng Rubric hợp lệ trong file. Kiểm tra lại định dạng.' });
    }

    res.status(200).json({
      success: true,
      data: parsed,
      count: parsed.length
    });
  } catch (error) {
    console.error('[parseUploadedFile]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi đọc file' });
  }
};

// ─── Import questions from file (xlsx / docx / pdf) ────────────────────────
export const importQuizQuestionsFile = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Bài thi không tồn tại' });
    }
    if (quiz.created_by.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Không có quyền' });
    }

    // Constraint: đề thi đã được thêm vào khóa học thì không được sửa hoặc nhập thêm câu hỏi
    const isLinked = await isQuizLinkedToCourse(quiz);
    if (isLinked) {
      return res.status(400).json({
        success: false,
        message: 'Đề thi đã được thêm vào khóa học, không được phép chỉnh sửa hoặc nhập thêm câu hỏi.'
      });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn file để import' });
    }

    const { originalname, buffer, mimetype } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();
    let rawText = '';

    if (ext === 'xlsx' || ext === 'xls' || mimetype.includes('spreadsheet') || mimetype.includes('excel')) {
      // ── Excel ──
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      // Column A, each cell is one line of the question format
      const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });
      rawText = convertExcelRowsToText(rows);

    } else if (ext === 'docx' || mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
      // ── Word ──
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;

    } else if (ext === 'pdf' || mimetype === 'application/pdf') {
      // ── PDF ──
      rawText = await parsePdfBuffer(buffer);

    } else {
      return res.status(400).json({ success: false, message: 'Định dạng file không hỗ trợ. Hãy dùng .xlsx, .docx hoặc .pdf' });
    }

    // Parse questions from extracted text
    const parsed = parseQuestionsFromText(rawText);
    if (parsed.length === 0) {
      return res.status(422).json({ success: false, message: 'Không tìm thấy câu hỏi hợp lệ trong file. Kiểm tra lại định dạng.' });
    }

    // Check remaining slots in quiz
    const totalLimit = Number(quiz.question_count || 0);
    const currentCount = (quiz.questions || []).length;
    const remainingSlots = Math.max(totalLimit - currentCount, 0);

    if (remainingSlots <= 0) {
      return res.status(400).json({
        success: false,
        message: `Đề thi đã đủ số lượng câu hỏi (${currentCount}/${totalLimit} câu)`
      });
    }

    // 1. Strict Question Type Validation matching quiz_type
    const targetQuizType = quiz.quiz_type || 'multiple_choice';
    const validFormatQuestions = [];
    let typeMismatchCount = 0;

    for (const q of parsed) {
      if (targetQuizType === 'multiple_choice') {
        // Must be multiple_choice or fill_blank
        if (q.question_type === 'multiple_choice' || q.question_type === 'fill_blank') {
          validFormatQuestions.push(q);
        } else {
          typeMismatchCount++;
        }
      } else if (targetQuizType === 'essay') {
        // Must be essay question format
        if (q.question_type === 'essay') {
          // Provide default Rubric if essay question has no rubric in file
          if (!q.rubric || !Array.isArray(q.rubric) || q.rubric.length === 0) {
            const score = q.max_score || 4.0;
            q.rubric = [
              {
                title: "Lý thuyết & Nội dung",
                description: "Trình bày đầy đủ và chính xác bản chất.",
                max_score: score / 2,
                levels: [
                  { label: "Xuất sắc", score: score / 2, description: "Đầy đủ, chính xác." },
                  { label: "Tốt", score: (score / 2) * 0.75, description: "Đúng nhưng còn thiếu ý nhỏ." },
                  { label: "Đạt", score: (score / 2) * 0.5, description: "Nêu được ý chính." },
                  { label: "Chưa đạt", score: 0, description: "Chưa đạt yêu cầu." },
                ]
              },
              {
                title: "Giải thích & Minh họa",
                description: "Cung cấp lập luận hoặc ví dụ thực tế.",
                max_score: score / 2,
                levels: [
                  { label: "Xuất sắc", score: score / 2, description: "Ví dụ/lập luận chuẩn xác." },
                  { label: "Tốt", score: (score / 2) * 0.75, description: "Ví dụ/lập luận đúng." },
                  { label: "Đạt", score: (score / 2) * 0.5, description: "Ví dụ chưa rõ ràng." },
                  { label: "Chưa đạt", score: 0, description: "Không có ví dụ/lập luận." },
                ]
              }
            ];
            q.max_score = q.rubric.reduce((acc, c) => acc + (c.max_score || 0), 0);
          }
          validFormatQuestions.push(q);
        } else {
          typeMismatchCount++;
        }
      } else if (targetQuizType === 'project') {
        if (q.question_type === 'project') {
          validFormatQuestions.push(q);
        } else {
          typeMismatchCount++;
        }
      }
    }

    if (validFormatQuestions.length === 0) {
      const typeLabel = targetQuizType === 'essay' ? 'Tự luận' : targetQuizType === 'project' ? 'Project' : 'Trắc nghiệm / Điền từ';
      return res.status(400).json({
        success: false,
        message: `Định dạng tệp không khớp với đề thi ${typeLabel}. Tệp không chứa câu hỏi ${typeLabel} hợp lệ!`
      });
    }

    // 2. De-duplicate questions against existing ones in quiz
    const existingContents = new Set(
      (quiz.questions || []).map(q => normalizeQuestionContent(q.content))
    );

    const nonDuplicateQuestions = [];
    let duplicateCount = 0;

    for (const q of validFormatQuestions) {
      const norm = normalizeQuestionContent(q.content);
      if (existingContents.has(norm)) {
        duplicateCount++;
      } else {
        nonDuplicateQuestions.push(q);
        existingContents.add(norm);
      }
    }

    if (nonDuplicateQuestions.length === 0) {
      return res.status(409).json({
        success: false,
        message: 'Tất cả câu hỏi trong tệp đã có sẵn trong đề thi hiện tại (trùng lặp).'
      });
    }

    // 3. Take up to remainingSlots (fill up available capacity)
    const finalImportQuestions = nonDuplicateQuestions.slice(0, remainingSlots);
    const overflowCount = nonDuplicateQuestions.length - finalImportQuestions.length;

    const updatedQuestions = [...(quiz.questions || []), ...finalImportQuestions];

    const updated = await Quiz.findByIdAndUpdate(
      req.params.id,
      { questions: updatedQuestions },
      { new: true, runValidators: true }
    ).populate('course_id', 'title code');

    let msg = `Đã thêm thành công ${finalImportQuestions.length} câu hỏi vào đề thi.`;
    if (overflowCount > 0) {
      msg += ` (Bỏ qua ${overflowCount} câu dư do đề thi chỉ cần ${remainingSlots} câu nữa)`;
    }
    if (duplicateCount > 0) {
      msg += ` (Bỏ qua ${duplicateCount} câu trùng)`;
    }

    res.status(200).json({
      success: true,
      data: updated,
      added: finalImportQuestions.length,
      skipped: duplicateCount + overflowCount,
      message: msg,
    });
  } catch (error) {
    console.error('[importQuizQuestionsFile]', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// ── Student Quiz Attempt & Draft Handlers ─────────────────────────────────────

// 1. Save or update active in-progress draft
export const saveStudentQuizDraft = async (req, res) => {
  try {
    const { quizId } = req.params;
    const studentId = req.user._id;
    const { course_id, answers, flagged_questions, time_left, total_questions } = req.body;

    const query = { student_id: studentId, quiz_id: quizId, status: 'in_progress' };
    if (course_id) query.course_id = course_id;

    const draft = await QuizAttempt.findOneAndUpdate(
      query,
      {
        course_id: course_id || null,
        answers: answers || {},
        flagged_questions: flagged_questions || {},
        time_left: Number(time_left) || 0,
        total_questions: Number(total_questions) || 0,
        status: 'in_progress',
        updated_at: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Đã lưu bản nháp bài làm',
      data: draft
    });
  } catch (error) {
    console.error('[saveStudentQuizDraft]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi lưu bản nháp' });
  }
};

// 2. Submit quiz attempt
export const submitStudentQuizAttempt = async (req, res) => {
  try {
    const { quizId } = req.params;
    const studentId = req.user._id;
    const {
      course_id,
      score,
      correct_count,
      total_questions,
      answers,
      duration_taken
    } = req.body;

    // Delete any active in-progress draft for this quiz
    const query = { student_id: studentId, quiz_id: quizId, status: 'in_progress' };
    if (course_id) query.course_id = course_id;
    await QuizAttempt.deleteMany(query);

    // Create official submitted attempt
    const attempt = await QuizAttempt.create({
      quiz_id: quizId,
      student_id: studentId,
      course_id: course_id || null,
      answers: answers || {},
      score: Number(score) || 0,
      correct_count: Number(correct_count) || 0,
      total_questions: Number(total_questions) || 0,
      duration_taken: Number(duration_taken) || 0,
      status: 'submitted',
      submitted_at: new Date()
    });

    // Award XP for submitting quiz
    try {
      await addXpToUser(studentId, 30, 'quiz');
    } catch (xpErr) {
      console.warn('[submitStudentQuizAttempt] Error awarding XP:', xpErr);
    }

    res.status(201).json({
      success: true,
      message: 'Nộp bài thi thành công',
      data: attempt
    });
  } catch (error) {
    console.error('[submitStudentQuizAttempt]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi nộp bài thi' });
  }
};

// 3. Get all student quiz attempts (both submitted & active drafts)
export const getStudentQuizAttempts = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { course_id } = req.query;

    const query = { student_id: studentId };
    if (course_id) {
      query.course_id = course_id;
    }

    const attempts = await QuizAttempt.find(query)
      .populate('quiz_id', 'title duration question_count')
      .sort({ created_at: -1 });

    res.status(200).json({
      success: true,
      data: attempts
    });
  } catch (error) {
    console.error('[getStudentQuizAttempts]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi lấy lịch sử làm bài' });
  }
};

// 3.5 Get all student quiz attempts for Teacher Portal (filtered by current teacher's courses/quizzes)
export const getTeacherStudentQuizAttempts = async (req, res) => {
  try {
    const teacherId = req.user._id;

    // 1. Find all quizzes created by this teacher
    const teacherQuizIds = await Quiz.find({ created_by: teacherId }).distinct('_id');

    // 2. Find all attempts where quiz belongs to this teacher, then populate
    const attempts = await QuizAttempt.find({
      status: 'submitted',
      quiz_id: { $in: teacherQuizIds }
    })
      .populate('quiz_id', 'title question_count questions duration created_by')
      .populate('student_id', 'full_name email avatar role')
      .populate('course_id', 'title category thumbnail created_by')
      .sort({ submitted_at: -1 });

    res.status(200).json({
      success: true,
      count: attempts.length,
      data: attempts
    });
  } catch (error) {
    console.error('[getTeacherStudentQuizAttempts]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi lấy danh sách bài thi của học viên' });
  }
};

// 4. Get active draft for a specific quiz
export const getStudentQuizDraft = async (req, res) => {
  try {
    const { quizId } = req.params;
    const studentId = req.user._id;
    const { course_id } = req.query;

    const query = {
      student_id: studentId,
      quiz_id: quizId,
      status: 'in_progress'
    };
    if (course_id) query.course_id = course_id;

    const draft = await QuizAttempt.findOne(query);

    res.status(200).json({
      success: true,
      data: draft || null
    });
  } catch (error) {
    console.error('[getStudentQuizDraft]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi lấy bản nháp' });
  }
};

// 5. Delete draft
export const deleteStudentQuizDraft = async (req, res) => {
  try {
    const { quizId } = req.params;
    const studentId = req.user._id;
    const { course_id } = req.query;

    const query = {
      student_id: studentId,
      quiz_id: quizId,
      status: 'in_progress'
    };
    if (course_id) query.course_id = course_id;

    await QuizAttempt.deleteMany(query);

    res.status(200).json({
      success: true,
      message: 'Đã xóa bản nháp bài thi'
    });
  } catch (error) {
    console.error('[deleteStudentQuizDraft]', error);
    res.status(500).json({ success: false, message: error.message || 'Lỗi xóa bản nháp' });
  }
};

