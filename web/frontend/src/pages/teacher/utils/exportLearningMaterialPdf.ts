/**
 * exportLearningMaterialPdf.ts
 * Tiện ích xuất học liệu AI (Flashcard, Đề thi, Đề cương Khóa học) ra định dạng file PDF chất lượng cao.
 * Sử dụng cơ chế Print Iframe Vector Native:
 * - Hỗ trợ 100% tiếng Việt Unicode có dấu với font chữ hiện đại, sắc nét.
 * - Hỗ trợ ngắt trang thông minh (page-break-inside: avoid), không bị đứt đoạn giữa các câu hỏi hoặc thẻ.
 * - Trình duyệt tự động đặt tên file tải về trùng khớp với tiêu đề học liệu.
 */

export interface ExportFlashcardData {
  title: string;
  description?: string;
  instructorName?: string;
  cards: Array<{
    id?: number | string;
    front: string;
    back: string;
    hint?: string;
    difficulty?: string;
  }>;
}

export interface ExportQuizData {
  title: string;
  description?: string;
  duration?: number;
  instructorName?: string;
  quizType?: "multiple_choice" | "essay" | "project";
  questions: Array<{
    id?: number | string;
    question_type?: "multiple_choice" | "fill_blank" | "essay" | "project";
    question: string;
    options?: string[];
    correctAnswer?: string;
    correctIndex?: number;
    explanation?: string;
    difficulty?: string;
    max_score?: number;
    project_description?: string;
    requirements?: string[];
    language?: string;
    test_cases?: Array<{
      input: string;
      expected: string;
      score?: number;
    }>;
  }>;
}

export interface ExportCourseData {
  title: string;
  description?: string;
  level?: string;
  language?: string;
  primaryTopic?: string;
  instructorName?: string;
  whatYouWillLearn?: string[];
  requirements?: string[];
  targetAudience?: string[];
  welcomeMessage?: string;
  congratulationsMessage?: string;
  sections?: Array<{
    title: string;
    order?: number;
    lectures?: Array<{
      title: string;
      type?: "video" | "article";
      duration?: string;
      articleContent?: string;
    }>;
  }>;
}

