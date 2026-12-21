const DIFFICULTY_MAP = {
  de: 'easy',
  easy: 'easy',
  'trung binh': 'medium',
  medium: 'medium',
  kho: 'hard',
  hard: 'hard',
};

function normalizeLabel(value = '') {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function countBlanks(content) {
  return (content.match(/\[[.\s]*\]/g) || []).length;
}

export function convertExcelRowsToText(rows = []) {
  return rows
    .map((row) => {
      if (!row || row.length === 0) return '';
      const colA = String(row[0] ?? '').trim();
      const colB = String(row[1] ?? '').trim();

      if (!colB) return colA;
      if (!colA) return colB;

      // Handle Level labels in Col A: e.g. "Xuất sắc (2đ):" or "Xuất sắc (2đ)"
      if (colA.match(/^(xuất sắc|tốt|đạt|chưa đạt)/i) && !colA.startsWith('-')) {
        const cleanColA = colA.endsWith(':') ? colA : colA + ':';
        return `- ${cleanColA} ${colB}`;
      }

      if (colA.endsWith(':') || colA.endsWith(')')) {
        return `${colA} ${colB}`;
      }

      return `${colA}: ${colB}`;
    })
    .join('\n');
}

// Helper to parse Rubric section from lines
function parseRubricCriteriaFromLines(lines, startIndex) {
  const criteria = [];
  let i = startIndex;

  while (i < lines.length) {
    const line = String(lines[i] ?? '').trim();
    if (!line) {
      i++;
      continue;
    }

    // Stop if next question starts
    if (line.match(/^Câu\s+\d+/i)) {
      break;
    }

    // Criterion header: Tiêu chí 1: Title - Description (2 điểm) or Tiêu chí 1: Title (2đ)
    const criterionMatch = line.match(/^Tiêu\s+chí\s+\d+\s*:\s*(.+)$/i);
    if (criterionMatch) {
      const rest = criterionMatch[1].trim();
      const scoreMatch = rest.match(/\((\d+(?:\.\d+)?)\s*(?:diem|điểm|d|đ)?\)/i);
      const maxScore = scoreMatch ? parseFloat(scoreMatch[1]) : 1.0;

      const cleanText = rest.replace(/\([^)]+\)/g, '').trim();
      const parts = cleanText.split(/\s+-\s+/);
      const title = parts[0]?.trim() || 'Tiêu chí';
      const description = parts.slice(1).join(' - ').trim() || title;

      const levels = [];
      i++;

      // Parse level lines starting with '-'
      while (i < lines.length) {
        const lvlLine = String(lines[i] ?? '').trim();
        if (!lvlLine) {
          i++;
          continue;
        }
        if (lvlLine.match(/^Tiêu\s+chí\s+\d+/i) || lvlLine.match(/^Câu\s+\d+/i)) {
          break;
        }

        const levelMatch = lvlLine.match(/^-\s*([^(:]+)(?:\((\d+(?:\.\d+)?)\s*(?:diem|điểm|d|đ)?\))?\s*:\s*(.+)$/i);
        if (levelMatch) {
          levels.push({
            label: levelMatch[1].trim(),
            score: levelMatch[2] ? parseFloat(levelMatch[2]) : 0,
            description: levelMatch[3].trim()
          });
          i++;
        } else {
          break;
        }
      }

      criteria.push({
        title,
        description,
        max_score: maxScore,
        levels
      });
    } else {
      i++;
    }
  }

  return { criteria, nextIdx: i };
}

function parseQuestionBlock(block) {
  const rawLines = block.split(/\r?\n/).map((l) => l.trimEnd());
  let firstIdx = 0;
  while (firstIdx < rawLines.length && !rawLines[firstIdx].trim().match(/^Câu\s+\d+\s*:/i)) {
    firstIdx++;
  }
  if (firstIdx >= rawLines.length) return null;

  const firstLineMatch = rawLines[firstIdx].trim().match(/^Câu\s+\d+\s*:\s*(.*)$/i);
  if (!firstLineMatch) return null;

  const firstContent = firstLineMatch[1].trim();
  const contentParts = firstContent ? [firstContent] : [];

  const lines = rawLines.slice(firstIdx + 1);
  const options = [];
  let answerLine = '';
  let difficultyLine = '';
  const explanationParts = [];
  let inExplanation = false;
  let maxScoreOverride = null;
  const gradingGuideLines = [];
  let inGradingGuide = false;
  let rubricCriteria = [];
  let sectionStarted = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed && !sectionStarted) {
      if (contentParts.length > 0) contentParts.push('');
      continue;
    }
    if (!trimmed) continue;

    const normalized = normalizeLabel(trimmed);

    // Check for Rubric header
    if (normalized.startsWith('rubrics:') || normalized.startsWith('rubric:') || trimmed.match(/^Tiêu\s+chí\s+\d+/i)) {
      sectionStarted = true;
      const startIdx = trimmed.match(/^Tiêu\s+chí\s+\d+/i) ? i : i + 1;
      const { criteria } = parseRubricCriteriaFromLines(lines, startIdx);
      rubricCriteria = criteria;
      break; // Rubric is the last section of the question block
    }

    // Check for Max Score line: "Tổng điểm: 4.0" or "Điểm: 4"
    if (normalized.startsWith('tong diem:') || normalized.startsWith('diem:')) {
      sectionStarted = true;
      const scoreMatch = trimmed.match(/:\s*(\d+(?:\.\d+)?)/);
      if (scoreMatch) {
        maxScoreOverride = parseFloat(scoreMatch[1]);
      }
      inGradingGuide = false;
      continue;
    }

    if (inExplanation) {
      explanationParts.push(trimmed);
      continue;
    }

    const optionMatch = trimmed.match(/^([A-D])\.\s+(.+)$/i);
    if (optionMatch) {
      sectionStarted = true;
      options.push({ letter: optionMatch[1].toUpperCase(), text: optionMatch[2].trim() });
      inGradingGuide = false;
      continue;
    }

    if (normalized.startsWith('dap an:') || normalized.startsWith('huong dan cham:')) {
      sectionStarted = true;
      answerLine = trimmed.replace(/^(Đáp án|Hướng dẫn chấm)\s*:\s*/i, '').trim();
      if (answerLine) {
        gradingGuideLines.push(answerLine);
      }
      inGradingGuide = true;
      continue;
    }

    if (inGradingGuide) {
      gradingGuideLines.push(line);
      continue;
    }

    if (normalized.startsWith('do kho:')) {
      sectionStarted = true;
      difficultyLine = trimmed.replace(/^Độ khó\s*:\s*/i, '').trim();
      inGradingGuide = false;
      continue;
    }

    if (normalized.startsWith('loi giai:')) {
      sectionStarted = true;
      explanationParts.push(trimmed.replace(/^Lời giải\s*:\s*/i, '').trim());
      inExplanation = true;
      inGradingGuide = false;
      continue;
    }

    if (!sectionStarted) {
      contentParts.push(line);
    }
  }

  const content = contentParts.join('\n').trim();
  if (!content) return null;

  // A valid question block MUST have structured section labels (Đáp án, Rubrics, Điểm, Options, etc.)
  const hasSections = sectionStarted || options.length > 0 || Boolean(answerLine) || rubricCriteria.length > 0 || gradingGuideLines.length > 0 || maxScoreOverride !== null;
  if (!hasSections) {
    return null;
  }

  // If this block has Rubric criteria or grading guide or has no MC options and no Fill Blanks, classify as Essay!
  const hasOptions = options.length > 0;
  const blankCount = countBlanks(content);

  if (rubricCriteria.length > 0 || (gradingGuideLines.length > 0 && !hasOptions && blankCount === 0)) {
    const totalRubricScore = rubricCriteria.reduce((sum, c) => sum + (c.max_score || 0), 0);
    return {
      question_type: 'essay',
      content,
      options: [],
      correct_answer: '',
      difficulty: DIFFICULTY_MAP[normalizeLabel(difficultyLine)] || 'medium',
      explanation: explanationParts.join(' ').trim(),
      max_score: maxScoreOverride || totalRubricScore || 4.0,
      grading_guide: gradingGuideLines.join('\n').trim(),
      rubric: rubricCriteria,
    };
  }

  // Multiple Choice parsing
  if (hasOptions) {
    const optionLetters = options.map((option) => option.letter).join('');
    const hasSequentialOptions = optionLetters === 'ABCD';
    const correctLetter = answerLine.toUpperCase().trim();
    if (!hasSequentialOptions || !/^[A-D]$/.test(correctLetter)) return null;

    return {
      question_type: 'multiple_choice',
      content,
      options: options.map((option) => option.text),
      correct_answer: correctLetter,
      difficulty: DIFFICULTY_MAP[normalizeLabel(difficultyLine)] || 'medium',
      explanation: explanationParts.join(' ').trim(),
    };
  }

  // Fill Blank parsing
  const answerParts = answerLine.split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
  if (blankCount > 0 && answerParts.length === blankCount) {
    return {
      question_type: 'fill_blank',
      content,
      options: [],
      correct_answer: JSON.stringify(answerParts),
      difficulty: DIFFICULTY_MAP[normalizeLabel(difficultyLine)] || 'medium',
      explanation: explanationParts.join(' ').trim(),
    };
  }

  // Fallback for general Essay question
  return {
    question_type: 'essay',
    content,
    options: [],
    correct_answer: '',
    difficulty: DIFFICULTY_MAP[normalizeLabel(difficultyLine)] || 'medium',
    explanation: explanationParts.join(' ').trim(),
    max_score: maxScoreOverride || 4.0,
    grading_guide: gradingGuideLines.join('\n').trim(),
    rubric: rubricCriteria,
  };
}

export function parseQuestionsFromText(rawText) {
  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];

  // Check if text has question blocks starting with "Câu X:"
  const blocks = text
    .split(/\n(?=Câu\s+\d+\s*:)/i)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length > 0 && blocks[0].match(/^Câu\s+\d+/i)) {
    const parsed = blocks.map(parseQuestionBlock).filter(Boolean);
    return parsed;
  }

  // Standalone Rubric file import check:
  const lines = text.split('\n');
  const rubricMatch = text.match(/^Rubrics?:/i) || text.match(/^Tiêu\s+chí\s+\d+/i);
  if (rubricMatch) {
    const startIdx = text.match(/^Tiêu\s+chí\s+\d+/i) ? 0 : 1;
    const { criteria } = parseRubricCriteriaFromLines(lines, startIdx);
    if (criteria.length > 0) {
      const totalScore = criteria.reduce((sum, c) => sum + (c.max_score || 0), 0);
      return [{
        question_type: 'essay',
        content: 'Câu hỏi tự luận (Import từ file Rubric)',
        options: [],
        correct_answer: '',
        difficulty: 'medium',
        explanation: '',
        max_score: totalScore || 4.0,
        grading_guide: '',
        rubric: criteria
      }];
    }
  }

  return [];
}
