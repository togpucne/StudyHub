import { motion } from "framer-motion";
import { BookOpen, Clock, Lock, Play, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { Course } from "@/types";
import { cn } from "@/lib/utils";

interface CourseCardProps {
  course: Course;
  className?: string;
  linkPrefix?: string;
  linkSuffix?: string;
  showStatus?: boolean;
}

export function CourseCard({
  course,
  className,
  linkPrefix = "/student/courses",
  linkSuffix = "",
  showStatus = false,
}: CourseCardProps) {
  const href = `${linkPrefix}/${course.id}${linkSuffix}`;
  const isInProgress = course.progress > 0 && course.progress < 100;
  const isCompleted = course.progress >= 100;

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className={cn("group", className)}
    >
      <Link to={href}>
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-saas transition-all duration-300 hover:shadow-saas-hover">
          <div className="relative aspect-[16/10] overflow-hidden">
            {course.thumbnail ? (
              <img
                src={course.thumbnail}
                alt={course.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center p-6 transition-transform duration-500 group-hover:scale-105"
                style={{
                  background: `linear-gradient(135deg, ${course.iconColor || "#0056D2"}22 0%, ${course.iconColor || "#0056D2"}55 100%)`,
                }}
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold shadow-lg"
                  style={{ backgroundColor: course.iconColor || "#0056D2", color: "#FFFFFF" }}
                >
                  {course.icon || course.title.slice(0, 2).toUpperCase()}
                </div>
              </div>
            )}
            <div className="absolute left-3 top-3 flex gap-2">
              <Badge variant="secondary" className="bg-white/90 shadow-sm backdrop-blur-sm">
                {course.category}
              </Badge>
              {course.isPrivate && (
                <Badge variant="outline" className="gap-1 bg-white/90 backdrop-blur-sm">
                  <Lock className="h-3 w-3" /> Riêng tư
                </Badge>
              )}
            </div>
            {showStatus && (
              <div className="absolute bottom-3 right-3">
                {isCompleted ? (
                  <Badge className="bg-emerald-500">Hoàn thành</Badge>
                ) : isInProgress ? (
                  <Badge className="bg-brand">Đang học</Badge>
                ) : (
                  <Badge variant="secondary">Mới</Badge>
                )}
              </div>
            )}
          </div>
          <div className="space-y-4 p-5">
            <div>
              <h3 className="line-clamp-2 text-base font-semibold leading-snug transition-colors group-hover:text-brand">
                {course.title}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{course.instructor}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" />
                {course.totalLessons} bài
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {course.duration}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {course.students}
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Tiến độ</span>
                <span className="font-semibold text-brand">{course.progress}%</span>
              </div>
              <Progress value={course.progress} className="h-1.5" />
            </div>
            <div className="flex items-center gap-2 pt-1 text-sm font-medium text-brand">
              <Play className="h-4 w-4" />
              {isInProgress ? "Tiếp tục học" : "Bắt đầu học"}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
