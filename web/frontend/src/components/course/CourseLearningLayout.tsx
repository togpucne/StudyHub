import { ArrowLeft, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { ChapterNavSidebar } from "@/components/course/ChapterNavSidebar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getCourseDetail, isCourseJoined } from "@/data/courseContent";
import { courses } from "@/data/mock";
import type { CourseDetail } from "@/types";

export function CourseLearningLayout() {
  const { courseId, postId } = useParams();
  const location = useLocation();
  const [mobileNav, setMobileNav] = useState(false);
  const isTeacherView = location.pathname.startsWith("/teacher");
  const roleBase = isTeacherView ? "/teacher" : "/student";

  const courseDetail = getCourseDetail(courseId ?? "");
  const basicCourse = courses.find((c) => c.id === courseId);

  if (!courseDetail && !basicCourse) {
    return <Navigate to={`${roleBase}/courses`} replace />;
  }

  if (
    courseId &&
    !isCourseJoined(courseId) &&
    courseDetail?.isPrivate &&
    !isTeacherView
  ) {
    return <Navigate to={`/student/courses/join?course=${courseId}`} replace />;
  }

  const course: CourseDetail = courseDetail ?? {
    id: courseId!,
    title: basicCourse!.title,
    description: basicCourse!.description,
    instructor: basicCourse!.instructor,
    icon: basicCourse!.category.slice(0, 2).toUpperCase(),
    iconColor: "#0056D2",
    thumbnail: basicCourse!.thumbnail,
    progress: basicCourse!.progress,
    totalLessons: basicCourse!.totalLessons,
    completedLessons: basicCourse!.completedLessons,
    category: basicCourse!.category,
    students: basicCourse!.students,
    duration: basicCourse!.duration,
    status: basicCourse!.status,
    isPrivate: true,
    inviteCode: "STUDY26",
    chapters: [],
    posts: [],
    members: [],
    schedule: [],
  };

  const learnBase = `${roleBase}/courses/${courseId}/learn`;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur-xl sm:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 xl:hidden"
          onClick={() => setMobileNav(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <Link
          to={`${roleBase}/courses/${courseId}`}
          className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Quay lại</span>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{course.title}</p>
          <div className="mt-1 hidden max-w-xs sm:block">
            <Progress value={course.progress} className="h-1" />
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-brand">{course.progress}%</span>
      </header>

      {mobileNav && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 xl:hidden"
            onClick={() => setMobileNav(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[300px] flex-col border-r bg-card shadow-elevated xl:hidden">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <span className="text-sm font-semibold">Chương & bài học</span>
              <Button variant="ghost" size="icon" onClick={() => setMobileNav(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <ChapterNavSidebar
              chapters={course.chapters}
              activePostId={postId}
              mobile
              learnBase={learnBase}
              onItemClick={() => setMobileNav(false)}
            />
          </aside>
        </>
      )}

      <div className="flex flex-1 overflow-hidden">
        <aside className="hidden w-[280px] shrink-0 flex-col border-r bg-card xl:flex">
          <ChapterNavSidebar
            chapters={course.chapters}
            activePostId={postId}
            learnBase={learnBase}
          />
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10 lg:max-w-none lg:px-10">
            <Outlet context={{ course }} />
          </div>
        </main>
      </div>
    </div>
  );
}
