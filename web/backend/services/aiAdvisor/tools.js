import mongoose from 'mongoose';
import Roadmap from '../../models/roadmap/roadmap.model.js';
import { Course } from '../../models/course/index.model.js';
import User from '../../models/user/user.model.js';
import AIRoadmapProposal from '../../models/aiAdvisor/aiRoadmapProposal.model.js';
import FlashcardSet from '../../models/flashcard/flashcardSet.model.js';
import QuizAttempt from '../../models/quiz/quizAttempt.model.js';
import Quiz from '../../models/quiz/quiz.model.js';
import Notification from '../../models/notification/index.model.js';
import { slugify } from './demandService.js';
import { createOrMergeRoadmapProposal, findSimilarRoadmapsService } from './careerGoalService.js';
import { searchSimilarKnowledge } from '../rag/vectorSearchService.js';

// In-memory cache for static read data (TTL 5 minutes)
let cacheData = {
  courses: null,
  coursesTime: 0,
  roadmaps: null,
  roadmapsTime: 0,
};
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getCachedPublishedCourses() {
  const now = Date.now();
  if (cacheData.courses && now - cacheData.coursesTime < CACHE_TTL_MS) {
    return cacheData.courses;
  }
  const courses = await Course.find({ status: 'published' })
    .select('_id title subtitle category subCategory level price isFree rating studentsCount thumbnail')
    .lean();
  cacheData.courses = courses;
  cacheData.coursesTime = now;
  return courses;
}

export async function getCachedPublishedRoadmaps() {
  const now = Date.now();
  if (cacheData.roadmaps && now - cacheData.roadmapsTime < CACHE_TTL_MS) {
    return cacheData.roadmaps;
  }
  const roadmaps = await Roadmap.find({ status: 'published' })
    .select('_id title slug targetRole description steps')
    .lean();
  cacheData.roadmaps = roadmaps;
  cacheData.roadmapsTime = now;
  return roadmaps;
}

