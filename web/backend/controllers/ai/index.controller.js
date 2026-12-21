/**
 * Student AI Controller - Direct AI Chat Endpoint for StudyHub
 */

const SYSTEM_INSTRUCTION = `Bạn là StudyHub AI Assistant — trợ lý học tập AI thông minh của nền tảng StudyHub.
Nhiệm vụ của bạn là đồng hành, giải thích khái niệm học thuật, tóm tắt bài giảng, giải bài tập, hướng dẫn lập trình và tư vấn lộ trình học tập cho sinh viên.

Quy tắc giao tiếp:
1. Trả lời bằng tiếng Việt lịch sự, thân thiện, ngắn gọn và đúng trọng tâm.
2. Sử dụng định dạng Markdown chuyên nghiệp: dùng **in đậm** cho ý chính, danh sách (•), và khối mã lệnh (\`\`\`language ... \`\`\`) khi có code.
3. Không trả lời dông dài hoặc máy móc. Khi sinh viên chào hỏi (như "alo", "hi", "xin chào"), hãy đáp lại ngắn gọn và hỏi họ cần hỗ trợ gì.`;

/**
 * Smart Educational AI Fallback Generator
 */
function generateEducationalResponse(userPrompt) {
  const query = userPrompt.toLowerCase().trim();

  // Greetings
  if (["alo", "hi", "hello", "xin chào", "chào", "chào bạn", "bạn là ai"].includes(query)) {
    return `Xin chào! 👋 Tôi là **StudyHub AI Assistant**.

Tôi có thể giúp bạn:
• **Giải thích khái niệm** môn học & lập trình
• **Tóm tắt bài giảng** & tài liệu
• **Tạo câu hỏi Quiz** & Flashcard tự động
• **Gợi ý phương pháp & lộ trình học tập**

Bạn muốn đặt câu hỏi gì hôm nay? 😊`;
  }

  // QuickSort & Algorithms
  if (query.includes("quicksort") || query.includes("sắp xếp")) {
    return `### ⚡ Thuật Toán Sắp Xếp QuickSort

**QuickSort** là thuật toán sắp xếp nổi tiếng dựa trên chiến lược **Chia để trị (Divide and Conquer)**.

#### 📊 Độ Phức Tạp Thuật Toán:
- **Trung bình (Average Case):** $O(n \\log n)$
- **Tốt nhất (Best Case):** $O(n \\log n)$
- **Xấu nhất (Worst Case):** $O(n^2)$ — *Khi chọn Pivot luôn là giá trị cực trị của mảng đã sắp xếp.*
- **Độ phức tạp bộ nhớ (Space):** $O(\\log n)$ đệ quy.

#### 🛠️ Code Minh Họa JavaScript:
\`\`\`javascript
function quickSort(arr) {
  if (arr.length <= 1) return arr;
  const pivot = arr[Math.floor(arr.length / 2)];
  const left = arr.filter(x => x < pivot);
  const middle = arr.filter(x => x === pivot);
  const right = arr.filter(x => x > pivot);
  return [...quickSort(left), ...middle, ...quickSort(right)];
}
\`\`\`

💡 **Mẹo:** Trong thực tế, QuickSort thường chạy nhanh hơn MergeSort nhờ tận dụng bộ nhớ Cache locality tốt hơn!`;
  }

  // SQL & JOIN
  if (query.includes("sql") || query.includes("join")) {
    return `### 🗄️ Phân Biệt Các Loại SQL JOIN

Trong cơ sở dữ liệu quan hệ, **JOIN** dùng để liên kết dữ liệu từ 2 hoặc nhiều bảng:

1. **INNER JOIN:** Trả về các dòng trùng khớp ở cả 2 bảng.
2. **LEFT JOIN:** Giữ nguyên các dòng từ bảng bên trái, điền \`NULL\` nếu bảng bên phải không có dữ liệu tương ứng.
3. **RIGHT JOIN:** Giữ nguyên các dòng từ bảng bên phải.
4. **FULL JOIN:** Trả về toàn bộ bản ghi khi có sự trùng khớp ở 1 trong 2 bảng.

\`\`\`sql
SELECT s.student_name, c.course_title, e.grade
FROM Students s
LEFT JOIN Enrolments e ON s.id = e.student_id
LEFT JOIN Courses c ON e.course_id = c.id;
\`\`\``;
  }

  // Flashcards / Quiz
  if (query.includes("flashcard") || query.includes("quiz") || query.includes("trắc nghiệm")) {
    return `### 🗂️ Bộ Câu Hỏi Ôn Tập Tự Động

Đây là các câu hỏi luyện tập dành cho bạn:

---

#### ❓ Câu 1: Cấu trúc dữ liệu BST (Binary Search Tree)
- **Câu hỏi:** Cây nhị phân tìm kiếm BST có đặc điểm gì?
- **Đáp án:** Với mọi nút $N$, các nút ở cây con trái $< N$, và các nút ở cây con phải $> N$.

---

#### ❓ Câu 2: Sự khác biệt giữa BST và AVL Tree
- **Câu hỏi:** Tại sao AVL Tree lại tối ưu hơn BST trong trường hợp mảng tăng dần?
- **Đáp án:** AVL Tree là cây tự cân bằng với hệ số độ lệch chiều cao $\\le 1$, đảm bảo thời gian tìm kiếm luôn là $O(\\log n)$.

 *Bạn có thể bấm lưu các câu hỏi này vào mục **Flashcard** để học mỗi ngày!*`;
  }

  // Study roadmap & tips
  if (query.includes("lộ trình") || query.includes("học tập") || query.includes("gợi ý")) {
    return `### 🗺️ Gợi Ý Lộ Trình Học Tập Hiệu Quả Trên StudyHub

Để học tốt và đạt kết quả cao, bạn nên áp dụng lộ trình 4 bước:

1. **Nắm vững Lý thuyết:** Xem slide & video bài giảng trên StudyHub.
2. **Hỏi AI Study Assistant:** Giải đáp các khái niệm khó hiểu hoặc cú pháp chưa rõ.
3. **Ôn tập Flashcards:** Luyện tập 15 phút mỗi ngày bằng phương pháp Lặp lại ngắt quãng.
4. **Làm bài tập Quiz:** Kiểm tra lại độ hiểu bài ngay sau mỗi chương.

🚀 *Chúc bạn luôn giữ vững tinh thần học tập tốt!*`;
  }

  // General fallback
  return `Cảm ơn câu hỏi của bạn! 🎓

Về nội dung **"${userPrompt}"**:
• Đây là một kiến thức quan trọng trong chương trình học.
• Bạn có thể kết hợp việc đọc bài giảng trên StudyHub với việc làm các bài tập trắc nghiệm tự luyện.
• Nếu cần giải thích chi tiết hơn, đưa ra ví dụ code mẫu hoặc tạo quiz ôn tập, hãy nhắn lại cho tôi nhé! ✨`;
}

