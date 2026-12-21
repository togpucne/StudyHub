import TeacherDashboard from "@/pages/user/TeacherDashboard";
import TeacherCourses from "@/pages/course/TeacherCourseListPage";
import TeacherCourseCreate from "@/pages/course/TeacherCourseCreatePage";
import QuestionBankPage from "@/pages/questionBank/QuestionBankPage";
import { TeacherAnalyticsPage, TeacherStudentsPage } from "@/pages/ai/AIGenerator";
import TeacherAIAssistantPage from "@/pages/teacher/TeacherAIAssistantPage";
import MaterialsPage from "@/pages/course/MaterialsPage";
import FlashcardsPage from "@/pages/flashcard/FlashcardsPage";
import FlashcardCreatePage from "@/pages/flashcard/FlashcardCreatePage";
import FlashcardDetailPage from "@/pages/flashcard/FlashcardDetailPage";
import FlashcardEditPage from "@/pages/flashcard/FlashcardEditPage";
import TeacherQuizzesPage from "@/pages/quiz/TeacherQuizzes";
import ProfilePage from "@/pages/user/ProfilePage";
import TeacherSubjects from "@/pages/course/SubjectsPage";
import TeacherNotificationPage from "@/pages/notification/TeacherNotificationPage";
import TeacherCertificateListPage from "@/pages/teacher/certificate/TeacherCertificateListPage";
import CertificateDesignEditor from "@/pages/teacher/certificate/CertificateDesignEditor";
import TeacherChatPage from "@/pages/teacher/TeacherChatPage";

import TeacherWalletPage from "@/pages/wallet/TeacherWalletPage";
import TeacherRevenuePage from "@/pages/wallet/TeacherRevenuePage";
import TeacherLearningResultsPage from "@/pages/teacher/TeacherLearningResultsPage";
import TeacherFieldsPage from "@/pages/course/TeacherFieldsPage";
import TeacherMonthlyExamsPage from "@/pages/teacher/TeacherMonthlyExamsPage";
import TeacherChallengesPage from "@/pages/teacher/TeacherChallengesPage";
import React from "react";
import { Navigate } from "react-router-dom";

function TeacherAICourseProposalsRedirect() {
  return React.createElement(Navigate, { to: "/teacher/courses", replace: true });
}

export const teacherRoutes = [
  { path: "", component: TeacherDashboard, index: true },
  { path: "subjects", component: TeacherSubjects },
  { path: "fields", component: TeacherFieldsPage },
  { path: "courses", component: TeacherCourses },
  { path: "courses/new", component: TeacherCourseCreate },
  { path: "courses/:courseId/edit", component: TeacherCourseCreate },
  { path: "courses/edit/:courseId", component: TeacherCourseCreate },
  { path: "ai-course-proposals", component: TeacherAICourseProposalsRedirect },
  { path: "questions", component: QuestionBankPage },

  { path: "learning-results", component: TeacherLearningResultsPage },
  { path: "quizzes", component: TeacherQuizzesPage },
  { path: "monthly-exams", component: TeacherMonthlyExamsPage },
  { path: "challenges", component: TeacherChallengesPage },
  { path: "wallet", component: TeacherWalletPage },
  { path: "revenue", component: TeacherRevenuePage },
  { path: "chat", component: TeacherChatPage },
  { path: "certificates", component: TeacherCertificateListPage },
  { path: "certificates/new", component: CertificateDesignEditor },
  { path: "certificates/edit/:id", component: CertificateDesignEditor },
  { path: "students", component: TeacherStudentsPage },
  { path: "ai", component: TeacherAIAssistantPage },
  { path: "analytics", component: TeacherAnalyticsPage },
  { path: "materials", component: MaterialsPage },
  { path: "flashcards", component: FlashcardsPage },
  { path: "flashcards/create", component: FlashcardCreatePage },
  { path: "flashcards/edit/:id", component: FlashcardEditPage },
  { path: "flashcards/:id", component: FlashcardDetailPage },
  { path: "notifications", component: TeacherNotificationPage },
  { path: "profile", component: ProfilePage },
  { path: "settings", component: ProfilePage },
  { path: "change-password", component: ProfilePage },
];


