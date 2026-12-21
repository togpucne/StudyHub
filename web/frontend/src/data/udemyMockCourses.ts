import type { UdemyCourse } from "@/types";

export const udemyCourses: UdemyCourse[] = [
  {
    id: "frontend-html-mastery",
    title: "Lập trình Web Frontend từ Số 0: HTML5, CSS3 & JavaScript Hiện Đại",
    subtitle: "Khóa học thực chiến xây dựng giao diện web từ cơ bản đến nâng cao, làm chủ HTML semantic, Flexbox, Grid và Responsive",
    description: "Khóa học toàn diện trang bị cho bạn nền tảng vững chắc nhất về phát triển Frontend. Học viên sẽ được thực hành qua các bài học văn bản chi tiết, code trực tiếp và các bài giảng video minh họa sinh động.",
    category: "Phát triển web",
    subCategory: "Lập trình Frontend",
    level: "Sơ cấp",
    language: "Tiếng Việt",
    duration: "6 phần • 32 bài giảng",
    totalHours: "12.5 giờ",
    price: 399000,
    originalPrice: 1699000,
    isFree: false,
    badge: "Bán chạy nhất",
    rating: 4.9,
    ratingCount: 342,
    studentsCount: 2480,
    thumbnail: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
    status: "published",
    instructorName: "Nguyễn Trọng Phúc",
    instructorTitle: "Senior Frontend Engineer & Instructor",
    instructorAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80",
    instructorBio: "Kỹ sư phần mềm với hơn 8 năm kinh nghiệm xây dựng hệ thống Frontend quy mô lớn tại các công ty công nghệ hàng đầu.",
    welcomeMessage: "Chào mừng bạn đến với khóa học Lập trình Web Frontend! Hãy bắt đầu với bài học HTML cơ bản đầu tiên và thực hành từng bước nhé.",
    congratulationsMessage: "Xuất sắc! Bạn đã hoàn thành toàn bộ khóa học Frontend và nắm vững kiến thức nền tảng vững vàng.",
    primaryTopic: "HTML, CSS & Phát triển Frontend",
    whatYouWillLearn: [
      "Hiểu rõ bản chất HTML (HyperText Markup Language) và cấu trúc cây DOM",
      "Sử dụng thành thạo các thẻ tiêu đề, đoạn văn, danh sách, hình ảnh và liên kết",
      "Thiết kế giao diện hiện đại với CSS Flexbox, Grid và Responsive Design",
      "Tự tay xây dựng hoàn chỉnh trang web đầu tiên chuẩn W3C",
      "Nắm vững kỹ năng debug và tối ưu hóa SEO on-page với semantic tags"
    ],
    requirements: [
      "Không cần kinh nghiệm lập trình trước đó. Bạn sẽ học mọi thứ mà bạn cần biết từ đầu",
      "Máy tính (Windows/Mac/Linux) có cài đặt trình duyệt web và kết nối Internet",
      "Tinh thần sẵn sàng học hỏi và thực hành gõ code thực tế"
    ],
    targetAudience: [
      "Người mới bắt đầu muốn theo đuổi sự nghiệp lập trình viên Frontend",
      "Sinh viên ngành CNTT muốn củng cố kiến thức nền tảng vững chắc",
      "Marketers, Designers muốn hiểu rõ cấu trúc web để tùy biến landing page"
    ],
    sections: [
      {
        id: "sec-html-1",
        title: "Chương 1: Học Frontend",
        order: 1,
        lectures: [
          {
            id: "lec-html-1",
            title: "Bài 1: HTML cơ bản",
            duration: "8:00",
            durationSeconds: 480,
            videoUrl: "",
            type: "article",
            isPreview: true,
            completed: false,
            articleContent: `# Lập trình JavaScript cơ bản

JavaScript là ngôn ngữ lập trình phổ biến được sử dụng để xây dựng các trang web có tính tương tác. Khóa học giúp người học làm quen với JavaScript từ những kiến thức nền tảng đến cách xây dựng các chương trình đơn giản.

## 1. Giới thiệu về JavaScript

JavaScript là ngôn ngữ lập trình được sử dụng phổ biến trong phát triển web. Người học sẽ tìm hiểu JavaScript là gì, được sử dụng ở đâu và cách thiết lập môi trường để bắt đầu lập trình.

## 2. Biến và kiểu dữ liệu

Trong JavaScript, biến được sử dụng để lưu trữ dữ liệu trong chương trình. Người học sẽ tìm hiểu cách khai báo biến với \`let\`, \`const\` và các kiểu dữ liệu cơ bản như String, Number, Boolean.

Ví dụ:

\`\`\`javascript
const name = "StudyHub";
let age = 20;
let isStudent = true;

console.log(name);
console.log(age);
console.log(isStudent);
\`\`\`

## 3. Câu điều kiện và vòng lặp

Câu điều kiện giúp chương trình đưa ra quyết định dựa trên một điều kiện cụ thể. Vòng lặp cho phép thực hiện một đoạn code nhiều lần mà không cần viết lại nhiều lần.

Ví dụ:

\`\`\`javascript
const score = 8;

if (score >= 5) {
    console.log("Bạn đã đạt!");
} else {
    console.log("Bạn chưa đạt!");
}

for (let i = 1; i <= 5; i++) {
    console.log("Lần lặp:", i);
}
\`\`\`
`,
            resources: [
              { id: "res-html-1", title: "Tài liệu HTML5 CheatSheet.pdf", type: "pdf", size: "1.5 MB" }
            ]
          },
          {
            id: "lec-html-2",
            title: "Bài 2: Hướng dẫn thực hành qua Video (YouTube)",
            duration: "12:30",
            durationSeconds: 750,
            videoUrl: "https://www.youtube.com/watch?v=kUMe1FH4CHE",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          },
          {
            id: "lec-html-3",
            title: "Bài 3: Các thẻ ngữ nghĩa Semantic Tags (header, nav, main, footer)",
            duration: "10:00",
            durationSeconds: 600,
            videoUrl: "",
            type: "article",
            isPreview: false,
            completed: false,
            articleContent: `Semantic HTML là việc sử dụng các thẻ HTML có ý nghĩa rõ ràng đối với cả trình duyệt và nhà phát triển (developer).

Các thẻ Semantic thông dụng:
- \`<header>\`: Phần đầu trang hoặc đầu của một section
- \`<nav>\`: Thanh điều hướng chứa các liên kết
- \`<main>\`: Nội dung chính yếu duy nhất của trang
- \`<article>\`: Một khối bài viết độc lập
- \`<section>\`: Một phân đoạn nội dung theo chủ đề
- \`<aside>\`: Thanh bên bổ trợ thông tin
- \`<footer>\`: Phần chân trang bản quyền & liên hệ

Lợi ích của Semantic HTML:
1. Tối ưu SEO vượt bậc cho các công cụ tìm kiếm Google
2. Hỗ trợ Accessibility (khả năng tiếp cận) cho người khiếm thị sử dụng screen reader
3. Code sạch sẽ, dễ bảo trì và đọc hiểu trong dự án nhóm.
`
          }
        ]
      },
      {
        id: "sec-html-2",
        title: "Chương 2: Làm chủ CSS & Bố cục hiện đại",
        order: 2,
        lectures: [
          {
            id: "lec-css-1",
            title: "Bài 1: Tổng quan CSS Box Model & Selectors",
            duration: "15:00",
            durationSeconds: 900,
            videoUrl: "https://www.youtube.com/watch?v=1PnVor36_40",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-css-2",
            title: "Bài 2: Hướng dẫn toàn diện CSS Flexbox",
            duration: "12:00",
            durationSeconds: 720,
            videoUrl: "",
            type: "article",
            isPreview: false,
            completed: false,
            articleContent: `CSS Flexbox (Flexible Box Layout) là công cụ bố cục 1 chiều cực kỳ mạnh mẽ giúp bạn căn chỉnh các phần tử linh hoạt theo hàng (row) hoặc cột (column).

Các thuộc tính Flex Container quan trọng:
- \`display: flex;\` : Kích hoạt chế độ Flexbox
- \`justify-content: center | space-between | flex-start | flex-end;\` : Căn chỉnh theo trục chính (Main Axis)
- \`align-items: center | stretch | flex-start;\` : Căn chỉnh theo trục vuông góc (Cross Axis)
- \`flex-direction: row | column;\` : Hướng sắp xếp
- \`gap: 16px;\` : Khoảng cách giữa các phần tử flex items
`
          }
        ]
      }
    ]
  },
  {
    id: "figma-marketing",
    title: "Figmarketing | Khoá học figma dành cho thiết kế marketing",
    subtitle: "Khoá học figma để làm thiết kế phục vụ marketing giúp giảm đến gần 60% công sức và thời gian",
    description: "Khóa học thực chiến giúp các marketer, designer, content creator và doanh nghiệp làm chủ công cụ Figma từ cơ sở đến nâng cao để tự tay thiết kế banner, poster, visual ads, social posts và landing page chuyển đổi cao.",
    category: "Thiết kế",
    subCategory: "Công cụ thiết kế > Figma",
    level: "Tất cả cấp độ",
    language: "Tiếng Việt",
    duration: "10 phần • 43 bài giảng",
    totalHours: "2 giờ 26 phút",
    price: 399000,
    originalPrice: 1699000,
    isFree: false,
    badge: "Cao cấp",
    rating: 4.7,
    ratingCount: 178,
    studentsCount: 1292,
    thumbnail: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    status: "published",
    instructorName: "TELOS Academy, Lưu Trọng Nhân",
    instructorTitle: "Creative Director & Lead Product Designer",
    instructorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
    instructorBio: "TELOS Academy là học viện chuyên đào tạo thiết kế đồ họa, UI/UX và thiết kế thực chiến phục vụ marketing số 1 Việt Nam. Thầy Lưu Trọng Nhân có hơn 9 năm kinh nghiệm làm Art Director tại các agency đa quốc gia.",
    whatYouWillLearn: [
      "Hiểu được nền tảng về Figma và đưa vào ứng dụng cho thiết kế Graphic đơn giản",
      "Tiếp nhận được thiết kế trên Figma và thừa hưởng để phát triển tiếp",
      "Thiết kế được các dạng hình đơn giản phục vụ marketing như banner, poster, social post...",
      "Tiết kiệm 50-60% thời gian và công sức cho những task về thiết kế khi dùng figma",
      "Có nguồn tài nguyên cực kì phong phú và cộng đồng học tập cực kì tích cực hỗ trợ trọn đời",
      "Cơ hội tiếp cận các dịch vụ thiết kế chuẩn chỉnh và tinh gọn hàng đầu từ TELOS"
    ],
    requirements: [
      "Máy tính (Windows/Mac) có kết nối Internet",
      "Tài khoản Figma miễn phí (sẽ được hướng dẫn tạo trong khóa học)",
      "Không cần có nền tảng thiết kế trước đó, phù hợp hoàn toàn cho người mới bắt đầu"
    ],
    targetAudience: [
      "Marketers, Content Creators, Social Media Specialist muốn tự làm visual đẹp mắt",
      "Chủ doanh nghiệp nhỏ, Freelancers muốn tối ưu chi phí thiết kế",
      "Những ai muốn chuyển ngành sang UI/UX và thiết kế đồ họa"
    ],
    sections: [
      {
        id: "sec-1",
        title: "Tổng quan",
        order: 1,
        lectures: [
          {
            id: "lec-1-1",
            title: "Tổng quan về khoá học",
            duration: "4:14",
            durationSeconds: 254,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: [
              { id: "res-1", title: "Slide Tổng quan khóa học.pdf", type: "pdf", size: "2.4 MB" },
              { id: "res-2", title: "Bộ Template Figma Marketing.zip", type: "zip", size: "18.5 MB" }
            ]
          },
          {
            id: "lec-1-2",
            title: "Tổng quan về phần mềm Figma",
            duration: "1:58",
            durationSeconds: 118,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          },
          {
            id: "lec-1-3",
            title: "Cài đặt & thiết lập không gian làm việc",
            duration: "3:10",
            durationSeconds: 190,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          }
        ]
      },
      {
        id: "sec-2",
        title: "Công cụ chính yếu",
        order: 2,
        lectures: [
          {
            id: "lec-2-1",
            title: "Khung Frame vs Group: Bản chất và cách ứng dụng",
            duration: "7:20",
            durationSeconds: 440,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: [{ id: "res-3", title: "Cheat Sheet Phím tắt Figma.pdf", type: "pdf", size: "1.1 MB" }]
          },
          {
            id: "lec-2-2",
            title: "Vector Network & Pen Tool: Vẽ icon và hình khối marketing",
            duration: "8:15",
            durationSeconds: 495,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-2-3",
            title: "Auto Layout đỉnh cao: Tự động co giãn theo kích thước",
            duration: "10:30",
            durationSeconds: 630,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-2-4",
            title: "Typography & Text Styles trong thiết kế chuyển đổi",
            duration: "4:25",
            durationSeconds: 265,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          }
        ]
      },
      {
        id: "sec-3",
        title: "Thừa hưởng thiết kế & Thư viện",
        order: 3,
        lectures: [
          {
            id: "lec-3-1",
            title: "Cách khai thác Figma Community lấy template triệu đô",
            duration: "3:40",
            durationSeconds: 220,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-3-2",
            title: "Top 10 Plugins tăng tốc 5x công việc cho Marketer",
            duration: "4:15",
            durationSeconds: 255,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackSeeTheWorld.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-3-3",
            title: "Export đa định dạng (PNG, JPG, SVG, PDF) chuẩn in ấn & digital",
            duration: "3:05",
            durationSeconds: 185,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          }
        ]
      },
      {
        id: "sec-4",
        title: "Hệ thống hoá & Style Guide",
        order: 4,
        lectures: [
          {
            id: "lec-4-1",
            title: "Xây dựng Color Palette và Brand Guideline trên Figma",
            duration: "5:10",
            durationSeconds: 310,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-4-2",
            title: "Tạo Components & Variants linh hoạt cho nút bấm và card",
            duration: "6:50",
            durationSeconds: 410,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WhatCarCanYouGetForAGrand.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          }
        ]
      },
      {
        id: "sec-5",
        title: "Thực hành & Trắc nghiệm kiểm tra năng lực",
        order: 5,
        lectures: [
          {
            id: "lec-5-1",
            title: "Thực hành: Thiết kế trọn bộ 3 banner quảng cáo Facebook Ads",
            duration: "12:30",
            durationSeconds: 750,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: [{ id: "res-4", title: "Project_File_FacebookAds.fig", type: "code", size: "4.8 MB" }]
          },
          {
            id: "lec-5-2",
            title: "Trắc nghiệm kiểm tra kiến thức Figma & Design System",
            duration: "10:00",
            durationSeconds: 600,
            videoUrl: "",
            type: "quiz",
            isPreview: false,
            completed: false,
            quizQuestions: [
              {
                id: "q1",
                question: "Tính năng nào trong Figma giúp các phần tử bên trong tự động co giãn và căn chỉnh khoảng cách khi nội dung thay đổi?",
                options: ["Auto Layout", "Constraints", "Smart Animate", "Vector Networks"],
                correctAnswer: 0,
                explanation: "Auto Layout là tính năng mạnh mẽ nhất của Figma cho phép tự động căn chỉnh padding, spacing và co giãn frame khi thay đổi nội dung chữ hoặc kích thước."
              },
              {
                id: "q2",
                question: "Sự khác biệt cốt lõi giữa Frame và Group trong Figma là gì?",
                options: [
                  "Frame có thể chứa Layout Grids, Auto Layout và Clip Content còn Group thì không",
                  "Group có thể đổi màu nền còn Frame thì không",
                  "Frame chỉ dùng cho mobile app",
                  "Không có sự khác biệt nào"
                ],
                correctAnswer: 0,
                explanation: "Frame trong Figma hoạt động giống như một chiếc khung HTML độc lập có thể thiết lập layout, grid, auto-layout và clip content."
              },
              {
                id: "q3",
                question: "Để tái sử dụng một thành phần giao diện nhiều lần mà khi sửa bản gốc thì các bản sao tự động cập nhật, ta sử dụng tính năng gì?",
                options: ["Components (Thành phần mẫu)", "Duplicate (Nhân bản)", "Rasterize", "Flatten Selection"],
                correctAnswer: 0,
                explanation: "Components (Main Component và Instances) cho phép bạn quản lý và đồng bộ thiết kế toàn hệ thống một cách nhất quán."
              }
            ]
          }
        ]
      }
    ],
    reviews: [
      {
        id: "rev-1",
        userName: "Trần Bảo Ngọc",
        userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
        rating: 5,
        comment: "Khóa học cực kỳ bổ ích! Mình là Content Marketer trước đây toàn phải nhờ designer làm banner mất cả buổi, giờ tự tay làm bằng Figma chỉ mất 10 phút.",
        createdAt: "2026-08-01T10:00:00Z"
      },
      {
        id: "rev-2",
        userName: "Lê Hoàng Nam",
        userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
        rating: 5,
        comment: "Giảng viên Lưu Trọng Nhân giảng rất cuốn, Auto Layout được giải thích tường tận dễ hiểu nhất từ trước đến nay.",
        createdAt: "2026-07-28T14:30:00Z"
      },
      {
        id: "rev-3",
        userName: "Vũ Minh Anh",
        userAvatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&auto=format&fit=crop&q=80",
        rating: 4.5,
        comment: "Tài nguyên tặng kèm rất giá trị, tải về dùng ngay cho các chiến dịch marketing được luôn.",
        createdAt: "2026-07-20T09:15:00Z"
      }
    ]
  },
  {
    id: "data-analyst-skillpath",
    title: "Data Analyst Skillpath: Zero to Hero in Excel, SQL & Python",
    subtitle: "Trở thành chuyên viên phân tích dữ liệu thực chiến với lộ trình toàn diện từ Excel, SQL đến Python và Power BI",
    description: "Lộ trình đào tạo chuẩn Data Analyst trang bị cho bạn tư duy phân tích dữ liệu, xử lý dữ liệu lớn với SQL, trực quan hóa với Tableau và Power BI, và tự động hóa quy trình với Python.",
    category: "CNTT & Phần mềm",
    subCategory: "Phân tích dữ liệu > Data Analyst",
    level: "Tất cả cấp độ",
    language: "Tiếng Việt",
    duration: "14 phần • 68 bài giảng",
    totalHours: "18.5 giờ",
    price: 289000,
    originalPrice: 1519000,
    isFree: false,
    badge: "Bán chạy nhất",
    rating: 4.5,
    ratingCount: 7998,
    studentsCount: 32500,
    thumbnail: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    status: "published",
    instructorName: "Start-Tech Academy, Abhishek Bansal",
    instructorTitle: "Senior Data Scientist & Analytics Consultant",
    instructorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
    instructorBio: "Start-Tech Academy là đơn vị đào tạo dữ liệu hàng đầu thế giới với hơn 500,000 học viên tại 160 quốc gia.",
    whatYouWillLearn: [
      "Nắm vững các hàm nâng cao trong Excel: VLOOKUP, INDEX-MATCH, Pivot Table và Power Query",
      "Viết truy vấn SQL phức tạp với JOIN, Subquery, Window Functions và CTEs",
      "Làm chủ thư viện Python cho Data: Pandas, NumPy, Matplotlib và Seaborn",
      "Xây dựng Dashboard trực quan, tương tác cao trên Tableau và Power BI"
    ],
    requirements: [
      "Không yêu cầu kinh nghiệm lập trình trước đó",
      "Cần máy tính cài đặt Excel, Python (Anaconda) và PostgreSQL miễn phí"
    ],
    targetAudience: [
      "Sinh viên hoặc người đi làm muốn chuyển ngành sang Data Analytics / Business Analytics",
      "Nhân viên văn phòng muốn tối ưu công việc phân tích báo cáo"
    ],
    sections: [
      {
        id: "sec-da-1",
        title: "Tổng quan về nghề Data Analyst",
        order: 1,
        lectures: [
          {
            id: "lec-da-1-1",
            title: "Lộ trình từ con số 0 trở thành Data Analyst",
            duration: "12:15",
            durationSeconds: 735,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          },
          {
            id: "lec-da-1-2",
            title: "Tổng quan các công cụ: Excel, SQL, Python & BI",
            duration: "15:40",
            durationSeconds: 940,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          }
        ]
      },
      {
        id: "sec-da-2",
        title: "SQL nâng cao cho phân tích dữ liệu",
        order: 2,
        lectures: [
          {
            id: "lec-da-2-1",
            title: "Cú pháp SELECT, WHERE, GROUP BY & HAVING",
            duration: "18:20",
            durationSeconds: 1100,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          },
          {
            id: "lec-da-2-2",
            title: "Master Window Functions: ROW_NUMBER, RANK, DENSE_RANK",
            duration: "22:10",
            durationSeconds: 1330,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
            type: "video",
            isPreview: false,
            completed: false,
            resources: []
          }
        ]
      }
    ]
  },
  {
    id: "data-analysis-sql-tableau",
    title: "Data Analysis | SQL, Tableau, Power BI & Excel Masterclass",
    subtitle: "Chinh phục toàn diện các công cụ phân tích dữ liệu hàng đầu của thế giới doanh nghiệp",
    description: "Khóa học thực chiến cung cấp các bộ dữ liệu thực tế từ thương mại điện tử, tài chính và logistics để bạn thực hành phân tích chuyên sâu.",
    category: "CNTT & Phần mềm",
    subCategory: "Phân tích dữ liệu",
    level: "Trung cấp",
    language: "Tiếng Việt",
    duration: "12 phần • 54 bài giảng",
    totalHours: "14.0 giờ",
    price: 279000,
    originalPrice: 1549000,
    isFree: false,
    badge: "Bán chạy nhất",
    rating: 4.5,
    ratingCount: 6734,
    studentsCount: 28100,
    thumbnail: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
    status: "published",
    instructorName: "Graeme Gordon",
    instructorTitle: "Principal Business Intelligence Engineer",
    instructorAvatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80",
    instructorBio: "Graeme Gordon là chuyên gia BI với hơn 15 năm tư vấn giải pháp dữ liệu cho các tập đoàn thuộc Fortune 500.",
    whatYouWillLearn: [
      "Thiết kế cơ sở dữ liệu quan hệ và mô hình hóa dữ liệu sao / bông tuyết",
      "Tạo báo cáo tự động bằng Power BI & DAX",
      "Kể chuyện bằng dữ liệu (Data Storytelling) qua Tableau Public"
    ],
    requirements: ["Máy tính có cài đặt Windows hoặc MacOS"],
    targetAudience: ["Business Analysts, Data Analysts, Marketers"],
    sections: [
      {
        id: "sec-dt-1",
        title: "Nhập môn phân tích dữ liệu hiện đại",
        order: 1,
        lectures: [
          {
            id: "lec-dt-1-1",
            title: "Khái niệm và quy trình Data Pipeline",
            duration: "10:30",
            durationSeconds: 630,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          }
        ]
      }
    ]
  },
  {
    id: "js-fullstack-pro",
    title: "Lập trình Fullstack JavaScript & React Core to Advanced",
    subtitle: "Xây dựng ứng dụng web hiện đại chuẩn Production với React, TypeScript, Node.js và MongoDB",
    description: "Khóa học dẫn dắt từ nền tảng ES6+, TypeScript, React Hooks, Redux Toolkit đến xây dựng RESTful API và GraphQL với Node.js, Express và MongoDB.",
    category: "Phát triển",
    subCategory: "Lập trình Web",
    level: "Tất cả cấp độ",
    language: "Tiếng Việt",
    duration: "16 phần • 92 bài giảng",
    totalHours: "24.5 giờ",
    price: 349000,
    originalPrice: 1899000,
    isFree: false,
    badge: "Bán chạy nhất",
    rating: 4.9,
    ratingCount: 12400,
    studentsCount: 45000,
    thumbnail: "https://images.unsplash.com/photo-1579468118864-1b9ea3c0db4a?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    status: "published",
    instructorName: "StudyHub Pro Master, ThS. Nguyễn Văn Bình",
    instructorTitle: "Senior Fullstack Architect",
    instructorAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80",
    instructorBio: "ThS. Nguyễn Văn Bình là lập trình viên kiến trúc với hơn 10 năm xây dựng các hệ thống web quy mô hàng triệu người dùng.",
    whatYouWillLearn: [
      "Làm chủ JavaScript hiện đại: ES6+, Async/Await, Closures, Event Loop",
      "React 18+ chuyên sâu: Custom Hooks, React Query, Server State, Context API",
      "TypeScript thực chiến: Generic, Interfaces, Utility types",
      "Xây dựng API bảo mật với JWT, Refresh Token, Rate Limiter và MongoDB"
    ],
    requirements: ["Kiến thức HTML & CSS cơ bản"],
    targetAudience: ["Sinh viên CNTT, Frontend/Backend developers muốn nâng cao trình độ Fullstack"],
    sections: [
      {
        id: "sec-js-1",
        title: "JavaScript Core & Asynchronous Programming",
        order: 1,
        lectures: [
          {
            id: "lec-js-1-1",
            title: "Deep dive Event Loop, Call Stack và Microtasks",
            duration: "14:20",
            durationSeconds: 860,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          },
          {
            id: "lec-js-1-2",
            title: "Async/Await & Error Handling chuẩn Enterprise",
            duration: "18:45",
            durationSeconds: 1125,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          }
        ]
      }
    ]
  },
  {
    id: "ai-machine-learning-master",
    title: "Machine Learning & Generative AI Thực Chiến",
    subtitle: "Làm chủ AI thế hệ mới: Từ mô hình Machine Learning cổ điển đến LLM, Prompt Engineering và RAG",
    description: "Khóa học đi từ bản chất toán học của Machine Learning, Deep Learning đến triển khai ứng dụng Generative AI với OpenAI API, LangChain và Vector Database.",
    category: "Trí tuệ nhân tạo",
    subCategory: "Machine Learning & GenAI",
    level: "Nâng cao",
    language: "Tiếng Việt",
    duration: "12 phần • 50 bài giảng",
    totalHours: "16.0 giờ",
    price: 399000,
    originalPrice: 2100000,
    isFree: false,
    badge: "Mới",
    rating: 4.8,
    ratingCount: 3900,
    studentsCount: 18200,
    thumbnail: "https://images.unsplash.com/photo-1677442136019-21780efad99a?w=800&auto=format&fit=crop&q=80",
    previewVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    status: "published",
    instructorName: "Google Developer Expert, ThS. Lê Minh Tâm",
    instructorTitle: "AI Researcher & Tech Lead",
    instructorAvatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200&auto=format&fit=crop&q=80",
    instructorBio: "ThS. Lê Minh Tâm là chuyên gia nghiên cứu AI, tác giả của nhiều bài báo khoa học quốc tế về Deep Learning và NLP.",
    whatYouWillLearn: [
      "Xây dựng và huấn luyện mô hình Scikit-Learn, PyTorch",
      "Ứng dụng LangChain và LlamaIndex xây dựng Chatbot RAG với tài liệu nội bộ",
      "Tối ưu chi phí và độ trễ khi gọi LLM APIs"
    ],
    requirements: ["Biết lập trình Python cơ bản"],
    targetAudience: ["Software Engineers, AI Enthusiasts, Sinh viên ngành dữ liệu và AI"],
    sections: [
      {
        id: "sec-ai-1",
        title: "Tổng quan về Generative AI và LLM",
        order: 1,
        lectures: [
          {
            id: "lec-ai-1-1",
            title: "Kiến trúc Transformer và bước đột phá của LLM",
            duration: "16:00",
            durationSeconds: 960,
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            type: "video",
            isPreview: true,
            completed: false,
            resources: []
          }
        ]
      }
    ]
  }
];
