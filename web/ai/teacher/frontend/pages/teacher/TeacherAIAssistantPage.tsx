import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { resolveCourseVideoUrl } from "@/utils/courseVideoHelper";
import {
  Sparkles,
  Paperclip,
  Send,
  FileText,
  Copy,
  MoreVertical,
  Edit3,
  Bookmark,
  Check,
  ArrowRight,
  BookOpen,
  Layers3,
  User,
  FileCheck,
  Save,
  Plus,
  Loader2,
  X,
  CheckCircle2,
  BookmarkCheck,
  Trash2,
  Clock,
  HelpCircle,
  Code,
  Video,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Coins,
  Target,
  Award,
  FileDown,
  History,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { flashcardService, type Flashcard } from "@/services/flashcard/flashcard.service";
import { quizService, type QuizData, type TestCaseItem } from "@/services/quiz/quiz.service";
import { useAuth } from "@/context/AuthContext";
import AIMarkdownMessage from "@/components/common/AIMarkdownMessage";
import {
  teacherAiService,
  type TeacherAiConversation,
  type TeacherAiDocument,
} from "@/services/teacherAi/teacherAi.service";
import { exportMaterialToPdf } from "./utils/exportLearningMaterialPdf";

interface UploadedFile {
  name: string;
  size: string;
}

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  time: string;
  file?: UploadedFile;
  hasResultCard?: boolean;
  resultInfo?: {
    type: "flashcard" | "quiz" | "course";
    title: string;
    subtitle: string;
  };
}

interface FlashcardItem {
  id: number;
  difficulty: "Dễ" | "Trung bình" | "Khó";
  front: string;
  back: string;
}

export interface RubricLevel {
  label: string;
  score: number;
  description: string;
}

export interface RubricCriterion {
  title: string;
  description?: string;
  max_score: number;
  levels: RubricLevel[];
}

interface QuizItem {
  id: number;
  question_type: "multiple_choice" | "fill_blank" | "essay" | "project";
  question: string;
  options: string[];
  correctAnswer: string;
  correctIndex?: number;
  explanation: string;
  difficulty?: "Dễ" | "Trung bình" | "Khó";
  max_score?: number;
  grading_guide?: string;
  rubric?: RubricCriterion[];
  project_description?: string;
  requirements?: string[];
  language?: string;
  solution_code?: string;
  test_cases?: TestCaseItem[];
}

interface ParsedQuizSet {
  title: string;
  description: string;
  duration: number;
  quiz_type: "multiple_choice" | "essay" | "project";
  max_score?: number;
  questions: QuizItem[];
}

interface ParsedFlashcardSet {
  title: string;
  description: string;
  cards: FlashcardItem[];
}

export interface CourseLectureItem {
  id: string;
  title: string;
  type: "video" | "article";
  duration: string;
  durationSeconds?: number;
  videoUrl?: string;
  articleContent?: string;
  isPreview?: boolean;
}

export interface CourseSectionItem {
  id: string;
  title: string;
  order: number;
  lectures: CourseLectureItem[];
}

export interface ParsedCourseSet {
  title: string;
  description: string;
  level: string;
  language: string;
  primaryTopic: string;
  price: number;
  coin: number;
  whatYouWillLearn: string[];
  requirements: string[];
  targetAudience: string[];
  welcomeMessage?: string;
  congratulationsMessage?: string;
  sections: CourseSectionItem[];
}

// Helper: find matching '}' for a JSON object starting at startIdx, ignoring braces/backticks inside strings
function findBalancedJsonEnd(str: string, startIdx: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// Helper: parse JSON with tolerance for common LLM formatting quirks (trailing commas, unescaped newlines in strings)
function tryParseLlmJson(raw: string): any | null {
  const cleaned = raw.replace(/^\uFEFF/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Repair unescaped control chars inside string literals and trailing commas
    let repaired = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inString) {
        if (escaped) {
          repaired += ch;
          escaped = false;
        } else if (ch === "\\") {
          repaired += ch;
          escaped = true;
        } else if (ch === '"') {
          repaired += ch;
          inString = false;
        } else if (ch === "\n") {
          repaired += "\\n";
        } else if (ch === "\r") {
          repaired += "\\r";
        } else if (ch === "\t") {
          repaired += "\\t";
        } else {
          repaired += ch;
        }
      } else {
        if (ch === '"') inString = true;
        repaired += ch;
      }
    }
    repaired = repaired.replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

// Helper: extract a validated JSON object from fenced code blocks (supporting nested backticks in strings & multiple blocks) or raw JSON
function extractJsonObjectFromAiResponse(
  text: string,
  preferredTag: string,
  validator: (obj: any) => boolean
): { parsed: any; rawBlock: string } | null {
  const fenceRegex = /```([a-zA-Z0-9_-]*)/g;
  const candidates: Array<{ fenceStart: number; afterHeader: number; priority: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = fenceRegex.exec(text)) !== null) {
    const tag = (m[1] || "").toLowerCase();
    const priority = tag === preferredTag.toLowerCase() ? 0 : tag === "json" ? 1 : 2;
    candidates.push({
      fenceStart: m.index,
      afterHeader: m.index + m[0].length,
      priority,
    });
  }
  candidates.sort((a, b) => a.priority - b.priority || a.fenceStart - b.fenceStart);

  for (const cand of candidates) {
    const rest = text.slice(cand.afterHeader);
    const wsMatch = rest.match(/^\s*/);
    const firstNonWsOffset = cand.afterHeader + (wsMatch ? wsMatch[0].length : 0);
    if (text[firstNonWsOffset] !== "{") continue;

    const jsonEnd = findBalancedJsonEnd(text, firstNonWsOffset);
    if (jsonEnd === -1) continue;

    const parsed = tryParseLlmJson(text.slice(firstNonWsOffset, jsonEnd + 1));
    if (parsed && validator(parsed)) {
      const afterJson = text.slice(jsonEnd + 1);
      const closingMatch = afterJson.match(/^\s*```/);
      const blockEnd = jsonEnd + 1 + (closingMatch ? closingMatch[0].length : 0);
      return {
        parsed,
        rawBlock: text.slice(cand.fenceStart, blockEnd),
      };
    }
  }

  // Fallback: scan for unfenced top-level JSON objects in text
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") {
      const jsonEnd = findBalancedJsonEnd(text, i);
      if (jsonEnd !== -1) {
        const raw = text.slice(i, jsonEnd + 1);
        const parsed = tryParseLlmJson(raw);
        if (parsed && validator(parsed)) {
          return { parsed, rawBlock: raw };
        }
        i = jsonEnd;
      }
    }
  }

  return null;
}

// Helper to parse flashcards from AI response (JSON block or textual list)
function extractFlashcardsFromAiResponse(text: string): {
  cleanDisplayHtml: string;
  flashcardSet: ParsedFlashcardSet | null;
} {
  // 1. Try match ```flashcard_json ... ``` or ```json ... ```
  const extracted = extractJsonObjectFromAiResponse(
    text,
    "flashcard_json",
    (parsed) => Boolean(parsed && Array.isArray(parsed.cards) && parsed.cards.length > 0)
  );
  if (extracted) {
    const { parsed, rawBlock } = extracted;
    const parsedCards: FlashcardItem[] = parsed.cards.map((c: any, idx: number) => ({
      id: c.id || idx + 1,
      difficulty: c.difficulty === "Khó" || c.difficulty === "Dễ" ? c.difficulty : "Trung bình",
      front: String(c.front || c.term || c.question || "").trim(),
      back: String(c.back || c.definition || c.answer || "").trim(),
    }));

    const cleanIntro = text.replace(rawBlock, "").trim();
    return {
      cleanDisplayHtml: cleanIntro || `✅ Đã tạo xong ${parsedCards.length} thẻ ghi từ tài liệu! Bạn có thể xem và chỉnh sửa ở cột bên phải.`,
      flashcardSet: {
        title: parsed.title || "Flashcard - Tổng hợp từ tài liệu",
        description: parsed.description || "Bộ thẻ ghi nhớ do Trợ lý AI tạo tự động từ tài liệu học tập.",
        cards: parsedCards,
      },
    };
  }

  // 2. Fallback: Parse markdown list containing "Mặt trước:" / "Mặt sau:"
  const lines = text.split('\n');
  const extractedCards: FlashcardItem[] = [];
  let currentFront = '';
  let currentBack = '';

  const frontRegex = /^(?:(?:\d+[\.\)]\s*)|[-*]\s*)?\*{0,2}(?:Mặt trước|Thuật ngữ)\*{0,2}\s*[:：]\s*\*{0,2}\s*(.+)/i;
  const backRegex = /^(?:(?:\d+[\.\)]\s*)|[-*]\s*)?\*{0,2}(?:Mặt sau|Định nghĩa)\*{0,2}\s*[:：]\s*\*{0,2}\s*(.+)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const frontMatch = line.match(frontRegex);
    const backMatch = line.match(backRegex);

    if (frontMatch) {
      if (currentFront && currentBack) {
        extractedCards.push({
          id: extractedCards.length + 1,
          difficulty: "Trung bình",
          front: currentFront.replace(/^\*+|\*+$/g, "").trim(),
          back: currentBack.replace(/^\*+|\*+$/g, "").trim(),
        });
        currentFront = '';
        currentBack = '';
      }
      currentFront = frontMatch[1];
    } else if (backMatch) {
      currentBack = backMatch[1];
    } else if (currentBack && line && !line.match(/^(?:\d+[\.\)]|[-*]\s*|\*{0,2}(?:Mặt trước|Thuật ngữ))/i)) {
      currentBack += ' ' + line;
    }
  }

  if (currentFront && currentBack) {
    extractedCards.push({
      id: extractedCards.length + 1,
      difficulty: "Trung bình",
      front: currentFront.replace(/^\*+|\*+$/g, "").trim(),
      back: currentBack.replace(/^\*+|\*+$/g, "").trim(),
    });
  }

  if (extractedCards.length > 0) {
    let derivedTitle = "Flashcard từ tài liệu";
    const titleMatch = text.match(/(?:flashcard|thẻ ghi nhớ)\s+(?:về\s+)?([^:\n*]+)/i);
    if (titleMatch) {
      derivedTitle = `Flashcard - ${titleMatch[1].trim()}`;
    }
    return {
      cleanDisplayHtml: text,
      flashcardSet: {
        title: derivedTitle,
        description: `Bộ ${extractedCards.length} thẻ ghi nhớ được tổng hợp tự động từ tài liệu học tập.`,
        cards: extractedCards,
      },
    };
  }

  return {
    cleanDisplayHtml: text,
    flashcardSet: null,
  };
}

