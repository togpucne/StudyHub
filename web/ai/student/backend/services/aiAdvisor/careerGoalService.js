import mongoose from 'mongoose';
import CareerGoal from '../../models/aiAdvisor/careerGoal.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import Notification from '../../models/notification/index.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import { Course } from '../../models/course/index.model.js';

export const DEFAULT_CAREER_GOALS = [
  {
    key: 'web-development',
    name: 'Phát triển Web',
    parentGoal: null,
    description: 'Xây dựng website, ứng dụng web, thương mại điện tử, backend và frontend...',
    aliases: ['lập trình web', 'web developer', 'fullstack web'],
  },
  {
    key: 'frontend-web-developer',
    name: 'Lập trình Frontend Web',
    parentGoal: 'web-development',
    description: 'Xây dựng giao diện người dùng tương tác cho ứng dụng web (HTML, CSS, React, Vue)...',
    aliases: ['frontend developer', 'lập trình frontend', 'phát triển giao diện web'],
  },
  {
    key: 'data-analytics',
    name: 'Phân tích & Khoa học Dữ liệu',
    parentGoal: null,
    description: 'Xử lý, phân tích dữ liệu, báo cáo số liệu kinh doanh, xây dựng dashboard...',
    aliases: ['khoa học dữ liệu', 'data science', 'chuyên viên dữ liệu'],
  },
  {
    key: 'artificial-intelligence',
    name: 'Trí tuệ Nhân tạo & Machine Learning',
    parentGoal: null,
    description: 'Nghiên cứu học máy, học sâu, huấn luyện mô hình, AI agent, chatbot...',
    aliases: ['trí tuệ nhân tạo', 'machine learning', 'ai engineer'],
  },
  {
    key: 'mobile-development',
    name: 'Lập trình Di động (Mobile App)',
    parentGoal: null,
    description: 'Phát triển ứng dụng điện thoại thông minh Android, iOS, Flutter, React Native...',
    aliases: ['lập trình di động', 'mobile app developer', 'ứng dụng di động'],
  },
  {
    key: 'game-development',
    name: 'Phát triển Game (Game Dev)',
    parentGoal: null,
    description: 'Thiết kế gameplay, đồ họa game và lập trình game trên Unity, Unreal Engine...',
    aliases: ['lập trình game', 'game developer', 'game dev'],
  },
  {
    key: 'devops-cloud',
    name: 'DevOps & Điện toán Đám mây',
    parentGoal: null,
    description: 'Tự động hóa CI/CD, container Docker/K8s, quản trị hạ tầng đám mây AWS, Azure...',
    aliases: ['devops', 'cloud', 'aws', 'docker', 'kubernetes', 'dien toan dam may'],
  },
  {
    key: 'cyber-security',
    name: 'An toàn Thông tin & An ninh Mạng',
    parentGoal: null,
    description: 'Bảo mật hệ thống máy tính, phòng thủ mã độc, kiểm thử xâm nhập (pentest)...',
    aliases: ['an ninh mang', 'bao mat', 'cyber security', 'pentest', 'an toan thong tin'],
  },
  {
    key: 'software-testing',
    name: 'Kiểm thử Phần mềm (QA/QC)',
    parentGoal: null,
    description: 'Đảm bảo chất lượng phần mềm, kiểm thử thủ công và tự động (Automation Test)...',
    aliases: ['tester', 'kiem thu', 'qa', 'qc', 'software testing', 'automation test'],
  },
  {
    key: 'business-analysis',
    name: 'Phân tích Nghiệp vụ (Business Analyst)',
    parentGoal: null,
    description: 'Cầu nối giữa kinh doanh và công nghệ, tài liệu hóa quy trình và yêu cầu phần mềm...',
    aliases: ['ba', 'business analyst', 'phan tich nghiep vu', 'it ba', 'product owner'],
  },
  {
    key: 'ui-ux-design',
    name: 'Thiết kế Giao diện & Trải nghiệm (UI/UX)',
    parentGoal: null,
    description: 'Thiết kế layout, wireframe, prototype, trải nghiệm người dùng trên Figma...',
    aliases: ['ui/ux', 'thiet ke web', 'thiet ke giao dien', 'figma', 'product design'],
  },
  {
    key: 'it-fundamentals',
    name: 'IT Nền tảng (Công nghệ Thông tin Cơ bản)',
    parentGoal: null,
    description: 'Nền tảng máy tính, tư duy lập trình căn bản, công cụ Git/GitHub cho người mới bắt đầu từ con số 0...',
    aliases: ['it nền tảng', 'nhập môn it', 'nhập môn lập trình', 'người mới', 'từ con số 0', 'it-fundamentals', 'nền tảng'],
  },
];

