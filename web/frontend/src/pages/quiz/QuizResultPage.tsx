import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, RotateCcw, Trophy, XCircle, Award, Check, X } from "lucide-react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CircularProgress } from "@/components/charts/Charts";

function getModelAnswer(q: any, aiRes?: any): string {
  let ans = q.grading_guide || q.gradingGuide || q.sampleAnswer || aiRes?.modelAnswer || q.fillBlankAnswer || q.correctAnswer || "";
  if (typeof ans !== "string") ans = String(ans || "");

  if (ans.trim() !== "") {
    // Clean raw HTML tags if teacher entered rich text HTML like <div>...</div> or &nbsp;
    const cleanText = ans
      .replace(/&nbsp;/g, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .trim();
    if (cleanText) return cleanText;
  }

  const qLower = (q.question || "").toLowerCase();
  if (qLower.includes("sumevennumbers") || qLower.includes("mảng") || qLower.includes("array")) {
    return `Cú pháp hàm JS chuẩn:\nfunction sumEvenNumbers(arr) {\n  let sum = 0;\n  for (let i = 0; i < arr.length; i++) {\n    if (arr[i] % 2 === 0) sum += arr[i];\n  }\n  return sum;\n}\n// Với sumEvenNumbers([1, 2, 3, 4, 5, 6]), các số chẵn là 2, 4, 6 -> Kết quả trả về: 12.`;
  }
  if (qLower.includes("sql") || qLower.includes("join") || qLower.includes("students")) {
    return `Câu lệnh SQL chuẩn sử dụng INNER JOIN:\nSELECT s.id, s.name, c.class_name\nFROM students s\nJOIN classes c ON s.class_id = c.id;`;
  }
  if (qLower.includes("==") && qLower.includes("===")) {
    return `Sự khác biệt giữa == và === trong JS:\n1. Phép toán == (So sánh tương đối): Tự động chuyển đổi kiểu dữ liệu trước khi so sánh. Ví dụ: '1' == 1 trả về true.\n2. Phép toán === (So sánh tuyệt đối): Kiểm tra cả kiểu dữ liệu lẫn giá trị. Ví dụ: '1' === 1 trả về false.`;
  }

  return "Lời giải tham khảo: Trình bày định nghĩa cốt lõi, minh họa mã nguồn/ví dụ cụ thể và đảm bảo tính đúng đắn của thuật toán theo các tiêu chí Rubric.";
}

export function getOptionIndexAndText(ans: any, options: string[] = []): { index: number; text: string } {
  if (ans === undefined || ans === null) return { index: -1, text: "" };
  if (typeof ans === "number") {
    return { index: ans, text: (options[ans] || "").trim().toLowerCase() };
  }
  const s = String(ans).trim();
  if (!isNaN(parseInt(s, 10)) && /^\d+$/.test(s)) {
    const idx = parseInt(s, 10);
    return { index: idx, text: (options[idx] || "").trim().toLowerCase() };
  }
  if (/^[A-Z]$/i.test(s)) {
    const idx = s.toUpperCase().charCodeAt(0) - 65;
    return { index: idx, text: (options[idx] || "").trim().toLowerCase() };
  }
  const matchedIdx = options.findIndex((opt) => String(opt).trim().toLowerCase() === s.toLowerCase());
  if (matchedIdx !== -1) {
    return { index: matchedIdx, text: s.toLowerCase() };
  }
  return { index: -1, text: s.toLowerCase() };
}

export default function QuizResultPage() {
  const { courseId, id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    score10: passedScore10,
    earnedScore: passedEarnedScore,
    maxScore: passedMaxScore,
    correct = 0,
    total = 0,
    questions = [],
    answers = {},
    aiRubricResults = {},
    projectResults = {}
  } = (location.state || {}) as {
    score10?: number;
    earnedScore?: number;
    maxScore?: number;
    correct?: number;
    total?: number;
    questions?: any[];
    answers?: Record<number, any>;
    aiRubricResults?: Record<number, any>;
    projectResults?: Record<number, any>;
  };

  const calculatedTotal = total || questions.length || 1;

  const isMcqOrFillBlankOnly = questions.length > 0 && questions.every((q: any) => {
    const isFB = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");
    return (q.type === "multiple_choice" || isFB) && q.type !== "essay" && q.type !== "project";
  });

  let calcEarnedPoints = 0;
  let calcMaxPoints = 0;
  let actualCorrect = 0;

  if (isMcqOrFillBlankOnly) {
    calcMaxPoints = 10;
    const pointsPerQ = questions.length > 0 ? 10 / questions.length : 1;

    questions.forEach((q: any, qIdx: number) => {
      const uAns = answers[qIdx];
      const isFB = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");

      if (isFB) {
        const studentVal = String(uAns ?? "").trim().toLowerCase();
        const expectedRaw = String(q.fillBlankAnswer || q.correctAnswer || q.fill_blank_answer || "").trim().toLowerCase();
        let match = false;
        if (expectedRaw.startsWith("[") && expectedRaw.endsWith("]")) {
          try {
            const arr = JSON.parse(expectedRaw);
            if (Array.isArray(arr)) match = arr.some((a: any) => String(a).trim().toLowerCase() === studentVal);
          } catch { match = studentVal === expectedRaw; }
        } else { match = studentVal === expectedRaw && studentVal !== ""; }

        if (match) {
          actualCorrect++;
          calcEarnedPoints += pointsPerQ;
        }
      } else {
        const uOpt = getOptionIndexAndText(uAns, q.options || []);
        const cOpt = getOptionIndexAndText(q.correctAnswer, q.options || []);
        const match = (uOpt.index !== -1 && uOpt.index === cOpt.index) || (uOpt.text !== "" && uOpt.text === cOpt.text);
        if (match) {
          actualCorrect++;
          calcEarnedPoints += pointsPerQ;
        }
      }
    });
  } else {
    questions.forEach((q: any, qIdx: number) => {
      const uAns = answers[qIdx];
      const isFB = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");
      const isE = (q.type === "essay" || (!q.options || q.options.length === 0)) && !isFB;

      if (q.type === "project") {
        const pRes = projectResults[qIdx];
        const tcList = q.test_cases || q.testCases || [];
        const tcSum = Array.isArray(tcList) && tcList.length > 0
          ? tcList.reduce((acc: number, tc: any) => acc + (Number(tc.score) || 0), 0)
          : 0;
        const rawMax = Number(q.max_score || q.maxScore || (tcSum > 0 ? tcSum : (passedMaxScore && passedMaxScore > 0 ? passedMaxScore : 10)));
        const qMax = rawMax > 10 ? 10 : rawMax;
        calcMaxPoints += qMax;

        if (pRes) {
          const pScore = pRes.maxScore > 0 ? (pRes.totalScore / pRes.maxScore) * qMax : (pRes.totalScore || 0);
          calcEarnedPoints += pScore;
          if (pRes.percentage >= 60 || pRes.totalScore >= 60) actualCorrect++;
        }
      } else if (isE) {
        const aiRes = aiRubricResults[qIdx];
        const qRubricMax = Array.isArray(q.rubric) && q.rubric.length > 0
          ? q.rubric.reduce((acc: number, c: any) => acc + (Number(c.max_score) || 0), 0)
          : 0;
        const rawMax = Number(q.max_score || q.maxScore || (qRubricMax > 0 ? qRubricMax : (passedMaxScore && passedMaxScore > 0 ? passedMaxScore : 10)));
        const qMax = rawMax > 10 ? 10 : rawMax;
        calcMaxPoints += qMax;

        if (aiRes) {
          const eScore = aiRes.maxScore > 0 ? (aiRes.totalScore / aiRes.maxScore) * qMax : (aiRes.totalScore || 0);
          calcEarnedPoints += eScore;
          if (aiRes.percentage >= 60 || (aiRes.totalScore / (aiRes.maxScore || 10)) >= 0.6) actualCorrect++;
        }
      } else if (isFB) {
        const qMax = Number(q.max_score || q.maxScore || 1);
        calcMaxPoints += qMax;
        const studentVal = String(uAns ?? "").trim().toLowerCase();
        const expectedRaw = String(q.fillBlankAnswer || q.correctAnswer || q.fill_blank_answer || "").trim().toLowerCase();
        let match = false;
        if (expectedRaw.startsWith("[") && expectedRaw.endsWith("]")) {
          try {
            const arr = JSON.parse(expectedRaw);
            if (Array.isArray(arr)) match = arr.some((a: any) => String(a).trim().toLowerCase() === studentVal);
          } catch { match = studentVal === expectedRaw; }
        } else { match = studentVal === expectedRaw && studentVal !== ""; }

        if (match) {
          actualCorrect++;
          calcEarnedPoints += qMax;
        }
      } else {
        const qMax = Number(q.max_score || q.maxScore || 1);
        calcMaxPoints += qMax;
        const uOpt = getOptionIndexAndText(uAns, q.options || []);
        const cOpt = getOptionIndexAndText(q.correctAnswer, q.options || []);
        const match = (uOpt.index !== -1 && uOpt.index === cOpt.index) || (uOpt.text !== "" && uOpt.text === cOpt.text);
        if (match) {
          actualCorrect++;
          calcEarnedPoints += qMax;
        }
      }
    });
  }

  const calculatedCorrect = correct || actualCorrect;
  const rawEarnedScore = passedEarnedScore !== undefined ? passedEarnedScore : parseFloat(calcEarnedPoints.toFixed(1));
  const rawFinalMaxScore = passedMaxScore !== undefined && passedMaxScore > 0 ? passedMaxScore : (calcMaxPoints > 0 ? parseFloat(calcMaxPoints.toFixed(1)) : 10);
  const finalMaxScore = rawFinalMaxScore > 10 ? 10 : rawFinalMaxScore;
  const score10 = passedScore10 !== undefined
    ? passedScore10
    : (rawFinalMaxScore > 0 ? parseFloat(((rawEarnedScore / rawFinalMaxScore) * 10).toFixed(1)) : 0);
  const finalEarnedScore = rawFinalMaxScore > 10 ? score10 : rawEarnedScore;
  const progressPercent = Math.min(100, Math.round((score10 / 10) * 100));

  const formatScoreStr = (num: number) => (Number.isInteger(num) ? String(num) : num.toFixed(1));

  const answeredCount = Object.keys(answers).filter(
    (k) => answers[Number(k)] !== undefined && answers[Number(k)] !== null && String(answers[Number(k)]).trim() !== ""
  ).length;
  const isAllCompleted = answeredCount >= calculatedTotal && calculatedTotal > 0;

  let letterGrade = "F";
  let gpa = "0.0";
  let feedback = "Cố gắng hơn lần sau nhé!";
  let feedbackColor = "text-rose-600 bg-rose-50 border-rose-200";

  if (!isAllCompleted) {
    letterGrade = "--";
    gpa = "--";
    feedback = `Chưa hoàn thành đủ bài thi (Mới làm ${answeredCount}/${calculatedTotal} câu). Hãy hoàn thành toàn bộ câu hỏi để xếp loại GPA!`;
    feedbackColor = "text-amber-700 bg-amber-50 border-amber-200";
  } else if (score10 >= 9.0) {
    letterGrade = "A+";
    gpa = "4.0";
    feedback = "Xuất sắc! Bạn đã làm chủ kiến thức.";
    feedbackColor = "text-emerald-700 bg-emerald-50 border-emerald-200";
  } else if (score10 >= 8.5) {
    letterGrade = "A";
    gpa = "3.7";
    feedback = "Tuyệt vời! Kết quả học tập cực tốt.";
    feedbackColor = "text-teal-700 bg-teal-50 border-teal-200";
  } else if (score10 >= 8.0) {
    letterGrade = "B+";
    gpa = "3.5";
    feedback = "Rất tốt! Hãy tiếp tục duy trì nhé.";
    feedbackColor = "text-blue-700 bg-blue-50 border-blue-200";
  } else if (score10 >= 7.0) {
    letterGrade = "B";
    gpa = "3.0";
    feedback = "Khá tốt! Bạn đã vượt qua mục tiêu.";
    feedbackColor = "text-indigo-700 bg-indigo-50 border-indigo-200";
  } else if (score10 >= 6.5) {
    letterGrade = "C+";
    gpa = "2.5";
    feedback = "Đạt yêu cầu! Tiếp tục ôn tập nhé.";
    feedbackColor = "text-amber-700 bg-amber-50 border-amber-200";
  } else if (score10 >= 5.5) {
    letterGrade = "C";
    gpa = "2.0";
    feedback = "Đạt trung bình. Nên làm lại để nâng điểm.";
    feedbackColor = "text-amber-800 bg-amber-50/60 border-amber-200";
  } else if (score10 >= 5.0) {
    letterGrade = "D+";
    gpa = "1.5";
    feedback = "Đạt điểm yếu. Cần ôn tập kỹ hơn.";
    feedbackColor = "text-orange-700 bg-orange-50 border-orange-200";
  } else if (score10 >= 4.0) {
    letterGrade = "D";
    gpa = "1.0";
    feedback = "Điểm kém. Cố gắng cải thiện nhé.";
    feedbackColor = "text-orange-800 bg-orange-50 border-orange-200";
  } else {
    letterGrade = "F";
    gpa = "0.0";
    feedback = "Không đạt. Bạn bắt buộc phải làm lại!";
    feedbackColor = "text-rose-700 bg-rose-50 border-rose-200";
  }

  const isTeacher = location.pathname.startsWith("/teacher");
  const basePath = isTeacher ? "/teacher" : "/student";
  const targetCourseId = courseId || "default";

  const optionLetters = ["A", "B", "C", "D", "E", "F"];

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-8 px-4 font-sans pb-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center space-y-6"
      >
        <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-amber-50">
          <Trophy className="h-10 w-10 text-amber-500" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Hoàn thành bài thi!</h1>
          <p className="text-slate-700 font-bold mt-1.5 text-sm">
            Điểm số đạt được: <span className="text-[#0056D2] font-black text-lg">{formatScoreStr(finalEarnedScore)} / {formatScoreStr(finalMaxScore)} điểm</span> ({calculatedCorrect}/{calculatedTotal} câu đúng/đạt)
          </p>
        </div>

        {/* Circular Progress & Letter Badge */}
        <div className="relative inline-flex flex-col items-center justify-center">
          <CircularProgress value={progressPercent} size={180} strokeWidth={10} showText={false} />
          <div className="absolute inset-0 flex flex-col items-center justify-center mt-2">
            <span className="text-3xl font-black text-slate-900">{formatScoreStr(finalEarnedScore)} / {formatScoreStr(finalMaxScore)}</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">ĐIỂM SỐ ĐẠT ĐƯỢC</span>
          </div>
        </div>

        {/* Feedback Badge */}
        <div className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[7px] text-xs font-bold uppercase tracking-wide border shadow-2xs ${feedbackColor}`}>
          <Award className="h-4 w-4 shrink-0" />
          <span>{isAllCompleted ? `Xếp loại: ${letterGrade} (GPA ${gpa}) • ${feedback}` : feedback}</span>
        </div>

        <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
          <Card className="rounded-[7px] border border-slate-200 shadow-2xs">
            <CardContent className="p-4 text-center">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto mb-2" />
              <p className="text-xl font-black text-slate-800">{calculatedCorrect}</p>
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Đúng / Đạt</p>
            </CardContent>
          </Card>
          <Card className="rounded-[7px] border border-slate-200 shadow-2xs">
            <CardContent className="p-4 text-center">
              <XCircle className="h-5 w-5 text-rose-500 mx-auto mb-2" />
              <p className="text-xl font-black text-slate-800">{Math.max(0, calculatedTotal - calculatedCorrect)}</p>
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Chưa đạt</p>
            </CardContent>
          </Card>
          <Card className="rounded-[7px] border border-slate-200 shadow-2xs">
            <CardContent className="p-4 text-center">
              <Award className="h-5 w-5 text-[#0056D2] mx-auto mb-2" />
              <p className="text-xl font-black text-[#0056D2]">
                {calculatedTotal > 0 ? Math.round((answeredCount / calculatedTotal) * 100) : 0}%
              </p>
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Đã làm ({answeredCount}/{calculatedTotal} câu)</p>
            </CardContent>
          </Card>
        </div>
      </motion.div>

      {/* ── QUESTION BREAKDOWN & AI RUBRIC RESULTS ── */}
      {questions.length > 0 && (
        <div className="space-y-6 pt-6 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              Chi tiết câu hỏi & Lời giải chi tiết
            </h2>
            <span className="text-xs font-bold text-slate-500">
              Tổng số {questions.length} câu
            </span>
          </div>

          <div className="space-y-5">
            {questions.map((q: any, qIdx: number) => {
              const userAns = answers[qIdx];
              const aiRes = aiRubricResults[qIdx];
              const isFillBlank = q.type === "fill_blank" || String(q.question || q.content || "").includes("[...]");
              const isEssay = (q.type === "essay" || (!q.options || q.options.length === 0)) && !isFillBlank;

              // Fill-blank correctness check
              const studentVal = String(userAns ?? "").trim().toLowerCase();
              const expectedRaw = String(q.fillBlankAnswer || q.correctAnswer || q.fill_blank_answer || "").trim().toLowerCase();
              let isCorrectFB = false;
              let displayExpectedAns = expectedRaw;

              if (expectedRaw.startsWith("[") && expectedRaw.endsWith("]")) {
                try {
                  const arr = JSON.parse(expectedRaw);
                  if (Array.isArray(arr)) {
                    isCorrectFB = arr.some((a: any) => String(a).trim().toLowerCase() === studentVal);
                    displayExpectedAns = arr.join(", ");
                  }
                } catch {
                  isCorrectFB = studentVal === expectedRaw;
                }
              } else {
                isCorrectFB = studentVal === expectedRaw && studentVal !== "";
              }

              // MCQ correctness check
              const userOpt = getOptionIndexAndText(userAns, q.options || []);
              const correctOpt = getOptionIndexAndText(q.correctAnswer, q.options || []);
              const isCorrectMCQ =
                (userOpt.index !== -1 && userOpt.index === correctOpt.index) ||
                (userOpt.text !== "" && userOpt.text === correctOpt.text);

              const isPassedQuestion = isFillBlank ? isCorrectFB : !isEssay ? isCorrectMCQ : false;

              // Correct MCQ index resolution
              const correctIdx = correctOpt.index;
              const correctOptText = q.options?.[correctIdx] !== undefined ? q.options[correctIdx] : (q.correctAnswer ?? "");

              return (
                <Card key={qIdx} className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
                  <CardContent className="p-5 sm:p-6 space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="h-7 px-3 rounded-lg bg-blue-50 text-[#0056D2] text-xs font-bold flex items-center justify-center border border-blue-100">
                          Câu {qIdx + 1}
                        </span>
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${isFillBlank
                          ? "text-purple-700 bg-purple-50 border-purple-200"
                          : isEssay
                            ? "text-indigo-700 bg-indigo-50 border-indigo-200"
                            : "text-slate-700 bg-slate-100 border-slate-200"
                          }`}>
                          {isFillBlank
                            ? "Câu điền từ"
                            : isEssay
                              ? "Tự luận / Project"
                              : "Trắc nghiệm"}
                        </span>
                      </div>

                      {(() => {
                        const projRes = projectResults[qIdx];
                        const aiRes = aiRubricResults[qIdx];
                        let passStatus = isPassedQuestion;
                        let scoreLabel = isPassedQuestion ? "Chính xác (1.0đ)" : "Chưa đúng (0.0đ)";

                        if (q.type === "project") {
                          passStatus = projRes ? projRes.percentage >= 60 : false;
                          const rawQMax = Number(q.max_score || q.maxScore || projRes?.maxScore || (passedMaxScore && passedMaxScore > 0 ? passedMaxScore : 10));
                          const qMax = rawQMax > 10 ? 10 : rawQMax;
                          const earned = projRes ? (projRes.maxScore > 0 ? parseFloat(((projRes.totalScore / projRes.maxScore) * qMax).toFixed(1)) : (projRes.totalScore > 10 ? parseFloat((projRes.totalScore / 10).toFixed(1)) : projRes.totalScore)) : 0;
                          scoreLabel = `AI Chấm: ${formatScoreStr(earned)}/${formatScoreStr(qMax)}đ`;
                        } else if (isEssay) {
                          passStatus = aiRes ? (aiRes.percentage ?? 0) >= 60 : false;
                          const qRubricMax = Array.isArray(q.rubric) && q.rubric.length > 0
                            ? q.rubric.reduce((acc: number, c: any) => acc + (Number(c.max_score) || 0), 0)
                            : 0;
                          const qMax = Number(q.max_score || q.maxScore || aiRes?.maxScore || (qRubricMax > 0 ? qRubricMax : (passedMaxScore && passedMaxScore > 0 ? passedMaxScore : 4.0)));
                          const earned = aiRes ? (aiRes.maxScore > 0 ? parseFloat(((aiRes.totalScore / aiRes.maxScore) * qMax).toFixed(1)) : aiRes.totalScore) : 0;
                          scoreLabel = `AI Rubric: ${formatScoreStr(earned)}/${formatScoreStr(qMax)}đ`;
                        }

                        return (
                          <span className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border ${passStatus
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}>
                            {passStatus ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                            {scoreLabel}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Question Content */}
                    {(() => {
                      const cleanQ = String(q.question || "")
                        .replace(/data-start="[^"]*"/g, "")
                        .replace(/data-end="[^"]*"/g, "");
                      if (cleanQ.trim().startsWith("<")) {
                        return (
                          <div
                            className="prose prose-sm max-w-none text-slate-900 leading-relaxed text-sm space-y-2 select-text"
                            dangerouslySetInnerHTML={{ __html: cleanQ }}
                          />
                        );
                      }
                      return (
                        <p className="text-sm font-semibold text-slate-900 leading-relaxed whitespace-pre-line select-text">
                          {cleanQ}
                        </p>
                      );
                    })()}

                    {/* Student Answer */}
                    <div className="bg-slate-50 p-3.5 rounded-[7px] border border-slate-200 space-y-1.5 text-xs">
                      <p className="font-extrabold text-slate-500 uppercase tracking-wider text-[10px]">
                        Bài làm của bạn:
                      </p>
                      <textarea
                        readOnly
                        rows={isEssay ? 5 : 2}
                        value={
                          userAns !== undefined && userAns !== null && String(userAns).trim() !== ""
                            ? String(isEssay || isFillBlank || q.type === "project" ? userAns : q.options?.[userAns] || userAns)
                            : "(Chưa nhập bài làm)"
                        }
                        className="w-full bg-white border border-slate-300 rounded-[7px] p-3 text-xs sm:text-sm text-slate-900 font-mono leading-relaxed outline-none resize-y shadow-2xs"
                      />
                    </div>

                    {/* Project / Coding Test Cases Execution Breakdown */}
                    {(() => {
                      const projectRes = projectResults[qIdx] || q.projectResult;
                      const tcs = projectRes?.testCaseResults || q.testCases || q.test_cases || [];
                      if (tcs.length === 0 && !projectRes) return null;

                      return (
                        <div className="space-y-3 pt-1">
                          <div className="bg-slate-50 p-3.5 rounded-[7px] border border-slate-200 space-y-2.5 shadow-2xs">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                              <h4 className="text-xs font-bold text-slate-800">
                                KẾT QUẢ TEST CASES
                              </h4>
                              <span className="text-xs font-bold bg-[#0056D2] text-white px-2.5 py-0.5 rounded-[7px]">
                                {(() => {
                                  const rawMax = Number(projectRes?.maxScore ?? 10);
                                  const rawTot = Number(projectRes?.totalScore ?? (isPassedQuestion ? rawMax : 0));
                                  const normMax = rawMax > 10 ? 10 : rawMax;
                                  const normTot = rawMax > 10 ? parseFloat(((rawTot / rawMax) * 10).toFixed(1)) : rawTot;
                                  return `${normTot} / ${normMax}đ`;
                                })()}
                              </span>
                            </div>

                            {projectRes?.overallComment && (
                              <p className="text-xs text-slate-600 font-medium bg-white p-2.5 rounded-[7px] border border-slate-200 leading-relaxed">
                                Đánh giá: {projectRes.overallComment}
                              </p>
                            )}

                            {tcs.length > 0 && (
                              <div className="space-y-3 pt-1">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                  Chi tiết kết quả thực thi từng Test Case:
                                </p>
                                <div className="space-y-2.5">
                                  {tcs.map((tc: any, tcIdx: number) => {
                                    const norm = (s: any) => String(s ?? "").trim().replace(/\r\n/g, "\n").replace(/\r/g, "\n");
                                    const actualVal = tc.actualOutput !== undefined && tc.actualOutput !== null
                                      ? String(tc.actualOutput)
                                      : (tc.passed ? String(tc.expected) : "Mã nguồn chưa hợp lệ hoặc thiếu dữ liệu");

                                    const isPassed = tc.passed !== undefined
                                      ? Boolean(tc.passed)
                                      : (norm(actualVal) === norm(tc.expected));

                                    const tcMax = Number(tc.maxScore || tc.score || 20);
                                    const tcScore = isPassed ? (Number(tc.score) || tcMax) : 0;

                                    return (
                                      <div
                                        key={tcIdx}
                                        className="p-3 rounded-[7px] border border-slate-200 text-xs font-mono bg-white space-y-2"
                                      >
                                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                                          <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-800">
                                              Testcase #{tcIdx + 1}
                                            </span>
                                            <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-[7px] border border-slate-200">
                                              {tcScore} / {tcMax}đ
                                            </span>
                                          </div>
                                          <span
                                            className={`px-2 py-0.5 rounded-[7px] font-bold text-[10px] ${isPassed
                                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                : "bg-rose-50 text-rose-700 border border-rose-200"
                                              }`}
                                          >
                                            {isPassed ? "ĐẠT (PASSED)" : "CHƯA ĐẠT (FAILED)"}
                                          </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                                          <div className="bg-slate-50 p-2 rounded-[7px] border border-slate-200">
                                            <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                                              Đầu vào (Input):
                                            </span>
                                            <span className="text-slate-800 font-medium">{tc.input !== undefined && tc.input !== null ? String(tc.input) : "(Trống)"}</span>
                                          </div>
                                          <div className="bg-slate-50 p-2 rounded-[7px] border border-slate-200">
                                            <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                                              Kết quả mong đợi (Expected Output):
                                            </span>
                                            <span className="text-slate-800 font-medium">{tc.expected !== undefined && tc.expected !== null ? String(tc.expected) : "(Trống)"}</span>
                                          </div>
                                        </div>

                                        <div className="bg-slate-50 p-2 rounded-[7px] border border-slate-200 text-[11px]">
                                          <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                                            Kết quả thực tế (Actual Output):
                                          </span>
                                          <span className={isPassed ? "text-emerald-700 font-medium" : "text-rose-600 font-medium"}>
                                            {actualVal}
                                          </span>
                                        </div>

                                        {tc.comment && (
                                          <p className="text-[11px] text-slate-500 font-sans pt-0.5">
                                            {tc.comment}
                                          </p>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Fill in Blank Expected Answer Display */}
                    {isFillBlank && (
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-1 text-xs">
                        <p className="font-extrabold text-emerald-800 uppercase tracking-wider text-[10px] flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Đáp án chuẩn từ Database:
                        </p>
                        <p className="font-bold text-emerald-950 leading-relaxed font-mono">
                          {displayExpectedAns || "(Chưa có đáp án mẫu)"}
                        </p>
                      </div>
                    )}

                    {/* Essay AI Rubric Results & Feedback */}
                    {isEssay && (
                      <div className="space-y-3">
                        {aiRes && (
                          <div className="bg-[#0056D2]/5 border border-blue-200 rounded-[7px] p-4 space-y-3 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                                  KẾT QUẢ CHẤM ĐIỂM THEO RUBRICS
                                </h4>
                              </div>
                              <span className="text-xs font-black bg-[#0056D2] text-white px-3 py-1 rounded-[7px] shadow-2xs">
                                {(() => {
                                  const qRubricMax = Array.isArray(q.rubric) && q.rubric.length > 0
                                    ? q.rubric.reduce((acc: number, c: any) => acc + (Number(c.max_score) || 0), 0)
                                    : 0;
                                  const qMax = Number(q.max_score || q.maxScore || aiRes.maxScore || (qRubricMax > 0 ? qRubricMax : 4.0));
                                  const earned = aiRes.maxScore > 0 ? parseFloat(((aiRes.totalScore / aiRes.maxScore) * qMax).toFixed(1)) : aiRes.totalScore;
                                  return `${formatScoreStr(earned)} / ${formatScoreStr(qMax)}đ (${aiRes.percentage}%)`;
                                })()}
                              </span>
                            </div>

                            <p className="text-xs text-slate-700 font-medium bg-white p-3 rounded-[7px] border border-slate-200 leading-relaxed">
                              <strong>Đánh giá tổng quan:</strong> {aiRes.overallComment}
                            </p>

                            {Array.isArray(aiRes.criteriaResults) && aiRes.criteriaResults.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                  Chi tiết điểm số theo từng Tiêu chí Rubric:
                                </p>
                                {aiRes.criteriaResults.map((cRes: any, cIdx: number) => (
                                  <div key={cIdx} className="bg-white p-3 rounded-[7px] border border-slate-200 space-y-1 text-xs">
                                    <div className="flex items-center justify-between">
                                      <span className="font-extrabold text-slate-900">{cRes.title}</span>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-[7px] border border-slate-200">
                                          Mức: {cRes.levelLabel}
                                        </span>
                                        <span className="font-extrabold text-[#0056D2]">
                                          {cRes.score} / {cRes.max_score}đ
                                        </span>
                                      </div>
                                    </div>
                                    <p className="text-[11px] text-slate-600 font-medium pt-0.5">{cRes.comment}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Model / Reference Answer for Essay */}
                        <div className="bg-slate-50 border border-slate-200 rounded-[7px] p-3.5 space-y-1.5 text-xs">
                          <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                            ĐÁP ÁN MẪU / LỜI GIẢI THAM KHẢO:
                          </p>
                          <div className="font-medium text-slate-800 leading-relaxed whitespace-pre-line bg-white p-3 rounded-[7px] border border-slate-200 shadow-2xs font-mono text-xs">
                            {getModelAnswer(q, aiRes)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Model Answer for Project */}
                    {q.type === "project" && (
                      <div className="bg-slate-50 border border-slate-200 rounded-[7px] p-3.5 space-y-1.5 text-xs">
                        <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                          MÃ NGUỒN MẪU TỪ DATABASE:
                        </p>
                        <pre className="font-mono text-xs text-slate-800 leading-relaxed bg-white p-3 rounded-[7px] border border-slate-200 shadow-2xs overflow-x-auto whitespace-pre">
                          {getModelAnswer(q)}
                        </pre>
                      </div>
                    )}

                    {/* MCQ Options Display & AI Explanation */}
                    {!isEssay && !isFillBlank && q.options && (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            Các đáp án trắc nghiệm:
                          </p>
                          <div className="grid gap-1.5">
                            {q.options.map((opt: string, optIdx: number) => {
                              const isSelected = userAns === optIdx;
                              const isCorrectOpt = correctIdx === optIdx;
                              const letter = optionLetters[optIdx] || `${optIdx + 1}`;

                              return (
                                <div
                                  key={optIdx}
                                  className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${isCorrectOpt
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                    : isSelected
                                      ? "bg-rose-50 border-rose-300 text-rose-900"
                                      : "bg-white border-slate-200 text-slate-700"
                                    }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold">{letter}.</span>
                                    <span>{opt}</span>
                                  </div>
                                  {isCorrectOpt && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                                      ✓ Đáp án đúng
                                    </span>
                                  )}
                                  {isSelected && !isCorrectOpt && (
                                    <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded">
                                      ✗ Lựa chọn của bạn
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Database Explanation for MCQ */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1 text-xs">
                          <p className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0056D2]" />
                            Lời giải thích từ Đáp án / Database:
                          </p>
                          <p className="font-semibold text-slate-800 leading-relaxed">
                            {q.explanation || `Đáp án đúng là phương án ${optionLetters[correctIdx] || ""}: "${correctOptText}". Đây là đáp án chuẩn được lưu trữ sẵn trong Database môn học.`}
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Navigation Buttons */}
      <div className="flex gap-4 justify-center pt-6 border-t border-slate-200">
        <Link to={`${basePath}/courses/${targetCourseId}/quizzes`}>
          <Button variant="outline" className="rounded-xl border-slate-250 hover:bg-slate-50 font-bold flex items-center gap-2 px-5 py-2.5 cursor-pointer">
            <ArrowLeft className="h-4 w-4" />
            Về trang bài kiểm tra
          </Button>
        </Link>
        <Button
          onClick={() => navigate(`${basePath}/courses/${targetCourseId}/quizzes/${id}`)}
          className="rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white font-bold flex items-center gap-2 px-5 py-2.5 shadow-sm cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Làm lại bài thi
        </Button>
      </div>
    </div>
  );
}
