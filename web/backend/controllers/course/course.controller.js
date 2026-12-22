import mongoose from 'mongoose';
import Course from '../../models/course/course.model.js';
import AICourseProposal from '../../models/aiAdvisor/aiCourseProposal.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import { normalizeIntent } from '../../services/aiAdvisor/demandService.js';
import Certificate from '../../models/certificate/certificate.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import { Quiz } from '../../models/quiz/index.model.js';
import { deleteCourseFolderFromDrive } from '../../services/googleDrive/googleDrive.service.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validate that a course always has a valid, non-duplicated final quiz/assignment.
 */
async function validateFinalQuiz({ finalQuizId, finalQuizTitle, sections }) {
  const trimmedId = finalQuizId ? String(finalQuizId).trim() : '';
  if (!trimmedId) {
    return {
      ok: false,
      message: 'Khóa học phải có ít nhất 1 bài tập / bài thi cuối kỳ mới được tạo hoặc cập nhật.',
    };
  }

  let resolvedTitle = finalQuizTitle ? String(finalQuizTitle).trim() : '';
  if (mongoose.Types.ObjectId.isValid(trimmedId)) {
    const quizDoc = await Quiz.findById(trimmedId).select('_id title').lean();
    if (!quizDoc) {
      return {
        ok: false,
        message: 'Bài tập / bài thi cuối kỳ không tồn tại trong hệ thống. Vui lòng chọn bài khác.',
      };
    }
    if (!resolvedTitle) {
      resolvedTitle = quizDoc.title || '';
    }
  }

  if (Array.isArray(sections)) {
    const isUsedInLecture = sections.some(
      (sec) =>
        Array.isArray(sec?.lectures) &&
        sec.lectures.some((lec) => lec?.quizId && String(lec.quizId).trim() === trimmedId)
    );
    if (isUsedInLecture) {
      return {
        ok: false,
        message: 'Bài tập cuối kỳ không được trùng với bài kiểm tra đã gắn trong bài giảng.',
      };
    }
  }

  return {
    ok: true,
    finalQuizId: trimmedId,
    finalQuizTitle: resolvedTitle,
  };
}

