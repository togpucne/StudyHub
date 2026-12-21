import mongoose from 'mongoose';
import Certificate from '../../models/certificate/certificate.model.js';
import { Course } from '../../models/course/index.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';

// @desc    Get all certificates for teacher / admin
// @route   GET /api/teacher/certificates
// @access  Private (Teacher / Admin)
export const getCertificates = async (req, res) => {
  try {
    const { search, status, type } = req.query;
    const query = {};

    if (req.user?.role === 'teacher') {
      query.teacher_id = req.user._id;
    } else if (req.user?.role === 'student' || !req.user) {
      query.status = 'active';
    }

    if (type && ['course', 'roadmap'].includes(type)) {
      query.type = type;
    }

    if (status && ['active', 'draft', 'inactive'].includes(status)) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { course_name: { $regex: search, $options: 'i' } }
      ];
    }

    const certificates = await Certificate.find(query).sort({ updated_at: -1 });

    res.status(200).json({
      success: true,
      count: certificates.length,
      data: certificates
    });
  } catch (error) {
    console.error('Error in getCertificates:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể tải danh sách chứng nhận',
      error: error.message
    });
  }
};

// @desc    Get single certificate by ID
// @route   GET /api/teacher/certificates/:id or GET /api/certificates/:id
// @access  Public / Private
export const getCertificateById = async (req, res) => {
  try {
    const { id } = req.params;
    let certificate = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      certificate = await Certificate.findById(id);
    }

    if (!certificate) {
      certificate = await Certificate.findOne({
        $or: [
          { id: id },
          { title: id }
        ]
      });
    }

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy chứng nhận'
      });
    }

    // Nếu là giảng viên đang truy cập danh mục quản lý chứng chỉ, chỉ được xem mẫu của chính mình
    if (req.user?.role === 'teacher' && req.originalUrl?.includes('/teacher/')) {
      const creatorId = certificate.teacher_id?.toString();
      if (creatorId && creatorId !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không có quyền truy cập mẫu chứng nhận của giảng viên khác'
        });
      }
    }

    res.status(200).json({
      success: true,
      data: certificate
    });
  } catch (error) {
    console.error('Error in getCertificateById:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy chi tiết chứng nhận',
      error: error.message
    });
  }
};

// @desc    Create new certificate
// @route   POST /api/teacher/certificates
// @access  Private (Teacher / Admin)
export const createCertificate = async (req, res) => {
  try {
    const {
      title,
      template_id,
      color_id,
      student_name,
      course_name,
      issue_date,
      instructor_name,
      course_ids,
      status,
      type,
      advanced_settings
    } = req.body;

    const certType = type || (req.user?.role === 'admin' ? 'roadmap' : 'course');

    const certificate = await Certificate.create({
      teacher_id: req.user._id,
      title: title || 'Mẫu chứng nhận mới',
      template_id: template_id || 'tpl-01',
      color_id: color_id || 'navy',
      student_name: student_name || 'Nguyễn Văn B',
      course_name: course_name || 'ReactJS cơ bản',
      issue_date: issue_date || '20/08/2025',
      instructor_name: instructor_name || req.user.full_name || 'Nguyễn Văn A',
      course_ids: course_ids || [],
      status: status || 'active',
      type: certType,
      advanced_settings: advanced_settings || {}
    });

    // Automatically link to Courses or Roadmaps if course_ids provided
    if (Array.isArray(course_ids) && course_ids.length > 0) {
      if (certType === 'course') {
        await Course.updateMany(
          { _id: { $in: course_ids } },
          { $set: { certificate_id: certificate._id.toString(), certificateId: certificate._id.toString() } }
        );
      } else if (certType === 'roadmap') {
        await Roadmap.updateMany(
          { _id: { $in: course_ids } },
          { $set: { certificateId: certificate._id.toString() } }
        );
      }
    }

    res.status(201).json({
      success: true,
      message: 'Tạo chứng nhận thành công',
      data: certificate
    });
  } catch (error) {
    console.error('Error in createCertificate:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể tạo chứng nhận',
      error: error.message
    });
  }
};

