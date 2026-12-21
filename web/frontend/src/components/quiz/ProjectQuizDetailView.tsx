import React, { useState } from "react";
import { Sun, Moon } from "lucide-react";
import type { QuizData, TestCaseItem } from "@/services/quiz/quiz.service";

interface ProjectQuizDetailViewProps {
  quiz: QuizData;
  onEdit?: (quiz: QuizData) => void;
  onBack?: () => void;
}

export const ProjectQuizDetailView: React.FC<ProjectQuizDetailViewProps> = ({
  quiz
}) => {
  const [editorTheme, setEditorTheme] = useState<"dark" | "light">("dark");

  const question = quiz.questions && quiz.questions.length > 0 ? quiz.questions[0] : null;

  const language = quiz.language || question?.language || "JavaScript (Node.js)";
  const maxScore = quiz.max_score && quiz.max_score <= 10 ? quiz.max_score : 10;

  const problemText = question?.content || question?.project_description || quiz.description || "Chưa có đề bài chi tiết";

  const requirements = (question?.requirements && question.requirements.length > 0)
    ? question.requirements
    : (question?.project_criteria && question.project_criteria.length > 0)
      ? question.project_criteria
      : [];

  const testCases = (question?.test_cases && question.test_cases.length > 0)
    ? question.test_cases
    : (question?.testCases && question.testCases.length > 0)
      ? question.testCases
      : [];

  const getEmbedUrl = (lang: string) => {
    let slug = "javascript";
    const l = (lang || "").toLowerCase().trim();
    if (l === "c" || l.includes("c (") || l.startsWith("c ") || l.includes("gcc") || l.includes("clang")) {
      if (!l.includes("c++") && !l.includes("cpp") && !l.includes("c#") && !l.includes("csharp")) {
        slug = "c";
      }
    } else if (l.includes("c++") || l.includes("cpp")) slug = "cpp";
    else if (l.includes("c#") || l.includes("csharp")) slug = "csharp";
    else if (l.includes("python")) slug = "python";
    else if (l.includes("java") && !l.includes("script")) slug = "java";
    else if (l.includes("php")) slug = "php";
    else if (l.includes("html")) slug = "html";
    else if (l.includes("typescript") || l.includes("ts")) slug = "typescript";
    else if (l.includes("go")) slug = "go";
    else if (l.includes("rust")) slug = "rust";
    else if (l.includes("ruby")) slug = "ruby";
    else if (l.includes("kotlin")) slug = "kotlin";
    else if (l.includes("swift")) slug = "swift";
    return `https://onecompiler.com/embed/${slug}?codeChangeEvent=true&theme=${editorTheme}`;
  };

  const cleanProblemText = (problemText || "")
    .replace(/data-start="[^"]*"/g, "")
    .replace(/data-end="[^"]*"/g, "");

  return (
    <div className="space-y-6 pt-2 font-sans w-full">
      {/* 2-Column Layout matching Essay view */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols): Đề bài, Yêu cầu, Test cases */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Đề bài */}
          <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-2xs space-y-3 min-w-0 overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <span className="w-1 h-3.5 bg-[#0056D2] rounded-[7px]" />
              <h3 className="font-bold text-slate-900 text-sm tracking-tight">
                Đề bài & Mô tả chi tiết
              </h3>
            </div>
            <div className="overflow-x-auto max-w-full text-slate-700">
              {cleanProblemText.trim().startsWith("<") ? (
                <div
                  className="prose prose-sm max-w-none text-slate-700 leading-relaxed text-xs sm:text-sm space-y-2 select-text break-words overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: cleanProblemText }}
                />
              ) : (
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words select-text font-sans">
                  {cleanProblemText}
                </p>
              )}
            </div>
          </div>

          {/* Checklist Yêu cầu */}
          <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 bg-[#0056D2] rounded-[7px]" />
                <h3 className="font-bold text-slate-900 text-sm tracking-tight">
                  Yêu cầu chức năng
                </h3>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-[7px]">
                {requirements.length} mục
              </span>
            </div>
            {requirements.length > 0 ? (
              <div className="space-y-2">
                {requirements.map((req, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 bg-slate-50/80 px-3.5 py-2.5 rounded-[7px] text-xs text-slate-800 border border-slate-200/80 font-medium"
                  >
                    <span className="font-bold text-[#0056D2] text-[11px]">{idx + 1}.</span>
                    <span>{req}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-1">Chưa có yêu cầu chức năng nào.</p>
            )}
          </div>

          {/* Test Case Table */}
          <div className="bg-white p-5 rounded-[7px] border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 bg-[#0056D2] rounded-[7px]" />
                <h3 className="font-bold text-slate-900 text-sm tracking-tight">
                  Bảng Test Case mẫu
                </h3>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-[7px]">
                {testCases.length} mẫu
              </span>
            </div>
            {testCases.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-[7px]">
                <table className="w-full text-xs text-left text-slate-700">
                  <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">Input</th>
                      <th className="py-2.5 px-3">Expected Output</th>
                      <th className="py-2.5 px-3 w-16 text-center">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 font-mono">
                    {testCases.map((tc: TestCaseItem, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 text-center font-bold text-slate-400 font-sans">{idx + 1}</td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-800 whitespace-pre-wrap">{tc.input || "-"}</td>
                        <td className="py-2.5 px-3 text-[11px] text-[#0056D2] font-semibold whitespace-pre-wrap">{tc.expected || "-"}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 font-sans">{tc.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-1">Chưa có testcase mẫu nào.</p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Card Thông tin đề thi */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200/80 rounded-[7px] p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">Thông tin đề thi</h3>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">TÊN ĐỀ THI</div>
              <div className="text-sm font-extrabold text-slate-900 leading-snug">{quiz.title}</div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">MÔ TẢ</div>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                {quiz.description || "Chưa có mô tả"}
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs font-semibold text-slate-700">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Loại đề thi</span>
                <span className="font-extrabold text-slate-900">Project</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Thời gian làm bài</span>
                <span className="font-bold text-slate-900">{quiz.duration || 15} {quiz.duration_unit && quiz.duration_unit !== "Giờ" ? quiz.duration_unit : "phút"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Tổng điểm</span>
                <span className="font-extrabold text-[#0056D2]">
                  {maxScore.toFixed(1)} điểm
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Số câu hỏi</span>
                <span className="font-bold text-slate-900">1 câu</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Ngôn ngữ</span>
                <span className="font-bold text-slate-900">{language}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Độ khó</span>
                <span className="font-bold text-slate-900">
                  {(() => {
                    const d = (quiz.difficulty || "").toLowerCase();
                    if (d === "easy" || d === "dễ") return "Dễ";
                    if (d === "hard" || d === "khó") return "Khó";
                    return "Trung bình";
                  })()}
                </span>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Full Width Code Editor Environment */}
      <div className="w-full bg-slate-900 p-4 rounded-[7px] border border-slate-800 shadow-md text-white space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">
            Trình soạn thảo Code trực tuyến ({language})
          </h4>
          <button
            type="button"
            onClick={() => setEditorTheme(editorTheme === "dark" ? "light" : "dark")}
            className="px-2.5 py-1 text-[11px] rounded-[7px] bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5 font-semibold transition-colors cursor-pointer"
          >
            {editorTheme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-400" />}
            <span>{editorTheme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </button>
        </div>

        {/* Embedded Iframe */}
        <div className="relative w-full rounded-[7px] overflow-hidden border border-slate-800 bg-black min-h-[600px]">
          <iframe
            src={getEmbedUrl(language)}
            title="Code Editor"
            width="100%"
            height="620px"
            frameBorder="0"
            className="w-full rounded-[7px]"
          ></iframe>
        </div>
      </div>
    </div>
  );
};

export default ProjectQuizDetailView;
