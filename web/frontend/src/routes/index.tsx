import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { CourseLayout } from "@/components/course/CourseLayout";
import LoginPage from "@/pages/auth/LoginPage";
import RegisterPage from "@/pages/auth/RegisterPage";
import NotFoundPage from "@/pages/common/NotFoundPage";
import VerifyPage from "@/pages/verify/VerifyPage";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Dynamically imported routes from respective route configs
import { studentRoutes } from "./student.routes";
import { teacherRoutes } from "./teacher.routes";
import { adminRoutes } from "./admin.routes";

// Udemy LMS Specific Views
import UdemyCourseLandingPage from "@/pages/course/UdemyCourseLandingPage";
import CourseCheckoutPage from "@/pages/payment/CourseCheckoutPage";
import MoMoPaymentResultPage from "@/pages/payment/MoMoPaymentResultPage";
import MoMoSandboxSimulatorPage from "@/pages/payment/MoMoSandboxSimulatorPage";

// Course Layout Specific Views (Chapter-based learning)
import CoursePostsPage from "@/pages/course/CoursePostsPage";
import { CourseOverviewPage } from "@/pages/course/CourseOverviewPage";
import LessonPostDetailPage from "@/pages/course/LessonPostDetailPage";
import CourseDocumentsPage from "@/pages/course/CourseDocumentsPage";
import CourseFlashcardsPage from "@/pages/course/CourseFlashcardsPage";
import FlashcardDetailPage from "@/pages/flashcard/FlashcardDetailPage";
import CourseQuizzesPage from "@/pages/course/CourseQuizzesPage";
import CourseSummaryPage from "@/pages/course/CourseSummaryPage";
import QuizPage from "@/pages/quiz/QuizPage";
import QuizResultPage from "@/pages/quiz/QuizResultPage";
import CourseMembersPage, { CourseAIPage, CourseDiscussionPage } from "@/pages/course/CourseMembersPage";
import TeacherCourseListPage from "@/pages/course/TeacherCourseListPage";
import TeacherCourseCreatePage from "@/pages/course/TeacherCourseCreatePage";

import { useAuth } from "@/context/AuthContext";

function RootRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === "teacher") {
    return <Navigate to="/teacher" replace />;
  }
  if (user.role === "admin") {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/student/courses" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<RootRedirect />} />

      {/* Student Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRole="student">
            <AppLayout role="student" />
          </ProtectedRoute>
        }
      >
        {studentRoutes.map((route) => (
          <Route
            key={route.path}
            index={route.index}
            path={route.path || undefined}
            element={
              (route as any).protected ? (
                <ProtectedRoute allowedRole="student">
                  <route.component />
                </ProtectedRoute>
              ) : (
                <route.component />
              )
            }
          />
        ))}
        {/* Udemy Course Landing Page inside student layout */}
        <Route path="courses/:courseId/detail" element={<UdemyCourseLandingPage />} />
        <Route
          path="courses/:courseId/checkout"
          element={
            <ProtectedRoute allowedRole="student">
              <CourseCheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="checkout"
          element={
            <ProtectedRoute allowedRole="student">
              <CourseCheckoutPage />
            </ProtectedRoute>
          }
        />
      </Route>


      <Route
        path="/payment/momo/result"
        element={<MoMoPaymentResultPage />}
      />
      <Route
        path="/payment/momo/simulator"
        element={<MoMoSandboxSimulatorPage />}
      />

      <Route
        path="/student/courses/:courseId/learn"
        element={<Navigate to="../posts" relative="path" replace />}
      />

      {/* Course View — chapter-based learning (separate layout) */}
      <Route
        path="/student/courses/:courseId"
        element={
          <ProtectedRoute allowedRole="student">
            <CourseLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<CourseOverviewPage />} />
        <Route path="posts" element={<CoursePostsPage />} />
        <Route path="posts/:postId" element={<LessonPostDetailPage />} />
        <Route path="documents" element={<CourseDocumentsPage />} />
        <Route path="flashcards" element={<CourseFlashcardsPage />} />
        <Route path="flashcards/:id" element={<FlashcardDetailPage />} />
        <Route path="quizzes" element={<CourseQuizzesPage />} />
        <Route path="quizzes/:id" element={<QuizPage />} />
        <Route path="quizzes/:id/result" element={<QuizResultPage />} />
        <Route path="summary" element={<CourseSummaryPage />} />
        <Route path="members" element={<CourseMembersPage />} />
        <Route path="discussion" element={<CourseDiscussionPage />} />
        <Route path="ai" element={<CourseAIPage />} />
        <Route path="results" element={<NotFoundPage title="Kết quả học tập (404)" />} />
        <Route path="notifications" element={<NotFoundPage title="Thông báo khóa học (404)" />} />
        <Route path="settings" element={<NotFoundPage title="Cài đặt khóa học (404)" />} />
      </Route>

      {/* Teacher Routes (Protected for Teacher and Admin roles) */}
      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRole={["teacher", "admin"]}>
            <AppLayout role="teacher" />
          </ProtectedRoute>
        }
      >
        {teacherRoutes.map((route) => (
          <Route
            key={route.path}
            index={route.index}
            path={route.path || undefined}
            element={<route.component />}
          />
        ))}
        <Route path="courses" element={<TeacherCourseListPage />} />
        <Route path="courses/new" element={<TeacherCourseCreatePage />} />
        <Route path="courses/:courseId/edit" element={<TeacherCourseCreatePage />} />
        <Route path="courses/edit/:courseId" element={<TeacherCourseCreatePage />} />
        <Route path="lessons" element={<NotFoundPage title="Quản lý bài học (404)" />} />
        <Route path="profile" element={<NotFoundPage title="Hồ sơ cá nhân (404)" />} />
        <Route path="settings" element={<NotFoundPage title="Cài đặt giảng viên (404)" />} />
      </Route>

      {/* Teacher Course Direct Access Redirect (e.g. /teacher/courses/:courseId -> /teacher/courses/:courseId/edit) */}
      <Route
        path="/teacher/courses/:courseId"
        element={
          <ProtectedRoute allowedRole={["teacher", "admin"]}>
            <Navigate to="edit" replace />
          </ProtectedRoute>
        }
      />

      {/* Admin Routes (Protected for Admin role) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRole="admin">
            <AppLayout role="admin" />
          </ProtectedRoute>
        }
      >
        {adminRoutes.map((route) => (
          <Route
            key={route.path}
            index={route.index}
            path={route.path || undefined}
            element={<route.component />}
          />
        ))}
        <Route path="roles" element={<NotFoundPage title="Phân quyền RBAC (404)" />} />
        <Route path="profile" element={<NotFoundPage title="Hồ sơ quản trị (404)" />} />
        <Route path="categories" element={<NotFoundPage title="Quản lý danh mục (404)" />} />
      </Route>

      {/* Public: Certificate Verification */}
      <Route path="/verify" element={<VerifyPage />} />
      <Route path="/verify/:id" element={<VerifyPage />} />

      {/* 404 Wildcard Route */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