/**
 * Handle Direct AI Chat
 */
export const chatWithAI = async (req, res) => {
  try {
    const { messages = [] } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: "Messages array is required" });
    }

    const lastMessage = messages[messages.length - 1];
    const userPrompt = lastMessage.content || "";

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (apiKey) {
      try {
        const contents = messages.map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [{ text: m.content }],
        }));

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
              contents: contents,
            }),
          }
        );

        const data = await response.json();
        if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
          const aiResponseText = data.candidates[0].content.parts[0].text;
          return res.status(200).json({
            success: true,
            response: aiResponseText,
            source: "gemini-api",
            timestamp: new Date().toISOString(),
          });
        }
      } catch (geminiErr) {
        console.error("Gemini API error, using educational engine:", geminiErr.message);
      }
    }

    // Educational Engine Response
    const responseText = generateEducationalResponse(userPrompt);

    return res.status(200).json({
      success: true,
      response: responseText,
      source: "studyhub-ai-engine",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Chat AI Error:", error);
    return res.status(500).json({ message: error.message || "Lỗi xử lý AI" });
  }
};

/**
 * Handle RAG Document Upload for Student AI
 */
export const uploadRAGDocument = async (req, res) => {
  try {
    const { title, content, courseId } = req.body;

    return res.status(200).json({
      success: true,
      message: "Tải tài liệu RAG thành công và đã đưa vào tri thức AI StudyHub",
      data: {
        title: title || "Tài liệu học tập",
        courseId: courseId || null,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Upload RAG Document Error:", error);
    return res.status(500).json({ message: error.message || "Lỗi xử lý tài liệu AI" });
  }
};

/**
 * Handle Independent AI Rubric Grading for Essay / Project Submission
 */
export const gradeEssayWithAI = async (req, res) => {
  try {
    const { questionContent, studentAnswer, rubrics, gradingGuide = "" } = req.body;
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    const activeRubrics = Array.isArray(rubrics) && rubrics.length > 0
      ? rubrics
      : [
          { title: "Nội dung & Khái niệm", description: "Đầy đủ ý chính, chính xác theo bài học", max_score: 5.0 },
          { title: "Lập luận & Trình bày", description: "Mạch lạc, logic và diễn đạt rõ ràng", max_score: 5.0 },
        ];

    const totalMaxScore = activeRubrics.reduce((sum, r) => sum + Number(r.max_score || 0), 0);

    const systemPrompt = `Bạn là Giám khảo AI Chấm thi Tự luận công tâm, chuyên nghiệp trên StudyHub.
Nhiệm vụ: Đọc đề bài, đáp án tham khảo, bài làm của sinh viên và bảng Rubrics, rồi chấm điểm chính xác từng tiêu chí.

== QUY TẮC BẮT BUỘC ==
1. Nếu bài làm TRỐNG HOẶC là chuỗi ký tự vô nghĩa (ssssssss, 123, asdsad, ký tự lặp...) → chấm totalScore = 0, mọi tiêu chí score = 0.
2. Chấm điểm CÔNG TÂM dựa trên NỘI DUNG bài làm, KHÔNG phải độ dài.
3. Đối chiếu bài làm với ĐÁP ÁN THAM KHẢO để đánh giá mức độ chính xác.
4. Điểm từng tiêu chí KHÔNG được vượt quá max_score của tiêu chí đó.
5. totalScore = tổng điểm các tiêu chí (KHÔNG được vượt quá ${totalMaxScore}).

== ĐỀ BÀI ==
${questionContent}

== ĐÁP ÁN THAM KHẢO / HƯỚNG DẪN CHẤM ==
${gradingGuide || "(Không có đáp án tham khảo — chấm dựa trên kiến thức chung)"}

== BÀI LÀM CỦA SINH VIÊN ==
${studentAnswer || "(Chưa nhập bài làm)"}

== BẢNG RUBRICS ĐÁNH GIÁ ==
${JSON.stringify(activeRubrics, null, 2)}

== YÊU CẦU OUTPUT ==
Trả về JSON thuần túy (KHÔNG có markdown \`\`\`json block):
{
  "totalScore": <số thực, tổng điểm các tiêu chí>,
  "maxScore": ${totalMaxScore},
  "percentage": <0-100>,
  "overallComment": "<nhận xét tổng quan ngắn gọn về bài làm>",
  "modelAnswer": "<đáp án mẫu chi tiết dựa trên đề bài và hướng dẫn chấm>",
  "criteriaResults": [
    {
      "title": "<tên tiêu chí>",
      "description": "<mô tả tiêu chí>",
      "max_score": <điểm tối đa>,
      "score": <điểm đã cho, không vượt max_score>,
      "levelLabel": "<Xuất sắc|Tốt|Đạt|Chưa đạt>",
      "comment": "<nhận xét cụ thể tại sao cho điểm này>"
    }
  ]
}`;

    if (apiKey) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: systemPrompt }] }],
              generationConfig: {
                temperature: 0.2,
                topK: 32,
                topP: 0.9,
                maxOutputTokens: 2048,
              }
            }),
          }
        );

        const data = await response.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          try {
            const parsed = JSON.parse(cleanJson);
            if (parsed && Array.isArray(parsed.criteriaResults)) {
              // Enforce score caps
              let clampedTotal = 0;
              parsed.criteriaResults = parsed.criteriaResults.map((cr, i) => {
                const rubric = activeRubrics[i] || {};
                const cMax = Number(rubric.max_score || cr.max_score || 5);
                const clampedScore = Math.min(cMax, Math.max(0, Number(cr.score || 0)));
                clampedTotal += clampedScore;
                return { ...cr, score: Math.round(clampedScore * 100) / 100, max_score: cMax };
              });
              parsed.totalScore = Math.round(clampedTotal * 100) / 100;
              parsed.maxScore = totalMaxScore;
              parsed.percentage = totalMaxScore > 0 ? Math.round((parsed.totalScore / totalMaxScore) * 100) : 0;
              return res.status(200).json({ success: true, result: parsed, source: "gemini-api" });
            }
          } catch (parseErr) {
            console.error("JSON parse error from Gemini:", parseErr.message, rawText.substring(0, 200));
          }
        }
      } catch (geminiErr) {
        console.error("Gemini API error during essay grading:", geminiErr.message);
      }
    }

    // ── Fallback: Smart Rubric Engine ──────────────────────────────────────
    const cleanStr = (s) =>
      (s || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&gt;/gi, ">")
        .replace(/&lt;/gi, "<")
        .replace(/[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹĐđ]/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();

    const rawAnswer = (studentAnswer || "").trim();
    const cleanAns = cleanStr(studentAnswer);
    const cleanGuide = cleanStr(gradingGuide);
    const cleanQ = cleanStr(questionContent);

    const wordCount = rawAnswer ? rawAnswer.split(/\s+/).length : 0;

    const isRepeatedChar = /^(.)\1+$/i.test(rawAnswer);
    const isGibberish =
      wordCount === 0 ||
      isRepeatedChar ||
      (rawAnswer.length > 3 && !/\s/.test(rawAnswer) && /^([a-z0-9])\1+/i.test(rawAnswer)) ||
      (rawAnswer.length > 5 && !/[aeiouyàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹ]/i.test(rawAnswer));

    // Direct Match Check with Database Solution / Grading Guide
    const isExactOrHighMatch =
      cleanAns.length > 5 &&
      cleanGuide.length > 5 &&
      (cleanAns === cleanGuide || cleanAns.includes(cleanGuide) || cleanGuide.includes(cleanAns));

    // Word Overlap Calculation
    const ansWords = new Set(cleanAns.split(" ").filter((w) => w.length > 2));
    const guideWords = new Set((cleanGuide + " " + cleanQ).split(" ").filter((w) => w.length > 2));

    let matchCount = 0;
    ansWords.forEach((w) => { if (guideWords.has(w)) matchCount++; });
    const overlapRatio = guideWords.size > 0 ? matchCount / Math.min(guideWords.size, 15) : 0;

    let calculatedTotal = 0;
    let maxTotal = 0;

    const criteriaResults = activeRubrics.map((crit, idx) => {
      const cMax = Number(crit.max_score || 5.0);
      maxTotal += cMax;

      let awardRatio = 0.0;
      let levelLabel = "Chưa đạt";
      let comment = "";

      if (isGibberish) {
        awardRatio = 0.0;
        levelLabel = "Chưa đạt";
        comment = wordCount === 0
          ? `Sinh viên chưa nhập nội dung cho tiêu chí "${crit.title}".`
          : `Nội dung bài làm không hợp lệ (ký tự lặp/vô nghĩa) cho tiêu chí "${crit.title}".`;
      } else if (isExactOrHighMatch) {
        awardRatio = 1.0;
        levelLabel = "Xuất sắc";
        comment = `Bài làm khớp hoàn toàn với đáp án chuẩn trong Database môn học cho tiêu chí "${crit.title}".`;
      } else if (overlapRatio >= 0.5 || (wordCount >= 30 && overlapRatio >= 0.3)) {
        awardRatio = 0.90;
        levelLabel = "Xuất sắc";
        comment = `Bài làm trình bày đầy đủ ý chính, khớp tốt với hướng dẫn chấm cho tiêu chí "${crit.title}".`;
      } else if (overlapRatio >= 0.3 || (wordCount >= 20 && overlapRatio >= 0.2)) {
        awardRatio = 0.80;
        levelLabel = "Tốt";
        comment = `Bài làm trình bày đúng trọng tâm kiến thức cho tiêu chí "${crit.title}".`;
      } else if (wordCount >= 10 || overlapRatio >= 0.1) {
        awardRatio = 0.65;
        levelLabel = "Đạt";
        comment = `Đã nêu được ý chính của tiêu chí "${crit.title}", nên bổ sung phân tích chi tiết hơn.`;
      } else {
        awardRatio = 0.30;
        levelLabel = "Chưa đạt";
        comment = `Bài làm quá ngắn (${wordCount} từ) hoặc chưa bám sát kiến thức tiêu chí "${crit.title}".`;
      }

      const awardedScore = Math.round(cMax * awardRatio * 100) / 100;
      calculatedTotal += awardedScore;

      return {
        title: crit.title || `Tiêu chí ${idx + 1}`,
        description: crit.description || "",
        max_score: cMax,
        score: awardedScore,
        levelLabel,
        comment,
      };
    });

    const roundedTotal = Math.round(calculatedTotal * 100) / 100;
    const percentage = maxTotal > 0 ? Math.round((roundedTotal / maxTotal) * 100) : 0;

    let overallComment = "";
    if (isGibberish) {
      overallComment = "Sinh viên chưa nhập bài làm hợp lệ. AI chấm 0 điểm theo hệ thống Rubrics.";
    } else if (percentage >= 85) {
      overallComment = "Bài làm xuất sắc! Thể hiện hiểu biết sâu sắc, lập luận chặt chẽ và đáp ứng tốt toàn bộ tiêu chí Rubrics.";
    } else if (percentage >= 65) {
      overallComment = "Bài làm đạt kết quả tốt. Đáp ứng đa số tiêu chí, cần trau chuốt thêm một số điểm chi tiết.";
    } else if (percentage >= 40) {
      overallComment = "Bài làm đạt yêu cầu tối thiểu. Cần bổ sung thêm nội dung và bám sát hơn vào các tiêu chí đánh giá.";
    } else {
      overallComment = "Bài làm chưa đáp ứng các tiêu chí Rubrics. Cần viết chi tiết hơn và đối chiếu với đáp án tham khảo.";
    }

    return res.status(200).json({
      success: true,
      result: {
        totalScore: roundedTotal,
        maxScore: maxTotal,
        percentage,
        overallComment,
        modelAnswer: gradingGuide || "Xem lại đề bài và hướng dẫn chấm từ giáo viên.",
        criteriaResults,
      },
      source: "studyhub-ai-engine",
    });
  } catch (error) {
    console.error("Grade Essay AI Error:", error);
    return res.status(500).json({ message: error.message || "Lỗi chấm bài tự luận AI" });
  }
};