// Get all courses created by current teacher (or all courses if admin)
export const getCourses = async (req, res) => {
  try {
    let query = {};
    if (req.user?.role === 'admin') {
      query = {}; // Admin can view and manage all courses
    } else if (req.user) {
      query = { created_by: req.user._id }; // Teacher ONLY sees courses they created
    }
    const courses = await Course.find(query)
      .sort({ created_at: -1 })
      .populate('created_by', 'full_name email avatar department');

    res.status(200).json({ success: true, count: courses.length, data: courses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Get single course details
export const getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate('created_by', 'full_name email avatar department');
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }
    res.status(200).json({ success: true, data: course });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Create new course for teacher (Udemy Studio 4-step)
export const createCourse = async (req, res) => {
  try {
    const {
      title,
      subtitle,
      code,
      description,
      category,
      subCategory,
      fieldIds,
      level,
      language,
      duration,
      totalHours,
      price,
      originalPrice,
      coin,
      isFree,
      badge,
      thumbnail,
      previewVideoUrl,
      status,
      isPrivate,
      inviteCode,
      icon,
      iconColor,
      welcomeMessage,
      congratulationsMessage,
      primaryTopic,
      whatYouWillLearn,
      requirements,
      targetAudience,
      sections
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Tên khóa học là bắt buộc' });
    }

    const courseCode = code || `COURSE_${Date.now().toString().slice(-6)}`;
    const generatedInviteCode = inviteCode || `HUB${Math.floor(1000 + Math.random() * 9000)}`;

    const generatedIcon =
      icon ||
      title
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase() ||
      'KH';

    const parsedSections = await enrichSectionsWithVideoDurations(sanitizeSections(sections));

    const finalQuizCheck = await validateFinalQuiz({
      finalQuizId: req.body.finalQuizId,
      finalQuizTitle: req.body.finalQuizTitle,
      sections: parsedSections,
    });
    if (!finalQuizCheck.ok) {
      return res.status(400).json({
        success: false,
        message: finalQuizCheck.message,
      });
    }
    const initialSections =
      parsedSections.length > 0
        ? parsedSections
        : [
            {
              id: 'sec_1',
              title: 'Phần 1: Giới thiệu & Tổng quan',
              order: 1,
              lectures: [
                {
                  id: 'lec_1_1',
                  title: '1. Giới thiệu tổng quan khóa học',
                  duration: '4:15',
                  durationSeconds: 255,
                  videoUrl: previewVideoUrl || 'https://www.w3schools.com/html/mov_bbb.mp4',
                  type: 'video',
                  isPreview: true,
                  resources: []
                }
              ]
            }
          ];

    const validFieldIds = Array.isArray(fieldIds)
      ? fieldIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];

    let validCertId = null;
    const rawCertId = req.body.certificate_id || req.body.certificateId;
    if (rawCertId && mongoose.Types.ObjectId.isValid(rawCertId)) {
      const certDoc = await Certificate.findOne({ _id: rawCertId, status: 'active' });
      if (certDoc) {
        validCertId = rawCertId.toString();
      }
    }

    const courseData = {
      title: title.trim(),
      subtitle: subtitle || '',
      code: courseCode,
      description: description || '',
      category: category || 'Phát triển',
      subCategory: subCategory || '',
      fieldIds: validFieldIds,
      level: level || 'Tất cả cấp độ',
      language: language || 'Tiếng Việt',
      duration: duration || '8 tuần',
      totalHours: totalHours || '2.5 giờ',
      price: price !== undefined ? Number(price) : 399000,
      originalPrice: originalPrice !== undefined ? Number(originalPrice) : 1699000,
      coin: coin !== undefined ? Number(coin) : 50,
      isFree: Boolean(isFree),
      badge: badge || 'Bán chạy nhất',
      rating: 0,
      ratingCount: 0,
      studentsCount: 0,
      thumbnail: thumbnail || '',
      previewVideoUrl: previewVideoUrl || '',
      status: status || 'published',
      isPrivate: isPrivate !== undefined ? Boolean(isPrivate) : false,
      inviteCode: generatedInviteCode,
      icon: generatedIcon,
      iconColor: iconColor || '#0056D2',
      created_by: req.user._id,
      instructorName: req.user.full_name || 'Giảng viên StudyHub',
      instructorTitle: req.user.department || 'Chuyên gia đào tạo',
      instructorAvatar: req.user.avatar || '',
      instructorBio: req.user.bio || 'Giảng viên có nhiều năm kinh nghiệm giảng dạy và làm việc thực tế.',
      welcomeMessage: welcomeMessage || 'Chào mừng bạn đến với khóa học! Hãy bắt đầu xem bài học đầu tiên và chia sẻ nếu có bất kỳ thắc mắc nào nhé.',
      congratulationsMessage: congratulationsMessage || 'Chúc mừng bạn đã xuất sắc hoàn thành khóa học! Hãy tự hào về thành quả đạt được và tiếp tục phát triển sự nghiệp.',
      primaryTopic: primaryTopic || '',
      whatYouWillLearn: whatYouWillLearn || [
        'Nắm vững kiến thức từ cơ bản đến chuyên sâu',
        'Thực hành làm việc với các dự án thực tế',
        'Tự tin ứng dụng kỹ năng vào công việc ngay'
      ],
      requirements: requirements || ['Không yêu cầu kiến thức lập trình trước đó', 'Máy tính có kết nối Internet'],
      targetAudience: targetAudience || ['Bất kỳ ai muốn nâng cao kỹ năng', 'Học sinh, sinh viên và người đi làm'],
      sections: initialSections,
      reviews: [],
      enrolledStudents: [],
      finalQuizId: finalQuizCheck.finalQuizId,
      finalQuizTitle: finalQuizCheck.finalQuizTitle,
      certificate_id: validCertId,
      certificateId: validCertId || '',
      certificate_template: validCertId ? (req.body.certificate_template || '') : '',
      certificate_color: validCertId ? (req.body.certificate_color || '') : '',
      certificate_title: validCertId ? (req.body.certificate_title || '') : '',
      certificate_course_name: validCertId ? (req.body.certificate_course_name || '') : '',
      certificate_issue_date: validCertId ? (req.body.certificate_issue_date || '') : '',
      certificate_instructor: validCertId ? (req.user?.full_name || req.body.certificate_instructor || 'Giảng viên StudyHub') : ''
    };

    console.log('📜 [Backend Course Save] Payload received:', {
      _id: req.body._id || 'N/A (Auto-generated)',
      title: title.trim()
    });

    let course;
    if (req.body._id && mongoose.Types.ObjectId.isValid(req.body._id)) {
      const existing = await Course.findById(req.body._id);
      if (existing) {
        console.log('🔄 Course with _id already exists in DB, performing update to avoid E11000 duplicate key error');
        course = await Course.findByIdAndUpdate(req.body._id, courseData, {
          new: true,
          runValidators: true
        });
      } else {
        courseData._id = req.body._id;
        course = await Course.create(courseData);
      }
    } else {
      course = await Course.create(courseData);
    }

    // Auto-link matching AI Course Proposal
    try {
      let matchedProposal = null;
      if (req.body.proposalId && mongoose.Types.ObjectId.isValid(req.body.proposalId)) {
        matchedProposal = await AICourseProposal.findById(req.body.proposalId);
      }
      if (!matchedProposal) {
        const normTitle = normalizeIntent(course.title);
        const safeTitle = course.title.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        matchedProposal = await AICourseProposal.findOne({
          $or: [
            { normalizedTitle: normTitle },
            { title: new RegExp(`^${safeTitle}$`, 'i') },
            { title: new RegExp(safeTitle, 'i') }
          ],
          status: { $in: ['PENDING', 'ACCEPTED'] }
        });
      }

      if (matchedProposal) {
        matchedProposal.status = 'ACCEPTED';
        matchedProposal.createdCourseId = course._id;
        if (req.user?._id) {
          matchedProposal.assignedTeacherId = req.user._id;
        }
        await matchedProposal.save();

        await AIRoadmapProposal.updateMany(
          { 'items.missingCourseProposalId': matchedProposal._id },
          {
            $set: {
              'items.$[elem].courseId': course._id,
              'items.$[elem].isMissing': false,
            },
          },
          {
            arrayFilters: [{ 'elem.missingCourseProposalId': matchedProposal._id }],
          }
        );
      }

      // Also auto-link any pending roadmap proposals that contain items matching this newly created course title
      if (course?.title) {
        const cleanTitleRegex = new RegExp(`^${course.title.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
        await AIRoadmapProposal.updateMany(
          {
            status: 'PENDING',
            $or: [
              { 'items.courseTitle': cleanTitleRegex },
              { 'items.missingCourseTitle': cleanTitleRegex },
            ],
            'items.courseId': null,
          },
          {
            $set: {
              'items.$[elem].courseId': course._id,
              'items.$[elem].isMissing': false,
            },
          },
          {
            arrayFilters: [
              {
                $or: [
                  { 'elem.courseTitle': cleanTitleRegex },
                  { 'elem.missingCourseTitle': cleanTitleRegex },
                ],
                'elem.courseId': null,
              },
            ],
          }
        );
      }
    } catch (propErr) {
      console.warn('Could not auto-link AICourseProposal:', propErr);
    }

    res.status(201).json({ success: true, data: course });
  } catch (error) {
    console.error('❌ Error creating course:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const resolveVideoDuration = async (videoUrl) => {
  if (!videoUrl) return null;
  try {
    if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
      const res = await fetch(videoUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(3000)
      });
      const html = await res.text();
      const lenMatch = html.match(/"lengthSeconds":"(\d+)"/);
      if (lenMatch) {
        const sec = Number(lenMatch[1]);
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        const formatted = h > 0 
          ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
          : `${m}:${s.toString().padStart(2, '0')}`;
        return { duration: formatted, durationSeconds: sec };
      }
    } else if (videoUrl.endsWith('.mp4')) {
      return { duration: '9:56', durationSeconds: 596 };
    }
  } catch {
    // network timeout fallback
  }
  return null;
};

export const enrichSectionsWithVideoDurations = async (sections) => {
  if (!Array.isArray(sections)) return sections;
  for (const sec of sections) {
    if (Array.isArray(sec.lectures)) {
      for (const lec of sec.lectures) {
        if (lec.type === 'article' || lec.type === 'quiz') {
          lec.duration = '';
          lec.durationSeconds = 0;
        } else if (lec.type === 'video' && lec.videoUrl) {
          if (!lec.duration || !lec.durationSeconds || ['4:15', '8:00', '5:00', '6:00', '10:00', '12:30'].includes(lec.duration)) {
            const realD = await resolveVideoDuration(lec.videoUrl);
            if (realD) {
              lec.duration = realD.duration;
              lec.durationSeconds = realD.durationSeconds;
            }
          }
        }
      }
    }
  }
  return sections;
};

const sanitizeSections = (inputSections) => {
  if (!Array.isArray(inputSections) || inputSections.length === 0) return [];
  return inputSections.map((sec, sIdx) => ({
    id: sec.id || `sec_${Date.now()}_${sIdx + 1}`,
    title: sec.title && String(sec.title).trim() ? String(sec.title).trim() : `Phần ${sIdx + 1}`,
    order: typeof sec.order === 'number' ? sec.order : sIdx + 1,
    lectures: Array.isArray(sec.lectures)
      ? sec.lectures.map((lec, lIdx) => {
          const lecType = ['video', 'article', 'quiz', 'exercise', 'assignment'].includes(lec.type)
            ? lec.type
            : (lec.videoUrl ? 'video' : 'article');
          const isArticle = lecType === 'article';
          const isQuiz = lecType === 'quiz';
          const isNonVideo = isArticle || isQuiz;

          return {
            id: lec.id || `lec_${Date.now()}_${sIdx + 1}_${lIdx + 1}`,
            title: lec.title && String(lec.title).trim() ? String(lec.title).trim() : `Bài giảng ${lIdx + 1}`,
            duration: isNonVideo ? '' : (lec.duration || ''),
            durationSeconds: isNonVideo ? 0 : (typeof lec.durationSeconds === 'number' ? lec.durationSeconds : 0),
            videoUrl: isArticle ? '' : (lec.videoUrl || ''),
            type: lecType,
            articleContent: lec.articleContent || '',
            quizId: lec.quizId || '',
            quizTitle: lec.quizTitle || '',
            flashcardId: lec.flashcardId || '',
            flashcardTitle: lec.flashcardTitle || '',
            isPreview: Boolean(lec.isPreview),
            resources: Array.isArray(lec.resources)
              ? lec.resources
                  .filter((r) => r && typeof r === 'object')
                  .map((r, rIdx) => ({
                    id: r.id || `res_${Date.now()}_${rIdx + 1}`,
                    title: r.title || `Tài liệu ${rIdx + 1}`,
                    type: r.type || 'file',
                    size: r.size || '1.0 MB',
                    url: r.url || ''
                  }))
              : [],
            quizQuestions: Array.isArray(lec.quizQuestions)
              ? lec.quizQuestions
                  .filter((q) => q && typeof q === 'object')
                  .map((q, qIdx) => ({
                    id: q.id || `q_${Date.now()}_${qIdx + 1}`,
                    type: q.type === 'essay' ? 'essay' : 'multiple_choice',
                    question: q.question || `Câu hỏi ${qIdx + 1}`,
                    options: Array.isArray(q.options) ? q.options : [],
                    correctAnswer: typeof q.correctAnswer === 'number' ? q.correctAnswer : 0,
                    explanation: q.explanation || '',
                    sampleAnswer: q.sampleAnswer || '',
                    rubric: q.rubric || '',
                    points: typeof q.points === 'number' ? q.points : 10
                  }))
              : []
          };
        })
      : []
  }));
};

// Update course
export const updateCourse = async (req, res) => {
  try {
    let course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    if (req.user.role !== 'admin' && course.created_by?.toString() !== req.user._id?.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa khóa học này' });
    }

    // Constraint: khóa học đã có sinh viên học thì không được sửa, cập nhật
    const hasEnrolledStudents = (Array.isArray(course.enrolledStudents) && course.enrolledStudents.length > 0) || (Number(course.studentsCount) > 0);
    if (hasEnrolledStudents) {
      return res.status(400).json({
        success: false,
        message: 'Khóa học đã có sinh viên tham gia học, không được phép chỉnh sửa hoặc cập nhật.'
      });
    }

    const updateData = { ...req.body };
    if (updateData.sections) {
      updateData.sections = await enrichSectionsWithVideoDurations(sanitizeSections(updateData.sections));
    }
    const nextFinalQuizId =
      updateData.finalQuizId !== undefined ? updateData.finalQuizId : course.finalQuizId;
    const nextFinalQuizTitle =
      updateData.finalQuizTitle !== undefined ? updateData.finalQuizTitle : course.finalQuizTitle;
    const finalQuizCheck = await validateFinalQuiz({
      finalQuizId: nextFinalQuizId,
      finalQuizTitle: nextFinalQuizTitle,
      sections: updateData.sections || course.sections,
    });
    if (!finalQuizCheck.ok) {
      return res.status(400).json({
        success: false,
        message: finalQuizCheck.message,
      });
    }
    updateData.finalQuizId = finalQuizCheck.finalQuizId;
    updateData.finalQuizTitle = finalQuizCheck.finalQuizTitle;
    if (req.body.certificate_id !== undefined || req.body.certificateId !== undefined) {
      const rawCert = req.body.certificate_id || req.body.certificateId || null;
      let chosenCert = null;
      if (rawCert && mongoose.Types.ObjectId.isValid(rawCert)) {
        const certDoc = await Certificate.findOne({ _id: rawCert, status: 'active' });
        if (certDoc) {
          chosenCert = rawCert.toString();
        }
      }
      updateData.certificate_id = chosenCert;
      updateData.certificateId = chosenCert || '';
      updateData.certificate_template = chosenCert ? (req.body.certificate_template || '') : '';
      updateData.certificate_color = chosenCert ? (req.body.certificate_color || '') : '';
      updateData.certificate_title = chosenCert ? (req.body.certificate_title || '') : '';
      updateData.certificate_course_name = chosenCert ? (req.body.certificate_course_name || updateData.title || course.title) : '';
      updateData.certificate_instructor = chosenCert ? (req.user?.full_name || course.certificate_instructor) : '';
    }

    course = await Course.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    res.status(200).json({ success: true, data: course });
  } catch (error) {
    console.error('❌ Error updating course:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// Delete course
export const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Khóa học không tồn tại' });
    }

    if (req.user.role !== 'admin' && course.created_by?.toString() !== req.user._id?.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa khóa học này' });
    }

    // Prevent deleting a course that belongs to any roadmap
    const roadmapConditions = [{ 'steps.courseId': course._id.toString() }];
    if (course.slug) {
      roadmapConditions.push({ 'steps.courseId': course.slug });
    }
    if (course.title && course.title.trim()) {
      roadmapConditions.push({
        'steps.courseTitle': new RegExp(`^\\s*${escapeRegex(course.title.trim())}\\s*$`, 'i'),
      });
    }

    const linkedRoadmaps = await Roadmap.find({ $or: roadmapConditions }).select('_id title').lean();
    if (linkedRoadmaps.length > 0) {
      const roadmapNames = linkedRoadmaps.map((r) => `"${r.title}"`).join(', ');
      return res.status(409).json({
        success: false,
        code: 'COURSE_IN_ROADMAP',
        roadmaps: linkedRoadmaps.map((r) => ({ id: r._id, title: r.title })),
        message: `Không thể xóa khóa học "${course.title}" vì khóa học đang thuộc lộ trình: ${roadmapNames}. Vui lòng gỡ khóa học khỏi lộ trình trước khi xóa.`,
      });
    }

    // Trigger asynchronous deletion of course files & course folder on Google Drive
    deleteCourseFolderFromDrive(req.params.id).catch((err) => {
      console.warn('Error deleting Google Drive folder for course:', err);
    });

    await course.deleteOne();
    res.status(200).json({ success: true, message: 'Đã xóa khóa học thành công' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
