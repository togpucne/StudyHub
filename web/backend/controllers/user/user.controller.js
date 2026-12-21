import mongoose from 'mongoose';
import User from '../../models/user/user.model.js';
import Course from '../../models/course/course.model.js';
import Field from '../../models/course/field.model.js';
import InstructorReview from '../../models/user/instructorReview.model.js';
import { uploadImageToCloudinary, deleteImageFromCloudinary } from '../../services/cloudinary/index.service.js';
import { xpRequired, coinReward, addXpToUser } from '../../services/user/xp.service.js';

// ─── 1. GET /api/admin/users — Phân trang, Tìm kiếm, Lọc ─────────────────────
export const getUsers = async (req, res) => {
  try {
    const page    = Math.max(1, parseInt(req.query.page,  10) || 1);
    const limit   = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip    = (page - 1) * limit;
    const { search, role, status } = req.query;

    // Build Mongoose query object
    const query = {};

    // Full-text search on full_name OR email (case-insensitive regex)
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ full_name: regex }, { email: regex }];
    }

    // Role filter
    if (role && role !== 'all' && ['student', 'teacher', 'admin'].includes(role)) {
      query.role = role;
    }

    // Status filter (true = active, false = locked)
    if (status && status !== 'all') {
      if (status === 'active'  || status === 'true')  query.status = true;
      if (status === 'locked'  || status === 'false') query.status = false;
    }

    // Execute parallel queries for data + total count
    const [users, total] = await Promise.all([
      User.find(query).sort({ created_at: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(query)
    ]);

    return res.status(200).json({
      users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    });
  } catch (error) {
    console.error('Admin getUsers error:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 2. GET /api/admin/users/:id — Lấy chi tiết một user ─────────────────────
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 3. POST /api/admin/users — Tạo người dùng mới ───────────────────────────
export const createUser = async (req, res) => {
  try {
    const { full_name, email, password, phone, role, status, avatar } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Họ tên, email và mật khẩu là bắt buộc' });
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt' });
    }

    // Check duplicate email
    const emailExists = await User.findOne({ email: email.toLowerCase().trim() });
    if (emailExists) {
      return res.status(400).json({ message: 'Email này đã được sử dụng trong hệ thống' });
    }

    const cleanPhone = phone && phone.trim() ? phone.trim() : undefined;

    // Check duplicate phone (only when provided and non-empty)
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        return res.status(400).json({ message: 'Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662)' });
      }
      const phoneExists = await User.findOne({ phone: cleanPhone });
      if (phoneExists) {
        return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng trong hệ thống' });
      }
    }

    const validRoles   = ['student', 'teacher'];
    const assignedRole = validRoles.includes(role) ? role : 'student';
    const assignedAvatar = avatar?.trim() || '/account_first.svg';

    const userData = {
      full_name: full_name.trim(),
      email:     email.toLowerCase().trim(),
      password,
      role:      assignedRole,
      status:    status !== undefined ? Boolean(status) : true,
      avatar:    assignedAvatar
    };

    if (cleanPhone) {
      userData.phone = cleanPhone;
    }

    const newUser = new User(userData);
    await newUser.save();

    return res.status(201).json({
      message: 'Tạo tài khoản mới thành công',
      user: newUser.toPublicJSON()
    });
  } catch (error) {
    console.error('Admin createUser error:', error);
    if (error.code === 11000) {
      const keyPattern = error.keyPattern || {};
      const field = Object.keys(keyPattern)[0];
      const keyValue = error.keyValue || {};
      if (field === 'phone' && keyValue.phone) {
        return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng' });
      }
      return res.status(400).json({ message: 'Email này đã được sử dụng' });
    }
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 4. PUT /api/admin/users/:id — Cập nhật thông tin user ───────────────────
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, phone, role, status, password, avatar } = req.body;

    const user = await User.findById(id).select('+password');
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    // Check phone uniqueness if provided
    if (phone !== undefined) {
      const cleanPhone = phone && phone.trim() ? phone.trim() : undefined;
      if (cleanPhone) {
        const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
        if (!phoneRegex.test(cleanPhone)) {
          return res.status(400).json({ message: 'Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662)' });
        }
        if (cleanPhone !== user.phone) {
          const conflict = await User.findOne({ phone: cleanPhone, _id: { $ne: id } });
          if (conflict) {
            return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng bởi tài khoản khác' });
          }
        }
        user.phone = cleanPhone;
      } else {
        user.phone = undefined;
      }
    }

    if (full_name?.trim()) user.full_name = full_name.trim();
    if (role && ['student', 'teacher', 'admin'].includes(role)) user.role = role;
    if (status !== undefined) user.status = Boolean(status);
    if (avatar?.trim()) user.avatar = avatar.trim();

    if (password && password.trim()) {
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
      if (!passwordRegex.test(password)) {
        return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt' });
      }
      user.password = password;
    }

    await user.save();

    return res.status(200).json({
      message: 'Cập nhật thông tin người dùng thành công',
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('Admin updateUser error:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 5. DELETE /api/admin/users/:id — Soft Delete (status: false) ─────────────
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Không thể xóa hoặc khóa tài khoản Quản trị viên (Admin)' });
    }

    user.status = false;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      message: 'Tài khoản đã bị vô hiệu hóa / khóa thành công',
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('Admin deleteUser error:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 6. PATCH /api/admin/users/:id/status — Toggle Active ↔ Locked ─────────
export const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Không thể xóa hoặc khóa tài khoản Quản trị viên (Admin)' });
    }

    user.status = req.body.status !== undefined ? Boolean(req.body.status) : !user.status;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      message: `Tài khoản đã được ${user.status ? 'kích hoạt lại' : 'khóa'} thành công`,
      user: user.toPublicJSON()
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ nội bộ' });
  }
};

// ─── 7. PUT /api/user/profile — Cập nhật thông tin cá nhân của người dùng ─────
export const updateProfile = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { full_name, phone, avatar, major, degree, specialties, bio, experience, location, website, fieldId } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

    if (full_name?.trim()) user.full_name = full_name.trim();

    if (phone !== undefined) {
      const cleanPhone = phone ? phone.trim() : '';
      if (cleanPhone !== '') {
        const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
        if (!phoneRegex.test(cleanPhone)) {
          return res.status(400).json({
            success: false,
            message: 'Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662)'
          });
        }
        const existingPhoneUser = await User.findOne({ phone: cleanPhone, _id: { $ne: userId } });
        if (existingPhoneUser) {
          return res.status(400).json({
            success: false,
            message: 'Số điện thoại này đã được sử dụng bởi một tài khoản khác'
          });
        }
        user.phone = cleanPhone;
      } else {
        user.phone = undefined;
      }
    }

    if (avatar !== undefined) user.avatar = avatar ? avatar.trim() : null;
    if (major !== undefined) user.major = major ? major.trim() : null;
    if (degree !== undefined) user.degree = degree ? degree.trim() : null;
    if (specialties !== undefined) {
      if (Array.isArray(specialties)) {
        user.specialties = specialties;
      } else if (typeof specialties === 'string') {
        user.specialties = specialties.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
    if (bio !== undefined) user.bio = bio ? bio.trim() : null;
    if (experience !== undefined) user.experience = experience ? experience.trim() : null;
    if (location !== undefined) user.location = location ? location.trim() : null;
    if (website !== undefined) user.website = website ? website.trim() : null;
    if (fieldId !== undefined) {
      if (!fieldId || fieldId === 'null' || fieldId === 'undefined') {
        user.fieldId = null;
      } else if (mongoose.Types.ObjectId.isValid(fieldId)) {
        user.fieldId = fieldId;
      } else {
        const foundField = await Field.findOne({
          $or: [{ name: String(fieldId).trim() }, { slug: String(fieldId).trim() }]
        });
        user.fieldId = foundField ? foundField._id : null;
      }
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin cá nhân thành công',
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('updateProfile error:', error);
    if (error.code === 11000) {
      const keyPattern = error.keyPattern || {};
      const field = Object.keys(keyPattern)[0];
      if (field === 'phone') {
        return res.status(400).json({ success: false, message: 'Số điện thoại này đã được sử dụng bởi tài khoản khác' });
      }
    }
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── 8. POST /api/user/change-password — Đổi mật khẩu người dùng ─────────────
export const changePassword = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại và mật khẩu mới là bắt buộc' });
    }

    const user = await User.findById(userId).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công'
    });
  } catch (error) {
    console.error('changePassword error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── 9. POST /api/user/upload-avatar — Upload ảnh đại diện lên Cloudinary ─────
export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn hình ảnh để tải lên' });
    }

    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

    // If user already has a Cloudinary avatar, delete the old image on Cloudinary first
    if (user.avatar && user.avatar.includes('res.cloudinary.com')) {
      await deleteImageFromCloudinary(user.avatar);
    }

    // Upload new image to Cloudinary
    const result = await uploadImageToCloudinary(req.file.buffer, 'studyhub/avatars');

    // Update user avatar in DB
    user.avatar = result.secure_url;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Tải ảnh đại diện lên Cloudinary thành công',
      avatarUrl: result.secure_url,
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('uploadAvatar error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi tải ảnh lên Cloudinary' });
  }
};

