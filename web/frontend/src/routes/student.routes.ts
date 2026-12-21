import StudentDashboard from "@/pages/user/StudentDashboard";
import SubjectsPage from "@/pages/course/StudentSubjectsPage";
import StudentCourses from "@/pages/course/StudentCoursesPage";
import MyCoursesPage from "@/pages/course/MyCoursesPage";
import QuizzesListPage, { DiscussionPage, LessonsListPage } from "@/pages/quiz/QuizzesListPage";
import QuizHistoryPage from "@/pages/quiz/QuizHistoryPage";
import QuizResultsPage from "@/pages/quiz/QuizResultsPage";
import QuizPage from "@/pages/quiz/QuizPage";
import QuizResultPage from "@/pages/quiz/QuizResultPage";
import FlashcardsPage from "@/pages/flashcard/FlashcardsPage";
import FlashcardCreatePage from "@/pages/flashcard/FlashcardCreatePage";
import FlashcardDetailPage from "@/pages/flashcard/FlashcardDetailPage";
import FlashcardEditPage from "@/pages/flashcard/FlashcardEditPage";
import NotificationsPage from "@/pages/user/NotificationsPage";
import ProfilePage from "@/pages/user/ProfilePage";
import StudyHubLevelPage from "@/pages/user/StudyHubLevelPage";
import ChangePasswordPage from "@/pages/user/ChangePasswordPage";
import JoinCoursePage from "@/pages/course/JoinCoursePage";
import AIAssistantPage from "@/pages/ai/AIAssistantPage";
import MaterialsPage from "@/pages/course/MaterialsPage";
import ProgressPage from "@/pages/progress/ProgressPage";
import CalendarPage from "@/pages/user/CalendarPage";
import SettingsPage from "@/pages/user/SettingsPage";
import WishlistPage from "@/pages/course/WishlistPage";
import StudentWalletPage from "@/pages/wallet/StudentWalletPage";
import InstructorsPage from "@/pages/instructor/InstructorsPage";
import InstructorDetailPage from "@/pages/instructor/InstructorDetailPage";

import StudentRoadmapPage from "@/pages/course/StudentRoadmapPage";
import StudentRewardsPage from "@/pages/course/StudentRewardsPage";
import StudentChatPage from "@/pages/student/StudentChatPage";
import LeaderboardPage from "@/pages/user/LeaderboardPage";
import StudentChallengePage from "@/pages/quiz/StudentChallengePage";

export const studentRoutes = [
  { path: "", component: StudentDashboard, index: true },
  { path: "roadmap", component: StudentRoadmapPage },
  { path: "rewards", component: StudentRewardsPage },
  { path: "leaderboard", component: LeaderboardPage },
  { path: "challenge/:id", component: StudentChallengePage, protected: true },
  { path: "chat", component: StudentChatPage, protected: true },
  { path: "subjects", component: SubjectsPage },
  { path: "courses", component: StudentCourses },
  { path: "courses/join", component: JoinCoursePage, protected: true },
  { path: "my-courses", component: MyCoursesPage, protected: true },
  { path: "instructors", component: InstructorsPage },
  { path: "instructors/:id", component: InstructorDetailPage },
  { path: "wallet", component: StudentWalletPage, protected: true },
  { path: "wishlist", component: WishlistPage },
  { path: "lessons", component: LessonsListPage },
  { path: "quizzes", component: QuizzesListPage, protected: true },
  { path: "quizzes/:id", component: QuizPage, protected: true },
  { path: "quizzes/:id/result", component: QuizResultPage, protected: true },
  { path: "quizzes/history", component: QuizHistoryPage, protected: true },
  { path: "quizzes/results", component: QuizResultsPage, protected: true },
  { path: "flashcards", component: FlashcardsPage },
  { path: "flashcards/create", component: FlashcardCreatePage, protected: true },
  { path: "flashcards/edit/:id", component: FlashcardEditPage, protected: true },
  { path: "flashcards/:id", component: FlashcardDetailPage },
  { path: "notifications", component: NotificationsPage, protected: true },
  { path: "profile", component: ProfilePage, protected: true },
  { path: "level", component: StudyHubLevelPage, protected: true },
  { path: "change-password", component: ChangePasswordPage, protected: true },
  { path: "ai", component: AIAssistantPage, protected: true },
  { path: "materials", component: MaterialsPage },
  { path: "progress", component: ProgressPage, protected: true },
  { path: "calendar", component: CalendarPage, protected: true },
  { path: "discussion", component: DiscussionPage },
  { path: "settings", component: SettingsPage, protected: true },
];
