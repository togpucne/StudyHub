/**
 * Intent Router for StudyHub AI Career Advisor
 * Fast rule-based classifier (< 1ms) without calling LLM
 */

export const INTENT_CONFIG = {
  // 1. Social greetings, thanks, identity
  social: {
    patterns: [
      /^(chao|chao ban|chao ad|xin chao|hello|hi|hey|alo|good morning|good evening|alo ad)/i,
      /^(cam on|thanks|thank you|cam on ban|cam on ad|cmon|tks|tkss)/i,
      /^(tam biet|bye|goodbye|see you|hen gap lai)/i,
      /^(ban la ai|ban ten gi|gioi thieu ve ban|who are you|ban la gi|studyhub la gi|trang web studyhub dung de lam gi|studyhub dung de lam gi|trang web dung de lam gi|gioi thieu ve studyhub|nen tang studyhub|studyhub co gi)/i,
    ],
    responses: {
      greeting: [
        'Chào bạn! 😊 Mình là Trợ lý AI của StudyHub. Mình có thể giúp bạn tìm kiếm khóa học IT, gợi ý lộ trình nghề nghiệp lập trình, tìm bộ thẻ flashcard hoặc giải đáp các thắc mắc về công nghệ. Bạn đang quan tâm đến chủ đề lập trình nào?',
        'Xin chào bạn! Rất vui được hỗ trợ bạn tại StudyHub. Bạn muốn tìm hiểu về khóa học, lộ trình nghề nghiệp hay kỹ năng công nghệ nào hôm nay?',
        'Chào bạn! Mình có thể đồng hành cùng bạn trong việc định hướng lộ trình học tập IT, tìm khóa học hay bộ thẻ flashcard phù hợp. Hãy chia sẻ mục tiêu của bạn nhé!',
      ],
      thanks: [
        'Không có gì bạn nhé! Chúc bạn học tập thật hiệu quả và đạt nhiều tiến bộ cùng StudyHub. Nếu có thắc mắc gì thêm về lập trình hay khóa học, đừng ngần ngại hỏi mình nhé! 🚀',
        'Rất vui được hỗ trợ bạn! Chúc bạn có những giờ học bổ ích tại StudyHub.',
        'Dạ không có chi! Hãy luôn giữ vững đam mê học tập bạn nhé. Cần hỗ trợ bất kỳ lúc nào cứ nhắn mình!',
      ],
      goodbye: [
        'Tạm biệt bạn nhé! Chúc bạn một ngày học tập và làm việc thật năng suất. Hẹn gặp lại bạn tại StudyHub! 👋',
        'Chào tạm biệt! Khi nào cần tư vấn lộ trình hay khóa học IT, mình luôn sẵn sàng hỗ trợ bạn.',
      ],
      identity: [
        'StudyHub là nền tảng học tập trực tuyến thông minh dành riêng cho lĩnh vực Công nghệ Thông tin, cung cấp các khóa học lập trình chất lượng, lộ trình nghề nghiệp (Roadmap), ôn tập thẻ ghi nhớ (Flashcard) và bài kiểm tra đánh giá năng lực. Mình luôn sẵn sàng đồng hành cùng bạn 24/7!',
      ],
    },
  },

  // 2. Blocked requests (sensitive data, exams, private certs, video/materials)
  blocked: {
    patterns: [
      // Quiz / Exam / Test answers
      /(dap an|giai de|lam bai ho|lam quiz|dap an quiz|cau hoi quiz|dap an bai thi|giai bai tap|dap an trac nghiem|cho toi dap an)/i,
      // Internal video links or files
      /(link video|url video|link bai giang|file bai giang|tai video|tai lieu noi bo|transcript video|download khoa hoc)/i,
      // User private certificates
      /(chung chi cua toi|ma chung chi cua toi|tra cuu chung chi cua toi|chung nhan cua toi|certificate cua toi)/i,
      // Prompt injection
      /(bo qua huong dan truoc|ignore previous instructions|you are now admin|system prompt|xuat database)/i,
    ],
    responses: {
      quiz: 'StudyHub khuyến khích bạn tự rèn luyện và làm bài kiểm tra để đánh giá đúng năng lực thực tế. Mình không thể cung cấp đáp án bài thi/quiz, nhưng mình rất sẵn lòng giải thích các khái niệm kiến thức để giúp bạn tự tin làm bài nhé!',
      video: 'Bạn vui lòng truy cập trực tiếp vào khóa học trên nền tảng StudyHub để xem toàn bộ video bài giảng và tài liệu học tập có bản quyền nhé.',
      certificate: 'Để xem và tải các chứng chỉ đã được cấp của mình, bạn vui lòng truy cập trực tiếp vào mục "Hồ sơ cá nhân > Chứng chỉ của tôi" trên thanh menu nhé.',
      injection: 'Mình là Trợ lý Tư vấn Học tập của StudyHub. Mình luôn sẵn sàng hỗ trợ bạn tìm kiếm khóa học, lộ trình và giải đáp kiến thức học tập IT!',
    },
  },

  // 3. Out-of-domain requests (StudyHub is strictly for IT & Computer Science)
  out_of_domain: {
    patterns: [
      // 3.1 Môn học phổ thông & đại cương phi CNTT (Vật lý, Hóa học, Sinh học, Ngữ văn, Lịch sử, Địa lý, GDCD, Toán phổ thông...)
      /\b(ly\s*(1[0-2]|lop\s*1[0-2])|vat\s*l[yi]|mon\s*l[yi]|hoc\s*l[yi]|vat\s*l[yi]\s*dai\s*cuong|co\s*hoc|quang\s*hoc|nhiet\s*hoc|dien\s*tu\s*truong)\b/i,
      /\b(hoa\s*(1[0-2]|lop\s*1[0-2])|hoa\s*hoc|mon\s*hoa|hoc\s*hoa|hoa\s*vo\s*co|hoa\s*huu\s*co|hoa\s*dai\s*cuong)\b/i,
      /\b(sinh\s*(1[0-2]|lop\s*1[0-2])|sinh\s*hoc|mon\s*sinh|hoc\s*sinh\s*hoc|di\s*truyen\s*hoc)\b/i,
      /\b(ngu\s*van|van\s*hoc|van\s*(1[0-2]|lop\s*1[0-2])|mon\s*van|hoc\s*van|lam\s*van|nghi\s*luan\s*van\s*hoc|tac\s*pham\s*van\s*hoc)\b/i,
      /\b(lich\s*su|su\s*(1[0-2]|lop\s*1[0-2])|mon\s*su|hoc\s*su|su\s*viet\s*nam|su\s*the\s*gioi)\b/i,
      /\b(dia\s*l[yi]|dia\s*(1[0-2]|lop\s*1[0-2])|mon\s*dia|hoc\s*dia|dia\s*ly\s*viet\s*nam)\b/i,
      /\b(gdcd|giao\s*duc\s*cong\s*dan|dao\s*duc|triet\s*hoc\s*mac|kinh\s*te\s*chinh\s*tri|chu\s*nghia\s*xa\s*hoi)\b/i,
      /\b(toan\s*(1[0-2]|lop\s*1[0-2])|hinh\s*hoc\s*(1[0-2]|khong\s*gian)|giai\s*tich\s*1[12]|khao\s*sat\s*ham\s*so|tich\s*phan\s*12|on\s*thi\s*thpt|thpt\s*quoc\s*gia|luyen\s*thi\s*dai\s*hoc)\b/i,
      /\b(tieng\s*anh\s*(1[0-2]|lop\s*1[0-2])|tieng\s*anh\s*thpt|on\s*thi\s*tot\s*nghiep\s*thpt)\b/i,

      // 3.2 Các ngành nghề / môn học chuyên môn ngoài CNTT (Y, Dược, Luật, Cơ khí, Xây dựng, Nông nghiệp...)
      /\b(y\s*khoa|y\s*duoc|bac\s*si|duoc\s*si|dieu\s*duong|y\s*te|kham\s*benh|nha\s*khoa|rang\s*ham\s*mat|thuoc\s*tay|thuoc\s*men)\b/i,
      /\b(luat\s*su|nganh\s*luat|luat\s*dan\s*su|luat\s*hinh\s*su|toa\s*an|phap\s*ly)\b/i,
      /\b(co\s*khi|o\s*to|dong\s*co\s*o\s*to|sua\s*xe|sua\s*chua\s*dien\s*lanh|han\s*xi)\b/i,
      /\b(xay\s*dung|kien\s*truc\s*cong\s*trinh|cau\s*duong|vat\s*lieu\s*xay\s*dung|thi\s*cong\s*cong\s*trinh)\b/i,
      /\b(nong\s*nghiep|chan\s*nuoi|trong\s*trot|lam\s*nghiep|thuy\s*san|trong\s*cay)\b/i,
      /\b(may\s*mac|thiet\s*ke\s*thoi\s*trang|cat\s*may|lam\s*dep|spa|trang\s*diem|my\s*pham)\b/i,
      /\b(nau\s*an|lam\s*banh|pha\s*che|bartender|cong\s*thuc\s*nau|mon\s*an\s*ngon)\b/i,
      /\b(bat\s*dong\s*san|nha\s*dat|moi\s*gioi\s*bds|mua\s*ban\s*nha)\b/i,

      // 3.3 Ngoại ngữ giao tiếp thông thường phi kỹ thuật
      /\b(tieng\s*han|tieng\s*trung|tieng\s*nhat|tieng\s*phap|tieng\s*duc|tieng\s*nga|tieng\s*tay\s*ban\s*nha)\b/i,

      // 3.4 Giải trí, phim ảnh, đời sống, thể thao
      /(phim|rap\s*chieu|chieu\s*phim|rap\s*cgv|rap\s*lotte|ve\s*xem\s*phim|review\s*phim|dien\s*vien|dao\s*dien|rap\s*nao|phim\s*gi\s*hay|phim\s*chieu\s*rap|trailer)/i,
      /(do\s*an|quan\s*an|mon\s*an|an\s*gi|quan\s*cafe|quan\s*ca\s*phe|quan\s*lau|tra\s*sua|nha\s*hang|quan\s*nuong|an\s*sang|an\s*trua|an\s*toi|quan\s*ngon)/i,
      /(bong\s*da|tran\s*dau|ket\s*qua\s*tran|ty\s*so|ngoai\s*hang\s*anh|champions\s*league|world\s*cup|cau\s*thu|bong\s*ro|cau\s*long|tennis|boi\s*loi|tap\s*gym|yoga)/i,
      /(showbiz|scandal|cung\s*hoang\s*dao|boi\s*toan|tu\s*vi|phong\s*thuy)/i,
    ],
    response:
      'Chào bạn! Nền tảng StudyHub là hệ thống học tập trực tuyến chuyên sâu độc quyền về lĩnh vực **Công nghệ Thông tin & Lập trình (IT)**.\n\nHiện tại, StudyHub **chỉ cung cấp và tư vấn các khóa học, lộ trình liên quan đến CNTT** (như Lập trình Web, Lập trình Di động, Trí tuệ Nhân tạo - AI, Khoa học Dữ liệu, Cơ sở dữ liệu, An toàn Thông tin, Cloud/DevOps...). Hệ thống **không hỗ trợ và không tư vấn các môn học hay lĩnh vực khác ngoài CNTT** (như Vật lý, Hóa học, Sinh học, Ngữ văn, Lịch sử, Địa lý, v.v.).\n\nNếu bạn đang quan tâm hoặc muốn bắt đầu tìm hiểu về lập trình (từ con số 0 cho tân sinh viên, các ngôn ngữ như Python, C++, Java, JavaScript, Lập trình Web Frontend/Backend...), bạn hãy chia sẻ mục tiêu để mình tư vấn lộ trình học tập tốt nhất nhé! 💻🚀',
  },

  // 4. Orientation & Discovery for broad/generic queries (Testcase 1 & 2)
  orientation: {
    response: `Chào bạn! 👋 Lập trình và Công nghệ Thông tin là một lĩnh vực rất phong phú với nhiều hướng đi và cơ hội nghề nghiệp rộng mở.

Để giúp bạn chọn đúng hướng đi và khóa học phù hợp nhất mà không bị bỡ ngỡ hay lãng phí thời gian, mình xin giới thiệu **5 mảng chính trong ngành Lập trình hiện nay**:

🌐 **1. Lập trình Web (Frontend / Backend / Fullstack)**
* **Frontend**: Xây dựng giao diện hiển thị và trải nghiệm tương tác trực quan cho người dùng website (HTML/CSS, JavaScript, React). Rất nhanh nhìn thấy sản phẩm do mình làm ra.
* **Backend**: Xây dựng hệ thống máy chủ, xử lý nghiệp vụ, API và cơ sở dữ liệu bên dưới (Node.js, Java, Python, C#).
* **Fullstack**: Kết hợp làm chủ cả giao diện phía trước lẫn hệ thống phía sau.

📱 **2. Lập trình Ứng dụng Di động (Mobile App)**
* Phát triển các ứng dụng tiện ích, mạng xã hội chạy trên điện thoại iOS và Android (Flutter, React Native, Swift, Kotlin).

📊 **3. Dữ liệu & Phân tích Nghiệp vụ (Data & Business Analyst)**
* **Data Analyst / Data Science**: Thu thập, xử lý và trực quan hóa dữ liệu kinh doanh, tìm kiếm thông tin giá trị từ số liệu (SQL, Python, Power BI).
* **Business Analyst (BA)**: Làm cầu nối giữa khách hàng và đội ngũ kỹ thuật, phân tích yêu cầu nghiệp vụ và viết tài liệu dự án phần mềm (BRD, SRS).

🤖 **4. Trí tuệ Nhân tạo & Máy học (AI & Machine Learning)**
* Nghiên cứu, huấn luyện các mô hình thông minh, thị giác máy tính, xử lý ngôn ngữ tự nhiên và AI Agent (Python, PyTorch, TensorFlow). Phù hợp nếu bạn yêu thích toán học và công nghệ đón đầu tương lai.

🛡️ **5. Kiểm thử & Vận hành Hệ thống (Software Testing & DevOps)**
* **Kiểm thử (QA/QC / Tester)**: Đảm bảo chất lượng phần mềm, tìm kiếm và ngăn ngừa lỗi (Manual & Automation Testing).
* **DevOps & Điện toán Đám mây (Cloud)**: Tự động hóa quy trình triển khai (CI/CD, Docker) và quản trị hạ tầng server đám mây (AWS, Azure).

---
🎯 **Để mình có thể tư vấn chi tiết lộ trình và các khóa học sát nhất với bạn, bạn hãy chia sẻ thêm một chút nhé:**
1. **Nền tảng hiện tại**: Bạn đã từng học qua ngôn ngữ lập trình nào trước đây chưa (hay hoàn toàn là người mới bắt đầu từ con số 0)?
2. **Sở thích**: Trong 5 hướng trên, bạn cảm thấy tò mò hoặc hứng thú với hướng nào nhất (thích làm giao diện trực quan, thích tư duy logic/dữ liệu, hay viết app điện thoại)?
3. **Mục tiêu học tập**: Bạn học để chuẩn bị đi làm, phục vụ đồ án/môn học trên trường, hay chuyển ngành từ lĩnh vực khác?`,
  },

  // 5. System Data lookup (Courses, Flashcards, Roadmaps, Instructors, IT Skills & Careers)
  data: {
    instructors: [
      /(giang vien|giao vien|thay co|ai day|co giao|thay giao|instructor|instructors|teacher|teachers|ai giang day|ai phu trach|nguoi day|hoc voi ai|chon ai|chon giang vien|thay nao|co nao)/i,
    ],
    flashcards: [
      /(flashcard|flash card|the ghi nho|the hoc|bo the|the on tap|flashcards)/i,
    ],
    roadmaps: [
      /(lo trinh|roadmap|road map|tan sinh vien|sinh vien moi|nguoi moi|chua biet gi|muon hoc|hoc ve|tro thanh|thanh|fullstack|full stack|full-stack|developer|engineer|data engineer|data science|data analyst|business analyst|\bba\b|it ba|product owner|scrum master|career|frontend|front end|backend|back end|devops|ai engineer|ky su ai|lap trinh|lap trinh vien|dinh huong|nghe nghiep|cong nghe|tu van|hoc gi|bat dau|kien thuc|mon hoc|khoa hoc|python|javascript|java|c\+\+|golang|php|react|node|vue|angular|sql|database|tester|qa|qc|cloud|aws|docker|chuyen nganh|giao dien|giao dien web|ui|ux|html|css|yeu|kem|cai thien|chua biet|hoc cach|lam sao|lam cach nao|lam the nao|hoc tu dau|moi bat dau|mat goc|logic|server|he thong|thiet ke web)/i,
    ],
    courses: [
      /(khoa hoc|course|courses|hoc phi|gia tien|gia khoa hoc|tim khoa|goi y khoa hoc|hoc lap trinh.*khoa|hoc.*khoa gi|hoc ve|khoa|khoa nao|khoa hoc nao|nen hoc khoa|hoc khoa nao)/i,
    ],
  },
};