function escapeHtml(str: string | undefined | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getBaseStyles(): string {
  return `
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

    @page {
      size: A4;
      margin: 14mm 14mm 16mm 14mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background-color: #ffffff;
      line-height: 1.5;
      font-size: 13px;
      margin: 0;
      padding: 0;
    }

    /* Print header & footer */
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0056D2;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }

    .brand-title {
      font-size: 18px;
      font-weight: 800;
      color: #0056D2;
      letter-spacing: -0.5px;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .brand-sub {
      font-size: 11px;
      color: #64748b;
      margin: 2px 0 0 0;
      font-weight: 500;
    }

    .doc-meta {
      text-align: right;
      font-size: 11px;
      color: #475569;
      line-height: 1.4;
    }

    .doc-title-block {
      text-align: center;
      margin-bottom: 22px;
      padding: 12px 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }

    .doc-title {
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px 0;
      text-transform: uppercase;
      letter-spacing: 0.2px;
    }

    .doc-desc {
      font-size: 12px;
      color: #475569;
      margin: 0;
      font-style: italic;
    }

    .doc-badges {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }

    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 9999px;
      background: #e2e8f0;
      color: #334155;
    }

    .badge-primary {
      background: #eff6ff;
      color: #0056D2;
      border: 1px solid #bfdbfe;
    }

    .badge-easy {
      background: #ecfdf5;
      color: #059669;
      border: 1px solid #a7f3d0;
    }

    .badge-medium {
      background: #fffbeb;
      color: #d97706;
      border: 1px solid #fde68a;
    }

    .badge-hard {
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    /* Page Break Rules */
    .page-break {
      page-break-before: always;
      break-before: page;
    }

    .avoid-break {
      page-break-inside: avoid;
      break-inside: avoid;
    }

    /* Footer */
    .doc-footer {
      margin-top: 30px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #94a3b8;
    }

    /* Print styles */
    @media print {
      body {
        width: 100%;
        background: transparent;
      }
    }
  `;
}

/**
 * Tạo HTML tài liệu Flashcards
 */
function generateFlashcardsHtml(data: ExportFlashcardData): string {
  const currentDate = new Date().toLocaleDateString("vi-VN");
  const cardsHtml = data.cards
    .map((card, idx) => {
      const diffBadge =
        card.difficulty === "Khó"
          ? `<span class="badge badge-hard">Khó</span>`
          : card.difficulty === "Dễ"
          ? `<span class="badge badge-easy">Dễ</span>`
          : `<span class="badge badge-medium">Trung bình</span>`;

      return `
        <div class="card-item avoid-break">
          <div class="card-header">
            <span class="card-num">Thẻ #${idx + 1} / ${data.cards.length}</span>
            ${diffBadge}
          </div>
          <div class="card-front">
            <div class="card-label">MẶT TRƯỚC (THUẬT NGỮ / CÂU HỎI)</div>
            <div class="card-text card-front-text">${escapeHtml(card.front)}</div>
          </div>
          <div class="card-divider"></div>
          <div class="card-back">
            <div class="card-label">MẶT SAU (ĐỊNH NGHĨA / GIẢI NGHĨA)</div>
            <div class="card-text card-back-text">${escapeHtml(card.back)}</div>
            ${
              card.hint
                ? `<div class="card-hint"><strong>💡 Gợi ý:</strong> ${escapeHtml(card.hint)}</div>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("\n");

  return `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(data.title || "Flashcard_StudyHub")}</title>
      <style>
        ${getBaseStyles()}

        .cards-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
        }

        .card-item {
          border: 1.5px solid #cbd5e1;
          border-radius: 8px;
          background: #ffffff;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 12px;
          background: #f1f5f9;
          border-bottom: 1px solid #e2e8f0;
        }

        .card-num {
          font-weight: 700;
          font-size: 11px;
          color: #334155;
        }

        .card-front {
          padding: 10px 12px;
          background: #f8fafc;
        }

        .card-divider {
          border-top: 1px dashed #cbd5e1;
        }

        .card-back {
          padding: 10px 12px;
          background: #ffffff;
          flex: 1;
        }

        .card-label {
          font-size: 9px;
          font-weight: 800;
          color: #0056D2;
          letter-spacing: 0.4px;
          margin-bottom: 4px;
          text-transform: uppercase;
        }

        .card-text {
          font-size: 12.5px;
          color: #1e293b;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .card-front-text {
          font-weight: 700;
          color: #0f172a;
        }

        .card-back-text {
          font-weight: 400;
          line-height: 1.45;
        }

        .card-hint {
          margin-top: 8px;
          padding: 4px 8px;
          background: #fffbeb;
          border-radius: 4px;
          font-size: 10.5px;
          color: #b45309;
        }

        .cutting-instruction {
          font-size: 11px;
          color: #64748b;
          text-align: center;
          margin-bottom: 16px;
          background: #f1f5f9;
          padding: 6px;
          border-radius: 6px;
        }
      </style>
    </head>
    <body>
      <div class="doc-header">
        <div>
          <h1 class="brand-title">
            <span>STUDYHUB</span>
            <span style="color:#0f172a; font-weight:400;">| Flashcard</span>
          </h1>
          <p class="brand-sub">Học tập thông minh qua thẻ ghi nhớ kiến thức</p>
        </div>
        <div class="doc-meta">
          <div><strong>Giảng viên:</strong> ${escapeHtml(data.instructorName || "Giảng viên StudyHub")}</div>
          <div><strong>Ngày tạo:</strong> ${currentDate}</div>
          <div><strong>Tổng số thẻ:</strong> ${data.cards.length} thẻ</div>
        </div>
      </div>

      <div class="doc-title-block">
        <h2 class="doc-title">${escapeHtml(data.title || "BỘ THẺ GHI NHỚ FLASHCARD")}</h2>
        ${data.description ? `<p class="doc-desc">${escapeHtml(data.description)}</p>` : ""}
        <div class="doc-badges">
          <span class="badge badge-primary">Thẻ học ôn tập</span>
          <span class="badge">${data.cards.length} thuật ngữ</span>
        </div>
      </div>

      <div class="cutting-instruction">
        ✂️ <em>Gợi ý in ấn: Tài liệu được chia khung chuẩn A4. Bạn có thể in ra giấy và cắt theo từng khung thẻ để học tập hoặc dùng làm tài liệu ôn tập nhanh.</em>
      </div>

      <div class="cards-grid">
        ${cardsHtml}
      </div>

      <div class="doc-footer">
        <div>StudyHub LMS &copy; ${new Date().getFullYear()} - Tài liệu khởi tạo bởi Trợ lý AI</div>
        <div>Học phần: ${escapeHtml(data.title)}</div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Tạo HTML tài liệu Đề thi / Bài kiểm tra
 */
function generateQuizHtml(data: ExportQuizData): string {
  const currentDate = new Date().toLocaleDateString("vi-VN");
  const examCode = "SH-" + Math.floor(1000 + Math.random() * 9000);

  // Tạo phần câu hỏi
  const questionsHtml = data.questions
    .map((q, idx) => {
      let optionsHtml = "";
      if (q.options && q.options.length > 0) {
        optionsHtml = `
          <div class="options-grid">
            ${q.options
              .map((opt, optIdx) => {
                const optLetter = String.fromCharCode(65 + optIdx);
                return `
                  <div class="option-item">
                    <span class="option-letter">${optLetter}.</span>
                    <span class="option-text">${escapeHtml(opt)}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      } else if (q.question_type === "fill_blank") {
        optionsHtml = `
          <div class="blank-box">
            <span>Điền đáp án vào chỗ trống: ........................................................................................................</span>
          </div>
        `;
      } else if (q.question_type === "essay") {
        optionsHtml = `
          <div class="essay-box">
            <div style="font-size:11px; color:#64748b; margin-bottom:6px;">Phần làm bài tự luận của thí sinh:</div>
            <div class="blank-lines">
              <div class="dotted-line"></div>
              <div class="dotted-line"></div>
              <div class="dotted-line"></div>
              <div class="dotted-line"></div>
            </div>
          </div>
        `;
      } else if (q.question_type === "project") {
        const testCasesRows = (q.test_cases || [])
          .map(
            (tc, tcIdx) => `
            <tr>
              <td style="text-align:center;">${tcIdx + 1}</td>
              <td><code>${escapeHtml(tc.input || "Mặc định")}</code></td>
              <td><code>${escapeHtml(tc.expected || "")}</code></td>
              <td style="text-align:center;">${tc.score || 2} đ</td>
            </tr>
          `
          )
          .join("");

        optionsHtml = `
          <div class="project-box">
            ${
              q.project_description
                ? `<div style="margin-bottom:8px;"><strong>Mô tả bài thực hành:</strong> ${escapeHtml(q.project_description)}</div>`
                : ""
            }
            ${
              q.requirements && q.requirements.length > 0
                ? `<div style="margin-bottom:8px;"><strong>Yêu cầu kỹ thuật:</strong><ul>${q.requirements
                    .map((r) => `<li>${escapeHtml(r)}</li>`)
                    .join("")}</ul></div>`
                : ""
            }
            ${
              testCasesRows
                ? `
              <div style="margin-top:8px;">
                <strong>Bảng Test Case kiểm thử đánh giá:</strong>
                <table class="exam-table" style="margin-top:4px;">
                  <thead>
                    <tr>
                      <th style="width:40px; text-align:center;">STT</th>
                      <th>Đầu vào (Input)</th>
                      <th>Kết quả mong đợi (Output)</th>
                      <th style="width:70px; text-align:center;">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>${testCasesRows}</tbody>
                </table>
              </div>
            `
                : ""
            }
          </div>
        `;
      }

      return `
        <div class="question-item avoid-break">
          <div class="question-header">
            <span class="question-title">Câu ${idx + 1}:</span>
            <span class="question-content">${escapeHtml(q.question)}</span>
            ${
              q.max_score && q.max_score > 1
                ? `<span class="question-score">(${q.max_score} điểm)</span>`
                : ""
            }
          </div>
          ${optionsHtml}
        </div>
      `;
    })
    .join("\n");

  // Bảng ma trận đáp án nhanh
  const answerKeyCells = data.questions
    .map((q, idx) => {
      let keyDisplay = "-";
      if (q.correctIndex !== undefined && q.correctIndex >= 0) {
        keyDisplay = String.fromCharCode(65 + q.correctIndex);
      } else if (q.correctAnswer) {
        keyDisplay = q.correctAnswer;
        if (keyDisplay.length > 15) {
          keyDisplay = keyDisplay.substring(0, 15) + "...";
        }
      }
      return `
        <div class="matrix-cell">
          <span class="matrix-q">C${idx + 1}</span>
          <span class="matrix-a">${escapeHtml(keyDisplay)}</span>
        </div>
      `;
    })
    .join("");

  // Chi tiết lời giải
  const explanationsHtml = data.questions
    .map((q, idx) => {
      let correctText = "";
      if (q.correctIndex !== undefined && q.options && q.options[q.correctIndex]) {
        correctText = `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`;
      } else {
        correctText = q.correctAnswer || "Xem hướng dẫn";
      }

      return `
        <div class="solution-item avoid-break">
          <div class="solution-header">
            <strong>Câu ${idx + 1}:</strong> Đáp án đúng: <span class="solution-ans">${escapeHtml(correctText)}</span>
          </div>
          ${
            q.explanation
              ? `<div class="solution-body"><strong>💡 Lời giải / Phân tích chi tiết:</strong> ${escapeHtml(q.explanation)}</div>`
              : ""
          }
        </div>
      `;
    })
    .join("\n");

  return `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(data.title || "De_thi_StudyHub")}</title>
      <style>
        ${getBaseStyles()}

        .exam-header-grid {
          display: grid;
          grid-template-columns: 1.1fr 0.9fr;
          gap: 16px;
          border-bottom: 2px solid #0f172a;
          padding-bottom: 12px;
          margin-bottom: 16px;
        }

        .exam-inst {
          text-align: center;
        }

        .exam-inst-name {
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          color: #0056D2;
          margin: 0;
        }

        .exam-dept-name {
          font-size: 11px;
          font-weight: 600;
          color: #475569;
          margin: 2px 0 0 0;
        }

        .exam-info {
          text-align: center;
        }

        .exam-type {
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          color: #0f172a;
          margin: 0;
        }

        .exam-code {
          font-size: 11px;
          font-weight: 600;
          color: #64748b;
          margin: 2px 0 0 0;
        }

        .student-info-box {
          border: 1px solid #94a3b8;
          border-radius: 6px;
          padding: 8px 12px;
          margin-bottom: 16px;
          background: #fafafa;
          font-size: 12px;
        }

        .student-info-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 6px;
        }

        .student-info-row:last-child {
          margin-bottom: 0;
        }

        .question-item {
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px dashed #e2e8f0;
        }

        .question-header {
          font-size: 13px;
          line-height: 1.45;
          margin-bottom: 6px;
        }

        .question-title {
          font-weight: 800;
          color: #0056D2;
          margin-right: 4px;
        }

        .question-content {
          font-weight: 600;
          color: #0f172a;
        }

        .question-score {
          font-weight: 700;
          color: #e11d48;
          font-size: 11.5px;
          margin-left: 4px;
        }

        .options-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 6px 16px;
          padding-left: 12px;
          margin-top: 4px;
        }

        .option-item {
          display: flex;
          align-items: flex-start;
          gap: 6px;
          font-size: 12px;
        }

        .option-letter {
          font-weight: 800;
          color: #1e293b;
          min-width: 16px;
        }

        .option-text {
          color: #334155;
          line-height: 1.35;
        }

        .blank-box {
          margin-top: 6px;
          padding-left: 12px;
          font-size: 12px;
          color: #64748b;
        }

        .blank-lines {
          margin-top: 6px;
        }

        .dotted-line {
          border-bottom: 1px dotted #94a3b8;
          height: 22px;
        }

        .exam-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 11px;
        }

        .exam-table th, .exam-table td {
          border: 1px solid #cbd5e1;
          padding: 5px 8px;
        }

        .exam-table th {
          background: #f1f5f9;
          font-weight: 700;
          color: #334155;
        }

        /* Đáp án */
        .key-title-block {
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-radius: 6px;
          padding: 10px;
          text-align: center;
          margin-bottom: 16px;
        }

        .matrix-grid {
          display: grid;
          grid-template-columns: repeat(10, 1fr);
          gap: 4px;
          margin-bottom: 20px;
        }

        .matrix-cell {
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          text-align: center;
          padding: 4px 2px;
          background: #f8fafc;
        }

        .matrix-q {
          display: block;
          font-size: 9px;
          color: #64748b;
          font-weight: 700;
        }

        .matrix-a {
          display: block;
          font-size: 12px;
          font-weight: 800;
          color: #0056D2;
        }

        .solution-item {
          padding: 8px 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-left: 3px solid #0056D2;
          border-radius: 4px;
          margin-bottom: 8px;
          font-size: 12px;
        }

        .solution-header {
          margin-bottom: 4px;
          color: #1e293b;
        }

        .solution-ans {
          font-weight: 800;
          color: #059669;
        }

        .solution-body {
          color: #475569;
          font-size: 11.5px;
          line-height: 1.4;
        }
      </style>
    </head>
    <body>
      <!-- Header Đề thi -->
      <div class="exam-header-grid">
        <div class="exam-inst">
          <p class="exam-inst-name">HỆ THỐNG ĐÀO TẠO STUDYHUB</p>
          <p class="exam-dept-name">BAN KHẢO THÍ & ĐÁNH GIÁ NĂNG LỰC</p>
          <div style="font-size:10px; color:#64748b; margin-top:4px;">(Đề thi gồm ${data.questions.length} câu)</div>
        </div>
        <div class="exam-info">
          <p class="exam-type">ĐỀ THI KIỂM TRA ĐÁNH GIÁ</p>
          <p class="exam-code">Mã đề: <strong>${examCode}</strong></p>
          <div style="font-size:11px; color:#0f172a; margin-top:4px;">
            Thời gian làm bài: <strong>${data.duration || 15} phút</strong>
          </div>
        </div>
      </div>

      <!-- Tiêu đề đề thi -->
      <div class="doc-title-block">
        <h2 class="doc-title">${escapeHtml(data.title || "BÀI KIỂM TRA ĐÁNH GIÁ KIẾN THỨC")}</h2>
        ${data.description ? `<p class="doc-desc">${escapeHtml(data.description)}</p>` : ""}
      </div>

      <!-- Khung thông tin thí sinh -->
      <div class="student-info-box">
        <div class="student-info-row">
          <span>Họ và tên thí sinh: ................................................................................</span>
          <span>Mã số học viên: ................................</span>
          <span>Lớp: ........................</span>
        </div>
        <div class="student-info-row" style="margin-top:8px;">
          <span>Phòng thi / Mã ca thi: ............................................................................</span>
          <span>Điểm số: ................. / 10.0</span>
          <span>Chữ ký CBCT: ...................</span>
        </div>
      </div>

      <div style="font-size:11px; font-weight:700; color:#475569; margin-bottom:12px; text-transform:uppercase;">
        I. PHẦN CÂU HỎI THI (${data.questions.length} CÂU)
      </div>

      <!-- Danh sách câu hỏi -->
      <div>
        ${questionsHtml}
      </div>

      <div style="text-align:center; font-style:italic; font-size:11px; color:#64748b; margin:16px 0;">
        --- HẾT PHẦN ĐỀ THI ---
      </div>

      <!-- PHẦN ĐÁP ÁN (TÁCH TRANG) -->
      <div class="page-break"></div>

      <div class="key-title-block">
        <h3 style="font-size:15px; font-weight:800; color:#0056D2; margin:0; text-transform:uppercase;">
          II. BẢNG ĐÁP ÁN VÀ LỜI GIẢI CHI TIẾT
        </h3>
        <p style="font-size:11px; color:#475569; margin:4px 0 0 0;">
          Tài liệu dùng cho Giảng viên đối chiếu chấm điểm hoặc Học viên tham khảo tự học
        </p>
      </div>

      <div style="font-size:12px; font-weight:700; color:#1e293b; margin-bottom:8px;">
        1. Ma trận đáp án nhanh:
      </div>
      <div class="matrix-grid">
        ${answerKeyCells}
      </div>

      <div style="font-size:12px; font-weight:700; color:#1e293b; margin-bottom:8px;">
        2. Hướng dẫn giải chi tiết từng câu:
      </div>
      <div>
        ${explanationsHtml}
      </div>

      <div class="doc-footer">
        <div>StudyHub LMS &copy; ${new Date().getFullYear()} - Đề thi: ${escapeHtml(data.title)}</div>
        <div>Ngày xuất: ${currentDate}</div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Tạo HTML đề cương khóa học
 */
function generateCourseHtml(data: ExportCourseData): string {
  const currentDate = new Date().toLocaleDateString("vi-VN");

  const whatYouWillLearnHtml = (data.whatYouWillLearn || [])
    .map(
      (item) => `
      <li class="learn-item">
        <span class="learn-icon">✓</span>
        <span>${escapeHtml(item)}</span>
      </li>
    `
    )
    .join("");

  const reqHtml = (data.requirements || [])
    .map((r) => `<li>${escapeHtml(r)}</li>`)
    .join("");

  const audHtml = (data.targetAudience || [])
    .map((a) => `<li>${escapeHtml(a)}</li>`)
    .join("");

  const sectionsHtml = (data.sections || [])
    .map((sec, secIdx) => {
      const lecturesRows = (sec.lectures || [])
        .map(
          (lec, lecIdx) => `
          <tr class="avoid-break">
            <td style="text-align:center; font-weight:700;">${lecIdx + 1}</td>
            <td>
              <div style="font-weight:700; color:#0f172a;">${escapeHtml(lec.title)}</div>
              ${
                lec.articleContent
                  ? `<div style="font-size:11px; color:#64748b; margin-top:2px;">${escapeHtml(
                      lec.articleContent.substring(0, 180)
                    )}...</div>`
                  : ""
              }
            </td>
            <td style="text-align:center;">
              <span class="badge ${lec.type === "article" ? "badge-primary" : "badge-easy"}">
                ${lec.type === "article" ? "Bài viết" : "Video"}
              </span>
            </td>
            <td style="text-align:center; color:#64748b;">${escapeHtml(lec.duration || "--:--")}</td>
          </tr>
        `
        )
        .join("");

      return `
        <div class="section-block avoid-break">
          <div class="section-header">
            <strong>Phần ${secIdx + 1}: ${escapeHtml(sec.title)}</strong>
            <span style="font-size:11px; color:#64748b;">(${(sec.lectures || []).length} bài học)</span>
          </div>
          <table class="course-table">
            <thead>
              <tr>
                <th style="width:40px; text-align:center;">STT</th>
                <th>Tên bài giảng</th>
                <th style="width:80px; text-align:center;">Định dạng</th>
                <th style="width:90px; text-align:center;">Thời lượng</th>
              </tr>
            </thead>
            <tbody>
              ${lecturesRows}
            </tbody>
          </table>
        </div>
      `;
    })
    .join("\n");

  return `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(data.title || "De_cuong_khoa_hoc_StudyHub")}</title>
      <style>
        ${getBaseStyles()}

        .course-meta-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 16px;
        }

        .meta-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 8px 12px;
          font-size: 11.5px;
        }

        .meta-card-label {
          color: #64748b;
          font-weight: 600;
          margin-bottom: 2px;
        }

        .meta-card-value {
          font-weight: 800;
          color: #0f172a;
        }

        .learn-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px 16px;
          list-style: none;
          padding: 0;
          margin: 0 0 16px 0;
        }

        .learn-item {
          display: flex;
          align-items: flex-start;
          gap: 6px;
          font-size: 12px;
          color: #334155;
        }

        .learn-icon {
          color: #059669;
          font-weight: 800;
        }

        .section-block {
          margin-bottom: 16px;
        }

        .section-header {
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-left: 4px solid #0056D2;
          padding: 8px 12px;
          font-size: 13px;
          color: #0056D2;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
          border-radius: 4px;
        }

        .course-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }

        .course-table th, .course-table td {
          border: 1px solid #e2e8f0;
          padding: 6px 10px;
        }

        .course-table th {
          background: #f8fafc;
          font-weight: 700;
          color: #475569;
          font-size: 11px;
        }
      </style>
    </head>
    <body>
      <div class="doc-header">
        <div>
          <h1 class="brand-title">
            <span>STUDYHUB</span>
            <span style="color:#0f172a; font-weight:400;">| Khung Khóa Học</span>
          </h1>
          <p class="brand-sub">Đề cương đào tạo và cấu trúc bài giảng chi tiết</p>
        </div>
        <div class="doc-meta">
          <div><strong>Giảng viên phụ trách:</strong> ${escapeHtml(data.instructorName || "Giảng viên")}</div>
          <div><strong>Ngày ban hành:</strong> ${currentDate}</div>
        </div>
      </div>

      <div class="doc-title-block">
        <h2 class="doc-title">${escapeHtml(data.title || "KHUNG CHƯƠNG TRÌNH KHÓA HỌC")}</h2>
        ${data.description ? `<p class="doc-desc">${escapeHtml(data.description)}</p>` : ""}
      </div>

      <div class="course-meta-grid">
        <div class="meta-card">
          <div class="meta-card-label">Trình độ</div>
          <div class="meta-card-value">${escapeHtml(data.level || "Tất cả trình độ")}</div>
        </div>
        <div class="meta-card">
          <div class="meta-card-label">Ngôn ngữ</div>
          <div class="meta-card-value">${escapeHtml(data.language || "Tiếng Việt")}</div>
        </div>
        <div class="meta-card">
          <div class="meta-card-label">Chủ đề chính</div>
          <div class="meta-card-value">${escapeHtml(data.primaryTopic || "Công nghệ & Kỹ năng")}</div>
        </div>
      </div>

      ${
        whatYouWillLearnHtml
          ? `
        <div class="avoid-break" style="margin-bottom:16px;">
          <h3 style="font-size:13px; font-weight:800; color:#0f172a; margin:0 0 8px 0; text-transform:uppercase;">
            🎯 Mục tiêu đạt được sau khóa học
          </h3>
          <ul class="learn-grid">${whatYouWillLearnHtml}</ul>
        </div>
      `
          : ""
      }

      ${
        reqHtml || audHtml
          ? `
        <div class="course-meta-grid avoid-break" style="grid-template-columns:1fr 1fr; margin-bottom:20px;">
          ${
            reqHtml
              ? `<div class="meta-card">
                  <div class="meta-card-label" style="font-weight:700; color:#0f172a;">Yêu cầu tiên quyết</div>
                  <ul style="margin:4px 0 0 16px; padding:0; font-size:11.5px; color:#475569;">${reqHtml}</ul>
                </div>`
              : ""
          }
          ${
            audHtml
              ? `<div class="meta-card">
                  <div class="meta-card-label" style="font-weight:700; color:#0f172a;">Đối tượng phù hợp</div>
                  <ul style="margin:4px 0 0 16px; padding:0; font-size:11.5px; color:#475569;">${audHtml}</ul>
                </div>`
              : ""
          }
        </div>
      `
          : ""
      }

      <div style="margin-bottom:12px;">
        <h3 style="font-size:13px; font-weight:800; color:#0f172a; margin:0 0 10px 0; text-transform:uppercase;">
          📚 Khung chương trình bài giảng chi tiết (${(data.sections || []).length} phần)
        </h3>
        ${sectionsHtml}
      </div>

      <div class="doc-footer">
        <div>StudyHub LMS &copy; ${new Date().getFullYear()} - Khóa học: ${escapeHtml(data.title)}</div>
        <div>Ngày xuất đề cương: ${currentDate}</div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Hàm xuất học liệu ra PDF bằng iframe ẩn và window.print
 * Mở hộp thoại in với định dạng chuẩn vector PDF không bị nhòe.
 */
export function exportMaterialToPdf(
  type: "flashcard" | "quiz" | "course",
  data: ExportFlashcardData | ExportQuizData | ExportCourseData
): void {
  let fullHtml = "";

  if (type === "flashcard") {
    fullHtml = generateFlashcardsHtml(data as ExportFlashcardData);
  } else if (type === "quiz") {
    fullHtml = generateQuizHtml(data as ExportQuizData);
  } else if (type === "course") {
    fullHtml = generateCourseHtml(data as ExportCourseData);
  }

  if (!fullHtml) {
    throw new Error("Không có dữ liệu học liệu hợp lệ để xuất PDF.");
  }

  // Tạo iframe ẩn để in mà không ảnh hưởng tới layout trang hiện tại
  const printFrame = document.createElement("iframe");
  printFrame.style.position = "fixed";
  printFrame.style.right = "0";
  printFrame.style.bottom = "0";
  printFrame.style.width = "0";
  printFrame.style.height = "0";
  printFrame.style.border = "0";
  printFrame.style.visibility = "hidden";
  document.body.appendChild(printFrame);

  const frameDoc = printFrame.contentWindow?.document;
  if (!frameDoc) {
    document.body.removeChild(printFrame);
    throw new Error("Không thể khởi tạo môi trường in PDF trên trình duyệt.");
  }

  frameDoc.open();
  frameDoc.write(fullHtml);
  frameDoc.close();

  // Đợi styles & fonts load hoàn tất rồi gọi print
  setTimeout(() => {
    try {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
    } catch (err) {
      console.error("Lỗi khi mở lệnh in PDF:", err);
    } finally {
      // Dọn dẹp iframe sau khi in
      setTimeout(() => {
        if (document.body.contains(printFrame)) {
          document.body.removeChild(printFrame);
        }
      }, 2000);
    }
  }, 400);
}