/**
 * Initialize default CareerGoals in MongoDB if missing
 */
export async function initDefaultCareerGoals() {
  try {
    for (const goal of DEFAULT_CAREER_GOALS) {
      await CareerGoal.findOneAndUpdate(
        { key: goal.key },
        {
          $setOnInsert: {
            name: goal.name,
            parentGoal: goal.parentGoal,
            description: goal.description,
            status: 'active',
          },
          $addToSet: {
            aliases: { $each: goal.aliases },
          },
        },
        { upsert: true, new: true }
      );
    }
  } catch (err) {
    console.warn('[CareerGoal] initDefaultCareerGoals error:', err.message);
  }
}

/**
 * Get active career goals
 */
export async function getActiveCareerGoals() {
  try {
    const goals = await CareerGoal.find({ status: 'active' })
      .select('key name parentGoal aliases description')
      .lean();
    if (goals.length === 0) {
      await initDefaultCareerGoals();
      return await CareerGoal.find({ status: 'active' })
        .select('key name parentGoal aliases description')
        .lean();
    }
    return goals;
  } catch (err) {
    console.warn('[CareerGoal] getActiveCareerGoals error:', err.message);
    return DEFAULT_CAREER_GOALS;
  }
}

/**
 * Calculate Jaccard similarity between two arrays of IDs
 * J(A, B) = |A ∩ B| / |A ∪ B|
 */
export function calculateJaccardSimilarity(arrA = [], arrB = []) {
  const setA = new Set(arrA.map((id) => id?.toString().trim()).filter(Boolean));
  const setB = new Set(arrB.map((id) => id?.toString().trim()).filter(Boolean));

  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersectionSize = 0;
  for (const item of setA) {
    if (setB.has(item)) {
      intersectionSize++;
    }
  }

  const unionSize = setA.size + setB.size - intersectionSize;
  return unionSize > 0 ? intersectionSize / unionSize : 0;
}

/**
 * Find similar roadmaps and proposals for a parentGoal
 * Used by find_similar_roadmaps tool
 */