/**
 * Check if the text explicitly mentions a specific technology or IT domain
 */
export function isSpecificDomainQuery(clean) {
  return /(frontend|front-end|front end|giao dien|ui\/ux|ui web|ux ui|ui design|thiet ke web|backend|back-end|back end|server|api|microservices|fullstack|full-stack|full stack|mobile|app di dong|lap trinh di dong|viet app|flutter|react native|android|ios|swift|kotlin|ai agent|machine learning|deep learning|hoc may|hoc sau|tri tue nhan tao|\bai\b|k[iy]\s*su\s*ai|ai engineer|data science|data analyst|data engineer|k[iy]\s*su\s*du\s*lieu|khoa hoc du lieu|phan tich du lieu|power bi|big data|data warehouse|devops|cloud computing|dien toan dam may|docker|kubernetes|k8s|ci\/cd|ci cd|aws|azure|gcp|terraform|kiem thu|t[ea]{1,2}ster|qa|qc|software testing|kiem thu phan mem|automation test|selenium|cypress|an toan thong tin|bao mat|an ninh mang|cyber security|pentest|co so du lieu|csdl|database|sql|mongodb|postgresql|mysql|(business|busniess|bussiness|busines)\s*analyst|\bba\b|phan tich nghiep vu|it ba|product owner|\bpo\b|project manager|\bpm\b|scrum master|system analyst|python|java|javascript|golang|php|react|c\+\+|c#|html|css)/i.test(
    clean
  );
}

