import Field from '../../models/course/field.model.js';
import Course from '../../models/course/course.model.js';

// ── GET /api/student/fields — Public: list active approved fields with course counts ────
export const getStudentFields = async (req, res) => {
  try {
    const fields = await Field.find({
      isActive: true,
      $or: [{ status: 'approved' }, { status: { $exists: false } }]
    }).sort({ created_at: -1 });

    const fieldsWithCount = await Promise.all(
      fields.map(async (field) => {
        const safeName = field.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const courseCount = await Course.countDocuments({
          $or: [
            { fieldIds: field._id },
            { category: new RegExp(safeName, 'i') },
            { subCategory: new RegExp(safeName, 'i') }
          ]
        });
        return { ...field.toObject(), courseCount };
      })
    );
    return res.status(200).json({ success: true, count: fieldsWithCount.length, data: fieldsWithCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ── GET /api/admin/fields — Admin: list all fields with populated creator & course counts ─────────
export const getAllFields = async (req, res) => {
  try {
    const fields = await Field.find()
      .populate('created_by', 'name email role avatar')
      .sort({ created_at: -1 });

    const fieldsWithCount = await Promise.all(
      fields.map(async (field) => {
        const safeName = field.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const courseCount = await Course.countDocuments({
          $or: [
            { fieldIds: field._id },
            { category: new RegExp(safeName, 'i') },
            { subCategory: new RegExp(safeName, 'i') }
          ]
        });
        return { ...field.toObject(), courseCount };
      })
    );

    res.json({ success: true, data: fieldsWithCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/admin/fields ────────────────────────────────────────────────────
export const createField = async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Tên lĩnh vực là bắt buộc' });
    }

    const field = new Field({
      name: name.trim(),
      description: description?.trim() || '',
      icon: icon || 'Code',
      status: 'approved',
      isTeacherProposed: false,
      isActive: true,
      created_by: req.user?._id,
    });

    await field.save();
    res.status(201).json({ success: true, data: field, message: 'Tạo lĩnh vực thành công' });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Tên lĩnh vực đã tồn tại' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/admin/fields/:id ─────────────────────────────────────────────────
export const updateField = async (req, res) => {
  try {
    const { name, description, isActive, icon, status } = req.body;
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ success: false, message: 'Không tìm thấy lĩnh vực' });

    if (name !== undefined) field.name = name.trim();
    if (description !== undefined) field.description = description.trim();
    if (isActive !== undefined) field.isActive = isActive;
    if (icon !== undefined) field.icon = icon;
    if (status !== undefined) field.status = status;

    await field.save();
    res.json({ success: true, data: field, message: 'Cập nhật lĩnh vực thành công' });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Tên lĩnh vực đã tồn tại' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/admin/fields/:id ──────────────────────────────────────────────
export const deleteField = async (req, res) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ success: false, message: 'Không tìm thấy lĩnh vực' });

    await Course.updateMany({ fieldIds: field._id }, { $pull: { fieldIds: field._id } });
    await field.deleteOne();
    res.json({ success: true, message: 'Xóa lĩnh vực thành công' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── GET /api/teacher/fields — Teacher: List proposed fields + official active fields ──────────
export const getTeacherFields = async (req, res) => {
  try {
    const teacherId = req.user?._id;
    const fields = await Field.find({ created_by: teacherId })
      .populate('created_by', 'name email role avatar')
      .sort({ created_at: -1 });

    const fieldsWithCount = await Promise.all(
      fields.map(async (field) => {
        const safeName = field.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const courseCount = await Course.countDocuments({
          $or: [
            { fieldIds: field._id },
            { category: new RegExp(safeName, 'i') },
            { subCategory: new RegExp(safeName, 'i') }
          ]
        });
        return { ...field.toObject(), courseCount };
      })
    );

    res.json({ success: true, data: fieldsWithCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/teacher/fields — Teacher: Propose new field ──────────────────────
export const proposeFieldByTeacher = async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Tên lĩnh vực là bắt buộc' });
    }

    const field = new Field({
      name: name.trim(),
      description: description?.trim() || '',
      icon: icon || 'Code',
      status: 'pending',
      isTeacherProposed: true,
      isActive: false, // inactive until approved by admin
      created_by: req.user?._id,
    });

    await field.save();
    const populated = await Field.findById(field._id).populate('created_by', 'name email role avatar');

    res.status(201).json({
      success: true,
      data: populated,
      message: 'Đề xuất lĩnh vực mới thành công. Vui lòng chờ Quản trị viên duyệt!'
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Tên lĩnh vực đã tồn tại' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/teacher/fields/:id — Teacher: Delete their own proposed field ─
export const deleteTeacherField = async (req, res) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ success: false, message: 'Không tìm thấy lĩnh vực' });

    // Ensure only the teacher who created it can delete it
    if (field.created_by?.toString() !== req.user?._id?.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa lĩnh vực này' });
    }

    // Teacher cannot delete an approved field
    if (field.status === 'approved' && req.user?.role !== 'admin') {
      return res.status(400).json({ success: false, message: 'Lĩnh vực đã được duyệt chính thức, bạn không thể xóa.' });
    }

    await Course.updateMany({ fieldIds: field._id }, { $pull: { fieldIds: field._id } });
    await field.deleteOne();
    res.json({ success: true, message: 'Đã xóa đề xuất lĩnh vực thành công' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/admin/fields/:id/approve — Admin: Approve teacher proposed field ──
export const approveField = async (req, res) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ success: false, message: 'Không tìm thấy lĩnh vực' });

    field.status = 'approved';
    field.isActive = true;
    await field.save();

    res.json({ success: true, data: field, message: 'Đã duyệt lĩnh vực thành công!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/admin/fields/:id/reject — Admin: Reject teacher proposed field ──
export const rejectField = async (req, res) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ success: false, message: 'Không tìm thấy lĩnh vực' });

    field.status = 'rejected';
    field.isActive = false;
    await field.save();

    res.json({ success: true, data: field, message: 'Đã từ chối đề xuất lĩnh vực' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