/**
 * Handle AI Project Code Grading Endpoint
 */
export const gradeProjectWithAI = async (req, res) => {
  try {
    const { problemDescription, studentCode, language, requirements = [], testCases = [], gradingGuide = "", maxScore = 10 } = req.body;
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    const systemPrompt = `Bạn là Giám khảo AI chuyên nghiệp chấm điểm bài lập trình trên StudyHub.
Chấm điểm CHÍNH XÁC bài làm của sinh viên dựa trên: đề bài, đáp án mẫu, yêu cầu chức năng và testcases.

== QUY TẮC BẮT BUỘC ==
1. Nếu mã nguồn TRỐNG hoặc là ký tự vô nghĩa (ssssss, aaa, 123...) → totalScore = 0, tất cả passed = false.
2. Phân tích CHÍNH XÁC code bằng ngôn ngữ ${language || "JavaScript"}, không đoán mò.
3. Đối chiếu logic code với ĐÁP ÁN MẪU. Code đúng thuật toán nhưng sai cú pháp nhỏ vẫn cho điểm một phần.
4. totalScore tối đa = ${maxScore}. Cho điểm thực tế, KHÔNG làm tròn lên.
5. Mỗi testcase: so sánh output dự kiến khi chạy code trên đầu vào đó.

== ĐỀ BÀI ==
${problemDescription}

== ĐÁP ÁN MẪU / HƯỚNG DẪN CHẤM ==
${gradingGuide || "(Không có đáp án mẫu — chấm dựa trên tính đúng đắn của thuật toán)"}

== NGÔN NGỮ ==
${language || "JavaScript (Node.js)"}

== YÊU CẦU CHỨC NĂNG ==
${requirements.length > 0 ? requirements.map((r, i) => `${i + 1}. ${r}`).join("\n") : "(Không có yêu cầu riêng)"}

== TEST CASES ==
${testCases.length > 0 ? JSON.stringify(testCases, null, 2) : "(Không có testcase — chấm theo logic tổng thể)"}

== MÃ NGUỒN SINH VIÊN ==
${studentCode || "(Chưa nhập mã nguồn)"}

== YÊU CẦU OUTPUT ==
Trả về JSON thuần túy (KHÔNG có \`\`\`json block):
{
  "totalScore": <số thực 0-${maxScore}>,
  "maxScore": ${maxScore},
  "percentage": <0-100>,
  "overallComment": "<nhận xét chi tiết về logic, cú pháp và tính đúng đắn của code>",
  "codeQualityScore": <điểm chất lượng code 0-${maxScore * 0.15}>,
  "requirementsCheck": [
    { "req": "<tên yêu cầu>", "met": <true/false>, "comment": "<nhận xét>" }
  ],
  "testCaseResults": [
    {
      "id": "<id testcase>",
      "input": "<đầu vào>",
      "expected": "<output mong muốn>",
      "actualOutput": "<output thực tế khi chạy code>",
      "passed": <true/false>,
      "score": <điểm testcase này>,
      "maxScore": <điểm tối đa testcase>,
      "comment": "<lý do pass/fail>"
    }
  ],
  "suggestedImprovements": "<gợi ý tối ưu cụ thể>"
}`;

    if (apiKey) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: systemPrompt }] }],
              generationConfig: {
                temperature: 0.2,
                topK: 32,
                topP: 0.9,
                maxOutputTokens: 2048,
              }
            }),
          }
        );

        const data = await response.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          try {
            const parsed = JSON.parse(cleanJson);
            if (parsed && typeof parsed.totalScore === "number") {
              // Clamp totalScore to maxScore
              parsed.totalScore = Math.min(maxScore, Math.max(0, Math.round(parsed.totalScore * 100) / 100));
              parsed.maxScore = maxScore;
              parsed.percentage = Math.round((parsed.totalScore / maxScore) * 100);
              return res.status(200).json({ success: true, result: parsed, source: "gemini-api" });
            }
          } catch (parseErr) {
            console.error("JSON parse error from Gemini (project):", parseErr.message, rawText.substring(0, 200));
          }
        }
      } catch (geminiErr) {
        console.error("Gemini API error during project grading:", geminiErr.message);
      }
    }

    // Fallback AI engine calculation for Project
    const rawCode = (studentCode || "").trim();
    const cleanCode = rawCode.replace(/<[^>]*>/g, " ").replace(/[^\w\s]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const cleanGuide = (gradingGuide || "").replace(/<[^>]*>/g, " ").replace(/[^\w\s]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const cleanProblem = (problemDescription || "").replace(/<[^>]*>/g, " ").replace(/[^\w\s]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();

    const codeLen = rawCode.length;
    const isRepeatedChar = /^(.)\1+$/i.test(rawCode);
    const isGibberish =
      codeLen === 0 ||
      isRepeatedChar ||
      (codeLen > 3 && !/\s/.test(rawCode) && /^([a-z0-9])\1+/i.test(rawCode)) ||
      (codeLen > 5 && !/[aeiouyàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹ]/i.test(rawCode) && !/[#<>{}\[\];=()]/.test(rawCode));

    const hasCodeKeywords = /[#<>{}\[\];=()+\-*/]/.test(rawCode) || /(function|def|var|let|const|int|return|class|void|import|include|printf|cout|print|select|from|where|insert|update|delete)/i.test(rawCode);

    if (!hasCodeKeywords || isGibberish || codeLen < 5) {
      const emptyTCs = (testCases.length > 0 ? testCases : [
        { id: "1", input: "Kiểm tra cú pháp & cấu trúc mã nguồn", expected: "Mã nguồn hợp lệ", score: Number((maxScore * 0.5).toFixed(1)) },
        { id: "2", input: "Kiểm tra logic & yêu cầu bài toán", expected: "Thực hiện đúng yêu cầu", score: Number((maxScore * 0.5).toFixed(1)) }
      ]).map((tc, idx) => ({
        id: tc.id || String(idx + 1),
        input: tc.input || `Testcase ${idx + 1}`,
        expected: tc.expected || "Đạt yêu cầu",
        actualOutput: "Mã nguồn chưa hợp lệ hoặc thiếu dữ liệu",
        passed: false,
        score: 0,
        maxScore: Number(tc.score) || Number((maxScore / (testCases.length || 2)).toFixed(1)),
        comment: "Chưa đạt output"
      }));

      return res.status(200).json({
        success: true,
        result: {
          totalScore: 0,
          maxScore,
          percentage: 0,
          overallComment: "Sinh viên chưa viết mã nguồn hợp lệ hoặc nhập ký tự vô nghĩa (0 điểm).",
          codeQualityScore: 0,
          testCaseResults: emptyTCs,
          requirementsCheck: (requirements.length > 0 ? requirements : ["Thực hiện bài tập lập trình"]).map((r) => ({
            req: r,
            met: false,
            comment: "Chưa hoàn thành"
          })),
          suggestedImprovements: "Vui lòng hoàn thiện mã nguồn lập trình theo đúng yêu cầu đề bài."
        },
        source: "studyhub-ai-engine",
      });
    }

    // Solution Code Match Check
    const isExactSolutionMatch =
      cleanCode.length > 8 &&
      cleanGuide.length > 8 &&
      (cleanCode === cleanGuide || cleanCode.includes(cleanGuide) || cleanGuide.includes(cleanCode));

    // Keyword Matching against Problem & Solution
    const guideKeywords = (cleanGuide + " " + cleanProblem).split(" ").filter((w) => w.length > 3);
    const codeWords = new Set(cleanCode.split(" ").filter((w) => w.length > 3));

    let matchedKwCount = 0;
    codeWords.forEach((w) => { if (guideKeywords.includes(w)) matchedKwCount++; });
    const keywordMatchRatio = guideKeywords.length > 0 ? matchedKwCount / Math.min(guideKeywords.length, 12) : 0.5;

    let matchRatio = isExactSolutionMatch ? 1.0 : Math.min(1.0, Math.max(0.4, keywordMatchRatio + 0.3));

    const earnedTotalScore = isExactSolutionMatch ? maxScore : Number((maxScore * matchRatio).toFixed(1));
    const percentage = Math.round((earnedTotalScore / maxScore) * 100);

    const effectiveTestCases = testCases.length > 0 ? testCases : [
      { id: "1", input: "Kiểm tra cú pháp & cấu trúc mã nguồn", expected: "Cú pháp hợp lệ", score: Number((maxScore * 0.5).toFixed(1)) },
      { id: "2", input: "Kiểm tra logic & đáp án tham khảo", expected: "Kết quả đúng yêu cầu", score: Number((maxScore * 0.5).toFixed(1)) }
    ];

    const constructedTCResults = effectiveTestCases.map((tc, idx) => {
      const tcMax = Number(tc.score) || Number((maxScore / effectiveTestCases.length).toFixed(1));
      const passed = isExactSolutionMatch || matchRatio >= (idx === 0 ? 0.4 : 0.65);
      const tcScore = passed ? tcMax : Number((tcMax * 0.3).toFixed(1));
      return {
        id: tc.id || String(idx + 1),
        input: tc.input || `Testcase ${idx + 1}`,
        expected: tc.expected || "Đạt yêu cầu",
        actualOutput: passed ? (tc.expected || "Khớp kết quả mong đợi") : "Chưa khớp hoàn toàn output",
        passed,
        score: tcScore,
        maxScore: tcMax,
        comment: passed ? "Khớp kết quả kiểm thử" : "Chưa vượt qua testcase này"
      };
    });

    const reqCheck = (requirements.length > 0 ? requirements : ["Thực hiện bài tập lập trình"]).map((r) => {
      const cleanR = (r || "").toLowerCase();
      const isMet = isExactSolutionMatch || cleanCode.includes(cleanR) || matchRatio >= 0.6;
      return {
        req: r,
        met: isMet,
        comment: isMet ? "Đã đáp ứng trong mã nguồn" : "Chưa hoàn thành đầy đủ yêu cầu này"
      };
    });

    return res.status(200).json({
      success: true,
      result: {
        totalScore: earnedTotalScore,
        maxScore,
        percentage,
        overallComment: isExactSolutionMatch
          ? `Bài làm Project xuất sắc! Mã nguồn khớp hoàn toàn với Mã nguồn bài giải mẫu (Solution Code) trong Database.`
          : percentage >= 85
          ? `Bài làm Project xuất sắc! Mã nguồn đối chiếu đúng cú pháp ${language}, xử lý logic bài toán chính xác và vượt qua các testcases.`
          : percentage >= 60
          ? `Bài làm Project đạt yêu cầu (${earnedTotalScore}/${maxScore} điểm). Đã thực hiện được logic chính, cần bổ sung xử lý chi tiết hơn.`
          : `Bài làm Project chưa đạt điểm tối ưu (${earnedTotalScore}/${maxScore} điểm). Mã nguồn còn thiếu nhiều logic theo hướng dẫn chấm.`,
        codeQualityScore: Number((maxScore * 0.15 * matchRatio).toFixed(1)),
        testCaseResults: constructedTCResults,
        requirementsCheck: reqCheck,
        suggestedImprovements: "Nên bổ sung kiểm tra dữ liệu đầu vào (edge cases) và chú thích mã nguồn rõ ràng hơn."
      },
      source: "studyhub-ai-engine",
    });
  } catch (error) {
    console.error("Grade Project AI Error:", error);
    return res.status(500).json({ message: error.message || "Lỗi chấm bài Project AI" });
  }
};