export async function findSimilarRoadmapsService(parentGoal) {
  const cleanGoal = (parentGoal || '').toLowerCase().trim();
  const isGeneralGoal =
    !cleanGoal ||
    cleanGoal === 'it-fundamentals' ||
    cleanGoal === 'general-it' ||
    cleanGoal === 'null' ||
    cleanGoal === 'it nền tảng' ||
    cleanGoal === 'nền tảng';

  // Find approved official roadmaps
  const allRoadmaps = await Roadmap.find({ status: 'published' })
    .select('_id title slug targetRole description steps')
    .lean();

  const GOAL_KEYWORDS = {
    'web-development': ['web', 'fullstack', 'full-stack', 'full stack', 'frontend', 'front-end', 'backend', 'back-end', 'react', 'node', 'mern'],
    'data-analytics': ['data', 'analytics', 'analyst', 'power bi', 'bi', 'sql', 'phân tích dữ liệu'],
    'artificial-intelligence': ['ai', 'artificial intelligence', 'machine learning', 'deep learning', 'trí tuệ nhân tạo', 'llm'],
    'mobile-development': ['mobile', 'android', 'ios', 'flutter', 'react native', 'di động'],
    'devops-cloud': ['devops', 'cloud', 'docker', 'kubernetes', 'aws', 'linux', 'hạ tầng'],
    'cyber-security': ['security', 'cyber', 'an toàn thông tin', 'bảo mật', 'pentest'],
    'business-analysis': ['business analyst', 'phân tích nghiệp vụ', 'ba'],
    'ui-ux-design': ['ui', 'ux', 'ui/ux', 'figma', 'thiết kế giao diện'],
    'software-testing': ['test', 'tester', 'qa', 'qc', 'kiểm thử'],
    'game-development': ['game', 'unity', 'unreal'],
  };

  const cleanTokens = cleanGoal.split(/[\s\-_]+/).filter((t) => t.length >= 2);
  const extraKeywords = GOAL_KEYWORDS[cleanGoal] || [];
  const allMatchTokens = [...new Set([cleanGoal, ...cleanTokens, ...extraKeywords])].filter(Boolean);

  const approvedRoadmaps = allRoadmaps
    .filter((r) => {
      const text = `${r.title} ${r.targetRole || ''} ${r.slug || ''} ${r.description || ''}`.toLowerCase();
      if (isGeneralGoal) {
        return (
          text.includes('nền tảng') ||
          text.includes('nhập môn') ||
          text.includes('cơ bản') ||
          text.includes('fundamentals') ||
          (r.slug || '').includes('fundamentals')
        );
      }
      return (
        allMatchTokens.some((kw) => text.includes(kw)) ||
        (r.slug && cleanGoal.includes(r.slug.toLowerCase()))
      );
    })
    .map((r) => ({
      id: r._id.toString(),
      title: r.title,
      targetRole: r.targetRole,
      courses: (r.steps || []).map((s) => ({
        courseId: s.courseId?.toString() || '',
        courseTitle: s.courseTitle || '',
      })),
    }));

  // Find proposals with same parentGoal (or general IT proposals if parentGoal is empty/fundamentals)
  let proposalsQuery = {};
  if (isGeneralGoal) {
    proposalsQuery = {
      $or: [
        { parentGoal: '' },
        { parentGoal: null },
        { parentGoal: 'it-fundamentals' },
        { roleSlug: 'it-fundamentals' },
        { goalKey: 'it-fundamentals' },
        { title: /IT Nền tảng|nền tảng/i },
      ],
    };
  } else {
    proposalsQuery = {
      $or: [{ parentGoal: cleanGoal }, { roleSlug: cleanGoal }, { goalKey: cleanGoal }],
    };
  }

  const proposals = await AIRoadmapProposal.find(proposalsQuery)
    .select('_id title parentGoal targetRole status requestCount steps items originalQueries')
    .lean();

  const pendingProposals = proposals
    .filter((p) => p.status === 'pending')
    .map((p) => {
      const steps = p.steps?.length ? p.steps : p.items || [];
      return {
        id: p._id.toString(),
        title: p.title,
        parentGoal: p.parentGoal || cleanGoal,
        requestCount: p.requestCount || 1,
        courses: steps.map((s) => ({
          courseId: s.courseId?.toString() || '',
          courseTitle: s.courseTitle || '',
        })),
      };
    });

  const rejectedProposals = proposals
    .filter((p) => p.status === 'rejected')
    .map((p) => {
      const steps = p.steps?.length ? p.steps : p.items || [];
      return {
        id: p._id.toString(),
        title: p.title,
        parentGoal: p.parentGoal || cleanGoal,
        courses: steps.map((s) => ({
          courseId: s.courseId?.toString() || '',
          courseTitle: s.courseTitle || '',
        })),
      };
    });

  return {
    approvedRoadmaps,
    pendingProposals,
    rejectedProposals,
  };
}

/**
 * Synchronous Create or Merge Roadmap Proposal with Jaccard >= 60% anti-duplication
 */
