import mongoose from 'mongoose';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import Certificate from '../../models/certificate/certificate.model.js';

// @desc    Get all published roadmaps
// @route   GET /api/roadmaps
// @access  Public
export const getRoadmaps = async (req, res) => {
  try {
    const roadmaps = await Roadmap.find().sort({ createdAt: -1 });
    // Transform _id to id for frontend compatibility
    const formatted = roadmaps.map((r) => {
      const obj = r.toObject();
      obj.id = obj._id.toString();
      return obj;
    });
    res.json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single roadmap by ID
// @route   GET /api/roadmaps/:id
// @access  Public
export const getRoadmapById = async (req, res) => {
  try {
    const roadmap = await Roadmap.findById(req.params.id);
    if (!roadmap) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lộ trình' });
    }
    const obj = roadmap.toObject();
    obj.id = obj._id.toString();
    res.json({ success: true, data: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new roadmap
// @route   POST /api/roadmaps
// @access  Private (Admin)
export const createRoadmap = async (req, res) => {
  try {
    const { title, targetRole, minRequiredCourses, certificateId, certificateTitle, description, steps, status } = req.body;

    if (!title || !targetRole) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền tiêu đề và vị trí mục tiêu' });
    }

    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');

    let validCertId = '';
    let validCertTitle = '';
    const rawCertId = certificateId || req.body.certificate_id;
    if (rawCertId && mongoose.Types.ObjectId.isValid(rawCertId)) {
      const certDoc = await Certificate.findOne({ _id: rawCertId, status: 'active' });
      if (certDoc) {
        validCertId = rawCertId.toString();
        validCertTitle = certificateTitle || req.body.certificate_title || certDoc.title;
      }
    }

    const newRoadmap = await Roadmap.create({
      title,
      slug,
      targetRole,
      minRequiredCourses: Number(minRequiredCourses) || 3,
      certificateId: validCertId,
      certificateTitle: validCertTitle,
      description: description || '',
      steps: steps || [],
      status: status || 'published',
    });

    const obj = newRoadmap.toObject();
    obj.id = obj._id.toString();

    res.status(201).json({ success: true, data: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update roadmap
// @route   PUT /api/roadmaps/:id
// @access  Private (Admin)
export const updateRoadmap = async (req, res) => {
  try {
    const { title, targetRole, minRequiredCourses, certificateId, certificateTitle, description, steps, status } = req.body;

    let roadmap = await Roadmap.findById(req.params.id);
    if (!roadmap) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lộ trình để cập nhật' });
    }

    if (title) {
      roadmap.title = title;
      roadmap.slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
    }
    if (targetRole !== undefined) roadmap.targetRole = targetRole;
    if (minRequiredCourses !== undefined) roadmap.minRequiredCourses = Number(minRequiredCourses);
    if (certificateId !== undefined || req.body.certificate_id !== undefined) {
      const rawCertId = certificateId || req.body.certificate_id || '';
      let validCertId = '';
      let validCertTitle = '';
      if (rawCertId && mongoose.Types.ObjectId.isValid(rawCertId)) {
        const certDoc = await Certificate.findOne({ _id: rawCertId, status: 'active' });
        if (certDoc) {
          validCertId = rawCertId.toString();
          validCertTitle = certificateTitle || req.body.certificate_title || certDoc.title;
        }
      }
      roadmap.certificateId = validCertId;
      roadmap.certificateTitle = validCertTitle;
    }
    if (description !== undefined) roadmap.description = description;
    if (steps !== undefined) roadmap.steps = steps;
    if (status !== undefined) roadmap.status = status;

    await roadmap.save();

    const obj = roadmap.toObject();
    obj.id = obj._id.toString();

    res.json({ success: true, data: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete roadmap
// @route   DELETE /api/roadmaps/:id
// @access  Private (Admin)
export const deleteRoadmap = async (req, res) => {
  try {
    const roadmap = await Roadmap.findById(req.params.id);
    if (!roadmap) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lộ trình' });
    }

    await roadmap.deleteOne();
    res.json({ success: true, message: 'Đã xóa lộ trình thành công' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
