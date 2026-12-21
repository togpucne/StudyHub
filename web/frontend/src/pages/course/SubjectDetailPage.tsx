import { motion } from "framer-motion";
import { Navigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/shared";
import { CourseCard } from "@/components/course/CourseCard";
import { getSubjectById } from "@/data/subjects";
import { courseDetailsMap, joinedCourseIds } from "@/data/courseContent";
import { courses } from "@/data/mock";
import type { Course } from "@/types";

function resolveCourse(id: string): Course | null {
  const detail = courseDetailsMap[id];
  if (detail) {
    return {
      id: detail.id,
      title: detail.title,
      description: detail.description,
      instructor: detail.instructor,
      thumbnail: detail.thumbnail,
      progress: detail.progress,
      totalLessons: detail.totalLessons,
      completedLessons: detail.completedLessons,
      category: detail.category,
      rating: 4.8,
      students: detail.students,
      duration: detail.duration,
      status: detail.status,
      isPrivate: detail.isPrivate,
      icon: detail.icon,
      iconColor: detail.iconColor,
    };
  }
  const basic = courses.find((c) => c.id === id);
  return basic ?? null;
}

export default function SubjectDetailPage() {
  const { subjectId } = useParams();
  const subject = getSubjectById(subjectId ?? "");

  if (!subject) {
    return <Navigate to="/student/subjects" replace />;
  }

  const subjectCourses = subject.courseIds
    .map(resolveCourse)
    .filter((c): c is Course => c !== null);

  return (
    <div className="section-gap">
      <PageHeader
        title={subject.name}
        description={subject.description}
        breadcrumbs={[
          { label: "Môn học", href: "/student/subjects" },
          { label: subject.code },
        ]}
      />

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {subjectCourses.map((course, i) => (
          <motion.div
            key={course.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <CourseCard
              course={course}
              linkPrefix="/student/courses"
              showStatus={joinedCourseIds.includes(course.id)}
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
