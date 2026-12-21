export interface RealDBCourseItem {
  course_id: string;
  title: string;
  category?: string;
  sub_category?: string;
  level?: string;
  duration?: string;
  rating?: number;
  thumbnail?: string;
  students_count?: number;
  price?: number;
  is_free?: boolean;
}

export interface AICourseProposalData {
  is_official?: boolean;
  is_missing?: boolean;
  proposal_id?: string;
  title: string;
  category?: string;
  level?: string;
  target_audience?: string;
  description?: string;
  learning_objectives?: string[];
  suggested_modules?: Array<{
    order: number;
    title: string;
    lessons?: string[];
  }>;
  prerequisites?: string[];
  estimated_duration?: string;
  demand_count?: number;
  distinct_students?: number;
  message?: string;
}

export interface RoadmapStepItem {
  order: number;
  course_id?: string | null;
  course_title: string;
  field_category?: string;
  description?: string;
  duration?: string;
  level?: string;
  thumbnail?: string;
  rating?: number;
  students_count?: number;
  price?: number;
  is_free?: boolean;
  is_missing?: boolean;
  missing_description?: string;
}

export interface StructuredRoadmapData {
  is_official?: boolean;
  is_ai_draft?: boolean;
  roadmap_id?: string;
  proposal_id?: string;
  title: string;
  target_role?: string;
  description?: string;
  certificate_title?: string;
  demand_count?: number;
  distinct_students?: number;
  steps: RoadmapStepItem[];
}

export interface AIRoadmapProposalItem {
  _id?: string;
  order: number;
  courseId?: {
    _id: string;
    title: string;
    category?: string;
    duration?: string;
    level?: string;
    thumbnail?: string;
    price?: number;
    isFree?: boolean;
  } | string | null;
  courseTitle: string;
  fieldCategory?: string;
  isMissing?: boolean;
  missingCourseProposalId?: {
    _id: string;
    title: string;
    demandCount?: number;
    status?: string;
  } | string | null;
  missingCourseTitle?: string;
  missingCourseDescription?: string;
}

export interface AIRoadmapProposal {
  _id: string;
  roleSlug: string;
  parentGoal?: string;
  specialization?: string;
  originalQueries?: string[];
  missingCourses?: string[];
  title: string;
  description: string;
  targetRole?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'pending' | 'approved' | 'rejected';
  demandCount: number;
  requestCount?: number;
  distinctStudentCount: number;
  studentIds?: Array<{
    _id: string;
    full_name: string;
    email: string;
    avatar?: string;
  }>;
  requestedBy?: Array<{
    _id: string;
    full_name: string;
    email: string;
    avatar?: string;
  }>;
  items: AIRoadmapProposalItem[];
  steps?: AIRoadmapProposalItem[];
  autoCreatedByGuard?: boolean;
  approvedRoadmapId?: {
    _id: string;
    title: string;
    slug?: string;
    status?: string;
  } | null;
  reviewedBy?: {
    _id: string;
    full_name: string;
    email: string;
  } | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AICourseProposal {
  _id: string;
  title: string;
  normalizedTitle: string;
  description?: string;
  outline?: string[];
  learningObjectives?: string[];
  suggestedModules?: Array<{
    order: number;
    title: string;
    lessons?: string[];
  }>;
  targetAudience?: string;
  level?: string;
  prerequisites?: string[];
  estimatedDuration?: string;
  reason?: string;
  category?: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  demandCount: number;
  distinctStudentCount?: number;
  studentIds?: Array<{
    _id: string;
    full_name: string;
    email: string;
    avatar?: string;
  }>;
  sourceRoadmapProposalId?: {
    _id: string;
    title: string;
    targetRole?: string;
    roleSlug?: string;
  } | null;
  assignedTeacherId?: {
    _id: string;
    full_name: string;
    email: string;
    avatar?: string;
  } | null;
  createdCourseId?: {
    _id: string;
    title: string;
    category?: string;
    status?: string;
    thumbnail?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AICard {
  type: 'course' | 'roadmap' | 'flashcard' | 'quiz' | 'certificate' | 'instructor';
  id: string;
  title: string;
  instructorName?: string;
  degree?: string;
  major?: string;
  specialties?: string[];
  coursesCount?: number;
  description?: string;
  thumbnail?: string;
  level?: string;
  lessonCount?: number;
  termCount?: number;
  stepCount?: number;
  duration?: string;
  durationMinutes?: number;
  questionCount?: number;
  targetRole?: string;
  isOfficial?: boolean;
  slug?: string;
  price?: number;
  isFree?: boolean;
  order?: number;
  matchPercentage?: number;
  reason?: string;
  category?: string;
  url: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  cards?: AICard[];
  structuredData?: {
    type: 'roadmap' | 'draft_proposal' | 'courses' | 'ai_course_proposal';
    data: any;
  } | null;
  timestamp?: string;
  isStreaming?: boolean;
}

export interface AIConversationSummary {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt: string;
  messageCount: number;
  lastMessage?: string;
}