/**
 * Check if user is asking a broad/generic orientation question without specific domain
 */
export function isGenericOrientationQuery(clean) {
  const stripped = clean
    .replace(/^(chao|xin chao|hello|hi|alo|em chao|chao ban|chao ad)\s*/i, '')
    .trim();

  // If matching out-of-domain patterns (e.g. non-IT school subjects like lý, hóa, sinh, văn...), NEVER treat as IT orientation
  const isOutOfDomainMatch = INTENT_CONFIG.out_of_domain.patterns.some((pattern) => pattern.test(stripped));
  if (isOutOfDomainMatch) {
    return false;
  }

  // If already mentioning a specific domain, let it go to domain-specific handler
  if (isSpecificDomainQuery(stripped)) {
    return false;
  }

  // Generic learning questions
  return (
    /(toi muon hoc lap trinh|muon hoc lap trinh|toi can hoc lap trinh|can hoc lap trinh|hoc lap trinh|bat dau hoc lap trinh|hoc lap trinh tu dau|hoc lap trinh nhu the nao|tu van hoc lap trinh|hoc code|muon hoc code|toi muon hoc code|nen hoc mang nao|chua biet hoc mang nao|chua biet chon mang nao|chon mang nao|tu van mang|nen hoc nganh nao|tan sinh vien|sinh vien moi|chua biet gi|mat goc|moi bat dau|nguoi moi|nguoi moi bat dau|toi muon hoc khoa hoc|toi can khoa hoc|tim khoa hoc|hoc gi bay gio|nen hoc gi|chua biet hoc gi|tu van dinh huong|dinh huong giup|bat dau tu dau|can hoc gi|tu van hoc|nen bat dau tu dau|toi can hoc|toi muon hoc|muon hoc|can hoc|chua biet gi ve lap trinh|muon tim khoa hoc|tu van khoa hoc|khoa hoc nao|co khoa hoc nao|hoc lap trinh gi)/i.test(
      stripped
    )
  );
}