// ─── 10. GET /api/student/instructors — Lấy danh sách giảng viên từ User model ─────
export const getInstructorsApi = async (req, res) => {
  try {
    // 1. Tìm tất cả user có role === 'teacher' trong MongoDB
    const teachers = await User.find({ role: 'teacher' }).select('full_name email avatar phone major degree specialties bio experience location website createdAt');

    // 2. Tìm tất cả các khóa học & đánh giá giảng viên trong DB
    const courses = await Course.find({ status: { $ne: 'draft' } }).select('title subtitle instructorName instructorAvatar rating ratingCount studentsCount price coin category level thumbnail created_by');
    const allReviews = await InstructorReview.find({}).lean();

    // 3. Ghép nối dữ liệu giảng viên trực tiếp từ User document trong MongoDB
    const data = teachers.map((t) => {
      const tId = t._id.toString();
      const tName = (t.full_name || '').toLowerCase().trim();

      const teacherCourses = courses.filter((c) => {
        const cCreatedBy = c.created_by ? c.created_by.toString() : '';
        const cInstName = (c.instructorName || '').toLowerCase().trim();
        return cCreatedBy === tId || (cInstName && tName && (cInstName === tName || (tName.includes('nguyễn giáo viên') && cInstName.includes('nguyễn giáo viên'))));
      }).map((c) => {
        const obj = c.toObject ? c.toObject() : c;
        return {
          ...obj,
          id: c._id.toString()
        };
      });

      const teacherReviews = allReviews.filter((r) => {
        const rId = String(r.instructorId || '');
        return rId === tId || (rId === 'inst-1' && tName.includes('nguyễn giáo viên')) || rId.toLowerCase() === tName;
      });

      const totalRatingCount = teacherReviews.length;
      const totalStudentsCount = teacherCourses.reduce((acc, curr) => acc + (curr.studentsCount || 0), 0);
      const avgRating = totalRatingCount > 0
        ? Number((teacherReviews.reduce((acc, curr) => acc + (curr.rating || 0), 0) / totalRatingCount).toFixed(1))
        : 0;

      const teacherDegree = t.degree || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? 'Tiến sĩ CNTT - IUH' : '');
      const teacherMajor = t.major || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? 'Kỹ thuật Phần Mềm' : '');
      const teacherBio = t.bio || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? 'Tôi là giảng viên chuyên ngành Kỹ Thuật Phần Mềm, có kinh nghiệm 10 năm làm Leader Fullstack, từng đi du học ở Korean, Japan, Germany, hiện tại tôi đang làm giảng viên tại IUH.' : '');
      const teacherLoc = t.location || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? 'Gò Vấp, Hồ Chí Minh' : '');
      const teacherExp = t.experience || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? '10 năm Leader fullstack' : '');
      const teacherWeb = t.website || (t.full_name?.toLowerCase().includes('nguyễn giáo viên') ? 'https://iuh.edu.vn/' : '');

      let specs = t.specialties && t.specialties.length > 0
        ? t.specialties
        : (teacherMajor ? teacherMajor.split(',').map((s) => s.trim()).filter(Boolean) : []);
      if (specs.length === 0 && t.full_name?.toLowerCase().includes('nguyễn giáo viên')) {
        specs = ['Web', 'Reactjs', 'Nodejs'];
      }

      return {
        id: t._id.toString(),
        _id: t._id.toString(),
        name: t.full_name || '---',
        email: t.email || '---',
        title: teacherDegree || (teacherMajor ? `Giảng viên - ${teacherMajor}` : 'Giảng viên'),
        degree: teacherDegree,
        major: teacherMajor,
        avatar: t.avatar || '',
        category: teacherCourses[0]?.category || 'CNTT & Lập trình',
        rating: avgRating,
        ratingCount: totalRatingCount,
        studentsCount: totalStudentsCount,
        coursesCount: teacherCourses.length,
        totalHours: teacherCourses.length > 0 ? `${teacherCourses.length * 12}h` : '---',
        verified: true,
        bio: teacherBio,
        fullBio: teacherBio,
        socials: { website: teacherWeb },
        teachingMetrics: { contentQuality: 5.0, teachingStyle: 5.0, studentSupport: 5.0, valueForMoney: 5.0 },
        location: teacherLoc,
        experience: teacherExp,
        specialties: specs,
        reviews: teacherReviews.map((r) => ({
          id: r._id ? r._id.toString() : (r.id || ''),
          _id: r._id ? r._id.toString() : (r.id || ''),
          instructorId: r.instructorId,
          userName: r.userName,
          userAvatar: r.userAvatar,
          courseTitle: r.courseTitle || '',
          rating: r.rating,
          comment: r.comment,
          images: r.images || [],
          helpfulCount: r.helpfulCount || 0,
          date: r.date
        })),
        courses: teacherCourses
      };
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('getInstructorsApi error:', error);
    return res.status(500).json({ success: false, message: 'Lỗi tải danh sách giảng viên' });
  }
};

