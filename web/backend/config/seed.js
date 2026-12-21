import Course from '../models/course/course.model.js';
import User from '../models/user/user.model.js';

export const seedInitialCourses = async () => {
  try {
    const courseCount = await Course.countDocuments();
    if (courseCount > 0) {
      console.log(`ℹ️ Database already has ${courseCount} courses.`);
      return;
    }

    console.log('🌱 Seeding initial courses into MongoDB...');

    // Find or create default teacher
    let teacher = await User.findOne({ role: 'teacher' });
    if (!teacher) {
      teacher = await User.create({
        full_name: 'Nguyễn Đình Trọng',
        email: 'trong.nguyen@studyhub.edu.vn',
        password: 'password123',
        role: 'teacher',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        phone: '0901234567',
        department: 'Khoa Công Nghệ Thông Tin'
      });
    }

    const initialCourses = [
      {
        title: 'Lập trình Web Fullstack React 19, TypeScript & Node.js',
        subtitle: 'Làm chủ React 19, TypeScript, Express REST API, MongoDB và AI Agent từ căn bản đến triển khai Production',
        code: 'WEB_FULLSTACK_2026',
        description: 'Khóa học thực chiến toàn diện giúp bạn xây dựng ứng dụng web hiện đại từ con số 0. Học viên được hướng dẫn chi tiết từ tư duy lập trình TypeScript, kiến trúc Component React 19, thiết kế RESTful API chuẩn REST với Express.js, mô hình hóa MongoDB Mongoose và tích hợp AI Agent thông minh.',
        category: 'Phát triển',
        subCategory: 'Lập trình Web',
        level: 'Tất cả cấp độ',
        language: 'Tiếng Việt',
        duration: '8 tuần',
        totalHours: '14.5 giờ',
        price: 399000,
        coin: 50,
        originalPrice: 1699000,
        isFree: false,
        badge: 'Bán chạy nhất',
        rating: 4.9,
        ratingCount: 1280,
        studentsCount: 3450,
        thumbnail: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
        previewVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        status: 'published',
        isPrivate: false,
        inviteCode: 'WEB2026',
        icon: 'WEB',
        iconColor: '#0056D2',
        created_by: teacher._id,
        instructorName: teacher.full_name,
        instructorTitle: 'Senior Fullstack Engineer & Giảng viên',
        instructorAvatar: teacher.avatar,
        instructorBio: 'Kỹ sư phần mềm với hơn 8 năm kinh nghiệm phát triển hệ thống quy mô lớn tại các tập đoàn công nghệ hàng đầu.',
        whatYouWillLearn: [
          'Nắm vững TypeScript nâng cao và React 19 mới nhất',
          'Thiết kế RESTful API chuẩn kiến trúc MVC với Node.js & Express',
          'Quản trị cơ sở dữ liệu MongoDB với Mongoose ODM',
          'Xây dựng luồng xác thực JWT, bảo mật dữ liệu và phân quyền RBAC',
          'Tích hợp AI Agent và tự động hóa quy trình nghiệp vụ',
          'Triển khai ứng dụng lên Cloud Vercel, Docker & Render'
        ],
        requirements: [
          'Kiến thức căn bản về HTML, CSS và JavaScript',
          'Máy tính (Windows, macOS hoặc Linux) có kết nối Internet'
        ],
        targetAudience: [
          'Sinh viên CNTT muốn có đồ án thực tế và kinh nghiệm phỏng vấn',
          'Frontend Developer muốn nâng cấp lên Fullstack Developer',
          'Người chuyển ngành muốn làm việc trong ngành phần mềm'
        ],
        sections: [
          {
            id: 'sec_web_1',
            title: 'Phần 1: Nền tảng TypeScript & React 19',
            order: 1,
            lectures: [
              {
                id: 'lec_web_1_1',
                title: '1.1 Tổng quan lộ trình & Cài đặt môi trường phát triển',
                duration: '06:15',
                durationSeconds: 375,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                type: 'video',
                isPreview: true,
                resources: [{ id: 'res_1', title: 'Slide bài giảng.pdf', type: 'file', size: '2.5 MB' }]
              },
              {
                id: 'lec_web_1_2',
                title: '1.2 TypeScript cốt lõi: Type, Interface, Generics & Utility Types',
                duration: '12:40',
                durationSeconds: 760,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              },
              {
                id: 'lec_web_1_3',
                title: '1.3 React 19: Use Hook, Actions, Optimistic Updates & Server Components',
                duration: '15:20',
                durationSeconds: 920,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          },
          {
            id: 'sec_web_2',
            title: 'Phần 2: Xây dựng Backend API & Cơ sở dữ liệu MongoDB',
            order: 2,
            lectures: [
              {
                id: 'lec_web_2_1',
                title: '2.1 Thiết kế RESTful API chuẩn kiến trúc Controllers & Services',
                duration: '14:10',
                durationSeconds: 850,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                type: 'video',
                isPreview: true,
                resources: []
              },
              {
                id: 'lec_web_2_2',
                title: '2.2 Mô hình hóa dữ liệu MongoDB, Aggregation Pipeline & Indexing',
                duration: '18:30',
                durationSeconds: 1110,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          },
          {
            id: 'sec_web_3',
            title: 'Phần 3: Tích hợp AI Agent & Triển khai Production',
            order: 3,
            lectures: [
              {
                id: 'lec_web_3_1',
                title: '3.1 Tích hợp LLM API, Prompt Engineering & Xử lý streaming',
                duration: '16:45',
                durationSeconds: 1005,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              },
              {
                id: 'lec_web_3_2',
                title: '3.2 CI/CD pipeline, Docker containerization & Cloud Deployment',
                duration: '11:20',
                durationSeconds: 680,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          }
        ],
        reviews: [
          {
            id: 'rev_1',
            userId: teacher._id,
            userName: 'Phạm Minh Quân',
            userAvatar: '',
            rating: 5,
            comment: 'Khóa học cực kỳ chi tiết, giải thích rõ ràng kiến trúc hệ thống và có code mẫu thực chiến!',
            createdAt: new Date().toISOString()
          },
          {
            id: 'rev_2',
            userId: teacher._id,
            userName: 'Trần Thu Trang',
            userAvatar: '',
            rating: 5,
            comment: 'Giảng viên hướng dẫn tận tình, phần React 19 và TypeScript rất hữu ích cho công việc thực tế của mình.',
            createdAt: new Date().toISOString()
          }
        ],
        enrolledStudents: []
      },
      {
        title: 'Khóa học Figma Toàn diện từ Cơ bản đến UI/UX Design Chuyên nghiệp',
        subtitle: 'Thiết kế giao diện Design System, Auto Layout 5.0, Component Variants và Micro-interaction',
        code: 'FIGMA_UIUX_PRO',
        description: 'Khóa học UI/UX hàng đầu trang bị cho bạn tư duy thiết kế sản phẩm số hiện đại. Bạn sẽ nắm vững công cụ Figma từ những bước đầu tiên đến việc xây dựng Design System quy mô lớn, tương tác prototype cao cấp và bàn giao thiết kế chuẩn dev handoff.',
        category: 'Thiết kế',
        subCategory: 'UI/UX Design',
        level: 'Tất cả cấp độ',
        language: 'Tiếng Việt',
        duration: '6 tuần',
        totalHours: '10.0 giờ',
        price: 299000,
        originalPrice: 1299000,
        isFree: false,
        badge: 'Bán chạy nhất',
        rating: 4.8,
        ratingCount: 850,
        studentsCount: 2190,
        thumbnail: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
        previewVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        status: 'published',
        isPrivate: false,
        inviteCode: 'FIGMA2026',
        icon: 'FIG',
        iconColor: '#7C3AED',
        created_by: teacher._id,
        instructorName: 'Lê Hoàng Yến',
        instructorTitle: 'Lead Product Designer',
        instructorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
        instructorBio: 'Product Designer tại kỳ lân công nghệ với hơn 7 năm kinh nghiệm thiết kế ứng dụng cho hàng triệu người dùng.',
        whatYouWillLearn: [
          'Thành thạo công cụ Figma từ cơ bản đến nâng cao',
          'Xây dựng Design System chuyên nghiệp với Tokens, Variables',
          'Làm chủ Auto Layout 5.0, Component Properties & Variants',
          'Tạo Interactive Prototype và Micro-animations sống động',
          'Quy trình nghiên cứu người dùng (User Research & Wireframing)'
        ],
        requirements: [
          'Không yêu cầu kỹ năng vẽ hay thiết kế trước đó',
          'Máy tính có trình duyệt web để chạy Figma (miễn phí)'
        ],
        targetAudience: [
          'Người mới bắt đầu muốn theo đuổi nghề UI/UX Designer',
          'Lập trình viên Frontend muốn nâng cao thẩm mỹ và UX',
          'Product Manager, Marketer muốn tự thiết kế landing page và banner'
        ],
        sections: [
          {
            id: 'sec_fig_1',
            title: 'Phần 1: Nhập môn Figma & Tư duy UI/UX',
            order: 1,
            lectures: [
              {
                id: 'lec_fig_1_1',
                title: '1.1 Giới thiệu giao diện Figma & Workspace',
                duration: '05:30',
                durationSeconds: 330,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                type: 'video',
                isPreview: true,
                resources: []
              },
              {
                id: 'lec_fig_1_2',
                title: '1.2 Typography, Color Palette & Grid 8pt chuẩn quốc tế',
                duration: '10:15',
                durationSeconds: 615,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          },
          {
            id: 'sec_fig_2',
            title: 'Phần 2: Xây dựng Design System & Prototype',
            order: 2,
            lectures: [
              {
                id: 'lec_fig_2_1',
                title: '2.1 Auto Layout 5.0, Constraints & Responsive Frame',
                duration: '14:00',
                durationSeconds: 840,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              },
              {
                id: 'lec_fig_2_2',
                title: '2.2 Tạo Components, Variants & Smart Animate Prototype',
                duration: '16:20',
                durationSeconds: 980,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          }
        ],
        reviews: [],
        enrolledStudents: []
      },
      {
        title: 'Khoa học Dữ liệu & AI Thực chiến với Python, Machine Learning',
        subtitle: 'Xử lý dữ liệu với Pandas, NumPy, Scikit-learn, PyTorch và Xây dựng mô hình AI dự đoán',
        code: 'PYTHON_DATA_AI',
        description: 'Trở thành Data Scientist / AI Engineer với khóa học thực chiến chuyên sâu. Khóa học tập trung vào phân tích dữ liệu thực tế, trực quan hóa biểu đồ, áp dụng thuật toán Machine Learning & Deep Learning để giải quyết các bài toán kinh doanh.',
        category: 'CNTT & Phần mềm',
        subCategory: 'Khoa học dữ liệu & AI',
        level: 'Trung cấp',
        language: 'Tiếng Việt',
        duration: '10 tuần',
        totalHours: '18.0 giờ',
        price: 499000,
        originalPrice: 1999000,
        isFree: false,
        badge: 'Cao cấp',
        rating: 4.9,
        ratingCount: 620,
        studentsCount: 1840,
        thumbnail: 'https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?w=800&auto=format&fit=crop&q=80',
        previewVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        status: 'published',
        isPrivate: false,
        inviteCode: 'AI2026',
        icon: 'AI',
        iconColor: '#059669',
        created_by: teacher._id,
        instructorName: 'TS. Nguyễn Quốc Bảo',
        instructorTitle: 'AI Research Scientist',
        instructorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
        instructorBio: 'Tiến sĩ Khoa học Máy tính, Trưởng nhóm nghiên cứu AI tại viện công nghệ.',
        whatYouWillLearn: [
          'Thành thạo lập trình Python ứng dụng trong phân tích dữ liệu',
          'Làm sạch và trực quan hóa dữ liệu với Pandas, Matplotlib, Seaborn',
          'Huấn luyện các mô hình Machine Learning: Regression, Classification, Clustering',
          'Nhập môn Deep Learning & Computer Vision với PyTorch',
          'Triển khai mô hình AI qua REST API FastAPI & Streamlit dashboard'
        ],
        requirements: [
          'Kiến thức toán học phổ thông (đại số tuyến tính căn bản)',
          'Đã từng học bất kỳ ngôn ngữ lập trình nào là một lợi thế'
        ],
        targetAudience: [
          'Sinh viên Toán - Tin, CNTT muốn đi sâu vào AI/Data Science',
          'Data Analyst muốn học thêm kỹ năng Machine Learning',
          'Kỹ sư phần mềm muốn tích hợp trí tuệ nhân tạo vào sản phẩm'
        ],
        sections: [
          {
            id: 'sec_ai_1',
            title: 'Phần 1: Python Core & Thư viện Xử lý Dữ liệu',
            order: 1,
            lectures: [
              {
                id: 'lec_ai_1_1',
                title: '1.1 Thiết lập Jupyter Notebook, Google Colab & Python 3.12',
                duration: '07:20',
                durationSeconds: 440,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                type: 'video',
                isPreview: true,
                resources: []
              },
              {
                id: 'lec_ai_1_2',
                title: '1.2 Xử lý ma trận với NumPy & Phân tích dữ liệu lớn với Pandas',
                duration: '14:50',
                durationSeconds: 890,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          },
          {
            id: 'sec_ai_2',
            title: 'Phần 2: Thuật toán Machine Learning & Đánh giá mô hình',
            order: 2,
            lectures: [
              {
                id: 'lec_ai_2_1',
                title: '2.1 Huấn luyện mô hình Phân loại (Classification) với Scikit-learn',
                duration: '18:10',
                durationSeconds: 1090,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
                type: 'video',
                isPreview: false,
                resources: []
              }
            ]
          }
        ],
        reviews: [],
        enrolledStudents: []
      },
      {
        title: 'Digital Marketing & Tăng trưởng Doanh thu Đa kênh 2026',
        subtitle: 'Chiến lược Content Marketing, SEO Tổng thể, Facebook Ads, TikTok Ads và Tự động hóa CRM',
        code: 'MARKETING_GROWTH_2026',
        description: 'Cẩm nang toàn diện về Digital Marketing và Growth Hacking. Học cách xây dựng phễu bán hàng tự động, tối ưu chi phí quảng cáo và nhân bản doanh thu bền vững trên mọi nền tảng số.',
        category: 'Marketing',
        subCategory: 'Digital Marketing',
        level: 'Sơ cấp',
        language: 'Tiếng Việt',
        duration: '4 tuần',
        totalHours: '8.5 giờ',
        price: 199000,
        originalPrice: 899000,
        isFree: false,
        badge: 'Hot',
        rating: 4.7,
        ratingCount: 430,
        studentsCount: 1120,
        thumbnail: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&auto=format&fit=crop&q=80',
        previewVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        status: 'published',
        isPrivate: false,
        inviteCode: 'MKT2026',
        icon: 'MKT',
        iconColor: '#EA580C',
        created_by: teacher._id,
        instructorName: 'Đặng Thanh Tâm',
        instructorTitle: 'CMO & Growth Strategist',
        instructorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80',
        instructorBio: 'Chuyên gia tiếp thị số với hơn 10 năm kinh nghiệm tư vấn tăng trưởng cho hơn 50 doanh nghiệp thương mại điện tử.',
        whatYouWillLearn: [
          'Xây dựng chiến lược tiếp thị đa kênh (Omnichannel Strategy)',
          'Tối ưu hóa công cụ tìm kiếm (SEO Onpage, Offpage & Technical)',
          'Thiết lập và đo lường chiến dịch quảng cáo TikTok & Facebook Ads',
          'Ứng dụng AI (ChatGPT, Midjourney) để sáng tạo content siêu tốc',
          'Xây dựng kịch bản email marketing và phễu chuyển đổi tự động'
        ],
        requirements: [
          'Không yêu cầu kinh nghiệm marketing trước đó',
          'Có tài khoản mạng xã hội để thực hành chạy thử chiến dịch'
        ],
        targetAudience: [
          'Chủ shop online, cá nhân kinh doanh tự do',
          'Sinh viên chuyên ngành Marketing, Kinh tế, Quản trị kinh doanh',
          'Nhân viên marketing muốn nâng cao kỹ năng thực chiến'
        ],
        sections: [
          {
            id: 'sec_mkt_1',
            title: 'Phần 1: Nghiên cứu thị trường & Chân dung khách hàng',
            order: 1,
            lectures: [
              {
                id: 'lec_mkt_1_1',
                title: '1.1 Phân tích thị trường, đối thủ & Xác định USP sản phẩm',
                duration: '06:40',
                durationSeconds: 400,
                videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
                type: 'video',
                isPreview: true,
                resources: []
              }
            ]
          }
        ],
        reviews: [],
        enrolledStudents: []
      }
    ];

    await Course.insertMany(initialCourses);
    console.log('✅ Successfully seeded 4 realistic courses into MongoDB Atlas!');
  } catch (error) {
    console.error('Seeding error:', error.message);
  }
};
