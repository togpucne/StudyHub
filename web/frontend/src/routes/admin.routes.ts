import AdminDashboard from "@/pages/user/AdminDashboard";
import UserManagementPage from "@/pages/user/UserManagement";
import TeacherCourses from "@/pages/course/TeacherCourseListPage";
import AdminAnalyticsPage from "@/pages/admin/analytics";
import AdminAiAnalyticsPage from "@/pages/admin/analytics/AdminAiAnalyticsPage";
import AdminFieldsPage from "@/pages/course/FieldsPage";
import DriveSettings from "@/pages/googleDrive/DriveSettings";
import ProfilePage from "@/pages/user/ProfilePage";
import PermissionsPage from "@/pages/admin/PermissionsPage";
import ApiSecurityPage from "@/pages/admin/ApiSecurityPage";
import AdminWalletPage from "@/pages/wallet/AdminWalletPage";
import CashflowOverviewPage from "@/pages/cashflow";
import AdminRoadmapsPage from "@/pages/admin/AdminRoadmapsPage";
import AdminCertificateListPage from "@/pages/admin/AdminCertificateListPage";
import AdminCertificateCreatePage from "@/pages/admin/AdminCertificateCreatePage";
import AdminPromotionsPage from "@/pages/admin/AdminPromotionsPage";
import AdminVouchersPage from "@/pages/admin/AdminVouchersPage";
import MonthlyExamsPage from "@/pages/quiz/MonthlyExamsPage";
import EventDetailPage from "@/pages/quiz/EventDetailPage";
import EventFieldDetailPage from "@/pages/quiz/EventFieldDetailPage";

import React from "react";
import { Navigate } from "react-router-dom";

function AdminAIProposalsRedirect() {
  return React.createElement(Navigate, { to: "/admin/roadmaps?tab=ai-proposals", replace: true });
}

export const adminRoutes = [
  { path: "", component: AdminDashboard, index: true },
  { path: "users", component: UserManagementPage },
  { path: "teachers", component: UserManagementPage },
  { path: "students", component: UserManagementPage },
  { path: "courses", component: TeacherCourses },
  { path: "fields", component: AdminFieldsPage },
  { path: "monthly-exams", component: MonthlyExamsPage },
  { path: "monthly-exams/:eventId", component: EventDetailPage },
  { path: "monthly-exams/:eventId/fields/:fieldId", component: EventFieldDetailPage },
  { path: "promotions", component: AdminPromotionsPage },
  { path: "vouchers", component: AdminVouchersPage },
  { path: "wallet", component: AdminWalletPage },
  { path: "cashflow", component: CashflowOverviewPage },
  { path: "certificates", component: AdminCertificateListPage },
  { path: "certificates/create", component: AdminCertificateCreatePage },
  { path: "certificates/edit/:id", component: AdminCertificateCreatePage },
  { path: "roadmaps", component: AdminRoadmapsPage },
  { path: "ai-proposals", component: AdminAIProposalsRedirect },
  { path: "analytics", component: AdminAnalyticsPage },
  { path: "ai-analytics", component: AdminAiAnalyticsPage },

  { path: "logs", component: ApiSecurityPage },
  { path: "permissions", component: PermissionsPage },
  { path: "profile", component: ProfilePage },
  { path: "settings", component: ProfilePage },
  { path: "change-password", component: ProfilePage },
  { path: "settings/drive", component: DriveSettings },
];