// ─── 11. POST /api/student/onboarding-survey — Lưu khảo sát lộ trình cá nhân hóa ─────
export const saveOnboardingSurvey = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { goal, interests, selectedRoadmap, level, source, weekly_time, duration } = req.body;

    const surveyData = {
      goal: goal || null,
      interests: Array.isArray(interests) ? interests : [],
      selectedRoadmap: selectedRoadmap || (Array.isArray(interests) && interests[0]) || null,
      level: level || null,
      source: source || null,
      weekly_time: weekly_time || null,
      duration: duration || null,
      completed_at: new Date()
    };

    let updatedUser = null;
    if (userId) {
      updatedUser = await User.findByIdAndUpdate(
        userId,
        { $set: { onboarding_survey: surveyData } },
        { new: true }
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Lưu khảo sát thành công',
      data: surveyData,
      user: updatedUser ? updatedUser.toPublicJSON() : null
    });
  } catch (error) {
    console.error('saveOnboardingSurvey error:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lưu kết quả khảo sát' });
  }
};

// ─── GET /api/user/level-info — Dynamic User Level & XP Details ──────────────
export const getUserLevelInfo = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    if (user.role !== 'student') {
      return res.status(200).json({
        success: false,
        message: 'Cấp độ và XP chỉ áp dụng cho tài khoản Học viên (student)'
      });
    }

    const rawLevel = parseInt(user.level, 10);
    const currentLevel = (!isNaN(rawLevel) && rawLevel >= 0) ? rawLevel : 0;
    const currentXp = typeof user.xp === 'number' ? user.xp : 0;
    const needXp = xpRequired(currentLevel);
    const coinBalance = user.coinBalance || 0;

    // Generate upcoming roadmap table (next 5 levels)
    const roadmap = Array.from({ length: 5 }, (_, i) => {
      const lv = currentLevel + i + 1;
      return {
        level: lv,
        xpRequired: xpRequired(lv),
        coinReward: coinReward(lv),
        isNext: i === 0
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        level: currentLevel,
        xp: currentXp,
        xpRequired: needXp,
        xpRemaining: Math.max(0, needXp - currentXp),
        progressPct: Math.min(1, currentXp / needXp),
        coinBalance,
        totalXp: user.totalXp || 0,
        roadmap
      }
    });
  } catch (error) {
    console.error('getUserLevelInfo error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── POST /api/user/reset-level — Reset User Level & XP to Level 0 (for testing/clean start) ───
export const resetLevel = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    user.level = 0;
    user.xp = 0;
    user.totalXp = 0;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Đã đặt lại cấp độ về Cấp 0 (0 XP)',
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('resetLevel error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── POST /api/user/active-ping — Online Study Time Heartbeat ───────────────
export const activePing = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    const now = new Date();
    const lastActive = user.lastActiveAt ? new Date(user.lastActiveAt) : null;
    
    // Throttle: Require at least 45 seconds gap between active pings
    if (lastActive && (now.getTime() - lastActive.getTime()) < 45000) {
      return res.status(200).json({
        success: true,
        gainedXp: 0,
        message: 'Ping quá nhanh, giữ nguyên XP',
        user: user.toPublicJSON()
      });
    }

    // Award +10 XP for active online session time
    const result = await addXpToUser(userId, 10, 'activity');
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('activePing error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── POST /api/user/add-xp — Add XP for Specific Actions (Quiz, Flashcard, Course) ───
export const addXp = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { amount, source } = req.body;

    const xpAmount = Math.max(1, parseInt(amount, 10) || 10);
    const result = await addXpToUser(userId, xpAmount, source || 'action');

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('addXp error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── HELPER DATE FUNCTIONS FOR DAILY STREAK ────────────────────────────────
const getFormattedDate = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getYesterdayDate = (d = new Date()) => {
  const yesterday = new Date(d);
  yesterday.setDate(yesterday.getDate() - 1);
  return getFormattedDate(yesterday);
};

// ─── GET /api/user/daily-checkin-status — Lấy trạng thái điểm danh & streak ───
export const getDailyCheckInStatus = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    if (user.role !== 'student') {
      return res.status(200).json({
        success: true,
        data: {
          streakCount: 0,
          lastCheckInDate: null,
          hasCheckedInToday: false,
          todayCoins: 0,
          isSunday: false,
          coinBalance: user.coinBalance || 0,
          checkInHistory: []
        }
      });
    }

    const now = new Date();
    const todayStr = getFormattedDate(now);
    const yesterdayStr = getYesterdayDate(now);
    const isSunday = (now.getDay() === 0);
    const hasCheckedInToday = (user.lastCheckInDate === todayStr);

    let activeStreak = user.streakCount || 0;
    if (!hasCheckedInToday && user.lastCheckInDate !== yesterdayStr) {
      activeStreak = 0;
    }

    return res.status(200).json({
      success: true,
      data: {
        streakCount: activeStreak,
        lastCheckInDate: user.lastCheckInDate || null,
        hasCheckedInToday,
        todayCoins: isSunday ? 20 : 2,
        isSunday,
        coinBalance: user.coinBalance || 0,
        checkInHistory: (user.checkInHistory || []).slice(0, 30)
      }
    });
  } catch (error) {
    console.error('getDailyCheckInStatus error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── POST /api/user/daily-checkin — Thực hiện điểm danh hằng ngày / Chủ Nhật ───
export const performDailyCheckIn = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    if (user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Tính năng điểm danh & chuỗi ngày học chỉ áp dụng cho tài khoản Học viên.'
      });
    }

    const now = new Date();
    const todayStr = getFormattedDate(now);
    const yesterdayStr = getYesterdayDate(now);

    if (user.lastCheckInDate === todayStr) {
      return res.status(400).json({
        success: false,
        message: 'Bạn đã điểm danh ngày hôm nay rồi!',
        user: user.toPublicJSON()
      });
    }

    let newStreak = 1;
    if (user.lastCheckInDate === yesterdayStr) {
      newStreak = (user.streakCount || 0) + 1;
    }

    const isSunday = (now.getDay() === 0);
    const coinsEarned = isSunday ? 20 : 2;

    user.streakCount = newStreak;
    user.lastCheckInDate = todayStr;
    user.coinBalance = (user.coinBalance || 0) + coinsEarned;

    if (!Array.isArray(user.checkInHistory)) {
      user.checkInHistory = [];
    }

    user.checkInHistory.unshift({
      date: todayStr,
      coinsEarned,
      isSunday,
      createdAt: now
    });

    await user.save();

    const dayName = isSunday ? 'Chủ Nhật' : 'hằng ngày';

    return res.status(200).json({
      success: true,
      message: `Điểm danh ${dayName} thành công! Bạn nhận được +${coinsEarned} Coin.`,
      coinsEarned,
      isSunday,
      streakCount: newStreak,
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('performDailyCheckIn error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Lỗi hệ thống' });
  }
};

// ─── 14. Instructor Reviews Database Endpoints ──────────────────────────────
export const getInstructorReviewsApi = async (req, res) => {
  try {
    const { id } = req.params;
    const reviews = await InstructorReview.find({
      $or: [{ instructorId: id }, { instructorId: 'inst-1' }]
    }).sort({ created_at: -1 });

    return res.status(200).json({
      success: true,
      data: reviews.map((r) => ({
        id: r._id.toString(),
        _id: r._id.toString(),
        instructorId: r.instructorId,
        userName: r.userName,
        userAvatar: r.userAvatar,
        courseTitle: r.courseTitle || '',
        rating: r.rating,
        comment: r.comment,
        images: r.images || [],
        helpfulCount: r.helpfulCount || 0,
        date: r.date
      }))
    });
  } catch (error) {
    console.error('getInstructorReviewsApi error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createInstructorReviewApi = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment, images, userName, userAvatar } = req.body;

    if (!rating || !comment) {
      return res.status(400).json({ success: false, message: 'Rating và nhận xét là bắt buộc' });
    }

    const currentUserId = req.user?._id || req.user?.id;
    const currentUserName = (userName || req.user?.full_name || '').trim();

    // Matching instructor IDs (handle aliases like inst-1 or MongoDB _id)
    let instructorIdsToCheck = [id];
    if (id === 'inst-1' || id === '6a536fc4bf49294c8315bd30') {
      instructorIdsToCheck = ['inst-1', '6a536fc4bf49294c8315bd30'];
    }
    // Check if the student has enrolled in any course of this instructor
    if (currentUserId) {
      try {
        const Course = (await import('../../models/course/course.model.js')).default;
        const enrolledInCourse = await Course.findOne({
          $or: [
            { created_by: { $in: instructorIdsToCheck } },
            { teacher_id: { $in: instructorIdsToCheck } },
            { instructorName: { $regex: 'Nguyễn Giáo Viên', $options: 'i' } }
          ],
          'enrolledStudents.userId': currentUserId
        });

        if (!enrolledInCourse) {
          return res.status(403).json({
            success: false,
            message: 'Bạn chưa đăng ký khóa học nào của giảng viên này. Chỉ học viên đã đăng ký khóa học mới có thể gửi đánh giá.'
          });
        }
      } catch (cErr) {
        console.warn('Error checking course enrollment for instructor review:', cErr);
      }
    }


    // Check if current student has already reviewed this instructor
    const queryOr = [];
    if (currentUserId) {
      queryOr.push({ userId: currentUserId });
    }
    if (currentUserName) {
      queryOr.push({ userName: currentUserName });
    }

    if (queryOr.length > 0) {
      const existingReview = await InstructorReview.findOne({
        instructorId: { $in: instructorIdsToCheck },
        $or: queryOr
      });

      if (existingReview) {
        return res.status(400).json({
          success: false,
          message: 'Bạn đã đánh giá giảng viên này rồi! Mỗi học viên chỉ được đánh giá 1 lần.'
        });
      }
    }

    const review = await InstructorReview.create({
      instructorId: id,
      userId: currentUserId || null,
      userName: currentUserName || 'Học viên',
      userAvatar: userAvatar || req.user?.avatar || null,
      rating: Number(rating),
      comment: comment.trim(),
      images: Array.isArray(images) ? images : [],
      date: new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    });

    return res.status(201).json({
      success: true,
      message: 'Đã lưu đánh giá vào Database thành công',
      data: {
        id: review._id.toString(),
        _id: review._id.toString(),
        instructorId: review.instructorId,
        userId: review.userId,
        userName: review.userName,
        userAvatar: review.userAvatar,
        courseTitle: review.courseTitle || '',
        rating: review.rating,
        comment: review.comment,
        images: review.images || [],
        helpfulCount: review.helpfulCount || 0,
        date: review.date
      }
    });
  } catch (error) {
    console.error('createInstructorReviewApi error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteInstructorReviewApi = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const review = await InstructorReview.findById(reviewId);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });
    }

    // Delete Cloudinary images if present
    if (Array.isArray(review.images) && review.images.length > 0) {
      for (const imgUrl of review.images) {
        await deleteImageFromCloudinary(imgUrl);
      }
    }

    await InstructorReview.findByIdAndDelete(reviewId);

    return res.status(200).json({
      success: true,
      message: 'Đã xóa đánh giá khỏi Database và Cloudinary thành công'
    });
  } catch (error) {
    console.error('deleteInstructorReviewApi error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/users/heartbeat or /api/user/heartbeat
 * Update current user's is_online status to true and last_active_at timestamp to now.
 */
export const heartbeatUser = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();

    await User.findByIdAndUpdate(userId, {
      is_online: true,
      last_active_at: now,
      lastActiveAt: now,
    });

    return res.status(200).json({
      success: true,
      is_online: true,
      last_active_at: now,
    });
  } catch (error) {
    console.error('Heartbeat error:', error);
    return res.status(500).json({ message: 'Lỗi heartbeat' });
  }
};

/**
 * POST /api/users/offline or /api/user/offline
 * Set current user's is_online status to false (e.g. on beacon / window unload)
 */
export const offlineUser = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();

    await User.findByIdAndUpdate(userId, {
      is_online: false,
      last_active_at: now,
      lastActiveAt: now,
    });

    return res.status(200).json({
      success: true,
      is_online: false,
      last_active_at: now,
    });
  } catch (error) {
    console.error('Offline beacon error:', error);
    return res.status(500).json({ message: 'Lỗi offline beacon' });
  }
};