export const AI_TOOLS_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'final_answer',
      description:
        'BẮT BUỘC gọi công cụ này để xuất câu trả lời tư vấn cuối cùng cho học viên theo định dạng có cấu trúc chuẩn. Áp dụng cho mọi phản hồi: lời khuyên phương pháp học (advice), làm rõ/chẩn đoán (clarify), tra cứu khóa học (single_course), đề xuất lộ trình (roadmap_generated, roadmap_existing), chào hỏi (chitchat), ngoài phạm vi (out_of_scope).',
      parameters: {
        type: 'object',
        properties: {
          intent: {
            type: 'object',
            properties: {
              parentGoal: {
                type: 'string',
                description:
                  'Mã mục tiêu nghề nghiệp chuẩn (web-development, mobile-development, data-analytics, artificial-intelligence, game-development, devops-cloud, cyber-security, software-testing, business-analysis, ui-ux-design) hoặc chuỗi rỗng / null nếu là câu hỏi lời khuyên (advice), chào hỏi (chitchat) hoặc học viên chưa nêu rõ mục tiêu nghề nghiệp cụ thể',
              },
              specialization: {
                type: 'string',
                description: 'Yêu cầu chuyên môn hóa cụ thể (nếu có)',
              },
              studentLevel: {
                type: 'string',
                description: 'Trình độ hiện tại của học viên (Sơ cấp / Trung cấp / Nâng cao / Chưa rõ)',
              },
              hoursPerWeek: {
                type: 'number',
                description: 'Số giờ học mỗi tuần nếu học viên chia sẻ',
              },
              confidence: {
                type: 'number',
                description: 'Độ tin cậy từ 0.0 đến 1.0 về mục tiêu nghề nghiệp (đối với advice / chitchat để 0.3)',
              },
            },
            required: ['studentLevel'],
          },
          response_type: {
            type: 'string',
            enum: [
              'advice',
              'clarify',
              'single_course',
              'roadmap_existing',
              'roadmap_generated',
              'roadmap_adapted',
              'chitchat',
              'out_of_scope',
            ],
            description:
              'Loại phản hồi: "advice" (xin lời khuyên, phương pháp học, luyện gõ code, tâm lý, rèn luyện; 0 thẻ khóa học), "clarify" (chẩn đoán trình độ/hỏi làm rõ mục tiêu; 0 thẻ khóa học), "single_course" (hỏi 1 khóa cụ thể), "roadmap_existing" (lộ trình chính thức đã duyệt), "roadmap_generated" (lộ trình mới khi đã rõ mục tiêu), "chitchat" (chào hỏi), "out_of_scope" (ngoài phạm vi)',
          },
          proposalId: {
            type: 'string',
            description: 'Mã ObjectId của proposal nếu vừa gọi tool propose_roadmap thành công, hoặc null',
          },
          message: {
            type: 'string',
            description:
              'Nội dung lời văn tư vấn bằng Markdown gửi tới học viên (ngắn gọn khoảng 150-200 từ cho câu hỏi lời khuyên, chia đoạn rõ, dễ đọc). TUYỆT ĐỐI không bao gồm JSON trong chuỗi này.',
          },
          courses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                courseId: { type: 'string', description: 'ID khóa học 24 ký tự có thật trong hệ thống' },
                order: { type: 'number', description: 'Thứ tự bước (1, 2, 3...)' },
                reason: { type: 'string', description: 'Lý do học môn này' },
              },
              required: ['courseId', 'order'],
            },
            description: 'Mảng khóa học. Đối với response_type là "advice", "clarify", "chitchat", "out_of_scope", BẮT BUỘC để mảng rỗng [].',
          },
        },
        required: ['intent', 'response_type', 'message', 'courses'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_courses',
      description:
        'Tìm kiếm các khóa học đã xuất bản trong cơ sở dữ liệu StudyHub theo từ khóa, kỹ năng hoặc cấp độ. Trả về tối đa 8 khóa học phù hợp nhất.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Tên khóa học, công nghệ hoặc kỹ năng cần tìm (ví dụ: "React", "Node.js", "Python", "UI/UX", "SQL")',
          },
          skill: {
            type: 'string',
            description: 'Kỹ năng cụ thể (nếu có)',
          },
          level: {
            type: 'string',
            enum: ['Beginner', 'Intermediate', 'Advanced', 'All Levels'],
            description: 'Cấp độ khóa học',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_course_detail',
      description:
        'Xem thông tin chi tiết một khóa học theo ID: mô tả tóm tắt, mục tiêu, học phí, giảng viên và các chương học (không bao gồm toàn bộ bài giảng chi tiết).',
      parameters: {
        type: 'object',
        properties: {
          courseId: {
            type: 'string',
            description: 'ID của khóa học (chuỗi hex 24 ký tự)',
          },
        },
        required: ['courseId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_student_profile',
      description:
        'Lấy thông tin tiến độ học tập thực tế của học viên đang trò chuyện (các khóa đã đăng ký, tiến độ %, điểm thi/quiz gần đây). Tuyệt đối bảo mật, hệ thống tự lấy studentId từ phiên đăng nhập, không cần truyền tham số.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_similar_roadmaps',
      description:
        'Tìm kiếm các lộ trình đã được duyệt và các đề xuất lộ trình pending/rejected cùng mục tiêu cha (parentGoal). BẮT BUỘC gọi công cụ này trước khi quyết định đề xuất hoặc chọn lộ trình.',
      parameters: {
        type: 'object',
        properties: {
          parentGoal: {
            type: 'string',
            description:
              'Mã mục tiêu nghề nghiệp chuẩn (chọn từ: web-development, data-analytics, artificial-intelligence, mobile-development, game-development, devops-cloud, cyber-security, software-testing, business-analysis, ui-ux-design...)',
          },
        },
        required: ['parentGoal'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_approved_roadmap',
      description:
        'Tìm kiếm lộ trình học tập chính thức đã được Ban Quản Trị StudyHub phê duyệt theo vị trí nghề nghiệp hoặc mục tiêu học tập (ví dụ: Frontend, Backend, Data Analyst...).',
      parameters: {
        type: 'object',
        properties: {
          goal: {
            type: 'string',
            description: 'Mục tiêu học tập hoặc vị trí nghề nghiệp (ví dụ: "Frontend", "Backend", "Data Analyst", "Python")',
          },
        },
        required: ['goal'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_roadmap',
      description:
        'Lưu đề xuất lộ trình học tập mới gửi tới Ban Quản Trị (Admin) phê duyệt khi hệ thống chưa có lộ trình chính thức cho parentGoal. Dữ liệu phải đầy đủ và trung lập để Admin chỉ cần bấm Duyệt.',
      parameters: {
        type: 'object',
        properties: {
          parentGoal: {
            type: 'string',
            description:
              'Mã mục tiêu nghề nghiệp chuẩn (chọn từ: it-fundamentals, web-development, data-analytics, artificial-intelligence, mobile-development, game-development, devops-cloud, cyber-security, software-testing, business-analysis, ui-ux-design...) hoặc để rỗng "" cho lộ trình tổng quát người mới.',
          },
          specialization: {
            type: 'string',
            description: 'Chuyên môn hóa hoặc yêu cầu cụ thể của học viên (ví dụ: "thương mại điện tử bán hàng", "shop online", "fintech", "android app"...)',
          },
          title: {
            type: 'string',
            description: 'Tiêu đề lộ trình học tập đề xuất trung lập (ví dụ: "Lộ trình Phát triển Web Toàn diện")',
          },
          steps: {
            type: 'array',
            description: 'Danh sách các bước trong lộ trình theo thứ tự học từ cơ bản đến nâng cao (có thể gồm khóa học đã có trên StudyHub hoặc học phần mới chưa có trên StudyHub)',
            items: {
              type: 'object',
              properties: {
                courseId: { type: 'string', description: 'ID khóa học có thật trong hệ thống (nếu đã có)' },
                isMissing: { type: 'boolean', description: 'true nếu khóa học này chưa có trên StudyHub và do AI tự thiết kế đề xuất thêm' },
                missingCourseTitle: { type: 'string', description: 'Tên khóa học mới do AI đề xuất (bắt buộc nếu isMissing = true)' },
                missingCourseDescription: { type: 'string', description: 'Mô tả ngắn nội dung cần đào tạo cho khóa học mới' },
                order: { type: 'number', description: 'Thứ tự bước (1, 2, 3...)' },
                reason: { type: 'string', description: 'Lý do học bước này trong lộ trình' },
                level: { type: 'string', description: 'Cấp độ khóa học (Sơ cấp, Trung cấp, Nâng cao)' },
              },
              required: ['order'],
            },
          },
          missingCourses: {
            type: 'array',
            items: { type: 'string' },
            description: 'Các khóa học còn thiếu trong hệ thống mà học viên cần học để đạt mục tiêu (ghi rõ "thiếu khóa: ...")',
          },
          reasoning: {
            type: 'string',
            description: 'Mô tả tổng quan trung lập về lộ trình và giá trị trang bị cho học viên (không viết kiểu cá nhân hóa như "Học viên đã đi làm 3 năm...")',
          },
        },
        required: ['steps'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_instructor_info',
      description:
        'Tra cứu thông tin giảng viên/chuyên gia trên StudyHub theo tên hoặc chuyên môn phụ trách. CHỈ gọi khi học viên chủ động hỏi về giảng viên.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Tên giảng viên hoặc chuyên môn cần tìm',
          },
        },
        required: ['keyword'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_certificate_info',
      description:
        'Tra cứu quy định và điều kiện nhận chứng chỉ số chính thức trên StudyHub (hoàn thành 100% bài giảng và đạt điều kiện điểm bài thi).',
      parameters: {
        type: 'object',
        properties: {
          courseId: {
            type: 'string',
            description: 'ID khóa học nếu cần kiểm tra chứng chỉ của một khóa cụ thể',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_flashcards',
      description:
        'Tra cứu các bộ thẻ Flashcard ghi nhớ kiến thức trên StudyHub theo từ khóa chuyên môn.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Từ khóa tìm bộ thẻ Flashcard',
          },
        },
        required: ['keyword'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_knowledge_base',
      description:
        'Tra cứu cơ sở tri thức học thuật chuyên sâu (Vector Knowledge Base RAG) qua mô hình Semantic Embedding. Dùng để trả lời các câu hỏi về lý thuyết, giải thuật, cấu trúc dữ liệu, giải thích khái niệm, so sánh công nghệ hoặc code snippet (ví dụ: QuickSort, React Hooks, SQL Join, ACID, B-Tree, v.v.).',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Câu hỏi hoặc từ khóa kiến thức cần tra cứu ngữ nghĩa trong kho dữ liệu',
          },
          category: {
            type: 'string',
            description: 'Danh mục kiến thức nếu có (ví dụ: "DSA", "Web", "Database", "Security", "DevOps")',
          },
          topK: {
            type: 'number',
            description: 'Số đoạn tri thức phù hợp nhất cần lấy (mặc định: 3, tối đa: 5)',
          },
        },
        required: ['query'],
      },
    },
  },
];

export const KNOWN_TOOL_NAMES = AI_TOOLS_DEFINITIONS.map((t) => t.function.name);

/**
 * Execute tool with user context & safety
 */
export async function executeAITool(toolName, args = {}, context = {}) {
  const { studentId, io } = context;

  switch (toolName) {
    // ── 0. FINAL STRUCTURED ANSWER ──────────────────────────────
    case 'final_answer': {
      return {
        success: true,
        ...args,
      };
    }

    // ── 1. SEARCH COURSES (Limit 8, cached) ─────────────────────
    case 'search_courses': {
      const keyword = (args.keyword || args.query || '').trim().toLowerCase();
      const skill = (args.skill || '').trim().toLowerCase();
      const level = (args.level || '').trim().toLowerCase();

      const LEVEL_GROUPS = {
        beginner: ['beginner', 'sơ cấp', 'cơ bản', 'nhập môn', 'tất cả cấp độ'],
        intermediate: ['intermediate', 'trung cấp', 'trung bình', 'tất cả cấp độ'],
        advanced: ['advanced', 'nâng cao', 'chuyên sâu', 'tất cả cấp độ'],
      };
      const normalizeLevelGroup = (lv) => {
        if (!lv || lv === 'all levels') return null;
        for (const [group, aliases] of Object.entries(LEVEL_GROUPS)) {
          if (aliases.some((a) => lv.includes(a))) return group;
        }
        return lv;
      };
      const targetLevelGroup = normalizeLevelGroup(level);

      const allCourses = await getCachedPublishedCourses();

      let matched = allCourses.filter((c) => {
        const title = (c.title || '').toLowerCase();
        const subtitle = (c.subtitle || '').toLowerCase();
        const cat = (c.category || '').toLowerCase();
        const subCat = (c.subCategory || '').toLowerCase();

        let ok = true;
        if (keyword) {
          ok =
            title.includes(keyword) ||
            subtitle.includes(keyword) ||
            cat.includes(keyword) ||
            subCat.includes(keyword);
        }
        if (ok && skill) {
          ok =
            title.includes(skill) ||
            subtitle.includes(skill) ||
            cat.includes(skill) ||
            subCat.includes(skill);
        }
        if (ok && targetLevelGroup) {
          const cLv = (c.level || '').toLowerCase();
          const cGroup = normalizeLevelGroup(cLv);
          ok = cGroup === targetLevelGroup || cLv === 'tất cả cấp độ';
        }
        return ok;
      });

      // Fallback: if no exact match, score by keyword/skill tokens
      if (matched.length === 0 && (keyword || skill)) {
        const words = `${keyword} ${skill}`
          .split(/[\s,]+/)
          .filter((w) => w.length >= 2);
        matched = allCourses
          .map((c) => {
            const text = `${c.title} ${c.subtitle || ''} ${c.category || ''} ${c.subCategory || ''}`.toLowerCase();
            const hits = words.filter((w) => text.includes(w)).length;
            return { course: c, hits };
          })
          .filter((item) => item.hits > 0)
          .sort((a, b) => b.hits - a.hits || (b.course.studentsCount || 0) - (a.course.studentsCount || 0))
          .map((item) => item.course);
      }

      // Max 8 results
      const results = matched.slice(0, 8).map((c) => {
        const isCorruptedCat = (c.category || '').includes('Kiểm thử phần mềm, Lập trình hướng đối tượng');
        const cleanCat = isCorruptedCat ? '' : c.category;
        return {
          course_id: c._id.toString(),
          id: c._id.toString(),
          title: c.title,
          subtitle: c.subtitle || '',
          category: cleanCat || 'Chuyên môn',
          level: c.level || 'Beginner',
          price: c.price || 0,
          is_free: !!c.isFree,
          rating: c.rating || 5,
          studentsCount: c.studentsCount || 0,
          thumbnail: c.thumbnail || '',
        };
      });

      return {
        found: results.length > 0,
        total: results.length,
        courses: results,
      };
    }

    // ── 2. GET COURSE DETAIL (Lean, chapter titles only) ────────
    case 'get_course_detail': {
      const { courseId } = args;
      if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
        return { error: 'courseId không hợp lệ' };
      }

      const course = await Course.findOne({ _id: courseId, status: 'published' })
        .select('_id title subtitle description category level price isFree instructorName sections')
        .lean();

      if (!course) {
        return { error: 'Không tìm thấy khóa học này trên hệ thống hoặc khóa học chưa được công khai.' };
      }

      const chapters = (course.sections || []).map((sec, idx) => ({
        order: sec.order || idx + 1,
        title: sec.title,
        lessonCount: sec.lectures?.length || 0,
      }));

      const shortDesc = (course.description || '').slice(0, 300);

      return {
        id: course._id.toString(),
        title: course.title,
        subtitle: course.subtitle || '',
        description: shortDesc,
        category: course.category,
        level: course.level,
        price: course.price,
        is_free: !!course.isFree,
        instructor: course.instructorName || 'StudyHub Academy',
        chapters_count: chapters.length,
        chapters,
      };
    }

    // ── 3. GET STUDENT PROFILE (Secure, authentic student data) ─
    case 'get_student_profile': {
      if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
        return {
          authenticated: false,
          message: 'Học viên chưa đăng nhập hoặc phiên làm việc đã hết hạn.',
          enrolled_courses: [],
          recent_quizzes: [],
        };
      }

      // Query enrolled courses from Course.enrolledStudents
      const enrolledCourses = await Course.find({
        'enrolledStudents.userId': studentId,
      })
        .select('_id title category level enrolledStudents')
        .lean();

      const myCourses = enrolledCourses.map((c) => {
        const enrollment = (c.enrolledStudents || []).find(
          (e) => e.userId?.toString() === studentId.toString()
        );
        return {
          course_id: c._id.toString(),
          title: c.title,
          category: c.category || 'Chuyên môn',
          level: c.level || 'Beginner',
          progress: enrollment?.progress || 0,
          grade: enrollment?.grade ?? null,
          letter_grade: enrollment?.letterGrade ?? null,
          completed_quizzes_count: enrollment?.completedQuizzes?.length || 0,
          completed_lectures_count: enrollment?.completedLectures?.length || 0,
        };
      });

      // Query recent quiz attempts
      let recentQuizzes = [];
      try {
        const attempts = await QuizAttempt.find({
          student_id: studentId,
          status: 'submitted',
        })
          .select('score total_questions correct_count duration_taken submitted_at quiz_id')
          .populate('quiz_id', 'title')
          .sort({ submitted_at: -1 })
          .limit(5)
          .lean();

        recentQuizzes = attempts.map((a) => ({
          quiz_title: a.quiz_id?.title || 'Bài kiểm tra kiến thức',
          score: a.score,
          correct_count: `${a.correct_count}/${a.total_questions}`,
          submitted_at: a.submitted_at,
        }));
      } catch (err) {
        console.warn('[AI Advisor] QuizAttempt lookup error:', err.message);
      }

      return {
        authenticated: true,
        total_enrolled: myCourses.length,
        enrolled_courses: myCourses,
        recent_quizzes: recentQuizzes,
      };
    }

    // ── 4. GET APPROVED ROADMAP ─────────────────────────────────
    case 'get_approved_roadmap': {
      const goal = (args.goal || '').trim().toLowerCase();
      const allRoadmaps = await getCachedPublishedRoadmaps();

      let matched = allRoadmaps.filter((r) => {
        const text = `${r.title} ${r.targetRole || ''} ${r.slug || ''} ${r.description || ''}`.toLowerCase();
        return goal ? text.includes(goal) : true;
      });

      // Also check approved proposals in AIRoadmapProposal
      if (matched.length === 0 && goal) {
        const approvedProps = await AIRoadmapProposal.find({
          status: { $in: ['approved', 'APPROVED'] },
        })
          .select('_id title goalKey targetRole description steps items')
          .lean();

        matched = approvedProps.filter((p) => {
          const text = `${p.title} ${p.targetRole || ''} ${p.goalKey || ''}`.toLowerCase();
          return text.includes(goal);
        });
      }

      const results = matched.slice(0, 3).map((r) => {
        const steps = r.steps || r.items || [];
        return {
          roadmap_id: r._id.toString(),
          title: r.title,
          target_role: r.targetRole || r.title,
          slug: r.slug || r.goalKey || '',
          description: r.description || '',
          step_count: steps.length,
          steps: steps.map((s) => ({
            order: s.order || 1,
            course_id: s.courseId?.toString() || '',
            course_title: s.courseTitle || '',
            reason: s.reason || '',
          })),
        };
      });

      return {
        found: results.length > 0,
        goal,
        roadmaps: results,
      };
    }

    // ── 4b. FIND SIMILAR ROADMAPS (Approved, Pending, Rejected) ───
    case 'find_similar_roadmaps': {
      const parentGoal = args.parentGoal || '';
      const result = await findSimilarRoadmapsService(parentGoal);
      return {
        found: result.approvedRoadmaps.length > 0 || result.pendingProposals.length > 0,
        parentGoal,
        approved_roadmaps: result.approvedRoadmaps,
        pending_proposals: result.pendingProposals,
        rejected_proposals: result.rejectedProposals,
      };
    }

    // ── 5. PROPOSE ROADMAP (Synchronous DB save + Jaccard deduplication + Admin notify) ───
    case 'propose_roadmap': {
      const parentGoal = (args.parentGoal || args.goal || '').trim();
      const specialization = (args.specialization || '').trim();
      const title = (args.title || '').trim();
      const reasoning = (args.reasoning || '').trim();
      const rawSteps = Array.isArray(args.steps) ? args.steps : [];
      const missingCourses = Array.isArray(args.missingCourses) ? args.missingCourses : [];
      const steps =
        rawSteps.length > 0
          ? rawSteps
          : missingCourses.map((mc, idx) => ({
              order: idx + 1,
              isMissing: true,
              missingCourseTitle: String(mc).replace(/^thiếu khóa:\s*/i, '').trim(),
              reason: `Học phần đề xuất mới cho lộ trình ${title || parentGoal}`,
              level: idx === 0 ? 'Sơ cấp' : 'Trung cấp',
            }));

      if (steps.length === 0) {
        return {
          success: false,
          error: 'Thiếu thông tin bắt buộc: cần cung cấp danh sách steps hoặc missingCourses cho lộ trình.',
        };
      }

      // Guard: Do not create proposal from advice, psychological or diagnostic questions (unless explicitly asking for a roadmap)
      const userMsgLower = (context.userMessage || '').toLowerCase();
      const isRoadmapRequest = /(lộ trình|roadmap|road map|học từ con số 0|từ số 0|bắt đầu từ 0|người mới)/i.test(userMsgLower);
      const isAdviceQuery =
        !isRoadmapRequest &&
        /(yếu code|sợ lập trình|học không vào|sao cho nhớ|mỗi ngày \d+ tiếng|nản khi học|phương pháp học|tập luyện ra sao|học code hoài)/i.test(userMsgLower);
      if (isAdviceQuery) {
        return {
          success: false,
          error: 'Không được tạo đề xuất lộ trình từ câu hỏi xin lời khuyên hoặc chẩn đoán phương pháp học.',
        };
      }

      try {
        const result = await createOrMergeRoadmapProposal({
          parentGoal,
          specialization,
          title,
          description: reasoning,
          steps,
          missingCourses,
          studentId: context.studentId,
          userMessage: context.userMessage,
        });

        return {
          success: true,
          proposalId: result.proposalId,
          parentGoal,
          isNew: result.isNew,
          merged: result.merged,
          isRejected: !!result.isRejected,
          requestCount: result.requestCount,
          message: result.merged
            ? `Đã gộp nhu cầu vào đề xuất lộ trình "${result.proposal.title}" (Tổng cộng: ${result.requestCount} lượt yêu cầu).`
            : `Đã tạo đề xuất lộ trình mới "${result.proposal.title}" (ID: ${result.proposalId}) và gửi tới Ban Quản Trị StudyHub phê duyệt.`,
        };
      } catch (err) {
        console.error('[AI Advisor] propose_roadmap execution error:', err.message);
        return {
          success: false,
          error: err.message,
        };
      }
    }

    // ── 6. GET INSTRUCTOR INFO ──────────────────────────────────
    case 'get_instructor_info': {
      const keyword = (args.keyword || '').trim().toLowerCase();
      const teachers = await User.find({ role: 'teacher' })
        .populate('fieldId', 'name description')
        .select('_id full_name avatar degree major specialties bio experience fieldId')
        .lean();

      const matched = teachers.filter((t) => {
        const text = `${t.full_name} ${t.degree || ''} ${t.major || ''} ${(t.specialties || []).join(' ')} ${t.fieldId?.name || ''}`.toLowerCase();
        return keyword ? text.includes(keyword) : true;
      });

      const topTeachers = (matched.length > 0 ? matched : teachers).slice(0, 4).map((t) => ({
        id: t._id.toString(),
        name: t.full_name,
        degree: t.degree || 'Giảng viên',
        major: t.fieldId?.name || t.major || 'Công nghệ Thông tin',
        specialties: t.specialties || [],
        avatar: t.avatar || '',
        experience: t.experience || '',
      }));

      return {
        found: matched.length > 0,
        instructors: topTeachers,
      };
    }

    // ── 7. GET CERTIFICATE INFO ─────────────────────────────────
    case 'get_certificate_info': {
      return {
        platform: 'StudyHub Digital Certificate',
        conditions: [
          'Hoàn thành 100% các bài học và bài giảng trong khóa học hoặc lộ trình.',
          'Hoàn thành bài kiểm tra cuối khóa (Final Quiz) với điểm số đạt yêu cầu (từ 70% trở lên).',
          'Chứng chỉ số có mã xác thực duy nhất, chữ ký số và có thể tải về dạng PDF hoặc chia sẻ lên LinkedIn / CV.',
        ],
      };
    }

    // ── 8. GET FLASHCARDS ───────────────────────────────────────
    case 'get_flashcards': {
      const keyword = (args.keyword || '').trim().toLowerCase();
      const sets = await FlashcardSet.find()
        .select('_id title description total_cards thumbnail')
        .limit(5)
        .lean();

      const matched = sets.filter((s) => {
        const text = `${s.title} ${s.description || ''}`.toLowerCase();
        return keyword ? text.includes(keyword) : true;
      });

      return {
        found: matched.length > 0,
        flashcard_sets: (matched.length > 0 ? matched : sets).map((s) => ({
          id: s._id.toString(),
          title: s.title,
          description: s.description || '',
          total_cards: s.total_cards || 0,
          thumbnail: s.thumbnail || '',
        })),
      };
    }

    // ── 9. VECTOR KNOWLEDGE BASE RAG ───────────────────────────
    case 'search_knowledge_base': {
      const query = (args.query || '').trim();
      const topK = Math.min(Math.max(Number(args.topK) || 3, 1), 5);
      const category = (args.category || '').trim();

      const results = await searchSimilarKnowledge(query, {
        topK,
        category: category || undefined,
        minScore: 0.20,
      });

      return {
        success: true,
        query,
        count: results.length,
        retrieved_chunks: results.map((r) => ({
          document: r.documentTitle,
          category: r.category,
          chunkIndex: r.chunkIndex,
          content: r.content,
          similarity_score: r.score,
        })),
        disclaimer: 'Trích xuất từ cơ sở tri thức vector StudyHub Academic RAG.',
      };
    }

    default:
      return { error: `Tool "${toolName}" không tồn tại trong hệ thống.` };
  }
}

export default {
  AI_TOOLS_DEFINITIONS,
  executeAITool,
  KNOWN_TOOL_NAMES,
};
