import { useState } from "react";
import { X, Save, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { studentQuizResultService } from "@/services/quiz/studentQuizResult.service";
import type { CourseResultGroup } from "@/pages/teacher/TeacherLearningResultsPage";

interface AddStudentQuizResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableCourses: CourseResultGroup[];
  onSuccess: (updatedGroups: CourseResultGroup[]) => void;
}

export default function AddStudentQuizResultModal({
  isOpen,
  onClose,
  availableCourses,
  onSuccess,
}: AddStudentQuizResultModalProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(availableCourses[0]?.id || "");
  const [customCourseTitle, setCustomCourseTitle] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [quizTitle, setQuizTitle] = useState("");
  const [score, setScore] = useState<number>(8.0);
  const [correctCount, setCorrectCount] = useState<number>(8);
  const [totalQuestions, setTotalQuestions] = useState<number>(10);
  const [duration, setDuration] = useState("15 phút 20 giây");
  const [passed, setPassed] = useState(true);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!studentName.trim() || !studentEmail.trim() || !quizTitle.trim()) {
      toast.error("Vui lòng nhập đầy đủ Họ tên, Email thí sinh và Tên bài thi!");
      return;
    }

    const currentCourse = availableCourses.find((c) => c.id === selectedCourseId);
    const courseTitle = customCourseTitle.trim() || currentCourse?.title || "Khóa học mới";

    try {
      const updatedGroups = studentQuizResultService.addSubmission({
        courseId: selectedCourseId || `c-${Date.now()}`,
        courseTitle,
        studentName: studentName.trim(),
        studentEmail: studentEmail.trim(),
        quizTitle: quizTitle.trim(),
        score,
        totalScore: 10.0,
        correctCount,
        totalQuestions,
        duration: duration.trim(),
        passed,
      });

      toast.success(`Đã lưu kết quả thi của thí sinh "${studentName}" vào Database!`);
      onSuccess(updatedGroups);
      onClose();

      // Reset form
      setStudentName("");
      setStudentEmail("");
      setQuizTitle("");
      setScore(8.0);
      setCorrectCount(8);
    } catch (err) {
      toast.error("Lưu kết quả thất bại. Vui lòng thử lại!");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-[7px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col font-sans">
        {/* Header */}
        <div className="bg-[#1E2A32] text-white px-5 py-3.5 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-[7px] bg-[#0056D2] flex items-center justify-center text-white shrink-0">
              <GraduationCap size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Lưu Kết Quả Thi Thí Sinh</h3>
              <p className="text-[11px] text-slate-300">Nhập kết quả nộp bài thi của thí sinh vào Database</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-[7px] hover:bg-white/10 transition-colors cursor-pointer"
            title="Đóng cửa sổ"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs text-slate-700">
          {/* 1. Chọn Khóa học */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-900 flex items-center gap-1">
              Khóa học <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0056D2] focus:bg-white"
            >
              {availableCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.studentsCount} thí sinh)
                </option>
              ))}
              <option value="new">+ Thêm Khóa học mới...</option>
            </select>

            {selectedCourseId === "new" && (
              <input
                type="text"
                value={customCourseTitle}
                onChange={(e) => setCustomCourseTitle(e.target.value)}
                placeholder="Nhập tên khóa học mới..."
                className="w-full mt-2 bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
              />
            )}
          </div>

          {/* 2. Họ tên & Email Thí sinh */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">
                Họ và Tên thí sinh <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="VD: Phạm Quốc Thắng"
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">
                Email thí sinh <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="VD: quocthang@gmail.com"
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
                required
              />
            </div>
          </div>

          {/* 3. Tên Bài thi / Quiz */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-900">
              Tên Bài thi / Quiz <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder="VD: Bài kiểm tra giữa kỳ ReactJS & Hooks"
              className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
              required
            />
          </div>

          {/* 4. Điểm số & Số câu đúng */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">Điểm số (/10)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="10"
                value={score}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setScore(val);
                  setPassed(val >= 5.0);
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs font-bold text-emerald-600 outline-none focus:border-[#0056D2] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">Số câu đúng</label>
              <input
                type="number"
                min="0"
                max="50"
                value={correctCount}
                onChange={(e) => setCorrectCount(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">Tổng số câu</label>
              <input
                type="number"
                min="1"
                max="50"
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
              />
            </div>
          </div>

          {/* 5. Thời lượng & Trạng thái */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">Thời lượng làm bài</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="VD: 15 phút 20 giây"
                className="w-full bg-slate-50 border border-slate-300 rounded-[7px] px-3 py-2 text-xs outline-none focus:border-[#0056D2] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-900">Trạng thái kết quả</label>
              <select
                value={passed ? "true" : "false"}
                onChange={(e) => setPassed(e.target.value === "true")}
                className={`w-full border rounded-[7px] px-3 py-2 text-xs font-bold outline-none ${
                  passed ? "bg-emerald-50 border-emerald-300 text-emerald-700" : "bg-rose-50 border-rose-300 text-rose-700"
                }`}
              >
                <option value="true">ĐẠT (Passed)</option>
                <option value="false">CHƯA ĐẠT (Failed)</option>
              </select>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[7px] border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs transition-colors cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#00419E] text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Save size={15} /> Lưu vào Database
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
