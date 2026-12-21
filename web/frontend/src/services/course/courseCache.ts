import type { UdemyCourse } from "@/types";

export let teacherCoursesMemoryCache: UdemyCourse[] | null = null;

export function setTeacherCoursesMemoryCache(data: UdemyCourse[] | null) {
  teacherCoursesMemoryCache = data;
}

export function clearTeacherCoursesCache() {
  teacherCoursesMemoryCache = null;
}
