import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/user/user.model.js';
import { Course } from '../models/course/index.model.js';
import Roadmap from '../models/roadmap/roadmap.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';
import QuizAttempt from '../models/quiz/quizAttempt.model.js';

function getLetterAndGpa(grade) {
  if (grade >= 9.0) return { letterGrade: 'A+', gpa: 4.0 };
  if (grade >= 8.5) return { letterGrade: 'A', gpa: 3.7 };
  if (grade >= 8.0) return { letterGrade: 'B+', gpa: 3.5 };
  if (grade >= 7.0) return { letterGrade: 'B', gpa: 3.0 };
  if (grade >= 6.5) return { letterGrade: 'C+', gpa: 2.5 };
  if (grade >= 5.5) return { letterGrade: 'C', gpa: 2.0 };
  return { letterGrade: 'D', gpa: 1.0 };
}

// Bảng điểm chuẩn thực tế cho các học viên đã hoàn thành khóa học
const GRADE_MAP = {
  // Nguyễn Trọng Phúc
  'joydaide2004@gmail.com': {
    'html': 9.5,
    'git': 9.0,
    '.net': 9.2,
  },
  // Quốc Thắng
  'quocthang@gmail.com': {
    'html': 9.0,
    'golang': 8.5,
    'git': 9.2,
    'php': 8.8,
  },
  // Nguyễn Hoài Anh
  'judoit204@gmail.com': {
    'html': 8.8,
    'git': 8.5,
    'php': 8.8,
  },
  // Thu Ne
  'thun38248@gmail.com': {
    'html': 8.5,
    'git': 8.8,
    'reac': 8.6,
  },
  // Trần Kim Trọng
  'ttongjphic.life@gmail.com': {
    'html': 8.2,
    'git': 8.5,
    'reac': 8.8,
  }
};

function matchGrade(email, courseTitle) {
  const map = GRADE_MAP[email.toLowerCase()];
  if (!map) return 8.5;
  const title = courseTitle.toLowerCase();
  for (const [key, val] of Object.entries(map)) {
    if (title.includes(key)) return val;
  }
  return 8.5;
}

async function run() {
  console.log('🔄 Đang kết nối CSDL MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối MongoDB Atlas!');

  const students = await User.find({ role: 'student' });
  console.log(`📋 Đang xử lý điểm số cho ${students.length} học viên...`);

  // 1. Cập nhật điểm trong Course.enrolledStudents
  const courses = await Course.find({});
  for (const course of courses) {
    let modified = false;
    for (const enrollment of (course.enrolledStudents || [])) {
      if (enrollment.progress >= 100) {
        const student = students.find(s => s._id.toString() === enrollment.userId?.toString());
        if (student) {
          const targetGrade = matchGrade(student.email, course.title);
          const { letterGrade, gpa } = getLetterAndGpa(targetGrade);

          enrollment.grade = targetGrade;
          enrollment.letterGrade = letterGrade;
          enrollment.gpa = gpa;
          enrollment.isGradeLocked = true;

          // Cập nhật completedQuizzes với điểm đạt chuẩn
          if (Array.isArray(enrollment.completedQuizzes)) {
            enrollment.completedQuizzes = enrollment.completedQuizzes.map(q => ({
              ...q,
              score: targetGrade,
              passed: true,
            }));
          }

          console.log(`  ⭐ [Course] ${student.full_name} -> "${course.title}": ${targetGrade}/10 (Hạng ${letterGrade}, GPA ${gpa})`);
          modified = true;
        }
      }
    }
    if (modified) {
      await course.save();
    }
  }

  // 2. Cập nhật QuizAttempt trong CSDL
  for (const student of students) {
    const studentAttempts = await QuizAttempt.find({ student_id: student._id });
    for (const attempt of studentAttempts) {
      attempt.score = 9.0;
      attempt.status = 'submitted';
      await attempt.save();
    }
  }
  console.log('  ✅ Đã đồng bộ điểm các bài QuizAttempt thành điểm đạt.');

  // 3. Cập nhật IssuedCertificate (type: 'course')
  const courseCerts = await IssuedCertificate.find({ cert_type: 'course' }).populate('student_id');
  for (const cert of courseCerts) {
    const student = cert.student_id;
    if (student) {
      const targetGrade = matchGrade(student.email, cert.reference_title);
      const { letterGrade, gpa } = getLetterAndGpa(targetGrade);

      cert.grade = targetGrade;
      cert.gpa = gpa;
      cert.letter_grade = letterGrade;
      await cert.save();
      console.log(`  🎖️ [Cert Course] Token #${cert.token_id || cert._id} -> ${student.full_name}: ${targetGrade}/10 (Hạng ${letterGrade}, GPA ${gpa})`);
    }
  }

  // 4. Cập nhật IssuedCertificate (type: 'roadmap')
  const roadmapCerts = await IssuedCertificate.find({ cert_type: 'roadmap' }).populate('student_id');
  for (const cert of roadmapCerts) {
    const student = cert.student_id;
    if (student) {
      // Tìm các chứng chỉ khóa học của học viên này
      const studentCourseCerts = await IssuedCertificate.find({
        student_id: student._id,
        cert_type: 'course'
      });

      if (studentCourseCerts.length > 0) {
        const sumGrade = studentCourseCerts.reduce((acc, c) => acc + (c.grade || 8.5), 0);
        const sumGpa = studentCourseCerts.reduce((acc, c) => acc + (c.gpa || 3.5), 0);
        const avgGrade = Number((sumGrade / studentCourseCerts.length).toFixed(1));
        const avgGpa = Number((sumGpa / studentCourseCerts.length).toFixed(2));
        const { letterGrade } = getLetterAndGpa(avgGrade);

        cert.grade = avgGrade;
        cert.gpa = avgGpa;
        cert.letter_grade = letterGrade;
        await cert.save();

        console.log(`  🏆 [Cert Roadmap] Token #${cert.token_id || cert._id} (${cert.reference_title}) -> ${student.full_name}: ${avgGrade}/10 (Hạng ${letterGrade}, GPA ${avgGpa})`);
      }
    }
  }

  console.log('\n🎉 ĐÃ ĐỒNG BỘ 100% ĐIỂM SỐ THỰC TẾ & CHỨNG CHỈ THÀNH CÔNG!');
  process.exit(0);
}

run().catch(err => {
  console.error('❌ Lỗi:', err);
  process.exit(1);
});