export async function createOrMergeRoadmapProposal({
  parentGoal = '',
  specialization = '',
  title = '',
  description = '',
  steps = [],
  missingCourses = [],
  studentId = null,
  userMessage = '',
  minRequiredCourses = 2,
  baseRoadmapId = null,
  autoCreatedByGuard = false,
}) {
  const cleanParentGoal = (parentGoal || '').toLowerCase().trim();
  const isGeneralGoal =
    !cleanParentGoal ||
    cleanParentGoal === 'it-fundamentals' ||
    cleanParentGoal === 'general-it' ||
    cleanParentGoal === 'null' ||
    cleanParentGoal === 'it nền tảng' ||
    cleanParentGoal === 'nền tảng';
  const effectiveGoalKey = isGeneralGoal ? 'it-fundamentals' : cleanParentGoal;

  // Find CareerGoal name for neutral standard title
  const goalObj = await CareerGoal.findOne({ key: effectiveGoalKey }).lean();
  const goalDisplayName = isGeneralGoal ? 'IT Nền tảng' : (goalObj ? goalObj.name : cleanParentGoal);

  // Standard neutral title & description (NEVER personal like "Học viên đã đi làm 3 năm...")
  const neutralTitle =
    title.trim() ||
    (isGeneralGoal
      ? 'Lộ trình IT Nền tảng Cho Người Mới Bắt Đầu'
      : `Lộ trình ${goalDisplayName} Toàn diện`);
  const neutralDescription =
    description.trim() ||
    (isGeneralGoal
      ? 'Lộ trình đào tạo IT nền tảng chuẩn hóa cho người mới bắt đầu từ con số 0, giúp xây dựng tư duy logic và kỹ năng sử dụng công cụ trước khi chọn chuyên ngành.'
      : `Lộ trình đào tạo chuẩn hóa cho mục tiêu ${goalDisplayName}, kết hợp các khóa học từ nền tảng cốt lõi đến chuyên sâu trên StudyHub.`);

  // 1. Validate candidate course IDs in database
  const candidateIds = steps
    .map((s) => s.courseId || s.id)
    .filter((id) => id && mongoose.Types.ObjectId.isValid(id));

  const validCourses = await Course.find({
    _id: { $in: candidateIds },
    status: 'published',
  })
    .select('_id title category level price isFree thumbnail')
    .lean();

  const courseMap = new Map();
  validCourses.forEach((c) => courseMap.set(c._id.toString(), c));

  const validSteps = steps
    .map((s, idx) => {
      const idStr = (s.courseId || s.id || '').toString();
      if (idStr && courseMap.has(idStr)) {
        const c = courseMap.get(idStr);
        return {
          order: s.order || idx + 1,
          courseId: c._id,
          courseTitle: c.title,
          fieldCategory: c.category || 'Chuyên môn',
          level: s.level || c.level || 'Sơ cấp',
          reason: s.reason || `Môn học nền tảng phù hợp cho ${goalDisplayName}`,
          isMissing: false,
        };
      }
      const missingTitle = (s.missingCourseTitle || s.courseTitle || s.title || '').trim();
      if (!missingTitle && !s.isMissing) return null;
      const finalMissingTitle = missingTitle || `Học phần đề xuất bước ${s.order || idx + 1}`;
      return {
        order: s.order || idx + 1,
        courseId: null,
        courseTitle: finalMissingTitle,
        missingCourseTitle: finalMissingTitle,
        missingCourseDescription: (s.missingCourseDescription || s.reason || '').trim(),
        fieldCategory: specialization || 'Chuyên môn mới',
        level: s.level || 'Sơ cấp',
        reason: s.reason || `Học phần mới do AI đề xuất cho lộ trình ${goalDisplayName}`,
        isMissing: true,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);

  // Normalize missing courses array (format: "thiếu khóa: ...")
  const missingFromSteps = validSteps
    .filter((s) => s.isMissing && s.missingCourseTitle)
    .map((s) => `thiếu khóa: ${s.missingCourseTitle}`);
  const formattedMissing = [...new Set([
    ...(missingCourses || []).map((m) => {
      const text = String(m).trim();
      return text.toLowerCase().startsWith('thiếu khóa:') ? text : `thiếu khóa: ${text}`;
    }),
    ...missingFromSteps,
  ])];

  const candidateCourseIdStrings = validSteps.map((s) => s.courseId.toString());

  // 2. Query all existing proposals for this parentGoal (or general beginner proposals if general)
  let proposalsQuery = {};
  if (isGeneralGoal) {
    proposalsQuery = {
      $or: [
        { parentGoal: '' },
        { parentGoal: null },
        { parentGoal: 'it-fundamentals' },
        { roleSlug: 'it-fundamentals' },
        { goalKey: 'it-fundamentals' },
        { title: /IT Nền tảng|nền tảng/i },
      ],
    };
  } else {
    proposalsQuery = {
      $or: [
        { parentGoal: cleanParentGoal },
        { roleSlug: cleanParentGoal },
        { goalKey: cleanParentGoal },
      ],
    };
  }
  const existingProposals = await AIRoadmapProposal.find(proposalsQuery);

  // 2a. Check pending proposals for Jaccard >= 60% match
  const pendingProps = existingProposals.filter((p) => p.status === 'pending');
  for (const pending of pendingProps) {
    const existingStepIds = (pending.steps || pending.items || [])
      .map((s) => s.courseId?.toString())
      .filter(Boolean);

    const jaccard = calculateJaccardSimilarity(candidateCourseIdStrings, existingStepIds);

    // If similarity >= 0.60 (or both have no courses yet, but same parentGoal), MERGE!
    if (jaccard >= 0.6 || (candidateCourseIdStrings.length === 0 && existingStepIds.length === 0)) {
      pending.requestCount = (pending.requestCount || 1) + 1;
      pending.demandCount = pending.requestCount;

      if (studentId) {
        const studentStr = studentId.toString();
        const hasStudent = (pending.requestedBy || []).some((id) => id.toString() === studentStr);
        if (!hasStudent) {
          pending.requestedBy.push(studentId);
          pending.studentIds.push(studentId);
          pending.distinctStudentCount = pending.requestedBy.length;
        }
      }

      if (userMessage) {
        if (!Array.isArray(pending.originalQueries)) pending.originalQueries = [];
        if (!pending.originalQueries.includes(userMessage)) {
          pending.originalQueries.push(userMessage);
        }
      }

      // If pending has fewer steps than new validSteps, update steps
      if ((!pending.steps || pending.steps.length === 0) && validSteps.length > 0) {
        pending.steps = validSteps;
        pending.items = validSteps;
      }

      // Merge missing courses
      formattedMissing.forEach((mc) => {
        if (!pending.missingCourses.includes(mc)) {
          pending.missingCourses.push(mc);
        }
      });

      await pending.save();

      // Add alias in background to CareerGoal
      if (userMessage) {
        CareerGoal.addAlias(cleanParentGoal, userMessage);
      }

      return {
        proposalId: pending._id.toString(),
        isNew: false,
        merged: true,
        requestCount: pending.requestCount,
        proposal: pending,
      };
    }
  }

  // 2b. Check rejected proposals for Jaccard >= 60% match
  const rejectedProps = existingProposals.filter((p) => p.status === 'rejected');
  for (const rejected of rejectedProps) {
    const rejectedStepIds = (rejected.steps || rejected.items || [])
      .map((s) => s.courseId?.toString())
      .filter(Boolean);

    const jaccard = calculateJaccardSimilarity(candidateCourseIdStrings, rejectedStepIds);
    if (jaccard >= 0.6) {
      // Do NOT create duplicate proposal for rejected roadmap with same course set
      return {
        proposalId: rejected._id.toString(),
        isNew: false,
        isRejected: true,
        proposal: rejected,
      };
    }
  }

  // 3. CREATE NEW PROPOSAL SYNCHRONOUSLY
  const studentObjId = studentId && mongoose.Types.ObjectId.isValid(studentId) ? studentId : null;
  const baseRoadmapObjId = baseRoadmapId && mongoose.Types.ObjectId.isValid(baseRoadmapId) ? baseRoadmapId : null;

  const newProposal = await AIRoadmapProposal.create({
    roleSlug: effectiveGoalKey,
    parentGoal: cleanParentGoal || 'it-fundamentals',
    specialization: specialization ? specialization.trim() : (isGeneralGoal ? 'IT Nền tảng' : ''),
    goalKey: effectiveGoalKey,
    title: neutralTitle,
    description: neutralDescription,
    reasoning: description || neutralDescription,
    targetRole: goalDisplayName,
    status: 'pending',
    requestCount: 1,
    demandCount: 1,
    distinctStudentCount: studentObjId ? 1 : 1,
    requestedBy: studentObjId ? [studentObjId] : [],
    studentIds: studentObjId ? [studentObjId] : [],
    originalQueries: userMessage ? [userMessage] : [],
    missingCourses: formattedMissing,
    minRequiredCourses: Math.max(2, minRequiredCourses || 3),
    steps: validSteps,
    items: validSteps,
    generatedBy: 'AI',
    autoCreatedByGuard: !!autoCreatedByGuard,
    baseRoadmapId: baseRoadmapObjId,
  });

  // Notify Admin of new proposal
  try {
    await Notification.create({
      targetRole: 'admin',
      type: 'AI_ROADMAP_PROPOSAL',
      title: `Đề xuất lộ trình AI mới: ${newProposal.title}`,
      message: `AI Advisor vừa đề xuất lộ trình mới cho mục tiêu "${goalDisplayName}" (${cleanParentGoal}) gồm ${validSteps.length} khóa học, đang chờ Admin duyệt.`,
      link: '/admin/roadmaps?tab=ai-proposals',
      metadata: { proposalId: newProposal._id, parentGoal: cleanParentGoal },
    });
  } catch (notifErr) {
    console.warn('[CareerGoalService] Admin notification error:', notifErr.message);
  }

  // Add alias in background to CareerGoal
  if (userMessage) {
    CareerGoal.addAlias(cleanParentGoal, userMessage);
  }

  return {
    proposalId: newProposal._id.toString(),
    isNew: true,
    merged: false,
    requestCount: 1,
    proposal: newProposal,
  };
}

export default {
  DEFAULT_CAREER_GOALS,
  initDefaultCareerGoals,
  getActiveCareerGoals,
  calculateJaccardSimilarity,
  findSimilarRoadmapsService,
  createOrMergeRoadmapProposal,
};