// Helper to parse quizzes (multiple_choice ABCD & fill_blank) from AI response
function extractQuizFromAiResponse(text: string): {
  cleanDisplayHtml: string;
  quizSet: ParsedQuizSet | null;
} {
  // 1. Try match ```quiz_json ... ``` or ```json ... ```
  const extracted = extractJsonObjectFromAiResponse(
    text,
    "quiz_json",
    (parsed) => Boolean(parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0)
  );
  if (extracted) {
    const { parsed, rawBlock } = extracted;
    {
        const isProjectExam =
          parsed.quiz_type === "project" ||
          parsed.questions.some((q: any) => q.question_type === "project");

        const isEssayExam =
          !isProjectExam &&
          (parsed.quiz_type === "essay" ||
            parsed.questions.some((q: any) => q.question_type === "essay" || Array.isArray(q.rubric)));

        let parsedQuestions: QuizItem[] = parsed.questions.map((q: any, idx: number) => {
          let qType: "multiple_choice" | "fill_blank" | "essay" | "project" = "multiple_choice";
          if (q.question_type === "project" || isProjectExam) {
            qType = "project";
          } else if (q.question_type === "essay" || Array.isArray(q.rubric) || isEssayExam) {
            qType = "essay";
          } else if (
            q.question_type === "fill_blank" ||
            String(q.content || q.question || "").includes("[...]")
          ) {
            qType = "fill_blank";
          }
          const rawOptions = Array.isArray(q.options) ? q.options.map(String) : [];
          const correctAns = String(q.correct_answer || q.correctAnswer || "");
          let correctIdx = q.correct_index ?? q.correctIndex;
          if (correctIdx === undefined && rawOptions.length > 0) {
            const foundIdx = rawOptions.findIndex((opt: string) => opt.trim() === correctAns.trim());
            if (foundIdx !== -1) correctIdx = foundIdx;
            else if (correctAns.length === 1 && /[A-D]/i.test(correctAns)) {
              correctIdx = correctAns.toUpperCase().charCodeAt(0) - 65;
            }
          }

          let rubric: RubricCriterion[] | undefined = undefined;
          let qMaxScore = Number(q.max_score);
          if (qType === "essay" || qType === "project") {
            const defaultFactors = [1.0, 0.75, 0.5, 0];
            const defaultLabels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];
            if (Array.isArray(q.rubric) && q.rubric.length > 0) {
              rubric = q.rubric.map((crit: any) => {
                const cWeight = Number(crit.max_score) || 1;
                const levels: RubricLevel[] = defaultLabels.map((lbl, lIdx) => {
                  const existingLevel = Array.isArray(crit.levels) ? crit.levels[lIdx] : null;
                  return {
                    label: existingLevel?.label || lbl,
                    score:
                      existingLevel?.score !== undefined
                        ? Number(existingLevel.score)
                        : Number((cWeight * defaultFactors[lIdx]).toFixed(2)),
                    description: String(existingLevel?.description || ""),
                  };
                });
                return {
                  title: String(crit.title || "Tiêu chí đánh giá").trim(),
                  max_score: cWeight,
                  levels,
                };
              });
              qMaxScore = (rubric || []).reduce((acc, c) => acc + (c.max_score || 0), 0);
            } else {
              // Default criteria if none in JSON
              const defaultWeight = isNaN(qMaxScore) || qMaxScore <= 0 ? (qType === "project" ? 10 : 4) : qMaxScore;
              const w1 = Number((defaultWeight * 0.5).toFixed(1)) || 2;
              const w2 = Number((defaultWeight - w1).toFixed(1)) || 2;
              rubric = [
                {
                  title: qType === "project" ? "Chức năng và độ hoàn thiện yêu cầu" : "Nắm vững kiến thức và lý thuyết trọng tâm",
                  max_score: w1,
                  levels: defaultLabels.map((lbl, lIdx) => ({
                    label: lbl,
                    score: Number((w1 * defaultFactors[lIdx]).toFixed(2)),
                    description: `Đạt mức ${lbl.toLowerCase()} về mức độ hoàn thiện.`,
                  })),
                },
                {
                  title: qType === "project" ? "Chất lượng mã nguồn và giải pháp kỹ thuật" : "Phân tích, suy luận và liên hệ thực tế",
                  max_score: w2,
                  levels: defaultLabels.map((lbl, lIdx) => ({
                    label: lbl,
                    score: Number((w2 * defaultFactors[lIdx]).toFixed(2)),
                    description: `Đạt mức ${lbl.toLowerCase()} về chất lượng và độ tối ưu.`,
                  })),
                },
              ];
              qMaxScore = defaultWeight;
            }
          }

          const rawRequirements = Array.isArray(q.requirements)
            ? q.requirements.map(String)
            : [];

          const rawLanguage = String(q.language || parsed.language || "PHP").trim();
          const rawSolutionCode = String(
            q.solution_code || q.sampleAnswer || q.sample_answer || q.correct_answer || ""
          ).trim();

          const rawTestCases: TestCaseItem[] = Array.isArray(q.test_cases)
            ? q.test_cases.map((tc: any, tcIdx: number) => ({
                id: String(tc.id || tcIdx + 1),
                input: String(tc.input || ""),
                expected: String(tc.expected || ""),
                score: Number(tc.score) || 2,
              }))
            : Array.isArray(q.testCases)
            ? q.testCases.map((tc: any, tcIdx: number) => ({
                id: String(tc.id || tcIdx + 1),
                input: String(tc.input || ""),
                expected: String(tc.expected || ""),
                score: Number(tc.score) || 2,
              }))
            : [];

          return {
            id: q.id || idx + 1,
            question_type: qType,
            question: String(q.content || q.question || "").trim(),
            options: rawOptions,
            correctAnswer:
              correctAns || (correctIdx !== undefined && rawOptions[correctIdx] ? rawOptions[correctIdx] : ""),
            correctIndex: correctIdx,
            explanation: String(q.explanation || "").trim(),
            difficulty: q.difficulty === "Khó" || q.difficulty === "Dễ" ? q.difficulty : "Trung bình",
            max_score: qType === "essay" || qType === "project" ? (qMaxScore || (qType === "project" ? 10 : 4)) : 1,
            grading_guide: String(q.grading_guide || q.sample_answer || q.sampleAnswer || "").trim(),
            rubric,
            project_description: String(q.project_description || "").trim(),
            requirements: rawRequirements,
            language: rawLanguage,
            solution_code: rawSolutionCode,
            test_cases: rawTestCases,
          };
        });

        // Mỗi đề thi Project chỉ có duy nhất 1 câu hỏi Project (question_count = 1)
        if (isProjectExam && parsedQuestions.length > 1) {
          parsedQuestions = parsedQuestions.slice(0, 1);
        }

        const totalScore = isEssayExam || isProjectExam
          ? parsedQuestions.reduce((acc, q) => acc + (q.max_score || 0), 0)
          : parsedQuestions.length;

        const cleanIntro = text.replace(rawBlock, "").trim();
        return {
          cleanDisplayHtml:
            cleanIntro ||
            (isProjectExam
              ? `✅ Đã tạo xong đề bài Project thực hành lập trình ${parsedQuestions[0]?.language ? `(${parsedQuestions[0].language})` : ""} kèm Bảng Test Case mẫu thang 10 điểm! Bạn có thể xem và duyệt nội dung ở cột bên phải.`
              : isEssayExam
              ? `✅ Đã tạo xong đề thi tự luận gồm ${parsedQuestions.length} câu hỏi kèm bảng Rubrics chấm điểm (Tổng ${totalScore.toFixed(1)} / 10 điểm)! Bạn có thể xem và duyệt nội dung ở cột bên phải.`
              : `✅ Đã tạo xong đề thi gồm ${parsedQuestions.length} câu hỏi từ tài liệu! Bạn có thể xem và duyệt nội dung ở cột bên phải.`),
          quizSet: {
            title:
              parsed.title ||
              (isProjectExam
                ? `Bài tập lớn lập trình (${parsedQuestions[0]?.language || "PHP"})`
                : isEssayExam
                ? "Đề thi tự luận từ tài liệu"
                : "Đề thi trắc nghiệm từ tài liệu"),
            description:
              parsed.description ||
              (isProjectExam
                ? `Đề bài project lập trình ${parsedQuestions[0]?.language || "PHP"} kèm bảng Test Case mẫu chuẩn thang 10 điểm.`
                : isEssayExam
                ? `Đề thi tự luận gồm ${parsedQuestions.length} câu hỏi kèm Rubric chuẩn (Tổng ${totalScore.toFixed(1)} điểm).`
                : "Đề thi trắc nghiệm do Trợ lý AI biên soạn từ tài liệu học tập."),
            duration: Number(parsed.duration) || (isProjectExam ? 60 : 15),
            quiz_type: isProjectExam ? "project" : isEssayExam ? "essay" : "multiple_choice",
            max_score: isProjectExam || isEssayExam ? 10 : parsedQuestions.length,
            questions: parsedQuestions,
          },
        };
    }
  }

  // 2. Fallback parser for plain text format (e.g. "Câu 1. ... A. ... B. ... C. ... D. ...", and "Đáp án\n1. B\n2. A...")
  // NẾU AI ĐANG HỎI LÀM RÕ THÔNG SỐ (chưa phải đề thi chính thức), TUYỆT ĐỐI KHÔNG PARSE THÀNH ĐỀ THI
  const isAskingClarification =
    /(?:muốn|chọn|yêu cầu).*(?:thông số|loại đề|bao nhiêu câu|thời gian làm bài|mức độ khó)/i.test(text) ||
    /thông số nào/i.test(text) ||
    /tùy bạn/i.test(text) ||
    /chọn các thông số và soạn đề/i.test(text);

  if (isAskingClarification) {
    return {
      cleanDisplayHtml: text,
      quizSet: null,
    };
  }

  const normalizedText = text
    .replace(/\r\n/g, "\n")
    .replace(/\*\*/g, "")
    .replace(/__/g, "");

  const answerKeyMap = new Map<number, { answer: string; explanation: string }>();
  // Match "Đáp án" standalone section title (not inline "Đáp án: B")
  const answerSectionIndex = normalizedText.search(
    /(?:^|\n)\s*(?:#+\s*)?(?:Bảng đáp án|Đáp án chi tiết|Gợi ý đáp án|Đáp án\s*:?\s*$)/im
  );

  let mainBody = normalizedText;
  if (answerSectionIndex !== -1) {
    const answerSection = normalizedText.slice(answerSectionIndex);
    mainBody = normalizedText.slice(0, answerSectionIndex);
    const answerLines = answerSection.split("\n");
    for (const aLine of answerLines) {
      // Matches "1. B", "1. B - Giải thích: ...", "Câu 1: B"
      const match = aLine.match(/(?:(?:Câu\s*)?(\d+)[\.:\s]+)\s*([A-D]|.+?)(?:\s*[-–:]\s*(.*))?$/i);
      if (match) {
        const qNum = parseInt(match[1], 10);
        const ansVal = match[2].trim();
        const inlineExp = match[3] ? match[3].trim() : "";
        answerKeyMap.set(qNum, { answer: ansVal, explanation: inlineExp });
      }
    }
  }

  // Split questions on: "Câu 1." hoặc "Câu hỏi 1."
  // Chỉ match rõ tiền tố "Câu 1." hoặc "Câu hỏi 1.", không match "1." bừa bãi tránh nhầm danh sách ý liệt kê
  const questionBlocks = mainBody.split(
    /(?=(?:^|\n)\s*(?:#+\s*)?Câu\s*(?:hỏi\s*)?\d+[\.:])/i
  );
  const parsedFromText: QuizItem[] = [];

  for (const block of questionBlocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;

    // Check if this block has a question number: "Câu 1."
    const qHeaderMatch = trimmedBlock.match(/^(?:#+\s*)?Câu\s*(?:hỏi\s*)?(\d+)[\.:]\s*(.*)/i);
    if (!qHeaderMatch) continue;

    const qNum = parseInt(qHeaderMatch[1], 10);

    const lines = trimmedBlock.split("\n");
    const contentLines: string[] = [];
    const options: string[] = [];
    let pastHeader = false;
    let readingOptions = false;
    let inlineAns = "";
    let inlineExplanation = "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const optMatch = line.match(/^([A-D])[\.:\)\s]\s*(.*)/i);
      if (optMatch) {
        readingOptions = true;
        options.push(optMatch[2].trim());
        continue;
      }

      const ansMatch = line.match(/^(?:Đáp án(?: đúng)?|Trả lời)[\s:：]+(.*)/i);
      if (ansMatch) {
        inlineAns = ansMatch[1].trim();
        readingOptions = false;
        continue;
      }

      const expMatch = line.match(/^(?:Giải thích|Lời giải|Ghi chú)[\s:：]+(.*)/i);
      if (expMatch) {
        inlineExplanation = expMatch[1].trim();
        readingOptions = false;
        continue;
      }

      if (/^(?:#+\s*)?Câu\s*(?:hỏi\s*)?\d+[\.:]/i.test(line)) {
        pastHeader = true;
        const textAfterNum = line.replace(/^(?:#+\s*)?Câu\s*(?:hỏi\s*)?\d+[\.:]\s*/i, "").trim();
        if (textAfterNum) contentLines.push(textAfterNum);
      } else if (pastHeader && !readingOptions && !inlineAns && !inlineExplanation) {
        contentLines.push(line);
      } else if (inlineExplanation) {
        inlineExplanation += " " + line;
      }
    }

    const qContent = contentLines.join(" ").trim();
    if (!qContent) continue;

    const isFillBlank = qContent.includes("[...]");
    // BẮT BUỘC: Phải có ít nhất 2 options A, B... HOẶC phải có ký hiệu điền từ [...]
    // Tuyệt đối không nhận diện các dòng liệt kê thông thường thành câu hỏi!
    if (!isFillBlank && options.length < 2) {
      continue;
    }
    const qType: "multiple_choice" | "fill_blank" = isFillBlank ? "fill_blank" : "multiple_choice";

    const keyInfo = answerKeyMap.get(qNum);
    let ans = inlineAns || (keyInfo ? keyInfo.answer : "");
    let explanation = inlineExplanation || (keyInfo ? keyInfo.explanation : "");
    let correctIdx: number | undefined = undefined;

    if (!isFillBlank && ans.length === 1 && /[A-D]/i.test(ans)) {
      correctIdx = ans.toUpperCase().charCodeAt(0) - 65;
      if (options[correctIdx]) {
        ans = options[correctIdx];
      }
    } else if (!isFillBlank && options.length > 0 && ans) {
      const foundIdx = options.findIndex((o) => o.toLowerCase() === ans.toLowerCase());
      if (foundIdx !== -1) {
        correctIdx = foundIdx;
        ans = options[foundIdx];
      }
    }

    // Auto-fill explanation if AI did not provide explicit explanation
    if (!explanation) {
      if (qType === "multiple_choice" && correctIdx !== undefined && options[correctIdx]) {
        explanation = `Đáp án đúng là ${String.fromCharCode(65 + correctIdx)}: "${options[correctIdx]}".`;
      } else if (qType === "fill_blank" && ans) {
        explanation = `Từ cần điền chính xác vào chỗ trống là: "${ans}".`;
      }
    }

    parsedFromText.push({
      id: qNum || parsedFromText.length + 1,
      question_type: qType,
      question: qContent,
      options,
      correctAnswer: ans,
      correctIndex: correctIdx,
      explanation,
      difficulty: "Trung bình",
    });
  }

  if (parsedFromText.length >= 1) {
    let derivedTitle = "Đề thi trắc nghiệm từ tài liệu";
    const titleMatch = text.match(/(?:đề thi|bài kiểm tra|trắc nghiệm)\s+(?:về\s+)?([^:\n*]+)/i);
    if (titleMatch) {
      derivedTitle = `Đề thi - ${titleMatch[1].trim()}`;
    }

    return {
      cleanDisplayHtml: text,
      quizSet: {
        title: derivedTitle,
        description: `Đề thi gồm ${parsedFromText.length} câu hỏi được biên soạn tự động từ tài liệu học tập.`,
        duration: Math.max(10, parsedFromText.length * 2),
        quiz_type: "multiple_choice",
        questions: parsedFromText,
      },
    };
  }

  return {
    cleanDisplayHtml: text,
    quizSet: null,
  };
}

// Helper to parse course outline and lectures from AI response
function extractCourseFromAiResponse(text: string): {
  cleanDisplayHtml: string;
  courseSet: ParsedCourseSet | null;
} {
  // 1. Try match ```course_json ... ``` or ```json ... ``` with sections
  const extracted = extractJsonObjectFromAiResponse(
    text,
    "course_json",
    (parsed) =>
      Boolean(
        parsed &&
          ((Array.isArray(parsed.sections) && parsed.sections.length > 0) ||
            (Array.isArray(parsed.whatYouWillLearn) && parsed.whatYouWillLearn.length > 0))
      )
  );
  if (extracted) {
    const { parsed, rawBlock } = extracted;
    {
        const rawSections = Array.isArray(parsed.sections) ? parsed.sections : [];
        const courseTitleStr = String(parsed.title || "Khóa học từ tài liệu").trim();
        const courseTopicStr = String(parsed.primaryTopic || "Công nghệ thông tin").trim();

        // Giữ đúng 1 bài giảng video duy nhất cho toàn khóa học
        let chosenVideoFlatIdx = -1;
        let scanIdx = 0;
        for (const s of rawSections) {
          for (const l of Array.isArray(s.lectures) ? s.lectures : []) {
            if (chosenVideoFlatIdx === -1 && (l.type === "video" || Boolean(l.videoUrl))) {
              chosenVideoFlatIdx = scanIdx;
            }
            scanIdx++;
          }
        }
        if (chosenVideoFlatIdx === -1 && scanIdx > 0) {
          chosenVideoFlatIdx = 0;
        }

        let flatIdx = 0;
        const parsedSections: CourseSectionItem[] = rawSections.map((s: any, sIdx: number) => {
          const rawLectures = Array.isArray(s.lectures) ? s.lectures : [];
          const parsedLectures: CourseLectureItem[] = rawLectures.map((l: any, lIdx: number) => {
            const isVideo = flatIdx++ === chosenVideoFlatIdx;
            return {
              id: l.id || `sec-${sIdx + 1}-lec-${lIdx + 1}`,
              title: String(l.title || `Bài giảng ${lIdx + 1}`).trim(),
              type: isVideo ? "video" : "article",
              duration: String(l.duration || (isVideo ? "8:00" : "10:00")),
              durationSeconds: l.durationSeconds || (isVideo ? 480 : 600),
              videoUrl: isVideo ? resolveCourseVideoUrl(l.videoUrl, courseTitleStr, courseTopicStr) : "",
              articleContent: String(l.articleContent || "").trim(),
              isPreview: Boolean(l.isPreview || (sIdx === 0 && lIdx === 0)),
            };
          });

          return {
            id: s.id || `sec-${sIdx + 1}`,
            title: String(s.title || `Chương ${sIdx + 1}`).trim(),
            order: Number(s.order) || sIdx + 1,
            lectures: parsedLectures,
          };
        });

        const totalLecturesCount = parsedSections.reduce((acc, s) => acc + s.lectures.length, 0);
        const cleanIntro = text.replace(rawBlock, "").trim();

        return {
          cleanDisplayHtml:
            cleanIntro ||
            `✅ Đã thiết kế xong khung khóa học gồm **${parsedSections.length} chương** và **${totalLecturesCount} bài giảng** chi tiết từ tài liệu! Bạn có thể xem trước và chuyển trực tiếp sang trang Soạn Khóa Học ở cột bên phải.`,
          courseSet: {
            title: String(parsed.title || "Khóa học từ tài liệu").trim(),
            description: String(parsed.description || "Khóa học được biên soạn tự động từ tài liệu học tập.").trim(),
            level: String(parsed.level || "Sơ cấp").trim(),
            language: String(parsed.language || "Tiếng Việt").trim(),
            primaryTopic: String(parsed.primaryTopic || "Công nghệ thông tin").trim(),
            price: typeof parsed.price === "number" ? parsed.price : 399000,
            coin: typeof parsed.coin === "number" ? parsed.coin : 50,
            whatYouWillLearn: Array.isArray(parsed.whatYouWillLearn)
              ? parsed.whatYouWillLearn.map(String)
              : ["Làm chủ các kiến thức trọng tâm từ tài liệu"],
            requirements: Array.isArray(parsed.requirements)
              ? parsed.requirements.map(String)
              : ["Không yêu cầu kiến thức nền tảng"],
            targetAudience: Array.isArray(parsed.targetAudience)
              ? parsed.targetAudience.map(String)
              : ["Người học quan tâm đến chủ đề tài liệu"],
            welcomeMessage: String(
              parsed.welcomeMessage ||
                "Chào mừng bạn đến với khóa học! Hãy bắt đầu với bài học đầu tiên trong chương trình nhé."
            ).trim(),
            congratulationsMessage: String(
              parsed.congratulationsMessage ||
                "Chúc mừng bạn đã hoàn thành xuất sắc toàn bộ khóa học! Hãy tiếp tục vận dụng kiến thức vào thực tế."
            ).trim(),
            sections: parsedSections,
          },
        };
    }
  }

  return {
    cleanDisplayHtml: text,
    courseSet: null,
  };
}

const DEFAULT_WELCOME_MESSAGE: ChatMessage = {
  id: "welcome-default",
  sender: "ai",
  text: `Xin chào Thầy/Cô! 👋 Tôi là **Trợ lý AI StudyHub**.

Tôi có thể giúp gì cho Thầy/Cô hôm nay? Thầy/Cô có thể:
- 📎 **Tải lên tài liệu học tập** (PDF, Word, Excel tối đa 10MB) để tôi đọc hiểu và tóm tắt luận điểm chính.
- 🗂️ **Tự động tạo bộ thẻ ghi nhớ (Flashcard)** từ tài liệu học tập.
- 📝 **Soạn câu hỏi trắc nghiệm** và đề thi phục vụ giảng dạy.
- 💬 **Đặt câu hỏi chuyên môn** để cùng thảo luận và giải đáp thắc mắc.

Thầy/Cô hãy nhấn vào biểu tượng 📎 bên dưới để tải tài liệu lên nhé!`,
  time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
};

export default function TeacherAIAssistantPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Active Tab: flashcard | quiz | course
  const [activeTab, setActiveTab] = useState<"flashcard" | "quiz" | "course">("flashcard");
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Conversation & Document States
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversationTitle, setConversationTitle] = useState<string>("Hội thoại cùng Trợ lý AI");
  const [documents, setDocuments] = useState<TeacherAiDocument[]>([]);
  const [isLoadingConversation, setIsLoadingConversation] = useState<boolean>(true);
  const [isUploadingDocument, setIsUploadingDocument] = useState<boolean>(false);
  const [isDeletingDocId, setIsDeletingDocId] = useState<string | null>(null);
  const [remainingDailyMessages, setRemainingDailyMessages] = useState<number | null>(null);

  // History Drawer States (7-day retention)
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<TeacherAiConversation[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [switchingConvId, setSwitchingConvId] = useState<string | null>(null);
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);

  // Staged file waiting to be sent
  const [stagedFile, setStagedFile] = useState<File | null>(null);

  // Chat message input & status
  const [inputPrompt, setInputPrompt] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([DEFAULT_WELCOME_MESSAGE]);

  // Flashcards Preview (Khởi tạo rỗng ban đầu, khi tạo mới hiện)
  const [flashcardTitle, setFlashcardTitle] = useState<string>("");
  const [flashcardDescription, setFlashcardDescription] = useState<string>("");
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);

  // Quizzes Preview (Khởi tạo rỗng ban đầu, khi tạo mới hiện)
  const [quizTitle, setQuizTitle] = useState<string>("");
  const [quizDescription, setQuizDescription] = useState<string>("");
  const [quizDuration, setQuizDuration] = useState<number>(15);
  const [quizType, setQuizType] = useState<"multiple_choice" | "essay" | "project">("multiple_choice");
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Course Preview (Khởi tạo rỗng ban đầu, khi AI tạo mới hiện)
  const [coursePlan, setCoursePlan] = useState<ParsedCourseSet | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [expandedLecturePreviews, setExpandedLecturePreviews] = useState<Record<string, boolean>>({});

  const toggleSectionExpand = (secId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [secId]: prev[secId] === undefined ? false : !prev[secId],
    }));
  };

  const toggleLecturePreview = (lecId: string) => {
    setExpandedLecturePreviews((prev) => ({
      ...prev,
      [lecId]: !prev[lecId],
    }));
  };

  // Auto-scroll chat to bottom within the chat pane only (never scroll the browser window)
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isGenerating, isUploadingDocument]);

  // Fetch or restore latest conversation on mount (F5 reload resilience)
  useEffect(() => {
    loadLatestConversation();
  }, []);

  const loadLatestConversation = async () => {
    setIsLoadingConversation(true);
    try {
      const convList = await teacherAiService.getConversations();
      if (convList && convList.length > 0) {
        const latestSummary = convList[0];
        const fullConv = await teacherAiService.getConversation(latestSummary._id);
        applyConversation(fullConv);
      } else {
        const newConv = await teacherAiService.createConversation("Hội thoại cùng Trợ lý AI");
        applyConversation(newConv);
      }
    } catch (err: any) {
      console.error("Load conversation error:", err);
      toast.error(err.message || "Không thể tải lịch sử hội thoại");
    } finally {
      setIsLoadingConversation(false);
    }
  };

  const applyConversation = (conv: TeacherAiConversation) => {
    setConversationId(conv._id);
    setConversationTitle(conv.title || "Hội thoại cùng Trợ lý AI");
    setDocuments(conv.documents || []);

    if (conv.messages && conv.messages.length > 0) {
      const formatted: ChatMessage[] = conv.messages.map((m, idx) => {
        let textContent = m.content;
        let fileInfo: { name: string; size: string } | undefined = undefined;

        if (m.role === "assistant") {
          const parsedQuiz = extractQuizFromAiResponse(m.content);
          const parsedFlash = extractFlashcardsFromAiResponse(m.content);
          const parsedCourse = extractCourseFromAiResponse(m.content);
          if (parsedCourse.courseSet) {
            textContent = parsedCourse.cleanDisplayHtml;
          } else if (parsedQuiz.quizSet) {
            textContent = parsedQuiz.cleanDisplayHtml;
          } else if (parsedFlash.flashcardSet) {
            textContent = parsedFlash.cleanDisplayHtml;
          }
        } else if (m.role === "user") {
          // Kiểm tra nếu là câu lệnh mẫu tự sinh khi tải tài liệu lên
          const docMatch = m.content.match(/^Tôi vừa tải lên tài liệu "([^"]+)". Hãy đọc hiểu, tóm tắt các nội dung trọng tâm và giới thiệu tài liệu này cho tôi.$/);
          if (docMatch) {
            const fileName = docMatch[1];
            const matchedDoc = conv.documents?.find((d) => d.name === fileName);
            fileInfo = {
              name: fileName,
              size: matchedDoc ? formatFileSize(matchedDoc.size) : "",
            };
            textContent = ""; // Ẩn đoạn text tự sinh, chỉ hiển thị card tài liệu
          }
        }

        return {
          id: m._id || `msg-${idx}`,
          sender: m.role === "assistant" ? "ai" : "user",
          text: textContent,
          file: fileInfo,
          time: m.createdAt
            ? new Date(m.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
            : "",
        };
      });
      setMessages(formatted);

      // Quét xem trong các tin nhắn trợ lý AI có bộ thẻ ghi nhớ, đề thi hay khóa học nào không
      let foundCards: ParsedFlashcardSet | null = null;
      let foundQuiz: ParsedQuizSet | null = null;
      let foundCourse: ParsedCourseSet | null = null;
      let lastType: "quiz" | "flashcard" | "course" | null = null;

      for (let i = conv.messages.length - 1; i >= 0; i--) {
        const m = conv.messages[i];
        if (m.role === "assistant") {
          const parsedQuiz = extractQuizFromAiResponse(m.content);
          const parsedFlash = extractFlashcardsFromAiResponse(m.content);
          const parsedCourse = extractCourseFromAiResponse(m.content);

          if (parsedCourse.courseSet && !foundCourse) {
            foundCourse = parsedCourse.courseSet;
            if (!lastType) lastType = "course";
          }
          if (parsedQuiz.quizSet && !foundQuiz) {
            foundQuiz = parsedQuiz.quizSet;
            if (!lastType) lastType = "quiz";
          }
          if (parsedFlash.flashcardSet && !foundCards) {
            foundCards = parsedFlash.flashcardSet;
            if (!lastType) lastType = "flashcard";
          }
        }
      }

      if (foundCards) {
        setFlashcards(foundCards.cards);
        setFlashcardTitle(foundCards.title);
        setFlashcardDescription(foundCards.description);
      } else {
        setFlashcards([]);
        setFlashcardTitle("");
        setFlashcardDescription("");
      }

      if (foundQuiz) {
        setQuizzes(foundQuiz.questions);
        setQuizTitle(foundQuiz.title);
        setQuizDescription(foundQuiz.description);
        setQuizDuration(foundQuiz.duration);
        setQuizType(foundQuiz.quiz_type || "multiple_choice");
      } else {
        setQuizzes([]);
        setQuizTitle("");
        setQuizDescription("");
        setQuizDuration(15);
        setQuizType("multiple_choice");
      }

      if (foundCourse) {
        setCoursePlan(foundCourse);
      } else {
        setCoursePlan(null);
      }

      if (lastType === "course") {
        setActiveTab("course");
      } else if (lastType === "quiz") {
        setActiveTab("quiz");
      } else if (lastType === "flashcard") {
        setActiveTab("flashcard");
      }
    } else {
      setMessages([DEFAULT_WELCOME_MESSAGE]);
      setFlashcards([]);
      setFlashcardTitle("");
      setFlashcardDescription("");
      setQuizzes([]);
      setQuizTitle("");
      setQuizDescription("");
      setQuizDuration(15);
      setQuizType("multiple_choice");
      setCoursePlan(null);
    }
  };

  // Create a brand new conversation session
  const handleCreateNewConversation = async () => {
    setStagedFile(null);
    try {
      const newConv = await teacherAiService.createConversation("Hội thoại mới");
      applyConversation(newConv);
      setIsHistoryOpen(false);
      toast.success("Đã tạo phiên hội thoại mới.");
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi tạo hội thoại mới");
    }
  };

  // Format date/time for 7-day history drawer
  const formatHistoryDate = (dateStr?: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Vừa xong";
    if (diffMins < 60) return `${diffMins} phút trước`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24 && date.getDate() === now.getDate()) {
      return `Hôm nay, ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
    }
    return date.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Fetch conversations within the last 7 days
  const fetchConversationHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const list = await teacherAiService.getConversations();
      setHistoryList(list);
    } catch (err: any) {
      toast.error(err.message || "Không thể tải lịch sử hội thoại");
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleOpenHistory = () => {
    setIsHistoryOpen(true);
    fetchConversationHistory();
  };

  const handleSelectConversation = async (convId: string) => {
    if (convId === conversationId) {
      setIsHistoryOpen(false);
      return;
    }
    setSwitchingConvId(convId);
    try {
      const fullConv = await teacherAiService.getConversation(convId);
      setStagedFile(null);
      applyConversation(fullConv);
      setIsHistoryOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Không thể mở hội thoại này");
    } finally {
      setSwitchingConvId(null);
    }
  };

  const handleDeleteConversation = async (e: React.MouseEvent, convId: string) => {
    e.stopPropagation();
    setDeletingConvId(convId);
    try {
      await teacherAiService.deleteConversation(convId);
      const remaining = historyList.filter((c) => c._id !== convId);
      setHistoryList(remaining);
      toast.success("Đã xóa hội thoại.");

      if (convId === conversationId) {
        if (remaining.length > 0) {
          const nextConv = await teacherAiService.getConversation(remaining[0]._id);
          setStagedFile(null);
          applyConversation(nextConv);
        } else {
          const freshConv = await teacherAiService.createConversation("Hội thoại mới");
          setStagedFile(null);
          applyConversation(freshConv);
          setHistoryList([freshConv]);
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Không thể xóa hội thoại");
    } finally {
      setDeletingConvId(null);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Handle file select - stage file at bottom waiting for Send click
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = (file.name || "").toLowerCase();
    const isAllowedExt =
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".docx") ||
      lowerName.endsWith(".doc") ||
      lowerName.endsWith(".xlsx") ||
      lowerName.endsWith(".xls");

    if (!isAllowedExt) {
      toast.error("Định dạng không hợp lệ. Chỉ chấp nhận file PDF (.pdf), Word (.doc, .docx) hoặc Excel (.xls, .xlsx).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Check size limit: 10MB
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Tệp quá lớn. Kích thước tối đa cho phép là 10MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setStagedFile(file);
    toast.info(`Đã đính kèm "${file.name}" (${formatFileSize(file.size)}). Bấm gửi để tải lên và phân tích.`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Remove staged file before sending
  const handleRemoveStagedFile = () => {
    setStagedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Delete uploaded document from current conversation
  const handleDeleteDocument = async (docId: string, docName: string) => {
    if (!conversationId) return;
    setIsDeletingDocId(docId);
    try {
      await teacherAiService.deleteDocument(conversationId, docId);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
      toast.success(`Đã xóa tài liệu "${docName}".`);
    } catch (err: any) {
      toast.error(err.message || "Không thể xóa tài liệu.");
    } finally {
      setIsDeletingDocId(null);
    }
  };

  // Handle Send Message to Real AI
  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText || inputPrompt).trim();
    const fileToUpload = stagedFile;

    // Phải có ít nhất nội dung text hoặc file đính kèm
    if (!textToSend && !fileToUpload) return;
    if (isGenerating || isUploadingDocument) return;

    let targetConvId = conversationId;
    if (!targetConvId) {
      try {
        const title = fileToUpload ? `Tài liệu: ${fileToUpload.name}` : "Hội thoại cùng Trợ lý AI";
        const newConv = await teacherAiService.createConversation(title);
        targetConvId = newConv._id;
        setConversationId(newConv._id);
        setConversationTitle(newConv.title || "Hội thoại cùng Trợ lý AI");
      } catch (err: any) {
        toast.error("Không thể khởi tạo hội thoại: " + err.message);
        return;
      }
    }

    const timeStr = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // 1. Upload file đang chờ đính kèm (nếu có)
    let uploadedDoc: TeacherAiDocument | null = null;
    if (fileToUpload) {
      setIsUploadingDocument(true);
      const toastId = toast.loading(`Đang tải lên và trích xuất "${fileToUpload.name}"...`);
      try {
        const uploadRes = await teacherAiService.uploadDocument(targetConvId, fileToUpload);
        toast.dismiss(toastId);
        toast.success(uploadRes.message || `Đã tải lên và đọc tài liệu: ${fileToUpload.name}`);
        uploadedDoc = uploadRes.data;
        setDocuments((prev) => [...prev, uploadRes.data]);
        setStagedFile(null); // Gỡ khỏi hàng chờ sau khi upload thành công
      } catch (uploadErr: any) {
        toast.dismiss(toastId);
        setIsUploadingDocument(false);
        toast.error(uploadErr.message || "Tải lên tài liệu thất bại.");
        return; // Dừng lại nếu upload lỗi
      } finally {
        setIsUploadingDocument(false);
      }
    }

    // 2. Chuẩn bị nội dung câu hỏi
    const displayText = textToSend;
    const actualPrompt = textToSend || (uploadedDoc ? `Tôi vừa tải lên tài liệu "${uploadedDoc.name}". Hãy đọc hiểu, tóm tắt các nội dung trọng tâm và giới thiệu tài liệu này cho tôi.` : "");

    const optimisticMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: displayText,
      time: timeStr,
      file: uploadedDoc
        ? {
            name: uploadedDoc.name,
            size: formatFileSize(uploadedDoc.size),
          }
        : undefined,
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setInputPrompt("");
    setIsGenerating(true);

    try {
      const res = await teacherAiService.sendMessage(targetConvId, actualPrompt);

      if (res.data?.remainingDailyMessages !== undefined && res.data?.remainingDailyMessages !== null) {
        setRemainingDailyMessages(res.data.remainingDailyMessages);
      } else {
        setRemainingDailyMessages(null);
      }

      // Check if response contains course, quiz or flashcards
      const { cleanDisplayHtml: cleanQuizHtml, quizSet } = extractQuizFromAiResponse(res.data.aiMessage.content);
      const { cleanDisplayHtml: cleanFlashcardHtml, flashcardSet } = extractFlashcardsFromAiResponse(res.data.aiMessage.content);
      const { cleanDisplayHtml: cleanCourseHtml, courseSet } = extractCourseFromAiResponse(res.data.aiMessage.content);

      let resultInfo: any = undefined;
      let hasResultCard = false;
      let cleanDisplayHtml = res.data.aiMessage.content;
      const isAppendIntent = /(thêm|nối tiếp|bổ sung|cho đủ|tiếp tục|cộng thêm|tạo tiếp|them|noi tiep|bo sung|cho du|tao them)/i.test(
        `${textToSend} ${res.data.aiMessage.content}`
      );

      if (courseSet && courseSet.sections.length > 0) {
        setCoursePlan(courseSet);
        setActiveTab("course");
        hasResultCard = true;
        const totalLecs = courseSet.sections.reduce((acc, s) => acc + s.lectures.length, 0);
        resultInfo = {
          type: "course",
          title: courseSet.title,
          subtitle: `${courseSet.sections.length} chương • ${totalLecs} bài giảng • ${courseSet.level}`,
        };
        cleanDisplayHtml = cleanCourseHtml;
        toast.success(`🎉 Đã thiết kế xong khung khóa học từ tài liệu! Kết quả hiển thị ở cột bên phải.`);
      } else if (quizSet && quizSet.questions.length > 0) {
        let finalQuestions = quizSet.questions;
        if (isAppendIntent && quizzes.length > 0) {
          const seenQ = new Set(quizzes.map((q) => (q.question || "").trim().toLowerCase()));
          const newOnly = quizSet.questions
            .filter((q) => !seenQ.has((q.question || "").trim().toLowerCase()))
            .map((q, idx) => ({ ...q, id: Date.now() + idx }));
          finalQuestions = [...quizzes, ...newOnly];
        }
        setQuizzes(finalQuestions);
        if (!isAppendIntent || !quizTitle) setQuizTitle(quizSet.title);
        if (!isAppendIntent || !quizDescription) setQuizDescription(quizSet.description);
        setQuizDuration(quizSet.duration);
        setQuizType(quizSet.quiz_type || "multiple_choice");
        setActiveTab("quiz");
        hasResultCard = true;
        const isProject = quizSet.quiz_type === "project";
        const isEssay = quizSet.quiz_type === "essay";
        resultInfo = {
          type: "quiz",
          title: isAppendIntent && quizTitle ? quizTitle : quizSet.title,
          subtitle: isProject
            ? `${finalQuestions.length} bài project • Tổng 10.0 điểm • ${quizSet.duration} phút`
            : isEssay
            ? `${finalQuestions.length} câu tự luận • Tổng 10.0 điểm • ${quizSet.duration} phút`
            : `${finalQuestions.length} câu hỏi • ${quizSet.duration} phút`,
        };
        cleanDisplayHtml = cleanQuizHtml;
        toast.success(
          isProject
            ? `🎉 Đã tạo đề bài Project thực hành kèm tiêu chí đánh giá! Kết quả hiển thị ở cột bên phải.`
            : isEssay
            ? `🎉 Đã tạo ${finalQuestions.length} câu tự luận kèm Rubrics chấm điểm! Kết quả hiển thị ở cột bên phải.`
            : `🎉 Đã cập nhật ${finalQuestions.length} câu hỏi đề thi! Kết quả hiển thị ở cột bên phải.`
        );
      } else if (flashcardSet && flashcardSet.cards.length > 0) {
        let finalCards = flashcardSet.cards;
        if (isAppendIntent && flashcards.length > 0) {
          const seenFronts = new Set(flashcards.map((c) => (c.front || "").trim().toLowerCase()));
          const newOnly = flashcardSet.cards
            .filter((c) => !seenFronts.has((c.front || "").trim().toLowerCase()))
            .map((c, idx) => ({ ...c, id: Date.now() + idx }));
          finalCards = [...flashcards, ...newOnly];
        }
        setFlashcards(finalCards);
        if (!isAppendIntent || !flashcardTitle) setFlashcardTitle(flashcardSet.title);
        if (!isAppendIntent || !flashcardDescription) setFlashcardDescription(flashcardSet.description);
        setActiveTab("flashcard");
        hasResultCard = true;
        resultInfo = {
          type: "flashcard",
          title: isAppendIntent && flashcardTitle ? flashcardTitle : flashcardSet.title,
          subtitle: `${finalCards.length} thẻ ghi • Mức độ: Đa dạng`,
        };
        cleanDisplayHtml = cleanFlashcardHtml;
        toast.success(`🎉 Đã cập nhật đủ ${finalCards.length} thẻ ghi! Kết quả hiển thị ở cột bên phải.`);
      }

      const aiReplyMsg: ChatMessage = {
        id: res.data.aiMessage._id || `ai-${Date.now()}`,
        sender: "ai",
        text: cleanDisplayHtml,
        time: new Date(res.data.aiMessage.createdAt || Date.now()).toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        hasResultCard,
        resultInfo,
      };

      setMessages((prev) => [...prev, aiReplyMsg]);
    } catch (err: any) {
      toast.error(err.message || "Không thể nhận phản hồi từ AI");
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: "ai",
        text: `⚠️ **Lỗi:** ${err.message || "Không thể kết nối đến Trợ lý AI. Vui lòng thử lại sau."}`,
        time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsGenerating(false);
    }
  };

  // Copy card content
  const handleCopyCard = (card: FlashcardItem) => {
    navigator.clipboard.writeText(`Mặt trước: ${card.front}\nMặt sau: ${card.back}`);
    setCopiedId(card.id);
    toast.success("Đã sao chép nội dung thẻ!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Flashcards list
  const filteredCards = flashcards;

  // Save to system flashcard bank
  const handleSaveToFlashcardBank = async () => {
    if (!flashcards || flashcards.length === 0) {
      toast.error("Chưa có thẻ ghi nào để lưu.");
      return;
    }
    setIsSaving(true);
    try {
      const cardsPayload: Flashcard[] = flashcards.map((f, idx) => ({
        id: `c-${idx + 1}`,
        front: f.front,
        back: f.back,
      }));

      await flashcardService.createSet({
        title: flashcardTitle || "Flashcard - Tạo bởi AI Assistant",
        description: flashcardDescription || "Bộ thẻ ghi được tạo tự động bởi AI Assistant từ tài liệu học tập",
        visibility: "public",
        source: "ai",
        subject: "Công nghệ thông tin",
        cards: cardsPayload,
      });

      toast.success(`🎉 Đã lưu ${flashcards.length} thẻ ghi vào Ngân hàng Thẻ ghi thành công!`);
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi lưu vào ngân hàng thẻ ghi");
    } finally {
      setIsSaving(false);
    }
  };

  // ══════════════════════════════════════════════════
  // RUBRIC HANDLERS CHO CÂU HỎI TỰ LUẬN
  // TỰ ĐỘNG TÍNH ĐIỂM CÁC MỨC ĐỘ KHI THAY ĐỔI TRỌNG SỐ
  // ══════════════════════════════════════════════════
  const handleUpdateRubricCriterionScore = (questionId: number, criterionIdx: number, rawWeight: number) => {
    const validWeight = Math.max(0, Number(rawWeight) || 0);
    const defaultFactors = [1.0, 0.75, 0.5, 0];

    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== questionId || !q.rubric) return q;

        const nextRubric = q.rubric.map((crit, cIdx) => {
          if (cIdx !== criterionIdx) return crit;
          const updatedLevels = crit.levels.map((lvl, lIdx) => ({
            ...lvl,
            score: Number((validWeight * defaultFactors[lIdx]).toFixed(2)),
          }));
          return {
            ...crit,
            max_score: validWeight,
            levels: updatedLevels,
          };
        });

        const newQuestionMaxScore = Number(
          nextRubric.reduce((acc, c) => acc + (c.max_score || 0), 0).toFixed(2)
        );

        return {
          ...q,
          rubric: nextRubric,
          max_score: newQuestionMaxScore,
        };
      })
    );
  };

  const handleUpdateRubricCriterionTitle = (questionId: number, criterionIdx: number, newTitle: string) => {
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== questionId || !q.rubric) return q;
        const nextRubric = q.rubric.map((crit, cIdx) =>
          cIdx === criterionIdx ? { ...crit, title: newTitle } : crit
        );
        return { ...q, rubric: nextRubric };
      })
    );
  };

  const handleUpdateRubricLevelDesc = (
    questionId: number,
    criterionIdx: number,
    levelIdx: number,
    newDesc: string
  ) => {
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== questionId || !q.rubric) return q;
        const nextRubric = q.rubric.map((crit, cIdx) => {
          if (cIdx !== criterionIdx) return crit;
          const nextLevels = crit.levels.map((lvl, lIdx) =>
            lIdx === levelIdx ? { ...lvl, description: newDesc } : lvl
          );
          return { ...crit, levels: nextLevels };
        });
        return { ...q, rubric: nextRubric };
      })
    );
  };

  const handleAddRubricCriterion = (questionId: number) => {
    const defaultWeight = 1.0;
    const defaultFactors = [1.0, 0.75, 0.5, 0];
    const defaultLabels = ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"];

    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        const currentRubrics = q.rubric || [];
        const newCriterion: RubricCriterion = {
          title: `Tiêu chí ${currentRubrics.length + 1}`,
          max_score: defaultWeight,
          levels: defaultLabels.map((lbl, lIdx) => ({
            label: lbl,
            score: Number((defaultWeight * defaultFactors[lIdx]).toFixed(2)),
            description: `Mô tả mức ${lbl.toLowerCase()}`,
          })),
        };
        const nextRubric = [...currentRubrics, newCriterion];
        const newQuestionMaxScore = Number(
          nextRubric.reduce((acc, c) => acc + (c.max_score || 0), 0).toFixed(2)
        );
        return {
          ...q,
          rubric: nextRubric,
          max_score: newQuestionMaxScore,
        };
      })
    );
  };

  const handleDeleteRubricCriterion = (questionId: number, criterionIdx: number) => {
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== questionId || !q.rubric) return q;
        const nextRubric = q.rubric.filter((_, cIdx) => cIdx !== criterionIdx);
        const newQuestionMaxScore = Number(
          nextRubric.reduce((acc, c) => acc + (c.max_score || 0), 0).toFixed(2)
        );
        return {
          ...q,
          rubric: nextRubric,
          max_score: newQuestionMaxScore,
        };
      })
    );
  };

  // Save to system quiz bank
  const handleSaveToQuizBank = async () => {
    if (!quizzes || quizzes.length === 0) {
      toast.error("Chưa có câu hỏi đề thi nào để lưu.");
      return;
    }
    setIsSaving(true);
    try {
      const isProject = quizType === "project" || quizzes.some((q) => q.question_type === "project");
      const isEssay = !isProject && (quizType === "essay" || quizzes.some((q) => q.question_type === "essay"));
      const finalQuizType = isProject ? "project" : isEssay ? "essay" : "multiple_choice";

      const payload: Partial<QuizData> = {
        title:
          quizTitle ||
          (isProject
            ? `Đề bài Project thực hành - AI Assistant`
            : isEssay
            ? `Đề thi tự luận (${quizzes.length} câu) - AI Assistant`
            : `Đề thi trắc nghiệm (${quizzes.length} câu) - AI Assistant`),
        description:
          quizDescription ||
          (isProject
            ? "Đề bài đồ án thực hành kèm tiêu chí đánh giá nghiệm thu sản phẩm."
            : isEssay
            ? "Đề thi tự luận kèm Rubrics chấm điểm do Trợ lý AI biên soạn từ tài liệu học tập."
            : "Đề thi trắc nghiệm được tạo tự động bởi StudyHub AI Assistant từ tài liệu học tập."),
        quiz_type: finalQuizType,
        question_count: isProject ? 1 : quizzes.length,
        language: isProject ? (quizzes[0]?.language || "PHP") : undefined,
        max_score: isProject ? 10 : undefined,
        duration: Number(quizDuration) || (isProject ? 60 : 15),
        shuffle_questions: !isEssay && !isProject,
        status: "open",
        questions: (isProject ? quizzes.slice(0, 1) : quizzes).map((q) => ({
          question_type: q.question_type || finalQuizType,
          content: q.question,
          options: q.options || [],
          correct_answer:
            q.correctAnswer ||
            (q.correctIndex !== undefined && q.options[q.correctIndex]
              ? q.options[q.correctIndex]
              : ""),
          fill_blank_answer: q.question_type === "fill_blank" ? q.correctAnswer : undefined,
          explanation: q.explanation || "",
          difficulty:
            q.difficulty === "Dễ" ? "easy" : q.difficulty === "Khó" ? "hard" : "medium",
          max_score: isProject ? 10 : (q.max_score !== undefined ? q.max_score : 1),
          grading_guide: q.grading_guide || "",
          project_description: q.project_description || "",
          requirements: q.requirements || [],
          language: q.language || (isProject ? "PHP" : undefined),
          solution_code: q.solution_code || "",
          test_cases: q.test_cases || [],
          auto_run_tests: true,
          ai_grading: true,
          ai_feedback: true,
          submission_methods: ["code_editor", "github"],
          rubric: (q.rubric || []).map((r) => ({
            title: r.title,
            description: r.description || "",
            max_score: r.max_score,
            levels: r.levels.map((lvl) => ({
              label: lvl.label,
              score: lvl.score,
              description: lvl.description,
            })),
          })),
        })),
      };

      await quizService.createQuiz(payload);
      toast.success(`🎉 Đã lưu thành công đề thi "${payload.title}" vào hệ thống!`);
    } catch (err: any) {
      toast.error(err.message || "Không thể lưu đề thi vào hệ thống.");
    } finally {
      setIsSaving(false);
    }
  };

  // Export AI Generated Learning Materials to PDF
  const handleExportToPdf = () => {
    try {
      if (activeTab === "flashcard") {
        if (!flashcards || flashcards.length === 0) {
          toast.info("Chưa có thẻ flashcard nào để xuất PDF.");
          return;
        }
        toast.info("Đang chuẩn bị file PDF... Vui lòng chọn 'Lưu dưới dạng PDF' trong hộp thoại in.");
        exportMaterialToPdf("flashcard", {
          title: flashcardTitle || "Bộ thẻ ghi nhớ Flashcard",
          description: flashcardDescription,
          instructorName: user?.name || "Giảng viên StudyHub",
          cards: flashcards.map((c) => ({
            id: c.id,
            front: c.front,
            back: c.back,
            hint: (c as any).hint,
            difficulty: c.difficulty,
          })),
        });
      } else if (activeTab === "quiz") {
        if (!quizzes || quizzes.length === 0) {
          toast.info("Chưa có câu hỏi đề thi nào để xuất PDF.");
          return;
        }
        toast.info("Đang chuẩn bị file PDF... Vui lòng chọn 'Lưu dưới dạng PDF' trong hộp thoại in.");
        exportMaterialToPdf("quiz", {
          title: quizTitle || "Bài kiểm tra đánh giá kiến thức",
          description: quizDescription,
          duration: quizDuration,
          instructorName: user?.name || "Giảng viên StudyHub",
          quizType: quizType,
          questions: quizzes.map((q) => ({
            id: q.id,
            question_type: q.question_type,
            question: q.question,
            options: q.options,
            correctAnswer: q.correctAnswer,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            difficulty: q.difficulty,
            max_score: q.max_score,
            project_description: q.project_description,
            requirements: q.requirements,
            language: q.language,
            test_cases: q.test_cases,
          })),
        });
      } else if (activeTab === "course") {
        if (!coursePlan) {
          toast.info("Chưa có khung chương trình khóa học để xuất PDF.");
          return;
        }
        toast.info("Đang chuẩn bị file PDF... Vui lòng chọn 'Lưu dưới dạng PDF' trong hộp thoại in.");
        exportMaterialToPdf("course", {
          title: coursePlan.title || "Khung chương trình đào tạo",
          description: coursePlan.description,
          level: coursePlan.level,
          language: coursePlan.language,
          primaryTopic: coursePlan.primaryTopic,
          instructorName: user?.name || "Giảng viên StudyHub",
          whatYouWillLearn: coursePlan.whatYouWillLearn,
          requirements: coursePlan.requirements,
          targetAudience: coursePlan.targetAudience,
          welcomeMessage: coursePlan.welcomeMessage,
          congratulationsMessage: coursePlan.congratulationsMessage,
          sections: coursePlan.sections,
        });
      }
    } catch (err: any) {
      console.error("Lỗi xuất PDF:", err);
      toast.error(err?.message || "Không thể xuất file PDF lúc này.");
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Header (Đồng bộ chuẩn với Đề thi, Ngân hàng, Khóa học) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              AI Assistant
            </h1>
          
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Thiết kế bài kiểm tra trắc nghiệm, tạo thẻ ghi flashcard và phác thảo khung khóa học tự động từ tài liệu của bạn.
          </p>
        </div>
      </div>

      {/* ── Main Unified Content Card (Khung chia đôi Chat & Kết quả học liệu) ── */}
      <div className="bg-white border border-slate-200/90 rounded-[7px] shadow-xs overflow-hidden h-[740px] flex flex-col lg:flex-row">
        {/* ══════════════════════════════════════════════════
            CỘT TRÁI: KHUNG CHAT VỚI AI (55% - 56%)
        ══════════════════════════════════════════════════ */}
        <div className="w-full lg:w-[55%] xl:w-[54%] border-r border-slate-200 bg-white flex flex-col h-full overflow-hidden">
          {/* Top Title inside Chat Pane */}
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-[#0056D2] shrink-0" />
              <span className="text-xs font-bold text-slate-800 truncate">
                {conversationTitle}
              </span>
              {documents.length > 0 && (
                <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-[5px] border border-blue-200 shrink-0">
                  {documents.length} tài liệu
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {remainingDailyMessages !== null && (
                <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                  Còn {remainingDailyMessages}/50 tin
                </span>
              )}
              <button
                type="button"
                onClick={handleOpenHistory}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 px-2.5 py-1 rounded-[6px] border border-slate-200 transition-colors cursor-pointer"
                title="Xem lịch sử hội thoại 7 ngày gần nhất"
              >
                <History className="h-3 w-3" />
                <span>Lịch sử</span>
              </button>
              <button
                type="button"
                onClick={handleCreateNewConversation}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0056D2] hover:text-[#0043A4] bg-blue-50 hover:bg-blue-100/70 px-2.5 py-1 rounded-[6px] border border-blue-200 transition-colors cursor-pointer"
                title="Tạo phiên hội thoại mới"
              >
                <Plus className="h-3 w-3" />
                <span>Hội thoại mới</span>
              </button>
            </div>
          </div>

          {/* Chat Messages Stream */}
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-5 space-y-5">
            {isLoadingConversation ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2 py-10">
                <Loader2 className="h-6 w-6 animate-spin text-[#0056D2]" />
                <span className="text-xs font-medium">Đang tải lịch sử hội thoại...</span>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  {/* Message Bubble Row */}
                  <div className={`flex items-start gap-3 ${msg.sender === "user" ? "flex-row-reverse" : "flex-row"}`}>
                    {/* Avatar */}
                    <div className="shrink-0 mt-0.5">
                      {msg.sender === "user" ? (
                        <div className="h-8 w-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-700 font-bold text-xs overflow-hidden">
                          {user?.avatar ? (
                            <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                          ) : (
                            <User className="h-4.5 w-4.5 text-slate-600" />
                          )}
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-[#0056D2] text-white flex items-center justify-center shadow-xs">
                          <Sparkles className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    {/* Bubble Content */}
                    <div className={`max-w-[85%] space-y-1.5 ${msg.sender === "user" ? "flex flex-col items-end" : "flex flex-col items-start"}`}>
                      {/* File Attachment Pill (nếu có trong tin nhắn) */}
                      {msg.file && (
                        <div className="inline-flex items-center gap-2.5 bg-slate-100/90 border border-slate-200/90 rounded-[7px] py-1.5 px-3 text-xs shadow-2xs">
                          <div className={`h-6 w-6 rounded text-white flex items-center justify-center font-black text-[9px] ${
                            msg.file.name.endsWith('.pdf') ? 'bg-rose-500' : msg.file.name.endsWith('.xlsx') || msg.file.name.endsWith('.xls') ? 'bg-emerald-600' : 'bg-blue-600'
                          }`}>
                            {msg.file.name.endsWith('.pdf') ? 'PDF' : msg.file.name.endsWith('.xlsx') || msg.file.name.endsWith('.xls') ? 'XLS' : 'DOC'}
                          </div>
                          <div className="text-left">
                            <span className="font-bold text-slate-800 text-xs block leading-tight">
                              {msg.file.name}
                            </span>
                            {msg.file.size && (
                              <span className="text-[10px] text-slate-400 font-medium">
                                {msg.file.size}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Text Bubble (chỉ hiển thị khi có nội dung text hoặc card kết quả) */}
                      {(msg.text || (msg.hasResultCard && msg.resultInfo)) && (
                        <div
                          className={`p-3.5 rounded-[7px] text-xs leading-relaxed text-left ${
                            msg.sender === "user"
                              ? "bg-slate-100 text-slate-800 border border-slate-200/80 rounded-tr-none shadow-2xs"
                              : "bg-white text-slate-800 border border-slate-200 rounded-tl-none shadow-xs"
                          }`}
                        >
                          {msg.text && <AIMarkdownMessage content={msg.text} size="sm" />}

                          {/* Result Card (Preview trong tin nhắn nếu có) */}
                          {msg.hasResultCard && msg.resultInfo && (
                            <div className={msg.text ? "mt-3 pt-3 border-t border-slate-100" : ""}>
                              <div className="bg-blue-50/70 border border-blue-200/80 rounded-[7px] p-3 flex items-center justify-between gap-3 shadow-2xs">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="h-9 w-9 rounded-[7px] bg-[#0056D2] text-white flex items-center justify-center shrink-0 shadow-xs">
                                    {msg.resultInfo.type === "course" ? (
                                      <BookOpen className="h-5 w-5" />
                                    ) : (
                                      <FileCheck className="h-5 w-5" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="font-extrabold text-slate-900 text-xs truncate">
                                      {msg.resultInfo.title}
                                    </h4>
                                    <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                      {msg.resultInfo.subtitle}
                                    </p>
                                  </div>
                                </div>

                                <button
                                  onClick={() => {
                                    setActiveTab(msg.resultInfo?.type || "flashcard");
                                    toast.info("Đã mở kết quả tạo học liệu ở cột bên phải");
                                  }}
                                  className="px-3 py-1.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-[11px] font-bold shrink-0 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                                >
                                  Xem chi tiết
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className={`text-[10px] text-slate-400 font-medium px-1 ${msg.sender === "user" ? "text-right" : "text-left"}`}>
                        {msg.time}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}

            {/* AI Typing Loading Indicator */}
            {isGenerating && (
              <div className="flex items-start gap-3 animate-in fade-in-0 duration-200">
                <div className="h-8 w-8 rounded-full bg-[#0056D2] text-white flex items-center justify-center shadow-xs shrink-0">
                  <Sparkles className="h-4 w-4 animate-spin" />
                </div>
                <div className="p-3.5 rounded-[7px] rounded-tl-none bg-white border border-slate-200 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                  <span className="font-medium text-slate-700">AI đang đọc tài liệu và suy nghĩ câu trả lời...</span>
                  <div className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2] animate-bounce" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2] animate-bounce [animation-delay:0.2s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0056D2] animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* Bottom Chat Input Bar */}
          <div className="p-4 border-t border-slate-200 bg-white space-y-3 shrink-0">
            {/* Tệp đang đính kèm chờ gửi (Nằm ở dưới cho đến khi người dùng bấm Gửi) */}
            {stagedFile && (
              <div className="flex items-center justify-between bg-blue-50/90 border border-blue-200 rounded-[7px] py-1.5 px-3 text-xs shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`h-6 w-6 rounded text-white flex items-center justify-center font-black text-[9px] shrink-0 ${
                      stagedFile.name.endsWith(".pdf")
                        ? "bg-rose-500"
                        : stagedFile.name.endsWith(".xlsx") || stagedFile.name.endsWith(".xls")
                        ? "bg-emerald-600"
                        : "bg-blue-600"
                    }`}
                  >
                    {stagedFile.name.endsWith(".pdf")
                      ? "PDF"
                      : stagedFile.name.endsWith(".xlsx") || stagedFile.name.endsWith(".xls")
                      ? "XLS"
                      : "DOC"}
                  </div>
                  <div className="min-w-0">
                    <span className="font-bold text-slate-800 text-xs truncate block max-w-[240px] sm:max-w-[380px]">
                      {stagedFile.name}
                    </span>
                    <span className="text-[10px] text-blue-700 font-semibold">
                      {formatFileSize(stagedFile.size)} • Đã đính kèm (Bấm Gửi để tải lên)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveStagedFile}
                  disabled={isGenerating || isUploadingDocument}
                  className="ml-3 p-1 text-slate-400 hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Gỡ bỏ tài liệu này"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Danh sách các tài liệu đã nạp trong hội thoại này */}
            {documents.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                {documents.map((doc) => (
                  <div
                    key={doc._id}
                    className="flex items-center gap-1.5 bg-blue-50/80 border border-blue-200/90 rounded-[7px] py-1 px-2.5 text-xs text-slate-700 shadow-2xs hover:bg-blue-100/70 transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#0056D2] shrink-0" />
                    <span className="font-bold text-[11px] text-slate-800 truncate max-w-[180px]">
                      {doc.name}
                    </span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      ({formatFileSize(doc.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteDocument(doc._id, doc.name)}
                      disabled={isDeletingDocId === doc._id || isGenerating || isUploadingDocument}
                      className="ml-1 p-0.5 text-slate-400 hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                      title={`Xóa tài liệu "${doc.name}"`}
                    >
                      {isDeletingDocId === doc._id ? (
                        <Loader2 className="h-3 w-3 animate-spin text-rose-500" />
                      ) : (
                        <X className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Input Form Box */}
            <div className="relative flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-[7px] p-1.5 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100 transition-all shadow-2xs">
              {/* Nút Upload File đính kèm */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                disabled={isUploadingDocument || isGenerating}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingDocument || isGenerating}
                className="h-9 w-9 rounded-[7px] text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 disabled:opacity-50 flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                title="Đính kèm tài liệu PDF/Word/Excel (tối đa 10MB)"
              >
                {isUploadingDocument ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin text-[#0056D2]" />
                ) : (
                  <Paperclip className="h-4.5 w-4.5" />
                )}
              </button>

              {/* Text Input */}
              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" &&
                  !isGenerating &&
                  !isUploadingDocument &&
                  (inputPrompt.trim() || stagedFile) &&
                  handleSendMessage()
                }
                placeholder={
                  stagedFile
                    ? "Nhập câu hỏi hoặc yêu cầu cho tài liệu này (hoặc nhấn Gửi để tải lên)..."
                    : documents.length === 0
                    ? "Đính kèm tài liệu (PDF, Word, Excel) hoặc đặt câu hỏi..."
                    : "Đặt câu hỏi hoặc yêu cầu AI phân tích tài liệu..."
                }
                disabled={isGenerating || isUploadingDocument}
                className="flex-1 bg-transparent border-none text-xs text-slate-900 placeholder-slate-400 focus:outline-none px-2 font-medium"
              />

              {/* Nút Gửi */}
              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={(!inputPrompt.trim() && !stagedFile) || isGenerating || isUploadingDocument}
                className="h-9 w-9 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] disabled:bg-slate-300 text-white flex items-center justify-center transition-colors shrink-0 shadow-xs cursor-pointer disabled:cursor-not-allowed"
                title="Gửi yêu cầu"
              >
                {isGenerating || isUploadingDocument ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════
            CỘT PHẢI: KẾT QUẢ TẠO HỌC LIỆU (PREVIEW PANE)
        ══════════════════════════════════════════════════ */}
        <div className="w-full lg:w-[45%] xl:w-[46%] flex flex-col h-full bg-slate-50/60 overflow-hidden">
          {/* Header Pane */}
          <div className="p-5 pb-3 bg-white border-b border-slate-200/90 space-y-3 shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">
                  Kết quả tạo học liệu
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Bạn có thể chỉnh sửa nội dung trước khi lưu vào hệ thống.
                </p>
              </div>

              {((activeTab === "flashcard" && flashcards.length > 0) ||
                (activeTab === "quiz" && quizzes.length > 0) ||
                (activeTab === "course" && Boolean(coursePlan))) && (
                <button
                  type="button"
                  onClick={handleExportToPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 rounded-[7px] transition-colors cursor-pointer shadow-2xs shrink-0"
                  title="Xuất nội dung hiện tại ra file PDF"
                >
                  <FileDown className="h-3.5 w-3.5 text-rose-600" />
                  <span>Xuất PDF</span>
                </button>
              )}
            </div>

            {/* Tabs List */}
            <div className="flex items-center gap-6 border-b border-slate-200 text-xs font-bold pt-1">
              <button
                onClick={() => setActiveTab("flashcard")}
                className={`pb-2.5 relative transition-colors cursor-pointer ${
                  activeTab === "flashcard"
                    ? "text-[#0056D2] font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Layers3 className="h-4 w-4" />
                  Flashcard ({flashcards.length})
                </span>
                {activeTab === "flashcard" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0056D2] rounded-full" />
                )}
              </button>

              <button
                onClick={() => setActiveTab("quiz")}
                className={`pb-2.5 relative transition-colors cursor-pointer ${
                  activeTab === "quiz"
                    ? "text-[#0056D2] font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="h-4 w-4" />
                  Đề thi ({quizzes.length})
                </span>
                {activeTab === "quiz" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0056D2] rounded-full" />
                )}
              </button>

              <button
                onClick={() => setActiveTab("course")}
                className={`pb-2.5 relative transition-colors cursor-pointer ${
                  activeTab === "course"
                    ? "text-[#0056D2] font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" />
                  Khóa học
                </span>
                {activeTab === "course" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0056D2] rounded-full" />
                )}
              </button>
            </div>
          </div>

          {/* Cards Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* ── TAB 1: FLASHCARDS ── */}
            {activeTab === "flashcard" && (
              <div className="space-y-4">
                {flashcards.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center p-8 py-16 bg-white border border-dashed border-slate-200 rounded-[7px] space-y-3">
                    <div className="h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center text-[#0056D2]">
                      <Layers3 className="h-6 w-6" />
                    </div>
                    <div className="space-y-1 max-w-sm">
                      <h4 className="text-xs font-bold text-slate-800">Chưa có thẻ ghi nhớ nào</h4>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Hãy tải lên tài liệu học tập và yêu cầu Trợ lý AI tạo flashcard. Kết quả sau khi tạo sẽ hiển thị tại đây để bạn kiểm tra và lưu vào hệ thống.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSendMessage("Dựa trên tài liệu này, hãy tạo cho tôi 5 thẻ flashcard thuật ngữ quan trọng.")}
                      disabled={documents.length === 0 || isGenerating}
                      className="mt-2 px-3 py-1.5 rounded-[7px] bg-blue-50 hover:bg-blue-100 text-[#0056D2] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Tạo flashcard từ tài liệu
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Khung Thông tin Học phần (Tiêu đề, Mô tả, Số thẻ) */}
                    <div className="bg-white border border-blue-200/80 rounded-[7px] p-4 shadow-2xs space-y-3 bg-gradient-to-br from-blue-50/40 via-white to-slate-50/50">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-[#0056D2] block mb-1">
                          Tiêu đề học phần *
                        </label>
                        {isEditing ? (
                          <input
                            type="text"
                            value={flashcardTitle}
                            onChange={(e) => setFlashcardTitle(e.target.value)}
                            placeholder="Nhập tiêu đề học phần..."
                            className="w-full text-xs font-bold text-slate-900 border border-blue-200 rounded-[6px] p-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <h3 className="text-xs font-black text-slate-900 leading-snug">
                            {flashcardTitle || "Flashcard - Tổng hợp từ tài liệu"}
                          </h3>
                        )}
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                          Mô tả học phần
                        </label>
                        {isEditing ? (
                          <textarea
                            rows={2}
                            value={flashcardDescription}
                            onChange={(e) => setFlashcardDescription(e.target.value)}
                            placeholder="Thêm mô tả chi tiết về học phần..."
                            className="w-full text-xs text-slate-700 border border-blue-200 rounded-[6px] p-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <p className="text-xs text-slate-600 font-normal leading-relaxed">
                            {flashcardDescription || "Chưa có mô tả cho học phần này."}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="font-semibold text-slate-700">
                          Danh sách thẻ: <strong className="text-[#0056D2] font-black">{flashcards.length} thẻ</strong>
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          Mặt trước (Thuật ngữ) • Mặt sau (Định nghĩa)
                        </span>
                      </div>
                    </div>

                    {filteredCards.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        Không có thẻ nào phù hợp với bộ lọc.
                      </div>
                    ) : (
                      filteredCards.map((card, idx) => (
                        <div
                          key={card.id}
                          className="bg-white border border-slate-200/90 rounded-[7px] p-4 shadow-2xs hover:shadow-xs hover:border-blue-200 transition-all space-y-3"
                        >
                          {/* Card Header: Index, Difficulty Badge, Copy & More */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-500">
                                {idx + 1}/{flashcards.length}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-[5px] border ${
                                  card.difficulty === "Dễ"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : card.difficulty === "Khó"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-amber-50 text-amber-700 border-amber-200"
                                }`}
                              >
                                {card.difficulty}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleCopyCard(card)}
                                className="h-7 w-7 rounded-[7px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                                title="Sao chép"
                              >
                                {copiedId === card.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() => toast.info(`Thẻ #${card.id}`)}
                                className="h-7 w-7 rounded-[7px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                                title="Tùy chọn khác"
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Front (Mặt trước - Thuật ngữ) */}
                          <div className="space-y-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#0056D2] block">
                              Mặt trước (Thuật ngữ)
                            </span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={card.front}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFlashcards((prev) =>
                                    prev.map((c) => (c.id === card.id ? { ...c, front: val } : c))
                                  );
                                }}
                                className="w-full text-xs font-bold text-slate-900 border border-blue-200 rounded-[5px] p-1.5 focus:outline-none"
                              />
                            ) : (
                              <p className="text-xs font-extrabold text-slate-900 leading-snug">
                                {card.front}
                              </p>
                            )}
                          </div>

                          {/* Back (Mặt sau - Định nghĩa) */}
                          <div className="space-y-1 pt-1 border-t border-slate-100">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                              Mặt sau (Định nghĩa)
                            </span>
                            {isEditing ? (
                              <textarea
                                rows={2}
                                value={card.back}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFlashcards((prev) =>
                                    prev.map((c) => (c.id === card.id ? { ...c, back: val } : c))
                                  );
                                }}
                                className="w-full text-xs text-slate-700 border border-blue-200 rounded-[5px] p-1.5 focus:outline-none"
                              />
                            ) : (
                              <p className="text-xs text-slate-600 leading-relaxed font-normal">
                                {card.back}
                              </p>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── TAB 2: ĐỀ THI ── */}
            {activeTab === "quiz" && (() => {
              const isProjectExam = quizType === "project" || quizzes.some((q) => q.question_type === "project");
              const isEssayExam = !isProjectExam && (quizType === "essay" || quizzes.some((q) => q.question_type === "essay"));
              const totalExamScore = (isEssayExam || isProjectExam)
                ? Number(quizzes.reduce((acc, q) => acc + (q.max_score || 0), 0).toFixed(1))
                : quizzes.length;

              return (
                <div className="space-y-4">
                  {quizzes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center p-8 py-16 bg-white border border-dashed border-slate-200 rounded-[7px] space-y-3">
                      <div className="h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center text-[#0056D2]">
                        <FileText className="h-6 w-6" />
                      </div>
                      <div className="space-y-1 max-w-sm">
                        <h4 className="text-xs font-bold text-slate-800">Chưa có đề thi nào</h4>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Đề thi trắc nghiệm, tự luận (kèm Rubric chuẩn) hoặc đề tài Project thực hành sẽ hiển thị tại đây khi bạn yêu cầu AI biên soạn đề thi từ tài liệu.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Header Card Overview */}
                      <div className="bg-white border border-slate-200/90 rounded-[7px] p-4 shadow-2xs space-y-3">
                        <div>
                          {isEditing ? (
                            <input
                              type="text"
                              value={quizTitle}
                              onChange={(e) => setQuizTitle(e.target.value)}
                              placeholder="Tiêu đề bài kiểm tra..."
                              className="w-full text-sm font-extrabold text-slate-900 border border-blue-200 rounded-[5px] p-2 focus:outline-none"
                            />
                          ) : (
                            <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                              {quizTitle || (isProjectExam ? "Đề bài Project / Bài tập lớn thực hành" : isEssayExam ? "Đề thi tự luận từ tài liệu" : "Đề thi trắc nghiệm từ tài liệu")}
                            </h3>
                          )}
                          {isEditing ? (
                            <textarea
                              rows={2}
                              value={quizDescription}
                              onChange={(e) => setQuizDescription(e.target.value)}
                              placeholder="Mô tả đề thi..."
                              className="w-full text-xs text-slate-600 border border-blue-200 rounded-[5px] p-2 mt-2 focus:outline-none"
                            />
                          ) : (
                            <p className="text-xs text-slate-500 font-normal leading-relaxed mt-1">
                              {quizDescription || (isProjectExam ? "Đề bài Project thực hành kèm yêu cầu kỹ thuật & Rubric nghiệm thu 10 điểm." : isEssayExam ? "Đề thi tự luận kèm bảng Rubric đánh giá chi tiết." : "Đề thi được tạo tự động bởi StudyHub AI Assistant.")}
                            </p>
                          )}
                        </div>

                        {/* Meta info cơ bản & gọn gàng */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {quizzes.length} {isProjectExam ? "bài project" : "câu hỏi"}
                          </span>
                          <span className="text-slate-300">•</span>
                          <div className="flex items-center gap-1 font-semibold text-slate-700">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  max={180}
                                  value={quizDuration}
                                  onChange={(e) => setQuizDuration(Number(e.target.value))}
                                  className="w-12 px-1 py-0.5 text-xs font-bold border rounded bg-white text-center"
                                />
                                <span>phút</span>
                              </div>
                            ) : (
                              <span>{quizDuration} phút</span>
                            )}
                          </div>
                          <span className="text-slate-300">•</span>
                          <span className="font-semibold text-slate-700">
                            {isProjectExam
                              ? "Project thực hành"
                              : isEssayExam
                              ? "Tự luận (Có Rubric)"
                              : quizzes.some((q) => q.question_type === "fill_blank")
                              ? "Trắc nghiệm & Điền từ"
                              : "Trắc nghiệm ABCD"}
                          </span>
                          {(isEssayExam || isProjectExam) && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="font-bold text-slate-700">
                                Thang điểm:{" "}
                                <strong
                                  className={
                                    Math.abs(totalExamScore - 10) < 0.05
                                      ? "text-emerald-600 font-extrabold"
                                      : "text-amber-600 font-extrabold"
                                  }
                                >
                                  {totalExamScore.toFixed(1)} / 10 điểm
                                </strong>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Question Cards List */}
                      {quizzes.map((q, idx) => (
                        <div
                          key={q.id}
                          className="bg-white border border-slate-200/90 rounded-[7px] p-4 shadow-2xs space-y-3 hover:border-blue-200 transition-all"
                        >
                          {/* Header: Question Number & Badges */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-[#0056D2]">
                                {q.question_type === "project" ? `Đề bài ${idx + 1}` : `Câu ${idx + 1}`}
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-[5px] border ${
                                  q.question_type === "project"
                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                    : q.question_type === "essay"
                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                    : q.question_type === "fill_blank"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-blue-50 text-[#0056D2] border-blue-200"
                                }`}
                              >
                                {q.question_type === "project"
                                  ? "Project"
                                  : q.question_type === "essay"
                                  ? "Tự luận"
                                  : q.question_type === "fill_blank"
                                  ? "Điền từ [...]"
                                  : "Trắc nghiệm ABCD"}
                              </span>

                              {(q.question_type === "essay" || q.question_type === "project") && (
                                <span className="text-[10px] font-black text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-[5px] border border-blue-200">
                                  {q.max_score ?? (q.question_type === "project" ? 10 : 4)} điểm
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {isEditing ? (
                                <select
                                  value={q.difficulty || "Trung bình"}
                                  onChange={(e) => {
                                    const val = e.target.value as "Dễ" | "Trung bình" | "Khó";
                                    setQuizzes((prev) =>
                                      prev.map((item) => (item.id === q.id ? { ...item, difficulty: val } : item))
                                    );
                                  }}
                                  className="text-[10px] font-extrabold border border-slate-300 rounded p-1 bg-white"
                                >
                                  <option value="Dễ">Dễ</option>
                                  <option value="Trung bình">Trung bình</option>
                                  <option value="Khó">Khó</option>
                                </select>
                              ) : (
                                <span
                                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-[5px] border ${
                                    q.difficulty === "Dễ"
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : q.difficulty === "Khó"
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}
                                >
                                  {q.difficulty || "Trung bình"}
                                </span>
                              )}

                              {isEditing && (
                                <button
                                  type="button"
                                  onClick={() => setQuizzes((prev) => prev.filter((item) => item.id !== q.id))}
                                  className="h-6 w-6 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                                  title="Xóa mục này"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Question Content */}
                          {isEditing ? (
                            <textarea
                              rows={2}
                              value={q.question}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuizzes((prev) =>
                                  prev.map((item) => (item.id === q.id ? { ...item, question: val } : item))
                                );
                              }}
                              className="w-full text-xs font-bold text-slate-900 border border-blue-200 rounded-[5px] p-2 focus:outline-none"
                              placeholder={q.question_type === "project" ? "Tên đề bài Project..." : "Nhập nội dung câu hỏi..."}
                            />
                          ) : q.question_type === "fill_blank" ? (
                            <p className="text-xs font-bold text-slate-900 leading-relaxed">
                              {q.question.split("[...]").map((part, pIdx, arr) => (
                                <React.Fragment key={pIdx}>
                                  {part}
                                  {pIdx < arr.length - 1 && (
                                    <span className="inline-flex items-center px-2 py-0.5 mx-1 bg-amber-50 text-amber-900 border border-amber-300 rounded-[5px] font-black text-[11px] shadow-2xs">
                                      [ ... ]
                                    </span>
                                  )}
                                </React.Fragment>
                              ))}
                            </p>
                          ) : (
                            <p className="text-xs font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                              {q.question}
                            </p>
                          )}

                          {/* ══ DÀNH CHO PROJECT LẬP TRÌNH: NGÔN NGỮ, MÃ NGUỒN, CHECKLIST & BẢNG TEST CASE MẪU ══ */}
                          {q.question_type === "project" && (
                            <div className="space-y-4 pt-1">
                              {/* Thông tin chung: Ngôn ngữ lập trình, Độ khó, Điểm tối đa */}
                              <div className="bg-slate-50 border border-slate-200/90 rounded-[7px] p-3 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                                    Ngôn ngữ lập trình:
                                  </span>
                                  {isEditing ? (
                                    <select
                                      value={q.language || "PHP"}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setQuizzes((prev) =>
                                          prev.map((item) => (item.id === q.id ? { ...item, language: val } : item))
                                        );
                                      }}
                                      className="text-xs font-bold text-slate-900 border border-blue-300 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    >
                                      <option value="PHP">PHP</option>
                                      <option value="JavaScript (Node.js)">JavaScript (Node.js)</option>
                                      <option value="Python">Python</option>
                                      <option value="Java">Java</option>
                                      <option value="C++">C++</option>
                                      <option value="C#">C#</option>
                                    </select>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded-[5px] bg-blue-100/90 text-[#0056D2] font-black text-xs border border-blue-200 flex items-center gap-1.5 shadow-2xs">
                                      <Code className="h-3.5 w-3.5" />
                                      {q.language || "PHP"}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-4 text-xs font-semibold">
                                  <div>
                                    <span className="text-slate-500 font-medium">Độ khó: </span>
                                    <strong className="text-slate-800 font-extrabold">{q.difficulty || "Dễ"}</strong>
                                  </div>
                                  <div className="h-4 w-px bg-slate-200" />
                                  <div>
                                    <span className="text-slate-500 font-medium">Điểm tối đa: </span>
                                    <strong className="text-emerald-600 font-black">10 điểm</strong>
                                  </div>
                                </div>
                              </div>

                              {/* Mã nguồn bài giải mẫu (Solution Code) */}
                              {q.solution_code && (
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                                      <Code className="h-3.5 w-3.5 text-[#0056D2]" />
                                      Mã nguồn bài giải mẫu (Solution Code)
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono font-bold">
                                      {q.language || "code"}
                                    </span>
                                  </div>
                                  {isEditing ? (
                                    <textarea
                                      rows={6}
                                      value={q.solution_code}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setQuizzes((prev) =>
                                          prev.map((item) => (item.id === q.id ? { ...item, solution_code: val } : item))
                                        );
                                      }}
                                      className="w-full text-xs font-mono bg-slate-900 text-emerald-400 p-3 rounded-[7px] border border-slate-700 focus:outline-none shadow-2xs"
                                      placeholder="Nhập code giải mẫu..."
                                    />
                                  ) : (
                                    <pre className="p-3 bg-slate-900 text-emerald-400 rounded-[7px] text-[11px] font-mono overflow-x-auto leading-relaxed border border-slate-800 max-h-56 scrollbar-thin shadow-2xs">
                                      <code>{q.solution_code}</code>
                                    </pre>
                                  )}
                                </div>
                              )}

                              {/* Yêu cầu chức năng (Checklist) */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0056D2]" />
                                    Yêu cầu chức năng (Checklist)
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-bold">
                                    {(q.requirements || []).length} yêu cầu
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {(q.requirements || []).map((req, rIdx) => (
                                    <div
                                      key={rIdx}
                                      className="flex items-start gap-2 p-2.5 bg-slate-50/90 border border-slate-200/90 rounded-[6px] text-xs text-slate-700 shadow-2xs"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
                                      {isEditing ? (
                                        <input
                                          type="text"
                                          value={req}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setQuizzes((prev) =>
                                              prev.map((item) => {
                                                if (item.id !== q.id) return item;
                                                const nextReqs = [...(item.requirements || [])];
                                                nextReqs[rIdx] = val;
                                                return { ...item, requirements: nextReqs };
                                              })
                                            );
                                          }}
                                          className="w-full text-xs font-medium border border-slate-200 rounded px-1.5 py-0.5 bg-white focus:outline-none"
                                        />
                                      ) : (
                                        <span className="font-medium text-[11px] leading-tight text-slate-800">
                                          {req}
                                        </span>
                                      )}
                                      {isEditing && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setQuizzes((prev) =>
                                              prev.map((item) => {
                                                if (item.id !== q.id) return item;
                                                return {
                                                  ...item,
                                                  requirements: (item.requirements || []).filter((_, i) => i !== rIdx),
                                                };
                                              })
                                            );
                                          }}
                                          className="text-slate-400 hover:text-rose-600 p-0.5 ml-auto shrink-0 transition-colors"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>

                                {isEditing && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuizzes((prev) =>
                                        prev.map((item) => {
                                          if (item.id !== q.id) return item;
                                          return {
                                            ...item,
                                            requirements: [...(item.requirements || []), "Yêu cầu chức năng mới..."],
                                          };
                                        })
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0056D2] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-[5px] transition-colors"
                                  >
                                    <Plus className="h-3 w-3" />
                                    <span>Thêm yêu cầu chức năng</span>
                                  </button>
                                )}
                              </div>

                              {/* BẢNG TEST CASE MẪU (INPUT / EXPECTED OUTPUT) */}
                              <div className="border border-slate-200 rounded-[7px] overflow-hidden bg-white space-y-2 p-3 shadow-2xs">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
                                  <span className="text-xs font-extrabold text-slate-800">
                                    Bảng Test Case mẫu (Input / Expected Output)
                                  </span>
                                  <div className="text-[11px] font-extrabold text-slate-600">
                                    Tổng điểm test case:{" "}
                                    <strong
                                      className={
                                        Math.abs(
                                          (q.test_cases || []).reduce(
                                            (acc, tc) => acc + (Number(tc.score) || 0),
                                            0
                                          ) - 10
                                        ) < 0.05
                                          ? "text-emerald-600 font-black text-xs"
                                          : "text-amber-600 font-black text-xs"
                                      }
                                    >
                                      {(q.test_cases || [])
                                        .reduce((acc, tc) => acc + (Number(tc.score) || 0), 0)
                                        .toFixed(1)}{" "}
                                      / 10 điểm
                                    </strong>
                                  </div>
                                </div>

                                {/* Table */}
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left border-collapse text-[11px]">
                                    <thead>
                                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
                                        <th className="p-2 w-[8%] text-center">#</th>
                                        <th className="p-2 w-[42%]">INPUT (ĐẦU VÀO)</th>
                                        <th className="p-2 w-[36%]">EXPECTED (OUTPUT MONG ĐỢI)</th>
                                        <th className="p-2 w-[14%] text-center">ĐIỂM</th>
                                        {isEditing && <th className="p-2 w-[6%] text-center">XÓA</th>}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {(q.test_cases || []).map((tc, tcIdx) => (
                                        <tr key={tc.id || tcIdx} className="hover:bg-slate-50/50 transition-colors">
                                          <td className="p-2 text-center font-bold text-slate-500">
                                            {tcIdx + 1}
                                          </td>
                                          <td className="p-2 align-top">
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={tc.input}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  setQuizzes((prev) =>
                                                    prev.map((item) => {
                                                      if (item.id !== q.id) return item;
                                                      const nextTC = [...(item.test_cases || [])];
                                                      nextTC[tcIdx] = { ...nextTC[tcIdx], input: val };
                                                      return { ...item, test_cases: nextTC };
                                                    })
                                                  );
                                                }}
                                                className="w-full font-mono text-[11px] text-slate-800 border border-slate-200 rounded p-1.5 focus:outline-none"
                                              />
                                            ) : (
                                              <code className="text-[11px] font-mono text-slate-800 bg-slate-100/90 px-2 py-1 rounded block whitespace-pre-wrap">
                                                {tc.input}
                                              </code>
                                            )}
                                          </td>
                                          <td className="p-2 align-top">
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={tc.expected}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  setQuizzes((prev) =>
                                                    prev.map((item) => {
                                                      if (item.id !== q.id) return item;
                                                      const nextTC = [...(item.test_cases || [])];
                                                      nextTC[tcIdx] = { ...nextTC[tcIdx], expected: val };
                                                      return { ...item, test_cases: nextTC };
                                                    })
                                                  );
                                                }}
                                                className="w-full font-mono text-[11px] text-blue-700 border border-slate-200 rounded p-1.5 focus:outline-none"
                                              />
                                            ) : (
                                              <code className="text-[11px] font-mono text-blue-700 bg-blue-50/70 px-2 py-1 rounded block whitespace-pre-wrap font-bold">
                                                {tc.expected}
                                              </code>
                                            )}
                                          </td>
                                          <td className="p-2 align-top text-center">
                                            {isEditing ? (
                                              <input
                                                type="number"
                                                step="0.5"
                                                min="0.5"
                                                max="10"
                                                value={tc.score}
                                                onChange={(e) => {
                                                  const val = parseFloat(e.target.value) || 0;
                                                  setQuizzes((prev) =>
                                                    prev.map((item) => {
                                                      if (item.id !== q.id) return item;
                                                      const nextTC = [...(item.test_cases || [])];
                                                      nextTC[tcIdx] = { ...nextTC[tcIdx], score: val };
                                                      return { ...item, test_cases: nextTC };
                                                    })
                                                  );
                                                }}
                                                className="w-14 text-center font-bold text-xs border border-slate-300 rounded p-1"
                                              />
                                            ) : (
                                              <span className="font-black text-xs text-[#0056D2]">
                                                {tc.score} đ
                                              </span>
                                            )}
                                          </td>
                                          {isEditing && (
                                            <td className="p-2 align-top text-center">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setQuizzes((prev) =>
                                                    prev.map((item) => {
                                                      if (item.id !== q.id) return item;
                                                      return {
                                                        ...item,
                                                        test_cases: (item.test_cases || []).filter((_, i) => i !== tcIdx),
                                                      };
                                                    })
                                                  );
                                                }}
                                                className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </button>
                                            </td>
                                          )}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>

                                {isEditing && (
                                  <div className="pt-2 border-t border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setQuizzes((prev) =>
                                          prev.map((item) => {
                                            if (item.id !== q.id) return item;
                                            const existingTC = item.test_cases || [];
                                            return {
                                              ...item,
                                              test_cases: [
                                                ...existingTC,
                                                {
                                                  id: String(existingTC.length + 1),
                                                  input: "",
                                                  expected: "",
                                                  score: 2,
                                                },
                                              ],
                                            };
                                          })
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0056D2] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-[5px] transition-colors"
                                    >
                                      <Plus className="h-3 w-3" />
                                      <span>Thêm test case</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* ══ DÀNH CHO CÂU HỎI TỰ LUẬN: ĐÁP ÁN THAM KHẢO & BẢNG RUBRIC ══ */}
                          {q.question_type === "essay" && (
                            <div className="space-y-3 pt-1">
                              {/* Hướng dẫn chấm / Đáp án tham khảo */}
                              <div className="bg-slate-50/80 border border-slate-200/90 rounded-[7px] p-3 space-y-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                                  Đáp án tham khảo / Hướng dẫn chấm
                                </span>
                                {isEditing ? (
                                  <textarea
                                    rows={3}
                                    value={q.grading_guide || ""}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setQuizzes((prev) =>
                                        prev.map((item) =>
                                          item.id === q.id ? { ...item, grading_guide: val } : item
                                        )
                                      );
                                    }}
                                    placeholder="Nhập các ý chấm điểm hoặc đáp án tham khảo..."
                                    className="w-full text-xs text-slate-700 border border-slate-200 rounded-[5px] p-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  />
                                ) : (
                                  <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-normal">
                                    {q.grading_guide || "Chưa có hướng dẫn chấm chi tiết."}
                                  </div>
                                )}
                              </div>

                              {/* BẢNG RUBRIC CHẤM ĐIỂM CHI TIẾT */}
                              <div className="border border-slate-200 rounded-[7px] overflow-hidden bg-white space-y-2 p-3">
                                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-extrabold text-slate-800">
                                      {`Rubric chấm điểm cho Câu ${idx + 1}`}
                                    </span>
                                    <span className="text-[10px] font-black text-[#0056D2] bg-blue-50 px-2 py-0.5 rounded-[5px] border border-blue-200">
                                      Tổng {q.max_score ?? 4} điểm
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
                                    * Chỉ cần nhập Trọng số, điểm 4 mức độ tự tính ra
                                  </span>
                                </div>

                                {/* Table */}
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left border-collapse text-[11px]">
                                    <thead>
                                      <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-extrabold">
                                        <th className="p-2 w-[22%]">Tiêu chí đánh giá</th>
                                        <th className="p-2 w-[16%] text-center bg-blue-50/60 text-[#0056D2] border-x border-blue-100">
                                          Trọng số (điểm)
                                        </th>
                                        <th className="p-2 text-center text-emerald-800 bg-emerald-50/40 w-[15%]">
                                          Xuất sắc (100%)
                                        </th>
                                        <th className="p-2 text-center text-blue-800 bg-blue-50/40 w-[15%]">
                                          Tốt (75%)
                                        </th>
                                        <th className="p-2 text-center text-amber-800 bg-amber-50/40 w-[15%]">
                                          Đạt (50%)
                                        </th>
                                        <th className="p-2 text-center text-slate-600 bg-slate-100/50 w-[14%]">
                                          Chưa đạt (0%)
                                        </th>
                                        {isEditing && <th className="p-2 w-[4%] text-center">Xóa</th>}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {(q.rubric || []).map((crit, cIdx) => (
                                        <tr key={cIdx} className="hover:bg-slate-50/40 transition-colors">
                                          {/* Cột 1: Tiêu chí */}
                                          <td className="p-2 align-top">
                                            {isEditing ? (
                                              <input
                                                type="text"
                                                value={crit.title}
                                                onChange={(e) =>
                                                  handleUpdateRubricCriterionTitle(q.id, cIdx, e.target.value)
                                                }
                                                className="w-full font-bold text-slate-800 border border-slate-200 rounded p-1 text-[11px] focus:outline-none"
                                              />
                                            ) : (
                                              <span className="font-bold text-slate-800 block leading-tight">
                                                {crit.title}
                                              </span>
                                            )}
                                          </td>

                                          {/* Cột 2: Trọng số (Người dùng nhập số, các cột kia TỰ ĐỘNG TÍNH) */}
                                          <td className="p-2 align-top text-center bg-blue-50/20 border-x border-blue-100">
                                            <div className="flex flex-col items-center gap-1">
                                              <input
                                                type="number"
                                                step="0.25"
                                                min="0.1"
                                                max="10"
                                                value={crit.max_score}
                                                onChange={(e) =>
                                                  handleUpdateRubricCriterionScore(
                                                    q.id,
                                                    cIdx,
                                                    parseFloat(e.target.value) || 0
                                                  )
                                                }
                                                className="w-16 px-1.5 py-1 text-center font-black text-xs text-[#0056D2] bg-white border border-blue-300 rounded-[5px] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                                              />
                                              <span className="text-[9px] text-slate-400 font-medium">điểm</span>
                                            </div>
                                          </td>

                                          {/* Cột 3: Xuất sắc (100%) */}
                                          <td className="p-2 align-top space-y-1">
                                            <span className="inline-block font-black text-[10px] text-emerald-800 bg-emerald-100/80 px-1.5 py-0.2 rounded border border-emerald-200">
                                              {crit.levels?.[0]?.score ?? Number((crit.max_score * 1.0).toFixed(2))} đ
                                            </span>
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={crit.levels?.[0]?.description || ""}
                                                onChange={(e) =>
                                                  handleUpdateRubricLevelDesc(q.id, cIdx, 0, e.target.value)
                                                }
                                                className="w-full text-[10px] text-slate-600 border border-slate-200 rounded p-1"
                                              />
                                            ) : (
                                              <p className="text-[10px] text-slate-600 leading-tight">
                                                {crit.levels?.[0]?.description || "Xuất sắc"}
                                              </p>
                                            )}
                                          </td>

                                          {/* Cột 4: Tốt (75%) */}
                                          <td className="p-2 align-top space-y-1">
                                            <span className="inline-block font-black text-[10px] text-blue-800 bg-blue-100/80 px-1.5 py-0.2 rounded border border-blue-200">
                                              {crit.levels?.[1]?.score ?? Number((crit.max_score * 0.75).toFixed(2))} đ
                                            </span>
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={crit.levels?.[1]?.description || ""}
                                                onChange={(e) =>
                                                  handleUpdateRubricLevelDesc(q.id, cIdx, 1, e.target.value)
                                                }
                                                className="w-full text-[10px] text-slate-600 border border-slate-200 rounded p-1"
                                              />
                                            ) : (
                                              <p className="text-[10px] text-slate-600 leading-tight">
                                                {crit.levels?.[1]?.description || "Tốt"}
                                              </p>
                                            )}
                                          </td>

                                          {/* Cột 5: Đạt (50%) */}
                                          <td className="p-2 align-top space-y-1">
                                            <span className="inline-block font-black text-[10px] text-amber-800 bg-amber-100/80 px-1.5 py-0.2 rounded border border-amber-200">
                                              {crit.levels?.[2]?.score ?? Number((crit.max_score * 0.5).toFixed(2))} đ
                                            </span>
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={crit.levels?.[2]?.description || ""}
                                                onChange={(e) =>
                                                  handleUpdateRubricLevelDesc(q.id, cIdx, 2, e.target.value)
                                                }
                                                className="w-full text-[10px] text-slate-600 border border-slate-200 rounded p-1"
                                              />
                                            ) : (
                                              <p className="text-[10px] text-slate-600 leading-tight">
                                                {crit.levels?.[2]?.description || "Đạt"}
                                              </p>
                                            )}
                                          </td>

                                          {/* Cột 6: Chưa đạt (0%) */}
                                          <td className="p-2 align-top space-y-1">
                                            <span className="inline-block font-black text-[10px] text-slate-600 bg-slate-200/80 px-1.5 py-0.2 rounded border border-slate-300">
                                              0 đ
                                            </span>
                                            {isEditing ? (
                                              <textarea
                                                rows={2}
                                                value={crit.levels?.[3]?.description || ""}
                                                onChange={(e) =>
                                                  handleUpdateRubricLevelDesc(q.id, cIdx, 3, e.target.value)
                                                }
                                                className="w-full text-[10px] text-slate-600 border border-slate-200 rounded p-1"
                                              />
                                            ) : (
                                              <p className="text-[10px] text-slate-600 leading-tight">
                                                {crit.levels?.[3]?.description || "Chưa đạt"}
                                              </p>
                                            )}
                                          </td>

                                          {/* Cột 7: Xóa (khi edit) */}
                                          {isEditing && (
                                            <td className="p-2 align-top text-center">
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteRubricCriterion(q.id, cIdx)}
                                                className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                                                title="Xóa tiêu chí này"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </button>
                                            </td>
                                          )}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Bottom actions of rubric */}
                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleAddRubricCriterion(q.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0056D2] hover:text-[#0043A4] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-[5px] transition-colors cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3" />
                                    <span>Thêm tiêu chí rubric</span>
                                  </button>
                                  <div className="font-extrabold text-slate-700 text-[11px]">
                                    Tổng điểm câu {idx + 1}:{" "}
                                    <strong className="text-[#0056D2] font-black text-xs">
                                      {q.max_score ?? 4} điểm
                                    </strong>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Multiple Choice Options (ABCD) */}
                          {q.question_type === "multiple_choice" && (
                            <div className="space-y-1.5 pt-1">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-slate-400 block">
                                      Các lựa chọn (chọn nút tròn để đánh dấu đáp án đúng):
                                    </span>
                                    {q.options.length === 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const defaultOpts = ["Phương án A", "Phương án B", "Phương án C", "Phương án D"];
                                          setQuizzes((prev) =>
                                            prev.map((item) =>
                                              item.id === q.id
                                                ? { ...item, options: defaultOpts, correctIndex: 0, correctAnswer: defaultOpts[0] }
                                                : item
                                            )
                                          );
                                        }}
                                        className="text-[11px] font-bold text-[#0056D2] hover:underline cursor-pointer"
                                      >
                                        + Thêm 4 phương án A, B, C, D
                                      </button>
                                    )}
                                  </div>
                                  {q.options.length === 0 ? (
                                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-[7px] text-center space-y-2">
                                      <p className="text-xs text-slate-500 font-medium">Chưa có phương án lựa chọn A, B, C, D nào.</p>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const defaultOpts = ["Phương án A", "Phương án B", "Phương án C", "Phương án D"];
                                          setQuizzes((prev) =>
                                            prev.map((item) =>
                                              item.id === q.id
                                                ? { ...item, options: defaultOpts, correctIndex: 0, correctAnswer: defaultOpts[0] }
                                                : item
                                            )
                                          );
                                        }}
                                        className="px-3 py-1 bg-blue-50 text-[#0056D2] font-bold text-xs rounded-[5px] border border-blue-200 hover:bg-blue-100 cursor-pointer"
                                      >
                                        + Tạo 4 phương án A, B, C, D
                                      </button>
                                    </div>
                                  ) : (
                                    q.options.map((opt, oIdx) => {
                                      const isCorrect =
                                        q.correctIndex !== undefined
                                          ? oIdx === q.correctIndex
                                          : opt.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                                      return (
                                        <div key={oIdx} className="flex items-center gap-2">
                                          <input
                                            type="radio"
                                            name={`correct-${q.id}`}
                                            checked={isCorrect}
                                            onChange={() => {
                                              setQuizzes((prev) =>
                                                prev.map((item) =>
                                                  item.id === q.id
                                                    ? { ...item, correctIndex: oIdx, correctAnswer: opt }
                                                    : item
                                                )
                                              );
                                            }}
                                            className="text-[#0056D2] cursor-pointer"
                                          />
                                          <span className="text-xs font-black text-slate-500 w-4">
                                            {String.fromCharCode(65 + oIdx)}.
                                          </span>
                                          <input
                                            type="text"
                                            value={opt}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setQuizzes((prev) =>
                                                prev.map((item) => {
                                                  if (item.id !== q.id) return item;
                                                  const nextOpts = [...item.options];
                                                  nextOpts[oIdx] = val;
                                                  return {
                                                    ...item,
                                                    options: nextOpts,
                                                    correctAnswer: isCorrect ? val : item.correctAnswer,
                                                  };
                                                })
                                              );
                                            }}
                                            className="flex-1 text-xs border border-blue-200 rounded-[5px] p-1.5 focus:outline-none"
                                          />
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              ) : q.options.length === 0 ? (
                                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-[7px] space-y-1">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                                    Đáp án chính xác:
                                  </span>
                                  <p className="text-xs font-bold text-emerald-800">
                                    {q.correctAnswer || "Chưa có đáp án"}
                                  </p>
                                  <p className="text-[10px] text-amber-700 italic">
                                    * Chưa có danh sách phương án A, B, C, D. Bấm "Chỉnh sửa" phía dưới để bổ sung phương án.
                                  </p>
                                </div>
                              ) : (
                                q.options.map((opt, oIdx) => {
                                  const isCorrect =
                                    q.correctIndex !== undefined
                                      ? oIdx === q.correctIndex
                                      : opt.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                                  return (
                                    <div
                                      key={oIdx}
                                      className={`text-xs p-2.5 rounded-[7px] border flex items-center justify-between transition-all ${
                                        isCorrect
                                          ? "bg-emerald-50/90 border-emerald-300 text-emerald-950 font-bold shadow-2xs"
                                          : "bg-slate-50 border-slate-200 text-slate-700 font-medium"
                                      }`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                                            isCorrect
                                              ? "bg-emerald-600 text-white"
                                              : "bg-slate-200 text-slate-600"
                                          }`}
                                        >
                                          {String.fromCharCode(65 + oIdx)}
                                        </span>
                                        <span>{opt}</span>
                                      </div>
                                      {isCorrect && (
                                        <span className="text-[10px] font-extrabold text-emerald-700 px-2 py-0.5 rounded-full bg-emerald-100/90 border border-emerald-200 flex items-center gap-1 shrink-0">
                                          <Check className="h-3 w-3" />
                                          <span>Đáp án đúng</span>
                                        </span>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}

                          {/* Fill In Blank Answer */}
                          {q.question_type === "fill_blank" && (
                            <div className="p-3 bg-purple-50/70 border border-purple-200/90 rounded-[7px] space-y-1.5">
                              <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 block">
                                Đáp án điền vào chỗ trống:
                              </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={q.correctAnswer}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuizzes((prev) =>
                                      prev.map((item) =>
                                        item.id === q.id ? { ...item, correctAnswer: val } : item
                                      )
                                    );
                                  }}
                                  placeholder="Nhập từ hoặc cụm từ cần điền (ví dụ: mài sắt)..."
                                  className="w-full text-xs font-bold text-slate-900 border border-purple-300 rounded-[5px] p-2 bg-white focus:outline-none"
                                />
                              ) : (
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0" />
                                  <span className="text-xs font-black text-purple-900">
                                    {q.correctAnswer || "Chưa có đáp án"}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Explanation */}
                          {isEditing ? (
                            <div className="space-y-1 pt-1">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                Giải thích:
                              </span>
                              <textarea
                                rows={2}
                                value={q.explanation}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuizzes((prev) =>
                                    prev.map((item) =>
                                      item.id === q.id ? { ...item, explanation: val } : item
                                    )
                                  );
                                }}
                                placeholder="Giải thích vì sao đáp án này đúng..."
                                className="w-full text-xs text-slate-700 border border-blue-200 rounded-[5px] p-1.5 focus:outline-none"
                              />
                            </div>
                          ) : (
                            q.explanation && (
                              <div className="bg-blue-50/70 p-3 rounded-[7px] border border-blue-100/90 text-xs text-slate-700 leading-relaxed space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#0056D2] flex items-center gap-1">
                                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                                  <span>Giải thích đáp án</span>
                                </span>
                                <p className="text-slate-600 font-normal leading-relaxed">{q.explanation}</p>
                              </div>
                            )
                          )}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              );
            })()}


            {/* ── TAB 3: KHÓA HỌC OUTLINE ── */}
            {activeTab === "course" && (
              <div className="space-y-4">
                {!coursePlan ? (
                  <div className="flex flex-col items-center justify-center text-center p-8 py-16 bg-white border border-dashed border-slate-200 rounded-[7px] space-y-4">
                    <div className="h-14 w-14 rounded-full bg-blue-50 flex items-center justify-center text-[#0056D2] shadow-xs">
                      <BookOpen className="h-7 w-7" />
                    </div>
                    <div className="space-y-1.5 max-w-sm">
                      <h4 className="text-sm font-extrabold text-slate-800">Chưa có khung khóa học nào</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Tải lên tài liệu học tập (PDF, Word, Excel) và yêu cầu AI thiết kế khóa học hoàn chỉnh gồm các chương, bài giảng video/bài viết, mục tiêu và tin nhắn khóa học.
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleSendMessage(
                          "Dựa trên tài liệu này, hãy thiết kế một khóa học hoàn chỉnh gồm các chương (sections), bài giảng (lectures dạng bài viết chi tiết hoặc video youtube), mục tiêu học tập, yêu cầu và tin nhắn khóa học."
                        )
                      }
                      disabled={isGenerating}
                      className="px-4 py-2 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] disabled:opacity-50 text-white text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Thiết kế khóa học từ tài liệu ngay</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Course Overview Card */}
                    <div className="bg-white border border-slate-200/90 rounded-[7px] p-4 space-y-3 shadow-2xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-50 text-[#0056D2] border border-blue-200/60 uppercase">
                            Khóa học do AI thiết kế
                          </span>
                          {isEditing ? (
                            <input
                              type="text"
                              value={coursePlan.title}
                              onChange={(e) =>
                                setCoursePlan({ ...coursePlan, title: e.target.value })
                              }
                              className="w-full font-black text-sm text-slate-900 border border-blue-400 rounded px-2 py-1 outline-none"
                            />
                          ) : (
                            <h3 className="font-black text-sm text-slate-900 leading-snug">
                              {coursePlan.title}
                            </h3>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={coursePlan.description}
                          onChange={(e) =>
                            setCoursePlan({ ...coursePlan, description: e.target.value })
                          }
                          className="w-full text-xs text-slate-600 border border-blue-400 rounded p-2 outline-none"
                        />
                      ) : (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {coursePlan.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          🎯 Cấp độ: <strong className="text-slate-900">{coursePlan.level}</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          🌐 {coursePlan.language}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          🏷️ {coursePlan.primaryTopic}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          💰 {coursePlan.price > 0 ? `${coursePlan.price.toLocaleString("vi-VN")} đ` : "Miễn phí"}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                          <Coins className="h-3 w-3" />
                          {coursePlan.coin} Coin thưởng
                        </span>
                      </div>
                    </div>

                    {/* Step 1: Goals / Học viên mục tiêu */}
                    <div className="bg-white border border-slate-200/90 rounded-[7px] p-4 space-y-3 shadow-2xs">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                        <Target className="h-4 w-4 text-[#0056D2]" />
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                          Bước 1: Học viên mục tiêu
                        </h4>
                      </div>

                      <div className="space-y-2">
                        <h5 className="text-[11px] font-bold text-slate-700">Học viên sẽ học được gì:</h5>
                        <ul className="space-y-1.5 pl-1">
                          {coursePlan.whatYouWillLearn.map((goal, gIdx) => (
                            <li key={gIdx} className="text-xs text-slate-600 flex items-start gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{goal}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {coursePlan.requirements && coursePlan.requirements.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                          <h5 className="text-[11px] font-bold text-slate-700">Yêu cầu & Điều kiện tiên quyết:</h5>
                          <ul className="space-y-1 pl-1">
                            {coursePlan.requirements.map((req, rIdx) => (
                              <li key={rIdx} className="text-xs text-slate-600 list-disc list-inside">
                                {req}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {coursePlan.targetAudience && coursePlan.targetAudience.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                          <h5 className="text-[11px] font-bold text-slate-700">Khóa học dành cho:</h5>
                          <ul className="space-y-1 pl-1">
                            {coursePlan.targetAudience.map((aud, aIdx) => (
                              <li key={aIdx} className="text-xs text-slate-600 list-disc list-inside">
                                {aud}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Step 2: Curriculum / Khung chương trình */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <Layers3 className="h-4 w-4 text-[#0056D2]" />
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                            Bước 2: Khung chương trình ({coursePlan.sections.length} Chương)
                          </h4>
                        </div>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          {coursePlan.sections.reduce((acc, s) => acc + s.lectures.length, 0)} bài giảng
                        </span>
                      </div>

                      {coursePlan.sections.map((section, sIdx) => {
                        const isExpanded = expandedSections[section.id] !== false; // default open
                        return (
                          <div
                            key={section.id}
                            className="bg-white border border-slate-200/90 rounded-[7px] overflow-hidden shadow-2xs"
                          >
                            {/* Section Header */}
                            <button
                              onClick={() => toggleSectionExpand(section.id)}
                              className="w-full p-3.5 bg-slate-50/70 hover:bg-slate-100/70 border-b border-slate-200/70 flex items-center justify-between text-left transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="h-6 w-6 rounded bg-[#0056D2] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                                  {sIdx + 1}
                                </span>
                                <h5 className="font-extrabold text-xs text-slate-900 truncate">
                                  {section.title}
                                </h5>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-slate-500 font-medium">
                                  {section.lectures.length} bài học
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4 text-slate-400" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 text-slate-400" />
                                )}
                              </div>
                            </button>

                            {/* Section Lectures List */}
                            {isExpanded && (
                              <div className="p-3 divide-y divide-slate-100 space-y-2">
                                {section.lectures.map((lecture) => {
                                  const isPreviewExpanded = expandedLecturePreviews[lecture.id];
                                  return (
                                    <div key={lecture.id} className="pt-2 first:pt-0 space-y-2">
                                      <div className="flex items-start justify-between gap-2.5">
                                        <div className="flex items-start gap-2 min-w-0">
                                          <div className="mt-0.5 shrink-0">
                                            {lecture.type === "video" ? (
                                              <div className="h-6 w-6 rounded bg-blue-50 text-[#0056D2] flex items-center justify-center">
                                                <Video className="h-3.5 w-3.5" />
                                              </div>
                                            ) : (
                                              <div className="h-6 w-6 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                                <FileText className="h-3.5 w-3.5" />
                                              </div>
                                            )}
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="text-xs font-bold text-slate-800">
                                                {lecture.title}
                                              </span>
                                              <span
                                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                                  lecture.type === "video"
                                                    ? "bg-blue-50 text-[#0056D2]"
                                                    : "bg-emerald-50 text-emerald-700"
                                                }`}
                                              >
                                                {lecture.type === "video" ? "Video" : "Bài viết"}
                                              </span>
                                              {lecture.isPreview && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700">
                                                  Xem thử
                                                </span>
                                              )}
                                            </div>
                                            <span className="text-[10px] text-slate-400 font-medium">
                                              Thời lượng: {lecture.duration}
                                            </span>
                                          </div>
                                        </div>

                                        {/* Action: Preview Article Content or Video URL */}
                                        {lecture.type === "article" && lecture.articleContent && (
                                          <button
                                            onClick={() => toggleLecturePreview(lecture.id)}
                                            className="px-2 py-1 text-[11px] font-bold text-[#0056D2] hover:bg-blue-50 rounded transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                                          >
                                            <span>{isPreviewExpanded ? "Thu gọn" : "Xem nội dung"}</span>
                                            {isPreviewExpanded ? (
                                              <ChevronUp className="h-3 w-3" />
                                            ) : (
                                              <ChevronDown className="h-3 w-3" />
                                            )}
                                          </button>
                                        )}
                                      </div>

                                      {/* Video URL display */}
                                      {lecture.type === "video" && lecture.videoUrl && (
                                        <div className="ml-8 text-[11px] text-slate-500 bg-slate-50 p-2 rounded border border-slate-200/60 flex items-center justify-between gap-2">
                                          <span className="truncate">URL: {lecture.videoUrl}</span>
                                          <a
                                            href={lecture.videoUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[#0056D2] hover:underline shrink-0 flex items-center gap-0.5 font-bold"
                                          >
                                            <span>Mở</span>
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        </div>
                                      )}

                                      {/* Article Preview Rendered Markdown */}
                                      {lecture.type === "article" && isPreviewExpanded && lecture.articleContent && (
                                        <div className="ml-8 p-3.5 bg-slate-50 border border-slate-200 rounded-[7px] text-xs leading-relaxed max-h-72 overflow-y-auto">
                                          <AIMarkdownMessage content={lecture.articleContent} size="sm" />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Step 3: Course Messages */}
                    {(coursePlan.welcomeMessage || coursePlan.congratulationsMessage) && (
                      <div className="bg-white border border-slate-200/90 rounded-[7px] p-4 space-y-3 shadow-2xs">
                        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                          <Award className="h-4 w-4 text-[#0056D2]" />
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                            Bước 3: Tin nhắn tự động
                          </h4>
                        </div>

                        {coursePlan.welcomeMessage && (
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold text-slate-700">Tin nhắn chào mừng:</span>
                            <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200/60 italic">
                              "{coursePlan.welcomeMessage}"
                            </p>
                          </div>
                        )}

                        {coursePlan.congratulationsMessage && (
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold text-slate-700">Tin nhắn chúc mừng:</span>
                            <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200/60 italic">
                              "{coursePlan.congratulationsMessage}"
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Action Footer */}
          <div className="p-4 border-t border-slate-200/90 bg-white flex items-center justify-between gap-3 shrink-0 shadow-lg">
            <button
              onClick={() => {
                const hasContent =
                  activeTab === "quiz"
                    ? quizzes.length > 0
                    : activeTab === "course"
                    ? Boolean(coursePlan)
                    : flashcards.length > 0;
                if (!hasContent) {
                  toast.info("Chưa có học liệu để chỉnh sửa.");
                  return;
                }
                setIsEditing(!isEditing);
                if (isEditing) {
                  toast.success("Đã lưu các thay đổi chỉnh sửa!");
                }
              }}
              disabled={
                activeTab === "quiz"
                  ? quizzes.length === 0
                  : activeTab === "course"
                  ? !coursePlan
                  : flashcards.length === 0
              }
              className="px-4 py-2.5 rounded-[7px] border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-xs font-extrabold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isEditing ? <Save className="h-4 w-4 text-[#0056D2]" /> : <Edit3 className="h-4 w-4" />}
              <span>{isEditing ? "Hoàn tất chỉnh sửa" : "Chỉnh sửa"}</span>
            </button>

            {activeTab === "course" ? (
              <button
                onClick={() => {
                  if (!coursePlan) {
                    toast.info("Chưa có khung khóa học nào để đưa vào trang tạo.");
                    return;
                  }
                  navigate("/teacher/courses/new", {
                    state: {
                      aiCourseData: coursePlan,
                    },
                  });
                }}
                disabled={!coursePlan}
                className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-black shadow-xs hover:shadow-md flex items-center gap-2 transition-all cursor-pointer"
              >
                <span>Đưa vào Trang Soạn Khóa Học</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : activeTab === "quiz" ? (
              <button
                onClick={handleSaveToQuizBank}
                disabled={isSaving || quizzes.length === 0}
                className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-black shadow-xs hover:shadow-md flex items-center gap-2 transition-all cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang lưu đề thi...</span>
                  </>
                ) : (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    <span>Lưu vào danh sách Đề thi</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleSaveToFlashcardBank}
                disabled={isSaving || flashcards.length === 0}
                className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-[#0043A4] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-black shadow-xs hover:shadow-md flex items-center gap-2 transition-all cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    <span>Lưu vào ngân hàng thẻ ghi</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Slide-over Drawer: Lịch sử hội thoại 7 ngày gần nhất (đồng bộ AI Admin) ── */}
      {isHistoryOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex justify-end bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150">
            {/* Click outside backdrop to close */}
            <div className="flex-1 cursor-pointer" onClick={() => setIsHistoryOpen(false)} />

            {/* Drawer Content */}
            <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col font-sans z-10">
              {/* Header */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    Lịch sử hội thoại
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Danh sách hội thoại trong 7 ngày gần nhất (tự động xóa khi quá hạn)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* List Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {isLoadingHistory && (
                  <div className="py-12 text-center space-y-2">
                    <Loader2 className="h-5 w-5 animate-spin text-[#0056D2] mx-auto" />
                    <p className="text-xs text-slate-500">Đang tải lịch sử hội thoại...</p>
                  </div>
                )}

                {!isLoadingHistory && historyList.length === 0 && (
                  <div className="py-12 text-center text-slate-400 text-xs space-y-1">
                    <p className="font-bold text-slate-600">Chưa có hội thoại nào</p>
                    <p>Các hội thoại trong 7 ngày gần nhất sẽ hiển thị tại đây.</p>
                  </div>
                )}

                {!isLoadingHistory &&
                  historyList.map((conv) => {
                    const isActive = conv._id === conversationId;
                    const isSwitching = switchingConvId === conv._id;
                    const isDeleting = deletingConvId === conv._id;
                    const docCount = conv.documents?.length || 0;
                    const msgCount = conv.messages?.length || 0;
                    const lastMsg =
                      conv.messages && conv.messages.length > 0
                        ? conv.messages[conv.messages.length - 1]?.content?.replace(/```[\s\S]*?```/g, "").trim()
                        : "";

                    return (
                      <div
                        key={conv._id}
                        onClick={() => handleSelectConversation(conv._id)}
                        className={`p-3.5 rounded-[7px] border text-xs cursor-pointer transition-all space-y-1.5 ${
                          isActive
                            ? "border-[#0056D2] bg-blue-50/40 shadow-xs ring-1 ring-[#0056D2]"
                            : "border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {isActive ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-[#0056D2] border border-blue-300">
                                Đang mở
                              </span>
                            ) : docCount > 0 ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-300">
                                Có tài liệu ({docCount})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                                Chưa có tài liệu
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {isSwitching ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0056D2]" />
                            ) : (
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={(e) => handleDeleteConversation(e, conv._id)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Xóa hội thoại này"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-500" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="font-bold text-slate-900 line-clamp-2 leading-snug">
                          {conv.title || "Hội thoại mới"}
                        </div>

                        {lastMsg && (
                          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                            {lastMsg}
                          </p>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-100">
                          <span>
                            {conv.updatedAt
                              ? `${new Date(conv.updatedAt).toLocaleDateString("vi-VN")} ${new Date(conv.updatedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
                              : formatHistoryDate(conv.updatedAt)}
                          </span>
                          <span className="font-semibold text-slate-600">{msgCount} tin nhắn</span>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Footer */}
              <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 text-xs">
                <span className="text-[11px] text-slate-500 font-medium">
                  Lưu tối đa 7 ngày ({historyList.length} hội thoại)
                </span>
                <button
                  type="button"
                  onClick={handleCreateNewConversation}
                  className="h-7 px-3 rounded-[5px] bg-[#0056D2] hover:bg-[#0043A4] text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Hội thoại mới</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