// @desc    Update certificate
// @route   PUT /api/teacher/certificates/:id
// @access  Private (Teacher / Admin)
export const updateCertificate = async (req, res) => {
  try {
    const query = { _id: req.params.id };
    if (req.user?.role !== 'admin') {
      query.teacher_id = req.user._id;
    }

    let certificate = await Certificate.findOne(query);

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy chứng nhận để cập nhật'
      });
    }

    const {
      title,
      template_id,
      color_id,
      student_name,
      course_name,
      issue_date,
      instructor_name,
      course_ids,
      status,
      type,
      advanced_settings
    } = req.body;

    if (title !== undefined) certificate.title = title;
    if (template_id !== undefined) certificate.template_id = template_id;
    if (color_id !== undefined) certificate.color_id = color_id;
    if (student_name !== undefined) certificate.student_name = student_name;
    if (course_name !== undefined) certificate.course_name = course_name;
    if (issue_date !== undefined) certificate.issue_date = issue_date;
    if (instructor_name !== undefined) certificate.instructor_name = instructor_name;
    if (course_ids !== undefined) certificate.course_ids = course_ids;
    if (status !== undefined) {
      certificate.status = status;
      if (status === 'inactive') {
        certificate.course_ids = [];
        const certIdStr = certificate._id.toString();
        await Course.updateMany(
          {
            $or: [
              { certificate_id: certIdStr },
              { certificateId: certIdStr },
              { certificate_id: certificate._id },
              { certificateId: certificate._id }
            ]
          },
          {
            $set: {
              certificate_id: null,
              certificateId: '',
              certificate_template: '',
              certificate_color: '',
              certificate_title: '',
              certificate_course_name: ''
            }
          }
        );

        await Roadmap.updateMany(
          {
            $or: [
              { certificateId: certIdStr },
              { certificate_id: certIdStr },
              { certificateId: certificate._id },
              { certificate_id: certificate._id }
            ]
          },
          {
            $set: {
              certificateId: '',
              certificate_id: '',
              certificateTitle: '',
              certificate_title: ''
            }
          }
        );
      }
    }
    if (type !== undefined) certificate.type = type;
    if (advanced_settings !== undefined) certificate.advanced_settings = advanced_settings;

    await certificate.save();

    // Sync courses or roadmaps
    if (certificate.status === 'active' && Array.isArray(course_ids) && course_ids.length > 0) {
      const certType = certificate.type || 'course';
      if (certType === 'course') {
        await Course.updateMany(
          { _id: { $in: course_ids } },
          { $set: { certificate_id: certificate._id.toString(), certificateId: certificate._id.toString() } }
        );
      } else if (certType === 'roadmap') {
        await Roadmap.updateMany(
          { _id: { $in: course_ids } },
          { $set: { certificateId: certificate._id.toString() } }
        );
      }
    }

    res.status(200).json({
      success: true,
      message: 'Cập nhật chứng nhận thành công',
      data: certificate
    });
  } catch (error) {
    console.error('Error in updateCertificate:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể cập nhật chứng nhận',
      error: error.message
    });
  }
};

// @desc    Delete certificate (soft-delete to inactive state)
// @route   DELETE /api/teacher/certificates/:id
// @access  Private (Teacher / Admin)
export const deleteCertificate = async (req, res) => {
  try {
    const query = { _id: req.params.id };
    if (req.user?.role !== 'admin') {
      query.teacher_id = req.user._id;
    }

    const certificate = await Certificate.findOneAndUpdate(
      query,
      { $set: { status: 'inactive', course_ids: [] } },
      { new: true }
    );

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy chứng nhận để xóa'
      });
    }

    // Gỡ liên kết khỏi các khóa học và lộ trình đang dùng mẫu này
    const certIdStr = certificate._id.toString();
    await Course.updateMany(
      {
        $or: [
          { certificate_id: certIdStr },
          { certificateId: certIdStr },
          { certificate_id: certificate._id },
          { certificateId: certificate._id }
        ]
      },
      {
        $set: {
          certificate_id: null,
          certificateId: '',
          certificate_template: '',
          certificate_color: '',
          certificate_title: '',
          certificate_course_name: ''
        }
      }
    );

    await Roadmap.updateMany(
      {
        $or: [
          { certificateId: certIdStr },
          { certificate_id: certIdStr },
          { certificateId: certificate._id },
          { certificate_id: certificate._id }
        ]
      },
      {
        $set: {
          certificateId: '',
          certificate_id: '',
          certificateTitle: '',
          certificate_title: ''
        }
      }
    );

    res.status(200).json({
      success: true,
      message: 'Đã chuyển chứng nhận sang trạng thái không hoạt động',
      data: certificate
    });
  } catch (error) {
    console.error('Error in deleteCertificate:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể xóa chứng nhận',
      error: error.message
    });
  }
};
