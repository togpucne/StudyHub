import mongoose from 'mongoose';
import AICareerIntent from '../../models/aiAdvisor/aiCareerIntent.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import AICourseProposal from '../../models/aiAdvisor/aiCourseProposal.model.js';
import Notification from '../../models/notification/index.model.js';
import Roadmap from '../../models/roadmap/roadmap.model.js';

export const slugify = (text) => {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

/**
 * Semantic Topic Clustering & Canonicalization Engine
 * Identifies equivalent learning intents across phrasing variations
 * (e.g., "khóa học giao diện" & "frontend developer" belong to the same cluster)
 */
export const resolveCanonicalCluster = (text) => {
  if (!text) {
    return {
      canonicalTopic: 'general-topic',
      slug: 'general-topic',
      canonicalTitle: 'Kiến thức Lập trình Tổng quát',
      category: 'Công nghệ thông tin',
    };
  }

  const raw = String(text).toLowerCase();
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd');

  // 0. Tân sinh viên & Người mới bắt đầu học lập trình (Orientation & Foundations)
  if (
    /(tan sinh vien|sinh vien moi|nguoi moi|chua biet gi|mat goc|hoc tu dau|moi bat dau|toi can hoc|toi muon hoc|hoc gi|nen hoc gi|chua biet hoc gi|tu van hoc|dinh huong|can hoc gi|bat dau tu dau|hoc lap trinh|hoc code|muon hoc|can hoc|khoa hoc|nen hoc mang nao|chon mang nao|chua biet chon)/i.test(clean) &&
    !/(frontend|backend|fullstack|data|ai|tester|devops|ba\b|business analyst|python|java|javascript|golang|php|react|c\+\+|c#|flutter|mobile)/i.test(clean)
  ) {
    return {
      canonicalTopic: 'beginner-programming',
      slug: 'beginner-programming',
      canonicalTitle: 'Định hướng & Nhập môn cho Người mới bắt đầu',
      category: 'Định hướng & Nhập môn',
      isPersonaQuery: true,
    };
  }

  // 1. Frontend / Giao diện / UI / Web Client
  if (
    /(giao dien|ui\/ux|ui web|ux ui|ui design|thiet ke web|frontend|front-end|front end|client web|html css|reactjs|vuejs|angular)/i.test(clean) &&
    !/(backend|fullstack|server|api|he thong)/i.test(clean)
  ) {
    return {
      canonicalTopic: 'frontend-web',
      slug: 'frontend-web-development',
      canonicalTitle: 'Lập trình Frontend & Giao diện Web',
      category: 'Lập trình Web',
    };
  }

  // 2. Backend / Server / API
  if (
    /(backend|back-end|back end|server|api|he thong|microservices|viet api|node\.?js|express|nestjs|spring boot|laravel|django|asp\.net|\.net)/i.test(clean) &&
    !/(frontend|fullstack)/i.test(clean)
  ) {
    return {
      canonicalTopic: 'backend-web',
      slug: 'backend-web-development',
      canonicalTitle: 'Lập trình Backend & Xây dựng Hệ thống API',
      category: 'Lập trình Web',
    };
  }

  // 3. Fullstack Web
  if (/(fullstack|full-stack|full stack|toan dien web|ca frontend va backend)/i.test(clean)) {
    return {
      canonicalTopic: 'fullstack-web',
      slug: 'fullstack-web-development',
      canonicalTitle: 'Lập trình Fullstack Web Toàn diện',
      category: 'Lập trình Web',
    };
  }

  // 4. Mobile App (Flutter, React Native, Android, iOS)
  if (/(mobile|app di dong|lap trinh di dong|viet app|ung dung di dong|flutter|react native|android|ios|swift|kotlin)/i.test(clean)) {
    return {
      canonicalTopic: 'mobile-app',
      slug: 'mobile-app-development',
      canonicalTitle: 'Lập trình Ứng dụng Di động (Mobile App)',
      category: 'Lập trình Di động',
    };
  }

  // 5. AI Agent & Generative AI
  if (/(ai agent|agentic ai|llm agent|tro ly ai|rag agent|langchain|llamaindex)/i.test(clean)) {
    return {
      canonicalTopic: 'ai-agent',
      slug: 'ai-agent-development',
      canonicalTitle: 'Phát triển AI Agent & Hệ thống Tự hành',
      category: 'Trí tuệ nhân tạo',
    };
  }

  // 6. AI & Machine Learning / Deep Learning
  if (/(machine learning|deep learning|hoc may|hoc sau|tri tue nhan tao|\bai\b|k[iy]\s*su\s*ai|ai engineer|pytorch|tensorflow)/i.test(clean)) {
    return {
      canonicalTopic: 'artificial-intelligence',
      slug: 'ai-machine-learning',
      canonicalTitle: 'Kỹ sư Trí tuệ Nhân tạo & Machine Learning (AI Engineer)',
      category: 'Trí tuệ nhân tạo',
    };
  }

  // 7. Data Science & Data Analytics & Data Engineering
  if (/(data science|data analyst|data engineer|k[iy]\s*su\s*du\s*lieu|khoa hoc du lieu|phan tich du lieu|power bi|big data|data warehouse)/i.test(clean)) {
    const isEngineer = /data engineer|k[iy]\s*su\s*du\s*lieu/i.test(clean);
    return {
      canonicalTopic: isEngineer ? 'data-engineer' : 'data-science',
      slug: isEngineer ? 'data-engineer' : 'data-science-analytics',
      canonicalTitle: isEngineer ? 'Kỹ sư Dữ liệu (Data Engineer)' : 'Khoa học Dữ liệu & Phân tích Dữ liệu',
      category: 'Khoa học dữ liệu',
    };
  }

  // 8. DevOps & Cloud Computing
  if (/(devops|cloud computing|dien toan dam may|docker|kubernetes|k8s|ci\/cd|ci cd|aws|azure|gcp|terraform)/i.test(clean)) {
    return {
      canonicalTopic: 'devops-cloud',
      slug: 'devops-cloud-computing',
      canonicalTitle: 'DevOps & Điện toán Đám mây (Cloud)',
      category: 'DevOps & Cloud',
    };
  }

  // 9. Software Testing & QA/QC
  if (/(kiem thu|t[ea]{1,2}ster|tester|teaster|qa|qc|software testing|kiem thu phan mem|automation test|selenium|cypress)/i.test(clean)) {
    return {
      canonicalTopic: 'software-testing',
      slug: 'software-testing-qa',
      canonicalTitle: 'Kiểm thử Phần mềm (QA/QC & Automation Test)',
      category: 'Kiểm thử phần mềm',
    };
  }

  // 10. Cyber Security / An toàn thông tin
  if (/(an toan thong tin|bao mat|an ninh mang|cyber security|security|pentest|hacker mu trang)/i.test(clean)) {
    return {
      canonicalTopic: 'cyber-security',
      slug: 'cyber-security-defense',
      canonicalTitle: 'An toàn Thông tin & An ninh Mạng',
      category: 'An ninh mạng',
    };
  }

  // 11. Database / SQL / CSDL
  if (/(co so du lieu|csdl|database|sql|mongodb|postgresql|mysql|quan tri du lieu)/i.test(clean)) {
    return {
      canonicalTopic: 'database-sql',
      slug: 'database-sql-management',
      canonicalTitle: 'Cơ sở Dữ liệu & Hệ thống SQL/NoSQL',
      category: 'Cơ sở dữ liệu',
    };
  }

  // 12. Business Analyst (BA) & Phân tích Nghiệp vụ Phần mềm
  if (/(bus[ie]{2}n?ess|business|busniess|bussiness)\s*analyst|\bba\b|phan tich nghiep vu|it ba|product owner|\bpo\b|project manager|\bpm\b|scrum master|phan tich he thong|system analyst/i.test(clean)) {
    return {
      canonicalTopic: 'business-analyst',
      slug: 'business-analyst',
      canonicalTitle: 'Phân tích Nghiệp vụ Phần mềm (Business Analyst - BA)',
      category: 'Phân tích nghiệp vụ',
    };
  }

  const fallbackSlug = slugify(clean) || 'general-topic';
  return {
    canonicalTopic: fallbackSlug,
    slug: fallbackSlug,
    canonicalTitle: text,
    category: 'Chuyên môn',
  };
};

/**
 * Advanced Semantic Intent Normalizer for StudyHub
 */
export const normalizeIntent = (text) => {
  if (!text) return 'general-topic';
  const cluster = resolveCanonicalCluster(text);
  return cluster.slug || slugify(text) || 'general-topic';
};

export const safeObjectId = (id) => {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  if (typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && id.length === 24) {
    return new mongoose.Types.ObjectId(id);
  }
  return null;
};

const DEFAULT_THRESHOLD = Number(process.env.AI_DEMAND_THRESHOLD || 3);

/**
 * Record student career / learning path intent and evaluate demand threshold
 */
export async function recordCareerIntentService({
  studentId,
  rawText,
  normalizedRole,
  matchedRoadmapId = null,
  io = null,
}) {
  const cluster = resolveCanonicalCluster(normalizedRole || rawText);
  const roleSlug = cluster.slug;
  const studentObjId = safeObjectId(studentId);
  const roadmapObjId = safeObjectId(matchedRoadmapId);
  const cleanRawText = (rawText || '').trim();

  // 1. Save intent log if valid student
  let intent = null;
  if (studentObjId) {
    intent = await AICareerIntent.create({
      studentId: studentObjId,
      rawText: cleanRawText,
      normalizedRole: roleSlug,
      matchedRoadmapId: roadmapObjId,
      createdAt: new Date(),
    });
  }

  // 2. Count distinct students in the last 30 days
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const distinctStudents = await AICareerIntent.distinct('studentId', {
    normalizedRole: roleSlug,
    createdAt: { $gte: thirtyDaysAgo },
  });

  const distinctCount = distinctStudents.length || 1;
  const totalIntentCount = await AICareerIntent.countDocuments({
    normalizedRole: roleSlug,
  });

  // 3. Update roadmap proposal with semantic cluster grouping
  let existingProposal = await AIRoadmapProposal.findOne({
    $or: [
      { canonicalTopic: cluster.canonicalTopic },
      { roleSlug: roleSlug },
      { aliases: { $regex: new RegExp(`^${cleanRawText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
    ],
  });

  if (existingProposal) {
    existingProposal.demandCount = totalIntentCount;
    existingProposal.distinctStudentCount = distinctCount;
    if (studentObjId && !existingProposal.studentIds.map((id) => id.toString()).includes(studentObjId.toString())) {
      existingProposal.studentIds.push(studentObjId);
    }
    if (!existingProposal.canonicalTopic) {
      existingProposal.canonicalTopic = cluster.canonicalTopic;
    }
    if (cleanRawText) {
      if (!Array.isArray(existingProposal.aliases)) {
        existingProposal.aliases = [];
      }
      const existingAliasesLower = existingProposal.aliases.map((a) => a.toLowerCase());
      if (!existingAliasesLower.includes(cleanRawText.toLowerCase())) {
        existingProposal.aliases.push(cleanRawText);
      }
    }
    await existingProposal.save();
  }

  // 4. Check if official roadmap exists in DB
  let officialRoadmap = null;
  if (matchedRoadmapId) {
    officialRoadmap = await Roadmap.findById(matchedRoadmapId);
  } else {
    officialRoadmap = await Roadmap.findOne({
      $or: [
        { slug: roleSlug },
        { targetRole: new RegExp(normalizedRole || cluster.canonicalTitle, 'i') },
        { title: new RegExp(normalizedRole || cluster.canonicalTitle, 'i') },
      ],
      status: 'published',
    });
  }

  // 5. If distinct students >= threshold and no official roadmap, send Admin Notification
  if (distinctCount >= DEFAULT_THRESHOLD && !officialRoadmap) {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentNotif = await Notification.findOne({
      type: 'AI_ROADMAP_PROPOSAL',
      'metadata.roleSlug': roleSlug,
      createdAt: { $gte: oneDayAgo },
    });

    if (!recentNotif) {
      const notifTitle = `🔥 Nhu cầu cao: Lộ trình ${cluster.canonicalTitle}`;
      const notifMsg = `Đã có ${distinctCount} sinh viên quan tâm đến định hướng "${cluster.canonicalTitle}" trong 30 ngày qua nhưng hệ thống chưa có lộ trình chính thức. Nhấn để xem đề xuất AI!`;

      const newNotif = await Notification.create({
        targetRole: 'admin',
        title: notifTitle,
        message: notifMsg,
        type: 'AI_ROADMAP_PROPOSAL',
        link: '/admin/roadmaps?tab=ai-proposals',
        metadata: {
          roleSlug,
          canonicalTopic: cluster.canonicalTopic,
          distinctStudentCount: distinctCount,
          totalDemand: totalIntentCount,
        },
      });

      if (io) {
        io.to('admin').emit('notification:admin', newNotif);
        io.emit('notification:broadcast', { role: 'admin', notification: newNotif });
      }
    }
  }

  return {
    intent,
    distinctCount,
    totalIntentCount,
    cluster,
  };
}

/**
 * Record single missing course proposal demand & evaluate teacher threshold
 * Deduplicates and clusters similar requests semantically
 */
export async function updateMissingCourseDemandService({
  studentId = null,
  title,
  category = 'Lập trình Web',
  level = 'Beginner',
  targetAudience = 'Sinh viên và người mới bắt đầu',
  description = '',
  learningObjectives = [],
  suggestedModules = [],
  prerequisites = [],
  estimatedDuration = '10-20 giờ',
  outline = [],
  reason = '',
  sourceRoadmapProposalId = null,
  io = null,
}) {
  const cluster = resolveCanonicalCluster(title);
  const cleanTitle = (title || '').trim();

  // Find existing proposal by canonicalTopic, normalizedTitle, exact title, or aliases
  let courseProp = await AICourseProposal.findOne({
    $or: [
      { canonicalTopic: cluster.canonicalTopic },
      { normalizedTitle: cluster.slug },
      { aliases: { $regex: new RegExp(`^${cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
      { title: new RegExp(`^${cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    ],
  });

  const studentObjId = safeObjectId(studentId);
  const sourceRoadmapObjId = safeObjectId(sourceRoadmapProposalId);

  if (!courseProp) {
    courseProp = await AICourseProposal.create({
      title: cleanTitle || cluster.canonicalTitle,
      canonicalTopic: cluster.canonicalTopic,
      normalizedTitle: cluster.slug,
      aliases: cleanTitle ? [cleanTitle] : [cluster.canonicalTitle],
      category: category || cluster.category,
      level: level || 'Beginner',
      targetAudience: targetAudience || 'Sinh viên và người mới bắt đầu',
      description: description || `Khóa học ${cleanTitle || cluster.canonicalTitle} được học viên đề xuất do hệ thống chưa có.`,
      learningObjectives: Array.isArray(learningObjectives) ? learningObjectives : [],
      suggestedModules: Array.isArray(suggestedModules) ? suggestedModules : [],
      prerequisites: Array.isArray(prerequisites) ? prerequisites : [],
      estimatedDuration: estimatedDuration || '10-20 giờ',
      outline: Array.isArray(outline) && outline.length > 0 ? outline : (learningObjectives || []),
      reason: reason || 'Nhu cầu từ học viên đề xuất do chưa có khóa học trên hệ thống',
      status: 'PENDING',
      demandCount: 1,
      distinctStudentCount: studentObjId ? 1 : 1,
      studentIds: studentObjId ? [studentObjId] : [],
      sourceRoadmapProposalId: sourceRoadmapObjId,
    });
  } else {
    // Increment demand count
    courseProp.demandCount = (courseProp.demandCount || 1) + 1;

    // Track unique student
    if (studentObjId && !courseProp.studentIds.map((id) => id.toString()).includes(studentObjId.toString())) {
      courseProp.studentIds.push(studentObjId);
      courseProp.distinctStudentCount = courseProp.studentIds.length;
    }

    // Add query alias to track diverse student inputs
    if (cleanTitle) {
      if (!Array.isArray(courseProp.aliases)) {
        courseProp.aliases = [];
      }
      const existingAliasesLower = courseProp.aliases.map((a) => a.toLowerCase());
      if (!existingAliasesLower.includes(cleanTitle.toLowerCase())) {
        courseProp.aliases.push(cleanTitle);
      }
    }

    if (!courseProp.canonicalTopic) {
      courseProp.canonicalTopic = cluster.canonicalTopic;
    }

    if (description && !courseProp.description) courseProp.description = description;
    if (suggestedModules && suggestedModules.length > 0 && (!courseProp.suggestedModules || courseProp.suggestedModules.length === 0)) {
      courseProp.suggestedModules = suggestedModules;
    }
    if (learningObjectives && learningObjectives.length > 0 && (!courseProp.learningObjectives || courseProp.learningObjectives.length === 0)) {
      courseProp.learningObjectives = learningObjectives;
    }

    await courseProp.save();
  }

  // If distinctStudentCount or demandCount >= threshold, notify teachers
  const currentStudentsCount = courseProp.distinctStudentCount || courseProp.demandCount;
  if (currentStudentsCount >= DEFAULT_THRESHOLD && courseProp.status === 'PENDING') {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentNotif = await Notification.findOne({
      type: 'AI_COURSE_PROPOSAL',
      'metadata.courseProposalId': courseProp._id.toString(),
      createdAt: { $gte: oneDayAgo },
    });

    if (!recentNotif) {
      const notif = await Notification.create({
        targetRole: 'teacher',
        title: `💡 Nhu cầu cao: Khóa học "${courseProp.title}"`,
        message: `Đang có ${currentStudentsCount} sinh viên quan tâm đề xuất khóa học "${courseProp.title}" (${courseProp.category}). Giảng viên có thể nhận tạo khóa học ngay!`,
        type: 'AI_COURSE_PROPOSAL',
        link: '/teacher/courses?tab=ai-proposals',
        metadata: {
          courseProposalId: courseProp._id.toString(),
          title: courseProp.title,
          canonicalTopic: courseProp.canonicalTopic,
          demandCount: currentStudentsCount,
        },
      });

      if (io) {
        io.to('teacher').emit('notification:teacher', notif);
        io.emit('notification:broadcast', { role: 'teacher', notification: notif });
      }
    }
  }

  return courseProp;
}

/**
 * Deduplicate and consolidate pending roadmap proposals into unified canonical clusters
 */
export async function deduplicateRoadmapProposals() {
  try {
    const pendingProposals = await AIRoadmapProposal.find({ status: 'PENDING' });
    if (!pendingProposals || pendingProposals.length === 0) return;

    // Group all pending proposals by their resolved canonicalTopic
    const clusterMap = new Map();

    for (const p of pendingProposals) {
      const cluster = resolveCanonicalCluster(
        `${p.canonicalTopic || ''} ${p.targetRole || ''} ${p.title || ''} ${p.roleSlug || ''} ${(p.aliases || []).join(' ')}`
      );
      const key = cluster.canonicalTopic;

      if (!clusterMap.has(key)) {
        clusterMap.set(key, { cluster, proposals: [] });
      }
      clusterMap.get(key).proposals.push(p);
    }

    for (const [key, { cluster, proposals }] of clusterMap.entries()) {
      if (proposals.length > 1) {
        // Sort: prefer proposal with items > 0, then highest demandCount, then oldest
        proposals.sort((a, b) => {
          const aItems = (a.items || []).length;
          const bItems = (b.items || []).length;
          if (aItems !== bItems) return bItems - aItems;
          if ((b.demandCount || 1) !== (a.demandCount || 1)) return (b.demandCount || 1) - (a.demandCount || 1);
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        });

        const primary = proposals[0];
        const duplicates = proposals.slice(1);

        let totalDemand = primary.demandCount || 1;
        const studentIdSet = new Set((primary.studentIds || []).map((id) => id.toString()));
        const aliasSet = new Set((primary.aliases || []).map((a) => a.trim()));
        if (primary.targetRole) aliasSet.add(primary.targetRole);
        if (primary.title) aliasSet.add(primary.title);

        for (const dup of duplicates) {
          totalDemand += dup.demandCount || 1;
          (dup.studentIds || []).forEach((id) => studentIdSet.add(id.toString()));
          (dup.aliases || []).forEach((a) => aliasSet.add(a.trim()));
          if (dup.targetRole) aliasSet.add(dup.targetRole);
          if (dup.title) aliasSet.add(dup.title);

          // If primary has no items but duplicate had items, transfer items
          if ((!primary.items || primary.items.length === 0) && dup.items && dup.items.length > 0) {
            primary.items = dup.items;
          }

          // Delete duplicate
          await AIRoadmapProposal.findByIdAndDelete(dup._id);
        }

        // Standardize primary proposal with clean title and target role
        primary.demandCount = totalDemand;
        primary.studentIds = Array.from(studentIdSet).map((id) => new mongoose.Types.ObjectId(id));
        primary.distinctStudentCount = Math.max(1, primary.studentIds.length);
        primary.aliases = Array.from(aliasSet).filter(Boolean);
        primary.canonicalTopic = cluster.canonicalTopic;
        primary.roleSlug = cluster.slug;
        const cleanTitleName = cluster.canonicalTitle.replace(/^Lộ trình\s+/i, '');
        primary.title = `Lộ trình ${cleanTitleName}`;
        primary.targetRole = cleanTitleName.replace(/\s*\(.*\)/, '').trim();

        await primary.save();
      } else {
        // Even if solitary, clean up title if it contains student prompt words like "tôi muốn", "để làm"
        const p = proposals[0];
        if (p.title && /(tôi muốn|để làm|về teaster|cho tôi|em muốn|mình muốn)/i.test(p.title)) {
          p.canonicalTopic = cluster.canonicalTopic;
          p.roleSlug = cluster.slug;
          const cleanTitleName = cluster.canonicalTitle.replace(/^Lộ trình\s+/i, '');
          p.title = `Lộ trình ${cleanTitleName}`;
          p.targetRole = cleanTitleName.replace(/\s*\(.*\)/, '').trim();
          await p.save();
        }
      }
    }
  } catch (err) {
    console.warn('[AI Advisor] Deduplicate roadmap proposals error:', err.message);
  }
}

export default {
  recordCareerIntentService,
  updateMissingCourseDemandService,
  deduplicateRoadmapProposals,
  resolveCanonicalCluster,
  normalizeIntent,
  slugify,
};
