# StudyHub

A modern, modular Learning Management System (LMS) with integrated AI assistance, designed for Students, Teachers, and Administrators.
---
description: Design system rules — keep UI clean, consistent, restrained
activation: always_on
---

# Design Rules

## Color
- Dùng đúng 1 màu accent chính (ví dụ #4F46E5 indigo) cho mọi nút primary, link, trạng thái active.
- Trạng thái (badge) chỉ dùng 3 màu ngữ nghĩa: xanh lá = thành công, vàng/cam = chờ/nháp, đỏ = lỗi/xóa. Không tự chế thêm màu.
- Nút hành động phụ (Sửa, Xem...) dùng viền/màu xám trung tính, KHÔNG dùng màu nổi (cam, đỏ) trừ khi đó là hành động phá hủy (Xóa).
- Nền chính: trắng hoặc xám rất nhạt (#F8FAFC). Không dùng nền màu cho cả block trừ khi có lý do (banner cảnh báo...).

## Icon
- Kích thước icon cố định: 16px trong bảng/nút nhỏ, 20px trong sidebar, 24px cho icon nổi bật. Không để agent tự chọn size tùy tiện.
- Icon dùng 1 style duy nhất (outline, stroke-width đồng nhất) — ví dụ lucide-react hoặc heroicons, không trộn 2 bộ icon.
- Icon màu = màu chữ xung quanh nó (currentColor), không tô màu sặc sỡ riêng cho icon trừ khi nó là icon trạng thái.

## Layout & spacing
- Dùng thang spacing cố định: 4px, 8px, 12px, 16px, 24px, 32px — không dùng số lẻ (13px, 19px...).
- Bảng dữ liệu: chiều cao hàng cố định, padding ngang 16px, không để nút hành động to hơn nội dung cell.
- Component (button, input, badge) phải tái sử dụng, không style riêng lẻ từng chỗ.

## General
- Trước khi code UI mới, tham khảo component/pattern đã có trong codebase, không tự tạo pattern mới nếu đã có cái tương tự.
- Ưu tiên component library có sẵn (shadcn/ui, Tailwind + hệ token) thay vì tự vẽ style từ đầu.
## Overview

StudyHub is an end-to-end e-learning platform that seamlessly connects three primary user roles:
- **Students**: Interactive learning experience with courses, quizzes, flashcards, AI tutoring, and real-time progress tracking.
- **Teachers**: Full course design, question bank management, AI-assisted content generation, and student analytics.
- **Administrators**: User administration, role-based access control (RBAC), system logs, and platform analytics.

## Tech Stack

### Frontend
- **Core Framework**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, Radix UI, Lucide Icons
- **State & Routing**: React Router DOM, Recharts

### Backend
- **Runtime & Server**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ORM
- **Authentication**: JWT, bcryptjs, OTP Verification
- **Architecture**: Modular Architecture (`controllers`, `models`, `routes`, `services`, `utils`)

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Teacher** | `teacher@gmail.com` | `Pass@1234` |
| **Admin** | `admin@gmail.com` | `Pass@1234` |
| **Student** | Self-register on the sign-up page | Custom |

## Project Structure

```
studyHub/
├── web/
│   ├── backend/
│   │   ├── controllers/      # Module-based request handlers
│   │   ├── middleware/       # Authentication & Authorization guards
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # Central & module-based API routing
│   │   ├── services/         # Business logic services
│   │   ├── utils/            # Helper utilities
│   │   └── server.js         # Entry point
│   │
│   └── frontend/
│       ├── src/
│       │   ├── components/   # UI Layout & Shared components
│       │   ├── pages/        # View components (Student, Teacher, Admin, Auth)
│       │   ├── routes/       # Centralized React routing
│       │   ├── services/     # API integration services
│       │   └── types/        # TypeScript type definitions
│       └── vite.config.ts
└── README.md
```

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- MongoDB Server (Local or MongoDB Atlas)

### 1. Backend Setup

```bash
cd web/backend
npm install
```

Create a `.env` file in `web/backend`:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/studyhub
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=30d
```

Start the backend server:

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd web/frontend
npm install
```

Create a `.env` file in `web/frontend`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## License

MIT License
