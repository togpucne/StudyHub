import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { mockSubjects } from "@/data/subjects";

export default function SubjectsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200/80 pb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Môn học Chuyên ngành
        </h1>
        <p className="text-sm font-medium text-slate-500 mt-1">
          Mỗi Môn học bao gồm nhiều Khóa học chuyên sâu. Mỗi Khóa học được chia thành các Chương bài học riêng biệt.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {mockSubjects.map((subject) => (
          <div key={subject.id} className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between group hover:shadow-md transition-shadow duration-200">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#0056D2] border border-blue-100/80">
                  <GraduationCap className="h-5.5 w-5.5" />
                </div>
                <span className="text-[10px] font-semibold text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                  {subject.code}
                </span>
              </div>

              <h3 className="font-semibold text-base text-slate-900 line-clamp-1 group-hover:text-[#0056D2] transition-colors">
                {subject.name}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                {subject.description}
              </p>

              <div className="flex items-center gap-3 mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-[#0056D2]" /> {subject.courseCount} khóa học
                </span>
              </div>
            </div>

            <div className="mt-5">
              <Link to={`/student/courses?subject=${subject.id}`}>
                <button className="w-full rounded-xl bg-[#0056D2] hover:bg-[#00419E] px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-1.5">
                  Xem các khóa học <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
