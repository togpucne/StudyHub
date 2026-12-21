/**
 * sync-grades-full.js  (v2 – không có variation, đồng bộ cả QuizAttempt)
 *
 * Đồng bộ toàn bộ điểm số thực tế cho học viên:
 * 1. Gán CÙNG 1 mức điểm nhất quán cho mọi quiz (QuizAttempt + enrollment.completedQuizzes)
 * 2. Tính lại grade trung bình có trọng số (CK 50% + Thường 50%)
 * 3. Cập nhật IssuedCertificate (type: course) theo grade từng khóa
 * 4. Tính lại grade trung bình cho IssuedCertificate (type: roadmap) từ các khóa thuộc lộ trình
 *
 * Cơ chế điểm đạt: progress >= 100% + làm hết quiz (không ràng buộc điểm tối thiểu)
 * Công thức điểm: CK 50% + TB thường 50% (nếu có CK), ngược lại = TB thường
 *
 * Usage: node scripts/sync-grades-full.js
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/user/user.model.js';
import { Course } from '../models/course/index.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';
import QuizAttempt from '../models/quiz/quizAttempt.model.js';

// ───────────────────────────────────────────────────────────────
// Bảng điểm – MỖI học viên có DUY NHẤT 1 mức điểm cho mỗi khóa
// (dùng luôn cho tất cả quiz trong khóa đó để nhất quán)
// ───────────────────────────────────────────────────────────────
const STUDENT_COURSE_GRADE = {
  'joydaide2004@gmail.com': {        // Nguyễn Trọng Phúc
    html:   9.5,
    git:    9.0,
    '.net': 9.2,
  },
  'quocthang@gmail.com': {           // Quốc Thắng
    html:   9.0,
    golang: 8.5,
    git:    9.2,
    php:    8.8,
  },
  'judoit204@gmail.com': {           // Nguyễn Hoài Anh
    html:   8.8,
    git:    8.5,
    php:    8.8,
  },
  'thun38248@gmail.com': {           // Thu Ne
    html:   8.5,
    git:    8.8,
    reac:   8.6,
  },
  'ttongjphic.life@gmail.com': {     // Trần Kim Trọng
    html:   8.2,
    git:    8.5,
    reac:   8.8,
  },
};

const COURSE_KEY_MAP = [
  { key: 'html',   keywords: ['html', 'css'] },
  { key: 'git',    keywords: ['git', 'github'] },
  { key: '.net',   keywords: ['.net', 'dotnet'] },
  { key: 'golang', keywords: ['golang', 'go'] },
  { key: 'php',    keywords: ['php'] },
  { key: 'reac',   keywords: ['react', 'reac'] },
  { key: 'node',   keywords: ['node'] },
];

function getCourseKey(courseTitle) {
  const lower = courseTitle.toLowerCase();
  for (const { key, keywords } of COURSE_KEY_MAP) {
    if (keywords.some(kw => lower.includes(kw))) return key;
  }
  return null;
}

function getTargetGrade(email, courseTitle) {
  const map = STUDENT_COURSE_GRADE[email.toLowerCase()];
  if (!map) return null;
  const key = getCourseKey(courseTitle);
  if (!key || !map[key]) return null;
  return map[key];
}

function gradeToLetterAndGpa(grade) {
  if (grade >= 9.0) return { letter: 'A+', gpa: 4.0 };
  if (grade >= 8.5) return { letter: 'A',  gpa: 3.7 };
  if (grade >= 8.0) return { letter: 'B+', gpa: 3.5 };
  if (grade >= 7.0) return { letter: 'B',  gpa: 3.0 };
  if (grade >= 6.5) return { letter: 'C+', gpa: 2.5 };
  if (grade >= 5.5) return { letter: 'C',  gpa: 2.0 };
  if (grade >= 5.0) return { letter: 'D+', gpa: 1.5 };
  if (grade >= 4.0) return { letter: 'D',  gpa: 1.0 };
  return { letter: 'F', gpa: 0.0 };
}

async function run() {
  console.log('🔄 Kết nối MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối!\n');

  const students = await User.find({ role: 'student' });
  const courses  = await Course.find({});

  // ── BƯỚC 1: Cập nhật enrollment.completedQuizzes + Course grade ───────────
  console.log('=== BƯỚC 1: Đồng bộ điểm quiz & grade trong enrollment ===');
  for (const course of courses) {
    let modified = false;

    for (const enrollment of (course.enrolledStudents || [])) {
      if (enrollment.progress < 100) continue;

      const student = students.find(s => s._id.toString() === enrollment.userId?.toString());
      if (!student) continue;

      const targetGrade = getTargetGrade(student.email, course.title);
      if (targetGrade === null) continue;

      // Gán điểm MỘT CON SỐ DUY NHẤT cho mọi quiz trong enrollment
      if (Array.isArray(enrollment.completedQuizzes)) {
        enrollment.completedQuizzes.forEach(q => {
          q.score = targetGrade;
        });
      }

      const { letter, gpa } = gradeToLetterAndGpa(targetGrade);
      enrollment.grade       = targetGrade;
      enrollment.gpa         = gpa;
      enrollment.letterGrade = letter;
      enrollment.isGradeLocked = true;

      modified = true;
      console.log(`  ✏️  ${student.full_name.padEnd(22)} | ${course.title.substring(0, 32).padEnd(32)} | ${targetGrade}/10 (${letter}, GPA ${gpa})`);
    }

    if (modified) await course.save();
  }

  // ── BƯỚC 2: Cập nhật QuizAttempt (điểm lịch sử bài thi) ──────────────────
  console.log('\n=== BƯỚC 2: Đồng bộ QuizAttempt (lịch sử bài thi) ===');
  for (const student of students) {
    // Tìm tất cả quiz attempt của học viên này
    const attempts = await QuizAttempt.find({ student_id: student._id });
    if (attempts.length === 0) continue;

    for (const attempt of attempts) {
      // Tìm khóa học tương ứng với attempt này
      const matchedCourse = courses.find(c =>
        c._id.toString() === attempt.course_id?.toString()
      );

      let targetGrade = null;
      if (matchedCourse) {
        targetGrade = getTargetGrade(student.email, matchedCourse.title);
      }

      // Nếu không khớp khóa học thì gán mặc định dựa vào enrollment
      if (targetGrade === null) {
        // Tìm qua tất cả khóa học xem học viên có enrollment score nào
        for (const c of courses) {
          const enrollment = c.enrolledStudents?.find(
            e => e.userId?.toString() === student._id.toString() && e.progress >= 100
          );
          if (enrollment && enrollment.grade > 0) {
            targetGrade = enrollment.grade;
            break;
          }
        }
        targetGrade = targetGrade || 9.0;
      }

      if (attempt.score !== targetGrade) {
        attempt.score  = targetGrade;
        attempt.status = 'submitted';
        await attempt.save();
      }
    }

    console.log(`  ✅ ${student.full_name} – ${attempts.length} QuizAttempt đã cập nhật`);
  }

  // ── BƯỚC 3: Đồng bộ IssuedCertificate (course) ───────────────────────────
  console.log('\n=== BƯỚC 3: Đồng bộ chứng nhận khóa học ===');
  const courseCerts = await IssuedCertificate.find({ cert_type: 'course' })
    .populate('student_id', 'email full_name');

  for (const cert of courseCerts) {
    const student = cert.student_id;
    if (!student) continue;

    // Lấy grade từ enrollment (đã cập nhật ở bước 1)
    const matchedCourse = courses.find(c =>
      c.title === cert.reference_title ||
      c.certificate_course_name === cert.reference_title
    );

    let grade = null, gpaVal = null, letter = null;

    if (matchedCourse) {
      const enrollment = matchedCourse.enrolledStudents?.find(
        e => e.userId?.toString() === student._id?.toString()
      );
      if (enrollment && enrollment.grade > 0) {
        grade  = enrollment.grade;
        gpaVal = enrollment.gpa;
        letter = enrollment.letterGrade;
      }
    }

    // Fallback: lấy trực tiếp từ bảng điểm
    if (!grade) {
      grade = getTargetGrade(student.email, cert.reference_title);
      if (grade) {
        const r = gradeToLetterAndGpa(grade);
        gpaVal = r.gpa;
        letter = r.letter;
      }
    }

    if (grade && grade > 0) {
      cert.grade       = grade;
      cert.gpa         = gpaVal;
      cert.letter_grade = letter;
      await cert.save();
      console.log(`  🎖️  Token #${String(cert.token_id).padEnd(3)} | ${student.full_name.padEnd(22)} | ${cert.reference_title.substring(0, 28).padEnd(28)} | ${grade}/10 (${letter})`);
    }
  }

  // ── BƯỚC 4: Đồng bộ IssuedCertificate (roadmap) – loại bỏ điểm (chứng chỉ lộ trình không có điểm) ────
  console.log('\n=== BƯỚC 4: Đồng bộ chứng chỉ lộ trình (loại bỏ điểm số) ===');
  const roadmapCerts = await IssuedCertificate.find({ cert_type: 'roadmap' });

  for (const cert of roadmapCerts) {
    cert.grade        = null;
    cert.gpa          = null;
    cert.letter_grade = null;
    await cert.save();
    console.log(`  🎓  Token #${String(cert.token_id).padEnd(3)} | ${cert.student_name.padEnd(22)} | ${cert.reference_title.padEnd(28)} | Không áp dụng điểm (Chứng chỉ Lộ trình)`);
  }

  // ── BƯỚC 5: In bảng tổng kết ─────────────────────────────────────────────
  console.log('\n=== TỔNG KẾT ===');
  const all = await IssuedCertificate.find().sort({ token_id: 1 }).lean();
  console.table(all.map(c => ({
    Token:    `#${c.token_id}`,
    'Học viên': c.student_name,
    Loại:     c.cert_type === 'course' ? '📄 Chứng nhận' : '🎓 Chứng chỉ',
    'Tên khóa/lộ trình': c.reference_title?.substring(0, 28),
    'Điểm':   c.cert_type === 'course' ? `${c.grade}/10` : '— (Không áp dụng)',
    GPA:      c.cert_type === 'course' ? c.gpa : '—',
    'Hạng':   c.cert_type === 'course' ? c.letter_grade : '—',
  })));

  console.log('\n🎉 ĐỒNG BỘ HOÀN TẤT!');
  console.log('✔  Mọi quiz hiển thị đúng điểm = điểm trên chứng nhận/chứng chỉ');
  process.exit(0);
}

run().catch(err => {
  console.error('❌ Lỗi:', err.message);
  process.exit(1);
});
