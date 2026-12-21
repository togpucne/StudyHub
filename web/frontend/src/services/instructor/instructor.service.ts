import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { UdemyCourse } from "@/types";

export interface InstructorReview {
  id: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  courseTitle: string;
  rating: number;
  date: string;
  comment: string;
  helpfulCount: number;
  images?: string[];
}

export interface Instructor {
  id: string;
  name: string;
  title: string;
  major?: string;
  degree?: string;
  avatar: string;
  bio: string;
  fullBio: string;
  category?: string;
  rating: number;
  ratingCount: number;
  studentsCount: number;
  coursesCount: number;
  totalHours: string;
  verified: boolean;
  socials: {
    website?: string;
    facebook?: string;
    github?: string;
    linkedin?: string;
    youtube?: string;
  };
  teachingMetrics: {
    contentQuality: number;
    teachingStyle: number;
    studentSupport: number;
    valueForMoney: number;
  };
  location: string;
  experience: string;
  specialties: string[];
  reviews: InstructorReview[];
  courses?: UdemyCourse[];
}

function cleanStr(val?: any, fallback: string = ""): string {
  if (!val || typeof val !== "string") return fallback;
  const t = val.trim();
  if (t === "" || t === "---" || t === "-") return fallback;
  return t;
}

export const instructorService = {
  async getInstructors(params?: { category?: string; search?: string; sort?: string }): Promise<Instructor[]> {
    let list: Instructor[] = [];

    // Try fetching real API teachers from Database backend
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/student/instructors`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          list = json.data;
        }
      }
    } catch (e) {
      console.warn("Backend instructor API fallback:", e);
    }

    if (list.length === 0) {
      list = [
        {
          id: "inst-1",
          name: "Nguyễn Giáo Viên",
          title: "Giảng viên",
          major: "",
          degree: "",
          avatar: "/account_first.svg",
          bio: "",
          fullBio: "",
          rating: 4.9,
          ratingCount: 1280,
          studentsCount: 15400,
          coursesCount: 6,
          totalHours: "120+ giờ",
          verified: true,
          socials: { website: "", facebook: "", github: "", linkedin: "" },
          teachingMetrics: { contentQuality: 9.8, teachingStyle: 9.6, studentSupport: 9.9, valueForMoney: 9.7 },
          location: "",
          experience: "",
          specialties: [],
          reviews: [
            {
              id: "rev-1",
              userName: "Trần Văn Nam",
              courseTitle: "Lập trình React từ A-Z",
              rating: 5,
              date: "12/08/2026",
              comment: "Thầy dạy cực kỳ chi tiết, dễ hiểu, giải thích bản chất code rất hay!",
              helpfulCount: 24,
            }
          ] 
        }
      ];
    }

    // Merge saved custom teacher profile from localStorage / auth state
    try {
      let savedProfile: any = null;

      // 1. Try global saved profile
      const globalRaw = localStorage.getItem("studyhub_teacher_profile_global");
      if (globalRaw) {
        try { savedProfile = JSON.parse(globalRaw); } catch {}
      }

      // 2. Try user-specific saved profile
      const storedUserRaw = localStorage.getItem("studyhub_user");
      let storedUser: any = null;
      if (storedUserRaw) {
        try {
          storedUser = JSON.parse(storedUserRaw);
          const userIdKey = storedUser.id || storedUser._id || "teacher-1";
          const userProfileRaw = localStorage.getItem(`studyhub_teacher_profile_${userIdKey}`);
          if (userProfileRaw) {
            savedProfile = JSON.parse(userProfileRaw);
          }
        } catch {}
      }

      list = list.map((inst) => {
        const isLoggedAsTeacher = storedUser && storedUser.role === "teacher" && (
          inst.id === storedUser.id ||
          inst.name.toLowerCase() === storedUser.name?.toLowerCase()
        );

        const majorVal = cleanStr(inst.major) || (isLoggedAsTeacher && cleanStr(storedUser?.major)) || cleanStr(savedProfile?.major) || "";
        const degreeVal = cleanStr(inst.degree) || (isLoggedAsTeacher && cleanStr(storedUser?.degree)) || cleanStr(savedProfile?.degree) || "";
        const bioVal = cleanStr(inst.bio) || (isLoggedAsTeacher && cleanStr(storedUser?.bio)) || cleanStr(savedProfile?.bio) || "";
        const expVal = cleanStr(inst.experience) || (isLoggedAsTeacher && cleanStr(storedUser?.experience)) || cleanStr(savedProfile?.experience) || "";
        const locVal = cleanStr(inst.location) || (isLoggedAsTeacher && cleanStr(storedUser?.location)) || cleanStr(savedProfile?.location) || "";

        let specs = (inst.specialties && Array.isArray(inst.specialties) && inst.specialties.length > 0)
          ? inst.specialties
          : (savedProfile?.specialties && Array.isArray(savedProfile.specialties) ? savedProfile.specialties : []);
        if (!specs || specs.length === 0) {
          specs = (isLoggedAsTeacher && storedUser?.specialties) || [];
        }

        const instAvatar = (isLoggedAsTeacher && storedUser?.avatar && !storedUser.avatar.includes("dicebear"))
          ? storedUser.avatar
          : (inst.avatar && !inst.avatar.includes("dicebear") ? inst.avatar : "/account_first.svg");

        return {
          ...inst,
          avatar: instAvatar,
          major: majorVal,
          title: degreeVal || (majorVal ? `Giảng viên - ${majorVal}` : "Giảng viên"),
          degree: degreeVal,
          bio: bioVal,
          fullBio: bioVal,
          experience: expVal,
          location: locVal,
          specialties: specs,
          socials: {
            ...inst.socials,
            website: cleanStr(inst.socials?.website) || cleanStr(savedProfile?.website) || "",
          }
        };
      });
    } catch (e) {
      console.warn("Instructor profile local merge warning:", e);
    }

    // Try merging courses dynamically and calculating DISTINCT students count & REAL ratings
    try {
      const localCourses = udemyCourseService.getAllLocalCourses();

      let allEnrollments: any[] = [];
      try {
        const rawEnr = localStorage.getItem("studyhub_udemy_enrollments_v2");
        if (rawEnr) {
          const parsed = JSON.parse(rawEnr);
          allEnrollments = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.enrollments) ? parsed.enrollments : []);
        }
      } catch {}

      list = list.map((inst) => {
        const instName = inst.name.toLowerCase().trim();
        
        // Start with backend-provided courses if present
        const backendCourses: any[] = Array.isArray(inst.courses) ? inst.courses : [];

        // Match local courses created by this instructor
        const localMatching = localCourses.filter((c: any) => {
          if (!c) return false;
          const cInstructor = (c.instructorName || c.instructor || "").toLowerCase().trim();
          const cCreatedBy = (c.created_by || c.instructorId || "").toString();

          const isMatch =
            (cInstructor && cInstructor === instName) ||
            (cCreatedBy && cCreatedBy === inst.id) ||
            (cInstructor && cInstructor.includes("nguyễn giáo viên") && instName.includes("nguyễn giáo viên"));
          return isMatch;
        });

        // Deduplicate courses by id / _id
        const courseMap = new Map<string, any>();
        [...backendCourses, ...localMatching].forEach((c) => {
          const key = (c.id || c._id || "").toString();
          if (key) courseMap.set(key, c);
        });
        const matchingCourses = Array.from(courseMap.values());

        // Course count: exact total count of courses created by this instructor
        const exactCoursesCount = Math.max(inst.coursesCount || 0, matchingCourses.length);

        // DISTINCT Student count: Avoid double-counting students enrolled in multiple courses of the same instructor
        const teacherCourseIds = new Set(matchingCourses.map((c) => (c.id || c._id || "").toString()));
        const distinctStudentKeys = new Set<string>();

        if (Array.isArray(allEnrollments)) {
          allEnrollments.forEach((e) => {
            if (!e) return;
            const cid = (e.courseId || e.course?.id || "").toString();
            if (cid && teacherCourseIds.has(cid)) {
              const key = e.userId || e.studentId || e.userEmail || e.userName || e.id;
              if (key) distinctStudentKeys.add(key);
            }
          });
        }

        matchingCourses.forEach((c: any) => {
          if (Array.isArray(c.members)) {
            c.members.forEach((m: any) => {
              if (m.role === "student" && (m.id || m.userId || m.name)) {
                distinctStudentKeys.add(m.id || m.userId || m.name);
              }
            });
          }
          if (Array.isArray(c.students)) {
            c.students.forEach((s: any) => {
              const key = typeof s === "string" ? s : (s.id || s.userId || s.name);
              if (key) distinctStudentKeys.add(key);
            });
          }
        });

        const exactStudentsCount = Math.max(inst.studentsCount || 0, distinctStudentKeys.size);

        // Merge local storage reviews
        let mergedReviews = inst.reviews || [];
        try {
          const keysToCheck = [
            `studyhub_instructor_reviews_${inst.id}`,
            `studyhub_instructor_reviews_inst-1`,
            `studyhub_instructor_reviews_${inst.name}`,
            "studyhub_global_instructor_reviews",
          ];

          let foundList: InstructorReview[] = [];

          keysToCheck.forEach((k) => {
            const raw = localStorage.getItem(k);
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                  parsed.forEach((rev: any) => {
                    const revInstId = String(rev.instructorId || "").trim();
                    const isTargetNguyenGiaoVien = inst.id === "inst-1" || inst.id === "6a536fc4bf49294c8315bd30" || inst.name.toLowerCase().includes("nguyễn giáo viên");
                    
                    const isMatch =
                      revInstId === inst.id ||
                      revInstId === inst.name ||
                      (isTargetNguyenGiaoVien && (revInstId === "inst-1" || revInstId.toLowerCase().includes("nguyễn giáo viên") || revInstId === "6a536fc4bf49294c8315bd30"));

                    if (isMatch) {
                      foundList.push(rev);
                    }
                  });
                }
              } catch {}
            }
          });

          // Deduplicate by review ID
          const revMap = new Map<string, InstructorReview>();
          [...foundList, ...mergedReviews].forEach((r) => {
            if (r && (r.id || (r as any)._id)) {
              revMap.set(r.id || (r as any)._id, r);
            }
          });
          mergedReviews = Array.from(revMap.values());
        } catch (e) {
          console.warn("Instructor reviews merge error:", e);
        }

        // REAL Rating & RatingCount calculation strictly from actual direct instructor reviews
        const totalReviewsCount = mergedReviews.length;
        const totalRatingSum = mergedReviews.reduce((sum, r) => sum + (r.rating || 0), 0);

        const realRatingCount = totalReviewsCount > 0 ? totalReviewsCount : (inst.ratingCount || 0);
        const realRating = totalReviewsCount > 0
          ? Number((totalRatingSum / totalReviewsCount).toFixed(1))
          : (inst.rating || 0);

        return {
          ...inst,
          coursesCount: exactCoursesCount,
          studentsCount: exactStudentsCount,
          rating: realRating,
          ratingCount: realRatingCount,
          reviews: mergedReviews,
          courses: matchingCourses,
        };
      });
    } catch (e) {
      console.warn("Instructor courses merge warning:", e);
    }

    if (params?.category && params.category !== "Tất cả") {
      list = list.filter((inst) => inst.category === params.category);
    }

    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (inst) =>
          inst.name.toLowerCase().includes(q) ||
          inst.title.toLowerCase().includes(q) ||
          inst.specialties.some((s) => s.toLowerCase().includes(q))
      );
    }

    if (params?.sort) {
      if (params.sort === "rating") {
        list.sort((a, b) => b.rating - a.rating);
      } else if (params.sort === "students") {
        list.sort((a, b) => b.studentsCount - a.studentsCount);
      } else if (params.sort === "courses") {
        list.sort((a, b) => b.coursesCount - a.coursesCount);
      }
    }

    return list;
  },

  async getInstructorById(id: string): Promise<Instructor | null> {
    const list = await this.getInstructors();
    let found = list.find(
      (inst) =>
        String(inst.id) === String(id) ||
        inst.id === id ||
        inst.name.toLowerCase().includes(id.toLowerCase())
    );

    if (found) {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
        const res = await fetch(`${apiUrl}/student/instructors/${found.id}/reviews`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0) {
            const revMap = new Map<string, InstructorReview>();
            [...json.data, ...found.reviews].forEach((r) => {
              if (r && (r.id || (r as any)._id)) {
                revMap.set(r.id || (r as any)._id, r);
              }
            });
            const merged = Array.from(revMap.values());
            const count = merged.length;
            const sum = merged.reduce((acc, r) => acc + (r.rating || 0), 0);
            const avg = count > 0 ? Number((sum / count).toFixed(1)) : 0;
            found = { ...found, reviews: merged, rating: avg, ratingCount: count };
          }
        }
      } catch (e) {
        console.warn("Lỗi nạp DB reviews trong getInstructorById:", e);
      }
    }

    return found || null;
  },

  async createReviewInDb(instructorId: string, reviewData: Partial<InstructorReview>): Promise<InstructorReview | null> {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      const token = localStorage.getItem("token") || localStorage.getItem("studyhub_token");
      const res = await fetch(`${apiUrl}/student/instructors/${instructorId}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(reviewData),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Không thể gửi đánh giá.");
      }

      if (json.data) {
        return json.data;
      }
    } catch (e: any) {
      console.warn("Lỗi lưu đánh giá vào DB API:", e);
      throw e;
    }
    return null;
  },

  async deleteReviewInDb(reviewId: string): Promise<boolean> {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      const token = localStorage.getItem("token");
      const res = await fetch(`${apiUrl}/student/instructors/reviews/${reviewId}`, {
        method: "DELETE",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      return res.ok;
    } catch (e) {
      console.warn("Lỗi xóa đánh giá khỏi DB API:", e);
      return false;
    }
  },
};
