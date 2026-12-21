import type { CourseDetail } from "@/types";
import { udemyCourseService } from "@/services/course/udemyCourse.service";

export const courseDetailsMap: Record<string, CourseDetail> = {};
export const joinedCourseIds: string[] = [];
export const availableCoursesToJoin: any[] = [];

export const jsCourse: CourseDetail = {
  id: "js-basic",
  title: "JavaScript cơ bản",
  description: "Khóa học JavaScript.",
  instructor: "Giảng viên",
  instructorAvatar: "/default-avatar.svg",
  icon: "JS",
  iconColor: "#F7DF1E",
  thumbnail: "",
  progress: 0,
  totalLessons: 0,
  completedLessons: 0,
  category: "Lập trình",
  students: 0,
  duration: "0 tuần",
  status: "active",
  isPrivate: true,
  inviteCode: "JS2026",
  chapters: [],
  posts: [],
  members: [],
  schedule: [],
};

export const mlCourse: CourseDetail = {
  id: "ml-eval",
  title: "Machine Learning",
  description: "Khóa học Machine Learning.",
  instructor: "Giảng viên",
  instructorAvatar: "/default-avatar.svg",
  icon: "ML",
  iconColor: "#0056D2",
  thumbnail: "",
  progress: 0,
  totalLessons: 0,
  completedLessons: 0,
  category: "AI/ML",
  students: 0,
  duration: "0 tuần",
  status: "active",
  isPrivate: true,
  inviteCode: "ML2026",
  chapters: [],
  posts: [],
  members: [],
  schedule: [],
};

export function getCourseDetail(id: string): CourseDetail | undefined {
  return courseDetailsMap[id];
}

export function addTeacherCourse(course: CourseDetail) {
  courseDetailsMap[course.id] = course;
  if (!joinedCourseIds.includes(course.id)) {
    joinedCourseIds.push(course.id);
  }
}

export function isCourseJoined(courseId: string): boolean {
  return joinedCourseIds.includes(courseId) || udemyCourseService.isStudentEnrolledLocally(courseId);
}

export function joinCourse(courseId: string, code: string): boolean {
  if (code && !joinedCourseIds.includes(courseId)) {
    joinedCourseIds.push(courseId);
    return true;
  }
  return false;
}
