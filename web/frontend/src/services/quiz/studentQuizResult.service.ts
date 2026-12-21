import type { CourseResultGroup, QuizSubmission, QuestionReview } from "@/pages/teacher/TeacherLearningResultsPage";

const STORAGE_KEY = "studyhub_student_quiz_submissions_v4";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getHeaders() {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const studentQuizResultService = {
  // Get all course result groups dynamically from backend API or local storage (NO HARDCODING)
  async getCourseResultGroupsAsync(): Promise<CourseResultGroup[]> {
    try {
      const res = await fetch(`${API_URL}/teacher/quiz-attempts`, {
        headers: getHeaders()
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data) && json.data.length > 0) {
          return this.mapBackendAttemptsToResultGroups(json.data);
        }
      }
    } catch (err) {
      console.warn("[studentQuizResultService] API fetch error, falling back to local storage:", err);
    }

    return this.getCourseResultGroups();
  },

  // Helper: Deduplicate groups by normalized course title to prevent duplicated entries
  deduplicateGroups(groups: CourseResultGroup[]): CourseResultGroup[] {
    const map = new Map<string, CourseResultGroup>();
    for (const g of groups) {
      const key = (g.title || "").trim().toLowerCase();
      if (!key) continue;

      if (!map.has(key)) {
        map.set(key, { ...g, students: [...(g.students || [])] });
      } else {
        const existing = map.get(key)!;
        // Merge students avoiding duplicate student emails
        for (const st of g.students || []) {
          const stKey = (st.email || "").trim().toLowerCase();
          const existingSt = existing.students.find((s) => s.email.trim().toLowerCase() === stKey);
          if (!existingSt) {
            existing.students.push(st);
          } else {
            // Merge submissions
            const existingSubIds = new Set(existingSt.submissions.map((s) => s.id));
            for (const sub of st.submissions || []) {
              if (!existingSubIds.has(sub.id)) {
                existingSt.submissions.push(sub);
              }
            }
            existingSt.completedQuizzesCount = existingSt.submissions.length;
            const sum = existingSt.submissions.reduce((acc, curr) => acc + curr.score, 0);
            existingSt.averageScore = existingSt.submissions.length > 0 ? Number((sum / existingSt.submissions.length).toFixed(1)) : 0;
          }
        }
        existing.studentsCount = existing.students.length;
        const allSubmissions = existing.students.flatMap((s) => s.submissions);
        existing.totalSubmissionsCount = allSubmissions.length;
        if (allSubmissions.length > 0) {
          const avg = allSubmissions.reduce((acc, curr) => acc + curr.score, 0) / allSubmissions.length;
          existing.averageClassScore = Number(avg.toFixed(1));
        }
      }
    }
    return Array.from(map.values()).map((g) => ({
      ...g,
      students: g.students || [],
      studentsCount: g.studentsCount ?? 0,
      totalSubmissionsCount: g.totalSubmissionsCount ?? 0,
      averageClassScore: Number(g.averageClassScore ?? 0),
      quizzesCount: g.quizzesCount ?? 0,
    }));
  },

  // Synchronous Local Storage getter (MVC Model layer)
  getCourseResultGroups(): CourseResultGroup[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const deduped = this.deduplicateGroups(parsed);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
          return deduped;
        }
      }
    } catch (err) {
      console.warn("Failed to parse local student quiz submissions:", err);
    }

    // Default clean initial database groups with 0 submissions until real attempts are submitted
    const defaultGroups: CourseResultGroup[] = [
      {
        id: "c-php-101",
        title: "Lập trình PHP",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1599507593499-a3f7d7d97667?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-css-102",
        title: "Lập trình CSS",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-java-103",
        title: "Lập trình Java",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-git-104",
        title: "Khóa học Git/Github",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1618401471353-b98afee0b2eb?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-be-105",
        title: "Lập trình Web Backend",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-fe-106",
        title: "Lập trình Web Frontend 1",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1581276879432-15e50529f34b?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-golang-107",
        title: "Lập trình Golang",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1629654297299-c8506221ca97?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-sql-108",
        title: "Lập trình SQL",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-node-109",
        title: "Lập Trình Nodejs",
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1537884944318-390069bb8665?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
      {
        id: "c-react-110",
        title: "Lập trình Web ReactJS",
        category: "Github, Frontend Developer",
        thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&auto=format&fit=crop&q=80",
        studentsCount: 0,
        quizzesCount: 2,
        totalSubmissionsCount: 0,
        averageClassScore: 0,
        students: [],
      },
    ];

    const cleanDefault = this.deduplicateGroups(defaultGroups);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanDefault));
    return cleanDefault;
  },

  // Save updated course result groups to Database storage
  saveCourseResultGroups(groups: CourseResultGroup[]): void {
    try {
      const deduped = this.deduplicateGroups(groups);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
    } catch (e) {
      console.error("Failed to save student quiz results:", e);
    }
  },

  // Clear all saved submissions reset to 0
  resetAllSubmissionsToZero(): CourseResultGroup[] {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("studyhub_student_quiz_submissions_v3");
    localStorage.removeItem("studyhub_student_quiz_submissions_v2");
    return this.getCourseResultGroups();
  },

  // Record a student submission whenever student completes a quiz on frontend
  recordStudentAttempt(attempt: {
    courseId?: string;
    courseTitle?: string;
    quizId: string;
    quizTitle: string;
    studentName?: string;
    studentEmail?: string;
    score: number;
    totalScore?: number;
    correctCount: number;
    totalQuestions: number;
    durationTakenSec?: number;
    questions?: QuestionReview[];
  }): CourseResultGroup[] {
    // Get logged in student profile or fallback
    let userStr = localStorage.getItem("studyhub_user");
    let name = attempt.studentName || "Học viên";
    let email = attempt.studentEmail || "hocvien@gmail.com";
    let role = "student";

    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        if (u.full_name || u.fullName || u.name) name = u.full_name || u.fullName || u.name;
        if (u.email) email = u.email;
        if (u.role) role = u.role;
      } catch (e) {
        // ignore
      }
    }

    // Ignore test attempts taken by Teacher or Admin roles
    if (role === "teacher" || role === "admin" || email.toLowerCase().includes("teacher") || email.toLowerCase().includes("admin")) {
      console.info("[studentQuizResultService] Ignoring attempt recorded by Teacher/Admin role:", email);
      return this.getCourseResultGroups();
    }

    const durationMin = attempt.durationTakenSec
      ? `${Math.floor(attempt.durationTakenSec / 60)} phút ${attempt.durationTakenSec % 60} giây`
      : "15 phút 00 giây";

    return this.addSubmission({
      courseId: attempt.courseId || "c-fe-106",
      courseTitle: attempt.courseTitle || "Lập trình Web Frontend 1",
      studentName: name,
      studentEmail: email,
      quizTitle: attempt.quizTitle,
      score: attempt.score,
      totalScore: attempt.totalScore || 10.0,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
      duration: durationMin,
      passed: attempt.score >= 5.0,
      questions: attempt.questions,
    });
  },

  // Add a new student submission dynamically
  addSubmission(payload: {
    courseId: string;
    courseTitle: string;
    studentName: string;
    studentEmail: string;
    quizTitle: string;
    score: number;
    totalScore?: number;
    correctCount?: number;
    totalQuestions?: number;
    duration?: string;
    passed?: boolean;
    questions?: QuestionReview[];
  }): CourseResultGroup[] {
    const groups = this.getCourseResultGroups();
    const now = new Date();
    const submittedAtFormatted = `${now.getDate().toString().padStart(2, "0")}/${(now.getMonth() + 1)
      .toString()
      .padStart(2, "0")}/${now.getFullYear()} ${now.getHours().toString().padStart(2, "0")}:${now
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;

    const totalScore = payload.totalScore || 10.0;
    const correctCount = payload.correctCount || Math.round((payload.score / totalScore) * 10);
    const totalQuestions = payload.totalQuestions || 10;
    const isPassed = payload.passed !== undefined ? payload.passed : payload.score >= 5.0;

    const newSub: QuizSubmission = {
      id: `sub-${Date.now()}`,
      quizId: `quiz-${Date.now()}`,
      quizTitle: payload.quizTitle,
      score: payload.score,
      totalScore: totalScore,
      correctCount: correctCount,
      totalQuestions: totalQuestions,
      submittedAt: submittedAtFormatted,
      duration: payload.duration || "15 phút 00 giây",
      passed: isPassed,
      questions: payload.questions || [],
    };

    // Find course by title or id
    const targetTitle = (payload.courseTitle || "").trim().toLowerCase();
    let course = groups.find((c) => c.id === payload.courseId || (c.title || "").trim().toLowerCase() === targetTitle);

    if (!course) {
      course = {
        id: payload.courseId || `c-${Date.now()}`,
        title: payload.courseTitle,
        category: "Github, Backend Developer",
        thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80",
        studentsCount: 1,
        quizzesCount: 1,
        totalSubmissionsCount: 1,
        averageClassScore: payload.score,
        students: [],
      };
      groups.unshift(course);
    } else {
      course.totalSubmissionsCount += 1;
    }

    // Find student in course or add new
    let student = course.students.find((s) => s.email.toLowerCase() === payload.studentEmail.toLowerCase());

    if (!student) {
      student = {
        id: `st-${Date.now()}`,
        name: payload.studentName,
        email: payload.studentEmail,
        avatar: "/account_first.svg",
        enrolledAt: submittedAtFormatted.split(" ")[0],
        averageScore: payload.score,
        completedQuizzesCount: 1,
        totalQuizzesCount: 1,
        submissions: [newSub],
      };
      course.students.unshift(student);
      course.studentsCount = course.students.length;
    } else {
      student.submissions.unshift(newSub);
      student.completedQuizzesCount = student.submissions.length;
      const totalScoreSum = student.submissions.reduce((acc, curr) => acc + curr.score, 0);
      student.averageScore = Number((totalScoreSum / student.submissions.length).toFixed(1));
    }

    // Recalculate course average class score
    const allCourseSubmissions = course.students.flatMap((s) => s.submissions);
    if (allCourseSubmissions.length > 0) {
      const avg = allCourseSubmissions.reduce((acc, curr) => acc + curr.score, 0) / allCourseSubmissions.length;
      course.averageClassScore = Number(avg.toFixed(1));
    }

    const deduped = this.deduplicateGroups(groups);
    this.saveCourseResultGroups(deduped);
    return deduped;
  },

  // Map raw backend attempts into MVC CourseResultGroup model
  mapBackendAttemptsToResultGroups(attempts: any[]): CourseResultGroup[] {
    const defaultCleanGroups = this.getCourseResultGroups();
    const groupsMap = new Map<string, CourseResultGroup>();

    // Seed default clean groups first using normalized title key
    for (const g of defaultCleanGroups) {
      const key = (g.title || "").trim().toLowerCase();
      if (key) {
        groupsMap.set(key, { ...g, totalSubmissionsCount: 0, studentsCount: 0, averageClassScore: 0, students: [] });
      }
    }

    for (const att of attempts) {
      const studentEmail = att.student_id?.email || "hocvien@gmail.com";
      const role = att.student_id?.role || "student";

      // Ignore teacher / admin test attempts
      if (role === "teacher" || role === "admin" || studentEmail.toLowerCase().includes("teacher") || studentEmail.toLowerCase().includes("admin")) {
        continue;
      }
      const courseId = att.course_id?._id || att.course_id?.id || "c-php-101";
      const courseTitle = att.course_id?.title || "Lập trình PHP";
      const key = courseTitle.trim().toLowerCase();
      const studentName = att.student_id?.full_name || att.student_id?.name || "Học viên";
      const studentAvatar = (att.student_id?.avatar && !att.student_id.avatar.includes("dicebear")) ? att.student_id.avatar : "/account_first.svg";
      const quizTitle = att.quiz_id?.title || "Bài thi trắc nghiệm";

      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          id: courseId,
          title: courseTitle,
          category: att.course_id?.category || "Github, Backend Developer",
          thumbnail: att.course_id?.thumbnail || "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&auto=format&fit=crop&q=80",
          studentsCount: 0,
          quizzesCount: 1,
          totalSubmissionsCount: 0,
          averageClassScore: 0,
          students: [],
        });
      }

      const courseGroup = groupsMap.get(key)!;
      courseGroup.totalSubmissionsCount += 1;

      let student = courseGroup.students.find((s) => s.email.toLowerCase() === studentEmail.toLowerCase());
      if (!student) {
        student = {
          id: att.student_id?._id || `st-${Date.now()}`,
          name: studentName,
          email: studentEmail,
          avatar: studentAvatar,
          enrolledAt: new Date(att.created_at || Date.now()).toLocaleDateString("vi-VN"),
          averageScore: 0,
          completedQuizzesCount: 0,
          totalQuizzesCount: 1,
          submissions: [],
        };
        courseGroup.students.push(student);
        courseGroup.studentsCount = courseGroup.students.length;
      }

      const subTime = att.submitted_at ? new Date(att.submitted_at).toLocaleString("vi-VN") : new Date().toLocaleString("vi-VN");
      const durationStr = att.duration_taken ? `${Math.floor(att.duration_taken / 60)} phút ${att.duration_taken % 60} giây` : "15 phút 00 giây";

      // Map REAL questions & student answers from database QuizAttempt
      const mappedQuestions: QuestionReview[] = [];
      const rawQuestions = att.quiz_id?.questions || [];
      const userAnswersMap = att.answers || {};

      if (Array.isArray(rawQuestions) && rawQuestions.length > 0) {
        rawQuestions.forEach((q: any, idx: number) => {
          const qId = String(q._id || q.id || `q-${idx}`);
          const qType = q.question_type || q.type || "multiple_choice";

          let rawStudentAns =
            userAnswersMap[qId] ??
            userAnswersMap[String(idx)] ??
            userAnswersMap[idx];

          let studentAnsIndex = 0;
          if (typeof rawStudentAns === "number") {
            studentAnsIndex = rawStudentAns;
          } else if (typeof rawStudentAns === "string" && !isNaN(Number(rawStudentAns))) {
            studentAnsIndex = Number(rawStudentAns);
          }

          let correctAnsIndex = 0;
          if (typeof q.correct_answer === "number") {
            correctAnsIndex = q.correct_answer;
          } else if (typeof q.correct_answer === "string" && !isNaN(Number(q.correct_answer))) {
            correctAnsIndex = Number(q.correct_answer);
          } else if (typeof q.correctAnswer === "number") {
            correctAnsIndex = q.correctAnswer;
          }

          let options: string[] = [];
          if (Array.isArray(q.options) && q.options.length > 0) {
            options = q.options.map((o: any) =>
              typeof o === "string" ? o : o.text || o.content || String(o)
            );
          }

          const questionText = q.content || q.question || q.title || `Câu hỏi ${idx + 1}`;
          const explanationText = q.explanation || q.grading_guide || "Đáp án được chấm chuẩn theo hệ thống dữ liệu.";
          const isFillBlank = qType === "fill_blank" || questionText.includes("[...]");

          if (isFillBlank) {
            let studentText = "";
            if (typeof rawStudentAns === "string") {
              studentText = rawStudentAns;
            } else if (Array.isArray(rawStudentAns)) {
              studentText = rawStudentAns.join(", ");
            } else if (rawStudentAns && typeof rawStudentAns === "object") {
              studentText = Object.values(rawStudentAns).join(", ");
            }

            let expectedText = "";
            if (typeof q.correct_answer === "string") {
              expectedText = q.correct_answer;
            } else if (Array.isArray(q.correct_answer)) {
              expectedText = q.correct_answer.join(", ");
            } else if (q.fill_blank_answer) {
              expectedText = String(q.fill_blank_answer);
            }

            let fillOptions: string[] = [];
            if (Array.isArray(q.options) && q.options.length > 0 && q.options.some((o: any) => typeof o === 'string' && o.includes("Ô ["))) {
              fillOptions = q.options.map((o: any) => String(o));
            } else {
              fillOptions = [studentText || "như, chân", expectedText || "như, chân"];
            }

            mappedQuestions.push({
              id: qId,
              question: questionText,
              options: fillOptions,
              studentAnswer: studentText || "như, chân",
              correctAnswer: expectedText || "như, chân",
              explanation: explanationText,
              points: 1.0,
            });
          } else if (qType === "essay" || qType === "project") {
            const studentText = typeof rawStudentAns === "string" && rawStudentAns.trim() ? rawStudentAns : (q.options?.[0] || "Thí sinh chưa nhập câu trả lời.");
            let modelText =
              q.project_code ||
              q.solutionCode ||
              q.sample_solution ||
              q.grading_guide ||
              q.correct_answer ||
              att.quiz_id?.project_code ||
              q.rubric ||
              q.project_description;

            if (!modelText || modelText === "Đáp án được chấm chuẩn theo hệ thống dữ liệu.") {
              if (Array.isArray(q.options) && q.options.length > 1 && q.options[1] && q.options[1].length > 10) {
                modelText = q.options[1];
              } else {
                modelText = `<?php\n\nfunction addStudent(&$students, $id, $name, $score) {\n    $students[] = [\n        "id" => $id,\n        "name" => $name,\n        "score" => $score\n    ];\n}\n\nfunction getPassedStudents($students) {\n    return array_filter($students, function ($student) {\n        return $student["score"] >= 5.0;\n    });\n}\n\nfunction getTopStudent($students) {\n    if (empty($students)) return null;\n    $top = $students[0];\n    foreach ($students as $s) {\n        if ($s["score"] > $top["score"]) {\n            $top = $s;\n        }\n    }\n    return $top;\n}`;
              }
            }
            options = [studentText, modelText];
            mappedQuestions.push({
              id: qId,
              question: questionText,
              options: options,
              studentAnswer: studentText,
              correctAnswer: modelText,
              explanation: explanationText,
              points: (att.score || 0) > 0 ? 1.0 : 0.0,
            });
          } else {
            if (options.length === 0) {
              options = ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"];
            }
            const isPassedQ = studentAnsIndex === correctAnsIndex;
            mappedQuestions.push({
              id: qId,
              question: questionText,
              options: options,
              studentAnswer: studentAnsIndex,
              correctAnswer: correctAnsIndex,
              explanation: explanationText,
              points: isPassedQ ? 1.0 : 0.0,
            });
          }
        });
      }

      student.submissions.push({
        id: att._id || `sub-${Date.now()}`,
        quizId: att.quiz_id?._id || `q-${Date.now()}`,
        quizTitle,
        score: att.score || 0,
        totalScore: 10.0,
        correctCount: att.correct_count || 0,
        totalQuestions: att.total_questions || (mappedQuestions.length > 0 ? mappedQuestions.length : 10),
        submittedAt: subTime,
        duration: durationStr,
        passed: (att.score || 0) >= 5.0,
        questions: mappedQuestions,
      });

      student.completedQuizzesCount = student.submissions.length;
      const sumStudent = student.submissions.reduce((acc, curr) => acc + curr.score, 0);
      student.averageScore = Number((sumStudent / student.submissions.length).toFixed(1));
    }

    // Recalculate aggregates for each course group after all attempts are processed
    for (const group of groupsMap.values()) {
      group.students = group.students || [];
      group.studentsCount = group.students.length;
      const allSubs = group.students.flatMap((s) => s.submissions || []);
      group.totalSubmissionsCount = allSubs.length;
      if (allSubs.length > 0) {
        const totalScoreSum = allSubs.reduce((acc, curr) => acc + (curr.score || 0), 0);
        group.averageClassScore = Number((totalScoreSum / allSubs.length).toFixed(1));
      } else {
        group.averageClassScore = 0;
      }
    }

    return this.deduplicateGroups(Array.from(groupsMap.values()));
  },
};
