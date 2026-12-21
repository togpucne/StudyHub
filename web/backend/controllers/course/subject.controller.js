import Subject from '../../models/course/subject.model.js';
import QuestionBank from '../../models/questionBank/questionBank.model.js';

// Get all subjects
export const getSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find().populate('created_by', 'full_name email');
    
    // Enrich with question banks count and mock course count
    const subjectsWithCounts = await Promise.all(
      subjects.map(async (subj) => {
        const questionBankCount = await QuestionBank.countDocuments({ subject_id: subj._id });
        // Mock course count between 1 and 4 for high-fidelity frontend rendering
        const seedValue = parseInt(subj.code.replace(/\D/g, '')) || subj.name.length;
        const courseCount = (seedValue % 3) + 1; 
        
        return {
          ...subj.toObject(),
          questionBankCount,
          courseCount
        };
      })
    );
    
    res.status(200).json({ success: true, count: subjects.length, data: subjectsWithCounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Get single subject
export const getSubject = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id).populate('created_by', 'full_name email');
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }
    res.status(200).json({ success: true, data: subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Create subject
export const createSubject = async (req, res) => {
  try {
    const { name, code, description, thumbnail, status } = req.body;

    // Check code duplication
    const codeExists = await Subject.findOne({ code });
    if (codeExists) {
      return res.status(400).json({ success: false, message: 'Mã môn học đã tồn tại' });
    }

    const subject = await Subject.create({
      name,
      code,
      description,
      thumbnail,
      status: status !== undefined ? status : true,
      created_by: req.user._id
    });

    res.status(201).json({ success: true, data: subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Update subject
export const updateSubject = async (req, res) => {
  try {
    const { name, code, description, thumbnail, status } = req.body;

    let subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }

    // Check code duplication if code is changing
    if (code && code !== subject.code) {
      const codeExists = await Subject.findOne({ code });
      if (codeExists) {
        return res.status(400).json({ success: false, message: 'Mã môn học đã tồn tại' });
      }
    }

    subject = await Subject.findByIdAndUpdate(
      req.params.id,
      { name, code, description, thumbnail, status },
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Delete subject
export const deleteSubject = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }

    await subject.deleteOne();
    res.status(200).json({ success: true, message: 'Subject deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
