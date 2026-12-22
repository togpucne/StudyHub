import type { UdemyCourse, UdemyCheckoutPayload, UdemyNote } from "@/types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

const LOCAL_STORAGE_KEY_COURSES = "studyhub_udemy_courses_v2";
const LOCAL_STORAGE_KEY_ENROLLMENTS = "studyhub_udemy_enrollments_v2";
const LOCAL_STORAGE_KEY_NOTES = "studyhub_udemy_notes_v2";

export const udemyCourseService = {
  // Get all courses created/stored locally without hardcoded mock courses
  getAllLocalCourses(): UdemyCourse[] {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_COURSES);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (err) {
      console.warn("Error reading local courses:", err);
    }
    return [];
  },

  getTeacherStorageKey(): string {
    try {
      const userRaw = localStorage.getItem("studyhub_user");
      if (userRaw) {
        const u = JSON.parse(userRaw);
        const userId = u.id || u._id;
        if (userId) return `studyhub_teacher_created_courses_${userId}`;
      }
    } catch { }
    return "studyhub_teacher_created_courses_v2";
  },

  // Get only teacher-created courses (0 courses initially for new teacher)
  getLocalTeacherCoursesOnly(): UdemyCourse[] {
    try {
      const key = this.getTeacherStorageKey();
      const stored = localStorage.getItem(key);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (err) {
      console.warn("Error reading local teacher created courses:", err);
    }
    return [];
  },

  saveLocalCourse(course: UdemyCourse) {
    try {
      // Save to explore list
      const list = this.getAllLocalCourses();
      const existingIndex = list.findIndex((c) => c.id === course.id);
      if (existingIndex >= 0) {
        list[existingIndex] = course;
      } else {
        list.unshift(course);
      }
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_COURSES, JSON.stringify(list));
      } catch (err) {
        console.warn("localStorage quota exceeded for courses key:", err);
        try {
          // Prune list to keep top 5 courses if quota exceeded
          localStorage.setItem(LOCAL_STORAGE_KEY_COURSES, JSON.stringify(list.slice(0, 5)));
        } catch { }
      }

      // Save to teacher's own created list
      const key = this.getTeacherStorageKey();
      const teacherList = this.getLocalTeacherCoursesOnly();
      const tIndex = teacherList.findIndex((c) => c.id === course.id);
      if (tIndex >= 0) {
        teacherList[tIndex] = course;
      } else {
        teacherList.unshift(course);
      }
      try {
        localStorage.setItem(key, JSON.stringify(teacherList));
      } catch (err) {
        console.warn("localStorage quota exceeded for teacher courses key:", err);
        try {
          localStorage.setItem(key, JSON.stringify(teacherList.slice(0, 5)));
        } catch { }
      }
    } catch (err) {
      console.warn("Error in saveLocalCourse:", err);
    }
  },

  // 1. Explore / Search Courses
  async getExploreCourses(params?: {
    category?: string;
    search?: string;
    level?: string;
    price?: string;
    sort?: string;
  }): Promise<UdemyCourse[]> {
    try {
      const query = new URLSearchParams();
      if (params?.category) query.append("category", params.category);
      if (params?.search) query.append("search", params.search);
      if (params?.level) query.append("level", params.level);
      if (params?.price) query.append("price", params.price);
      if (params?.sort) query.append("sort", params.sort);

      const res = await fetch(`${API_URL}/student/courses/explore?${query.toString()}`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const remoteList: UdemyCourse[] = json.data.map((c: any) => ({
            id: c._id || c.id,
            title: c.title,
            subtitle: c.subtitle,
            description: c.description || "",
            category: c.category || "Phát triển",
            subCategory: c.subCategory || "",
            level: c.level || "Tất cả cấp độ",
            language: c.language || "Tiếng Việt",
            duration: c.duration || "8 tuần",
            totalHours: c.totalHours || "2.5 giờ",
            price: c.price ?? 399000,
            coin: c.coin ?? 50,
            originalPrice: c.originalPrice ?? 1699000,
            isFree: c.isFree || false,
            badge: c.badge || "Bán chạy nhất",
            rating: c.rating || 0,
            ratingCount: c.ratingCount || 0,
            studentsCount: c.studentsCount || 0,
            thumbnail: c.thumbnail || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
            previewVideoUrl: c.previewVideoUrl || "",
            status: c.status || "published",
            instructorName: c.instructorName || c.created_by?.full_name || "StudyHub Academy",
            instructorTitle: c.instructorTitle || "Chuyên gia đào tạo",
            instructorAvatar: c.instructorAvatar || "",
            instructorBio: c.instructorBio || "",
            currency: c.currency || "VND",
            whatYouWillLearn: c.whatYouWillLearn || [],
            requirements: c.requirements || [],
            sections: c.sections || [],
            certificate_id: c.certificate_id || c.certificateId || undefined,
            certificateId: c.certificateId || c.certificate_id || undefined,
            certificate_template: c.certificate_template || undefined,
            certificate_color: c.certificate_color || undefined,
            certificate_title: c.certificate_title || undefined
          }));
          return remoteList;
        }
      }
    } catch (err) {
      console.warn("Backend not available, using local courses list:", err);
    }

    // Local filtering fallback
    let list = this.getAllLocalCourses();
    if (params?.category && params.category !== "Tất cả") {
      list = list.filter((c) => c.category.toLowerCase().includes(params.category!.toLowerCase()));
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle?.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.instructorName.toLowerCase().includes(q)
      );
    }
    if (params?.level && params.level !== "Tất cả") {
      list = list.filter((c) => c.level === params.level);
    }
    return list;
  },

  // 2. Get Course Landing Detail
  async getCourseLandingDetail(courseId: string): Promise<UdemyCourse> {
    try {
      const res = await fetch(`${API_URL}/student/courses/${courseId}/landing`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const c = json.data;
          return {
            id: c._id || c.id,
            title: c.title,
            subtitle: c.subtitle,
            description: c.description,
            category: c.category,
            subCategory: c.subCategory,
            level: c.level,
            language: c.language,
            duration: c.duration,
            totalHours: c.totalHours,
            price: c.price,
            coin: c.coin ?? 50,
            originalPrice: c.originalPrice,
            isFree: c.isFree,
            badge: c.badge,
            rating: c.rating,
            ratingCount: c.ratingCount,
            studentsCount: c.studentsCount,
            thumbnail: c.thumbnail,
            previewVideoUrl: c.previewVideoUrl,
            status: c.status,
            instructorName: c.instructorName,
            instructorTitle: c.instructorTitle,
            instructorAvatar: c.instructorAvatar,
            instructorBio: c.instructorBio,
            welcomeMessage: c.welcomeMessage,
            congratulationsMessage: c.congratulationsMessage,
            primaryTopic: c.primaryTopic,
            whatYouWillLearn: c.whatYouWillLearn || [],
            requirements: c.requirements || [],
            targetAudience: c.targetAudience || [],
            sections: c.sections || [],
            reviews: c.reviews || [],
            isEnrolled: c.isEnrolled,
            progress: c.studentProgress,
            finalQuizId: c.finalQuizId || '',
            finalQuizTitle: c.finalQuizTitle || '',
            certificate_id: c.certificate_id || c.certificateId || undefined,
            certificateId: c.certificateId || c.certificate_id || undefined
          };
        }
      }
    } catch (err) {
      console.warn("Backend detail fallback to local:", err);
    }

    const all = this.getAllLocalCourses();
    const found = all.find((c) => c.id === courseId || (c as any)._id === courseId);
    if (!found) {
      throw new Error(`Không tìm thấy thông tin khóa học với ID: "${courseId}"`);
    }
    const isEnrolled = this.isStudentEnrolledLocally(courseId);
    return {
      ...found,
      isEnrolled
    };
  },

  // 2b. Teacher Get Course Detail by ID
  async getTeacherCourseById(courseId: string): Promise<UdemyCourse> {
    if (!courseId || courseId === "new" || courseId === "edit") {
      throw new Error("Mã khóa học không hợp lệ");
    }
    try {
      const res = await fetch(`${API_URL}/teacher/courses/${courseId}`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const c = json.data;
          return {
            id: c._id || c.id || courseId,
            title: c.title || "",
            subtitle: c.subtitle || "",
            description: c.description || "",
            category: c.category || "Phát triển",
            subCategory: c.subCategory || "",
            level: c.level || "Tất cả cấp độ",
            language: c.language || "Tiếng Việt",
            duration: c.duration || "8 tuần",
            totalHours: c.totalHours || "2.5 giờ",
            price: c.price ?? 399000,
            coin: c.coin ?? 50,
            originalPrice: c.originalPrice ?? 1699000,
            isFree: Boolean(c.isFree),
            badge: c.badge || "Mới",
            rating: c.rating || 5.0,
            ratingCount: c.ratingCount || 0,
            studentsCount: Math.max(c.studentsCount || 0, c.enrolledStudents?.length || 0),
            enrolledStudents: c.enrolledStudents || [],
            enrolledCount: Math.max(c.enrolledCount || 0, c.enrolledStudents?.length || 0, c.studentsCount || 0),
            thumbnail: c.thumbnail || "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80",
            previewVideoUrl: c.previewVideoUrl || "",
            status: c.status || "published",
            instructorName: c.instructorName || c.created_by?.full_name || "Giảng viên",
            instructorTitle: c.instructorTitle || "Chuyên gia đào tạo",
            instructorAvatar: c.instructorAvatar || "",
            instructorBio: c.instructorBio || "",
            welcomeMessage: c.welcomeMessage || "",
            congratulationsMessage: c.congratulationsMessage || "",
            primaryTopic: c.primaryTopic || "",
            whatYouWillLearn: c.whatYouWillLearn || [],
            requirements: c.requirements || [],
            targetAudience: c.targetAudience || [],
            sections: c.sections || [],
            finalQuizId: c.finalQuizId || "",
            finalQuizTitle: c.finalQuizTitle || "",
            certificate_id: c.certificate_id || c.certificateId || undefined,
            certificateId: c.certificateId || c.certificate_id || undefined,
            certificate_template: c.certificate_template || undefined,
            certificate_color: c.certificate_color || undefined,
            certificate_title: c.certificate_title || undefined
          };
        }
      }
    } catch (err) {
      console.warn("Backend getTeacherCourseById fallback to landing detail:", err);
    }
    return this.getCourseLandingDetail(courseId);
  },

  // Helper: check enrollment in local storage
  isStudentEnrolledLocally(courseId: string): boolean {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ENROLLMENTS);
      if (stored) {
        const enrollments: Record<string, { progress: number; completedLectures: string[] }> = JSON.parse(stored);
        return Boolean(enrollments[courseId]);
      }
    } catch (e) {
      console.warn(e);
    }
    return false;
  },

  // 3. Checkout & Buy Course
  async checkoutCourse(payload: UdemyCheckoutPayload): Promise<{
    success: boolean;
    orderId: string;
    amountPaid: number;
    discountApplied: number;
    courseTitle: string;
  }> {
    const course = await this.getCourseLandingDetail(payload.courseId);

    // Calculate discount
    let finalPrice = course.price;
    let discountApplied = payload.discountAmount ?? payload.discountApplied ?? 0;
    if (discountApplied > 0) {
      finalPrice = Math.max(0, course.price - discountApplied);
    } else if (payload.couponCode) {
      const code = payload.couponCode.trim().toUpperCase();
      if (code === "MT260806G1" || code === "STUDYHUB30") {
        discountApplied = Math.round(finalPrice * 0.3);
        finalPrice -= discountApplied;
      } else if (code === "UDEMY50" || code === "STUDYHUB50") {
        discountApplied = Math.round(finalPrice * 0.5);
        finalPrice -= discountApplied;
      } else if (code === "FREEPASS") {
        discountApplied = finalPrice;
        finalPrice = 0;
      }
    }

    try {
      const res = await fetch(`${API_URL}/student/courses/${payload.courseId}/checkout`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          paymentMethod: payload.paymentMethod,
          couponCode: payload.couponCode,
          discountAmount: discountApplied,
          discountApplied,
          billingOption: payload.billingOption
        })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          this.recordEnrollmentLocally(payload.courseId);
          return {
            success: true,
            orderId: json.data?.orderId || `ORD-${Date.now()}`,
            amountPaid: json.data?.amountPaid ?? finalPrice,
            discountApplied: json.data?.discountApplied ?? discountApplied,
            courseTitle: course.title
          };
        }
      }
    } catch (err) {
      console.warn("Backend checkout fallback local:", err);
    }

    // Local enrollment fallback
    this.recordEnrollmentLocally(payload.courseId);
    return {
      success: true,
      orderId: `ORD-${Date.now()}`,
      amountPaid: finalPrice,
      discountApplied,
      courseTitle: course.title
    };
  },

  recordEnrollmentLocally(courseId: string) {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ENROLLMENTS);
      const enrollments: Record<string, { progress: number; completedLectures: string[]; lastLectureId: string }> =
        stored ? JSON.parse(stored) : {};

      if (!enrollments[courseId]) {
        enrollments[courseId] = {
          progress: 0,
          completedLectures: [],
          lastLectureId: ""
        };
        localStorage.setItem(LOCAL_STORAGE_KEY_ENROLLMENTS, JSON.stringify(enrollments));
      }
    } catch (e) {
      console.warn(e);
    }
  },

  // 4. Get Enrolled Courses with Progress
  async getMyEnrolledCourses(): Promise<Array<UdemyCourse & { progress: number }>> {
    try {
      const res = await fetch(`${API_URL}/student/my-courses`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch (err) {
      console.warn("Backend my-courses fallback:", err);
    }

    // Local fallback
    const all = this.getAllLocalCourses();
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ENROLLMENTS);
      const enrollments: Record<string, { progress: number; completedLectures: string[] }> = stored
        ? JSON.parse(stored)
        : {};

      // Return courses that are in enrollments
      const enrolledList: Array<UdemyCourse & { progress: number }> = [];
      all.forEach((c) => {
        if (enrollments[c.id]) {
          const prog = enrollments[c.id]?.progress ?? 0;
          enrolledList.push({
            ...c,
            progress: prog,
            isEnrolled: true
          });
        }
      });
      return enrolledList;
    } catch (e) {
      console.warn(e);
      return all.slice(0, 2).map((c) => ({ ...c, progress: 35, isEnrolled: true }));
    }
  },

  // 5. Get LMS Classroom Data
  async getCourseLMSData(courseId: string): Promise<UdemyCourse> {
    try {
      const res = await fetch(`${API_URL}/student/courses/${courseId}/learn`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const d = json.data;
          const course = await this.getCourseLandingDetail(courseId);
          course.progress = d.progress ?? course.progress;
          course.completedLectures = d.completedLectures || [];
          course.completedQuizzes = d.completedQuizzes || [];
          course.downloadedDocuments = d.downloadedDocuments || [];
          course.grade = d.grade ?? null;
          course.gpa = d.gpa ?? null;
          course.letterGrade = d.letterGrade ?? null;
          course.finalQuizId = d.finalQuizId || course.finalQuizId;
          course.finalQuizTitle = d.finalQuizTitle || course.finalQuizTitle;
          if (d.certificate_id !== undefined) course.certificate_id = d.certificate_id;
          if (d.certificate_template !== undefined) course.certificate_template = d.certificate_template;
          if (d.certificate_color !== undefined) course.certificate_color = d.certificate_color;
          if (d.certificate_title !== undefined) course.certificate_title = d.certificate_title;
          (course as any).allQuizzesDone = Boolean(d.allQuizzesDone);
          (course as any).canReceiveCertificate = Boolean(d.canReceiveCertificate);
          if (d.studentsCount !== undefined) course.studentsCount = d.studentsCount;
          if (d.whatYouWillLearn && d.whatYouWillLearn.length > 0) course.whatYouWillLearn = d.whatYouWillLearn;
          if (d.instructorTitle) course.instructorTitle = d.instructorTitle;
          if (d.instructorBio) course.instructorBio = d.instructorBio;
          if (d.sections && d.sections.length > 0) {
            course.sections = d.sections;
          }
          const completedSet = new Set(course.completedLectures);
          course.sections?.forEach((sec) => {
            sec.lectures?.forEach((lec) => {
              if (completedSet.has(lec.id)) {
                lec.completed = true;
              }
            });
          });
          return course;
        }
      }
    } catch (err) {
      console.warn("Backend learn API fallback:", err);
    }

    const course = await this.getCourseLandingDetail(courseId);

    // Get completed lectures and progress from local store
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ENROLLMENTS);
      if (stored) {
        const enrollments = JSON.parse(stored);
        const userEnroll = enrollments[courseId];
        if (userEnroll) {
          const completedSet = new Set(userEnroll.completedLectures || []);
          course.sections.forEach((sec) => {
            sec.lectures.forEach((lec) => {
              if (completedSet.has(lec.id)) {
                lec.completed = true;
              }
            });
          });
          course.progress = userEnroll.progress || 0;
          course.completedLectures = userEnroll.completedLectures || [];
          course.completedQuizzes = userEnroll.completedQuizzes || [];
          course.downloadedDocuments = userEnroll.downloadedDocuments || [];
          course.grade = userEnroll.grade || null;
          course.gpa = userEnroll.gpa || null;
          course.letterGrade = userEnroll.letterGrade || null;
          course.lastLectureId = userEnroll.lastLectureId;
        }
      }
    } catch (e) {
      console.warn(e);
    }

    return course;
  },

  // 6. Update Lecture Progress
  async updateLectureProgress(
    courseId: string,
    lectureId?: string | null,
    completed?: boolean | null,
    completedQuizId?: string | null,
    quizScore?: number | null,
    downloadedDocId?: string | null
  ): Promise<{
    progress: number;
    completedLectures: string[];
    completedQuizzes?: { quizId: string; score: number; completedAt: string }[];
    downloadedDocuments?: { docId: string; downloadedAt: string }[];
    grade?: number | null;
    gpa?: number | null;
    letterGrade?: string | null;
  }> {
    try {
      const res = await fetch(`${API_URL}/student/courses/${courseId}/progress`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ lectureId, completed, completedQuizId, quizScore, downloadedDocId })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch (err) {
      console.warn("Backend progress update fallback:", err);
    }

    // Local calculation fallback
    const course = await this.getCourseLandingDetail(courseId);
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ENROLLMENTS);
      const enrollments = stored ? JSON.parse(stored) : {};
      if (!enrollments[courseId]) {
        enrollments[courseId] = {
          progress: 0,
          completedLectures: [],
          lastLectureId: lectureId || "",
          completedQuizzes: [],
          downloadedDocuments: []
        };
      }

      const userEnroll = enrollments[courseId];
      if (!userEnroll.completedQuizzes) userEnroll.completedQuizzes = [];
      if (!userEnroll.downloadedDocuments) userEnroll.downloadedDocuments = [];

      if (lectureId) {
        userEnroll.lastLectureId = lectureId;
        let completedLectures: string[] = userEnroll.completedLectures || [];
        if (completed) {
          if (!completedLectures.includes(lectureId)) {
            completedLectures.push(lectureId);
          }
        } else {
          completedLectures = completedLectures.filter((id: string) => id !== lectureId);
        }
        userEnroll.completedLectures = completedLectures;
      }

      if (completedQuizId) {
        const scoreVal = quizScore !== undefined && quizScore !== null ? Number(quizScore) : 10;
        const idx = userEnroll.completedQuizzes.findIndex((q: any) => q.quizId === completedQuizId);
        if (idx >= 0) {
          userEnroll.completedQuizzes[idx].score = scoreVal;
          userEnroll.completedQuizzes[idx].completedAt = new Date().toISOString();
        } else {
          userEnroll.completedQuizzes.push({
            quizId: completedQuizId,
            score: scoreVal,
            completedAt: new Date().toISOString()
          });
        }
      }

      if (downloadedDocId) {
        const idx = userEnroll.downloadedDocuments.findIndex((d: any) => d.docId === downloadedDocId);
        if (idx < 0) {
          userEnroll.downloadedDocuments.push({
            docId: downloadedDocId,
            downloadedAt: new Date().toISOString()
          });
        }
      }

      // Collect all unique quiz IDs in the course (Final + lecture quizzes, no midterm)
      const allCourseQuizIds: string[] = [];
      if (course.finalQuizId) {
        allCourseQuizIds.push(course.finalQuizId);
      }
      course.sections.forEach((sec) => {
        sec.lectures.forEach((lec) => {
          if (lec.quizId && !allCourseQuizIds.includes(lec.quizId)) {
            allCourseQuizIds.push(lec.quizId);
          }
        });
      });

      const completedCount = allCourseQuizIds.filter((qId) =>
        userEnroll.completedQuizzes.some((q: any) => q.quizId === qId)
      ).length;

      let calculatedProgress = 0;
      if (allCourseQuizIds.length > 0) {
        calculatedProgress = Math.round((completedCount / allCourseQuizIds.length) * 100);
      } else {
        calculatedProgress = 100;
      }

      const progress = Math.min(100, calculatedProgress);
      userEnroll.progress = progress;

      // If quiz submitted, auto-complete the lecture that contains this quiz
      if (completedQuizId) {
        course.sections.forEach((sec: any) => {
          sec.lectures.forEach((lec: any) => {
            if (lec.quizId === completedQuizId) {
              const lecId = lec.id || lec._id;
              if (lecId && !userEnroll.completedLectures.includes(lecId)) {
                userEnroll.completedLectures.push(lecId);
              }
            }
          });
        });
      }

      // Regular quizzes average score calculation for grading
      const regularQuizIds: string[] = [];
      course.sections.forEach((sec) => {
        sec.lectures.forEach((lec) => {
          if (lec.quizId && lec.quizId !== course.finalQuizId && !regularQuizIds.includes(lec.quizId)) {
            regularQuizIds.push(lec.quizId);
          }
        });
      });

      userEnroll.completedQuizzes.forEach((q: any) => {
        if (q.quizId && q.quizId !== course.finalQuizId && !regularQuizIds.includes(q.quizId)) {
          regularQuizIds.push(q.quizId);
        }
      });

      let totalRegScore = 0;
      let completedRegCount = 0;

      regularQuizIds.forEach((qId) => {
        const record = userEnroll.completedQuizzes.find((q: any) => q.quizId === qId);
        if (record && record.score !== undefined && record.score !== null) {
          totalRegScore += Number(record.score || 0);
          completedRegCount++;
        }
      });

      const regularScoreAvg = completedRegCount > 0 ? totalRegScore / completedRegCount : 0;

      // Check Final Exam
      const hasCk = course.finalQuizId && userEnroll.completedQuizzes.some((q: any) => q.quizId === course.finalQuizId);
      const ckRecord = course.finalQuizId ? userEnroll.completedQuizzes.find((q: any) => q.quizId === course.finalQuizId) : null;
      const ckScore = ckRecord ? Number(ckRecord.score || 0) : 0;

      let rawGrade = 0;
      if (course.finalQuizId && hasCk) {
        rawGrade = ckScore * 0.5 + regularScoreAvg * 0.5;
      } else {
        rawGrade = regularScoreAvg;
      }
      const finalGrade = Number(rawGrade.toFixed(2));

      let letterGrade = "F";
      let gpa = 0.0;
      if (finalGrade >= 9.0) {
        letterGrade = "A+";
        gpa = 4.0;
      } else if (finalGrade >= 8.5) {
        letterGrade = "A";
        gpa = 3.7;
      } else if (finalGrade >= 8.0) {
        letterGrade = "B+";
        gpa = 3.5;
      } else if (finalGrade >= 7.0) {
        letterGrade = "B";
        gpa = 3.0;
      } else if (finalGrade >= 6.5) {
        letterGrade = "C+";
        gpa = 2.5;
      } else if (finalGrade >= 5.5) {
        letterGrade = "C";
        gpa = 2.0;
      } else if (finalGrade >= 5.0) {
        letterGrade = "D+";
        gpa = 1.5;
      } else if (finalGrade >= 4.0) {
        letterGrade = "D";
        gpa = 1.0;
      }

      if (userEnroll.isGradeLocked && userEnroll.grade !== undefined && userEnroll.grade !== null) {
        // Grade is frozen from first 100% completion - keep it unchanged!
      } else {
        userEnroll.grade = finalGrade;
        userEnroll.gpa = gpa;
        userEnroll.letterGrade = letterGrade;
        if (progress === 100) {
          userEnroll.isGradeLocked = true;
        }
      }

      enrollments[courseId] = userEnroll;
      localStorage.setItem(LOCAL_STORAGE_KEY_ENROLLMENTS, JSON.stringify(enrollments));

      return {
        progress,
        completedLectures: userEnroll.completedLectures,
        completedQuizzes: userEnroll.completedQuizzes,
        downloadedDocuments: userEnroll.downloadedDocuments,
        grade: userEnroll.grade,
        gpa,
        letterGrade
      };
    } catch (e) {
      console.warn("Offline fallback update progress error:", e);
      return { progress: 50, completedLectures: lectureId ? [lectureId] : [] };
    }
  },

  // 7. Get Lecture Notes
  getLectureNotes(_courseId?: string, lectureId?: string): UdemyNote[] {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_NOTES);
      if (stored) {
        let allNotes: UdemyNote[] = JSON.parse(stored);
        if (lectureId) {
          allNotes = allNotes.filter((n) => n.lectureId === lectureId);
        }
        return allNotes;
      }
    } catch (e) {
      console.warn(e);
    }
    return [
      {
        id: "n-1",
        lectureId: "lec-1-1",
        timestampSeconds: 125,
        timestampFormatted: "02:05",
        content: "Điểm cốt lõi: Auto layout giúp co giãn button & padding tự động khi đổi chữ.",
        createdAt: new Date().toISOString()
      }
    ];
  },

  // Add Note
  addLectureNote(note: { lectureId: string; timestampSeconds: number; timestampFormatted: string; content: string }) {
    const newNote: UdemyNote = {
      id: `note-${Date.now()}`,
      lectureId: note.lectureId,
      timestampSeconds: note.timestampSeconds,
      timestampFormatted: note.timestampFormatted,
      content: note.content,
      createdAt: new Date().toISOString()
    };
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_NOTES);
      const allNotes: UdemyNote[] = stored ? JSON.parse(stored) : [];
      allNotes.unshift(newNote);
      localStorage.setItem(LOCAL_STORAGE_KEY_NOTES, JSON.stringify(allNotes));
    } catch (e) {
      console.warn(e);
    }
    return newNote;
  },

  deleteLectureNote(noteId: string) {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_NOTES);
      if (stored) {
        let allNotes: UdemyNote[] = JSON.parse(stored);
        allNotes = allNotes.filter((n) => n.id !== noteId);
        localStorage.setItem(LOCAL_STORAGE_KEY_NOTES, JSON.stringify(allNotes));
      }
    } catch (e) {
      console.warn(e);
    }
  },

  // 8. Teacher Create Course (Udemy Studio)
  async teacherCreateCourse(payload: Partial<UdemyCourse>): Promise<UdemyCourse> {
    const courseId = payload.id || `course-${Date.now()}`;
    const formatted: UdemyCourse = {
      id: courseId,
      title: payload.title || "Khóa học mới",
      subtitle: payload.subtitle || "",
      description: payload.description || "",
      category: payload.category || "Phát triển",
      subCategory: payload.subCategory || "",
      level: payload.level || "Tất cả cấp độ",
      language: payload.language || "Tiếng Việt",
      duration: `${payload.sections?.length || 1} phần • ${payload.sections?.reduce((acc, sec) => acc + sec.lectures.length, 0) || 1
        } bài giảng`,
      totalHours: payload.totalHours || "2.5 giờ",
      price: payload.price ?? 399000,
      coin: payload.coin ?? 50,
      currency: payload.currency || "VND",
      originalPrice: payload.originalPrice ?? 1699000,
      isFree: payload.isFree || false,
      badge: payload.badge || "Mới",
      rating: 5.0,
      ratingCount: 1,
      studentsCount: 0,
      thumbnail:
        payload.thumbnail ||
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80",
      previewVideoUrl:
        payload.previewVideoUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
      status: "published",
      instructorName: payload.instructorName || "Giảng viên StudyHub",
      instructorTitle: payload.instructorTitle || "Chuyên gia đào tạo",
      instructorAvatar: payload.instructorAvatar || "",
      instructorBio: payload.instructorBio || "Giảng viên có nhiều năm kinh nghiệm thực chiến.",
      whatYouWillLearn: payload.whatYouWillLearn || [
        "Nắm vững các kỹ năng quan trọng nhất",
        "Thực hành qua các bài tập và dự án thực tế"
      ],
      requirements: payload.requirements || ["Máy tính có kết nối Internet"],
      targetAudience: payload.targetAudience || ["Tất cả học viên muốn nâng cao kỹ năng"],
      welcomeMessage: payload.welcomeMessage || "Chào mừng bạn đến với khóa học! Hãy bắt đầu với bài học đầu tiên trong chương trình nhé.",
      congratulationsMessage: payload.congratulationsMessage || "Chúc mừng bạn đã hoàn thành xuất sắc toàn bộ khóa học!",
      primaryTopic: payload.primaryTopic || "",
      finalQuizId: payload.finalQuizId || "",
      finalQuizTitle: payload.finalQuizTitle || "",
      certificate_id: payload.certificate_id || payload.certificateId || undefined,
      certificateId: payload.certificateId || payload.certificate_id || undefined,
      learningRoadmap: payload.learningRoadmap || [
        {
          id: "rm-1",
          phase: "Chặng 1",
          title: "Nền tảng & Thiết lập môi trường",
          duration: "Tuần 1 - 2",
          objectives: ["Cài đặt công cụ", "Nắm vững lý thuyết cốt lõi"]
        },
        {
          id: "rm-2",
          phase: "Chặng 2",
          title: "Kỹ năng thực chiến chuyên sâu",
          duration: "Tuần 3 - 5",
          objectives: ["Xây dựng chức năng thực tế", "Tối ưu hóa hiệu năng"]
        },
        {
          id: "rm-3",
          phase: "Chặng 3",
          title: "Đồ án tốt nghiệp & Triển khai",
          duration: "Tuần 6 - 8",
          objectives: ["Hoàn thành đồ án cuối khóa", "Đánh giá & Nhận chứng chỉ"]
        }
      ],
      sections: payload.sections || [
        {
          id: "sec-new-1",
          title: "Phần 1: Giới thiệu khóa học",
          order: 1,
          lectures: [
            {
              id: "lec-new-1",
              title: "1.1 Giới thiệu tổng quan",
              duration: "04:30",
              durationSeconds: 270,
              videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
              type: "video",
              isPreview: true,
              completed: false,
              resources: []
            }
          ]
        }
      ]
    };

    try {
      const res = await fetch(`${API_URL}/teacher/courses`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ ...formatted, _id: (payload as any)._id || formatted.id })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          formatted.id = json.data._id || json.data.id || formatted.id;
          this.saveLocalCourse(formatted);
          return formatted;
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "Tạo khóa học trên server thất bại");
      }
    } catch (err: any) {
      console.error("Backend course save error:", err);
      // Fallback local only if server is completely offline/unreachable network error
      if (err.message && (err.message.includes("Failed to fetch") || err.message.includes("NetworkError"))) {
        this.saveLocalCourse(formatted);
        return formatted;
      }
      throw err;
    }

    this.saveLocalCourse(formatted);
    return formatted;
  },

  // 9. Teacher Get Courses (Returns ONLY real courses created by teacher, never mock courses)
  async getTeacherCourses(): Promise<UdemyCourse[]> {
    try {
      const res = await fetch(`${API_URL}/teacher/courses`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const list: UdemyCourse[] = json.data.map((c: any) => ({
            id: c._id || c.id,
            title: c.title,
            subtitle: c.subtitle || "",
            description: c.description || "",
            category: c.category || "Phát triển",
            subCategory: c.subCategory || "",
            level: c.level || "Tất cả cấp độ",
            language: c.language || "Tiếng Việt",
            duration: c.duration || "8 tuần",
            totalHours: c.totalHours || "2.5 giờ",
            price: c.price ?? 399000,
            coin: c.coin ?? 50,
            originalPrice: c.originalPrice ?? 1699000,
            isFree: Boolean(c.isFree),
            badge: c.badge || "Mới",
            rating: c.rating || 5.0,
            ratingCount: c.ratingCount || 0,
            studentsCount: Math.max(c.studentsCount || 0, c.enrolledStudents?.length || 0),
            enrolledStudents: c.enrolledStudents || [],
            enrolledCount: Math.max(c.enrolledCount || 0, c.enrolledStudents?.length || 0, c.studentsCount || 0),
            thumbnail: c.thumbnail || "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80",
            previewVideoUrl: c.previewVideoUrl || "",
            status: c.status || "published",
            instructorName: c.instructorName || c.created_by?.full_name || "Giảng viên",
            instructorTitle: c.instructorTitle || "Chuyên gia đào tạo",
            instructorAvatar: c.instructorAvatar || "",
            instructorBio: c.instructorBio || "",
            welcomeMessage: c.welcomeMessage || "",
            congratulationsMessage: c.congratulationsMessage || "",
            primaryTopic: c.primaryTopic || "",
            whatYouWillLearn: c.whatYouWillLearn || [],
            requirements: c.requirements || [],
            targetAudience: c.targetAudience || [],
            sections: c.sections || [],
            certificate_id: c.certificate_id || c.certificateId || undefined,
            certificateId: c.certificateId || c.certificate_id || undefined
          }));
          return list;
        }
      }
    } catch (err) {
      console.warn("Backend getTeacherCourses fallback:", err);
    }
    return this.getLocalTeacherCoursesOnly();
  },

  // 10. Teacher Update Course
  async updateCourse(courseId: string, payload: Partial<UdemyCourse>): Promise<UdemyCourse> {
    try {
      const res = await fetch(`${API_URL}/teacher/courses/${courseId}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const c = json.data;
          const updated: UdemyCourse = {
            id: c._id || courseId,
            title: c.title,
            subtitle: c.subtitle || "",
            description: c.description || "",
            category: c.category,
            subCategory: c.subCategory,
            level: c.level,
            language: c.language,
            duration: c.duration,
            totalHours: c.totalHours,
            price: c.price,
            originalPrice: c.originalPrice,
            isFree: c.isFree,
            badge: c.badge,
            rating: c.rating,
            ratingCount: c.ratingCount,
            studentsCount: c.studentsCount,
            thumbnail: c.thumbnail,
            previewVideoUrl: c.previewVideoUrl,
            status: c.status,
            instructorName: c.instructorName,
            instructorTitle: c.instructorTitle,
            instructorAvatar: c.instructorAvatar,
            instructorBio: c.instructorBio,
            whatYouWillLearn: c.whatYouWillLearn || [],
            requirements: c.requirements || [],
            targetAudience: c.targetAudience || [],
            sections: c.sections || [],
            certificate_id: c.certificate_id || c.certificateId || payload.certificate_id || payload.certificateId || undefined,
            certificateId: c.certificateId || c.certificate_id || payload.certificateId || payload.certificate_id || undefined
          };
          this.saveLocalCourse(updated);
          return updated;
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "Cập nhật khóa học trên server thất bại");
      }
    } catch (err: any) {
      console.error("Backend updateCourse error:", err);
      if (err.message && (err.message.includes("Failed to fetch") || err.message.includes("NetworkError"))) {
        const list = this.getAllLocalCourses();
        const existingIndex = list.findIndex((c) => c.id === courseId);
        if (existingIndex >= 0) {
          const updated = { ...list[existingIndex], ...payload };
          this.saveLocalCourse(updated);
          return updated;
        }
        return payload as UdemyCourse;
      }
      throw err;
    }

    const list = this.getAllLocalCourses();
    const existingIndex = list.findIndex((c) => c.id === courseId);
    if (existingIndex >= 0) {
      const updated = { ...list[existingIndex], ...payload };
      this.saveLocalCourse(updated);
      return updated;
    }
    return payload as UdemyCourse;
  },

  // 11. Teacher Delete Course
  async deleteCourse(courseId: string): Promise<{ success: boolean; message: string }> {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/teacher/courses/${courseId}`, {
        method: "DELETE",
        headers: getHeaders()
      });
    } catch (err) {
      console.warn("Backend deleteCourse fallback:", err);
      this.deleteLocalCourse(courseId);
      return { success: true, message: "Đã xóa khóa học thành công" };
    }

    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) {
      this.deleteLocalCourse(courseId);
      return json;
    }

    throw new Error(json?.message || "Không thể xóa khóa học!");
  },

  deleteLocalCourse(courseId: string) {
    try {
      const list = this.getAllLocalCourses().filter((c) => c.id !== courseId);
      localStorage.setItem(LOCAL_STORAGE_KEY_COURSES, JSON.stringify(list));

      const tList = this.getLocalTeacherCoursesOnly().filter((c) => c.id !== courseId);
      localStorage.setItem("studyhub_teacher_created_courses_v2", JSON.stringify(tList));
    } catch (e) {
      console.warn(e);
    }
  },

  // 12. Submit Course Review (after completion)
  async submitCourseReview(
    courseId: string,
    payload: { rating: number; comment: string }
  ): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${API_URL}/student/courses/${courseId}/review`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        return json;
      }
    } catch (err) {
      console.warn("submitCourseReview fallback:", err);
    }
    return { success: true, message: "Cảm ơn bạn đã đánh giá khóa học!" };
  },

  // 13. Get User Earned Badges dynamically from real database API
  async getUserBadges(): Promise<{
    id: string;
    courseId: string;
    courseTitle: string;
    grade: number;
    letterGrade: string;
    gpa: number;
    type: string;
    emoji: string;
    date: string;
    badgeBg: string;
  }[]> {
    try {
      const res = await fetch(`${API_URL}/certificates/issued/my`, {
        headers: getHeaders()
      });
      if (!res.ok) return [];
      const json = await res.json();
      if (!json.success || !Array.isArray(json.data)) return [];

      return json.data
        .filter((c: any) => c.cert_type === "course")
        .map((c: any) => {
          const lg = c.letter_grade || "A";
          const isGold = lg === "A+" || lg === "A";
          const isSilver = lg === "B+" || lg === "B";
          const isBronze = lg === "C+" || lg === "C" || lg === "D+" || lg === "D";
          const badgeEmoji = isGold ? "🥇" : isSilver ? "🥈" : isBronze ? "🥉" : "💪";
          const type = isGold ? "Xuất sắc" : lg === "B+" ? "Giỏi" : lg === "B" ? "Khá giỏi" : lg.startsWith("C") ? "Khá" : "Đạt";
          const badgeBg = isGold
            ? "border-amber-200 bg-amber-50/60 text-amber-800"
            : isSilver
            ? "border-[#0056D2]/20 bg-blue-50/60 text-[#0056D2]"
            : isBronze
            ? "border-slate-200 bg-slate-100/60 text-slate-800"
            : "border-emerald-200 bg-emerald-50/60 text-emerald-800";

          return {
            id: c._id,
            courseId: c.reference_id,
            courseTitle: c.reference_title,
            grade: c.grade ?? 0,
            letterGrade: lg,
            gpa: c.gpa ?? 0,
            type,
            emoji: badgeEmoji,
            date: c.issue_date ? new Date(c.issue_date).toLocaleDateString("vi-VN") : "Hôm nay",
            badgeBg,
            instructorName: c.issuer_name,
            certificateId: c.certificate_template_id?._id || c.certificate_template_id,
            tokenId: c.token_id,
            txHash: c.tx_hash,
          };
        });
    } catch (err) {
      console.warn("getUserBadges error:", err);
      return [];
    }
  }
};