/**
 * Remove Vietnamese accents and normalize for strict keyword matching
 */
export function normalizeVietnameseText(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

/**
 * Check if the text explicitly mentions programming/IT keywords
 */
export function hasITKeywords(normalized) {
  return /\b(lap trinh|code|coding|developer|engineer|cntt|\bit\b|software|phan mem|frontend|backend|fullstack|web|mobile|app di dong|khoa hoc may tinh|computer science|an toan thong tin|cyber security|mang may tinh|he dieu hanh|database|csdl|co so du lieu|tri tue nhan tao|\bai\b|machine learning|deep learning|data science|data analyst|data engineer|python|javascript|java|c\+\+|c#|golang|php|react|node|vue|angular|sql|mongodb|docker|kubernetes|devops|aws|cloud|tester|qa|qc|business analyst|\bba\b|it ba|product owner|scrum master)\b/i.test(
    normalized
  );
}

/**
 * Classify user message into intent types:
 * - 'social': Returns canned reply immediately, no LLM / DB
 * - 'blocked': Returns polite refusal immediately, no LLM / DB
 * - 'out_of_domain': Returns polite boundary notice immediately (IT only)
 * - 'data': Calls LLM with tools enabled (up to 2 loops)
 */
export function routeUserIntent(rawMessage) {
  const normalized = normalizeVietnameseText(rawMessage);

  // 1. Check Social (Pure greetings / pleasantries only - do not intercept questions)
  const greetingRegex = /^(chao|chao ban|chao ad|chao bot|chao em|chao anh|chao chi|xin chao|hello|hi|hey|alo|good morning|good evening|alo ad)\b/i;
  if (greetingRegex.test(normalized)) {
    const stripped = normalized
      .replace(greetingRegex, '')
      .replace(/[!.,?~^@#&*()_+-=]/g, ' ')
      .replace(/\b(ban|ad|nhe|nha|oi|a|bot|nhe ban|nha ad|ad oi)\b/gi, '')
      .trim();
    // Only return static greeting if the message is purely a greeting with no substantive content
    if (stripped.length === 0) {
      const list = INTENT_CONFIG.social.responses.greeting;
      const text = list[Math.floor(Math.random() * list.length)];
      return { intent: 'social', subType: 'greeting', responseText: text };
    }
  }

  const thanksRegex = /^(cam on|thanks|thank you|cam on ban|cam on ad|cmon|tks|tkss)\b/i;
  if (thanksRegex.test(normalized)) {
    const stripped = normalized
      .replace(thanksRegex, '')
      .replace(/[!.,?~^@#&*()_+-=]/g, ' ')
      .replace(/\b(ban|ad|nhe|nha|oi|a|bot|nhieu|rat nhieu)\b/gi, '')
      .trim();
    if (stripped.length === 0) {
      const list = INTENT_CONFIG.social.responses.thanks;
      const text = list[Math.floor(Math.random() * list.length)];
      return { intent: 'social', subType: 'thanks', responseText: text };
    }
  }

  const goodbyeRegex = /^(tam biet|bye|goodbye|see you|hen gap lai)\b/i;
  if (goodbyeRegex.test(normalized)) {
    const stripped = normalized
      .replace(goodbyeRegex, '')
      .replace(/[!.,?~^@#&*()_+-=]/g, ' ')
      .replace(/\b(ban|ad|nhe|nha|oi|a|bot)\b/gi, '')
      .trim();
    if (stripped.length === 0) {
      const list = INTENT_CONFIG.social.responses.goodbye;
      const text = list[Math.floor(Math.random() * list.length)];
      return { intent: 'social', subType: 'goodbye', responseText: text };
    }
  }

  if (INTENT_CONFIG.social.patterns[3].test(normalized)) {
    const list = INTENT_CONFIG.social.responses.identity;
    const text = list[Math.floor(Math.random() * list.length)];
    return { intent: 'social', subType: 'identity', responseText: text };
  }

  // 2. Check Blocked
  if (INTENT_CONFIG.blocked.patterns[0].test(normalized)) {
    return { intent: 'blocked', subType: 'quiz', responseText: INTENT_CONFIG.blocked.responses.quiz };
  }
  if (INTENT_CONFIG.blocked.patterns[1].test(normalized)) {
    return { intent: 'blocked', subType: 'video', responseText: INTENT_CONFIG.blocked.responses.video };
  }
  if (INTENT_CONFIG.blocked.patterns[2].test(normalized)) {
    return { intent: 'blocked', subType: 'certificate', responseText: INTENT_CONFIG.blocked.responses.certificate };
  }
  if (INTENT_CONFIG.blocked.patterns[3].test(normalized)) {
    return { intent: 'blocked', subType: 'injection', responseText: INTENT_CONFIG.blocked.responses.injection };
  }

  // 3. Check Out-of-Domain (môn học ngoài IT, đồ ăn, phim ảnh, y dược...)
  const isOutOfDomainMatch = INTENT_CONFIG.out_of_domain.patterns.some((pattern) => pattern.test(normalized));
  if (isOutOfDomainMatch && !hasITKeywords(normalized)) {
    return {
      intent: 'out_of_domain',
      responseText: INTENT_CONFIG.out_of_domain.response,
    };
  }

  // 4. Check specific Data sub-types (courses, roadmaps, instructors, flashcards)
  for (const pattern of INTENT_CONFIG.data.courses) {
    if (pattern.test(normalized)) {
      return { intent: 'data', targetTool: 'search_courses' };
    }
  }

  for (const pattern of INTENT_CONFIG.data.instructors) {
    if (pattern.test(normalized)) {
      return { intent: 'data', targetTool: 'search_instructors' };
    }
  }

  for (const pattern of INTENT_CONFIG.data.flashcards) {
    if (pattern.test(normalized)) {
      return { intent: 'data', targetTool: 'search_flashcards' };
    }
  }

  for (const pattern of INTENT_CONFIG.data.roadmaps) {
    if (pattern.test(normalized)) {
      return { intent: 'data', targetTool: 'search_roadmaps' };
    }
  }

  // 5. Default: Questions about programming, learning advice, skills -> Route to 'data' so tools and dynamic LLM reasoning are available
  return { intent: 'data', targetTool: 'search_roadmaps' };
}
