/**
 * fix-enrollment-data.js
 * 
 * Sửa lại dữ liệu enrollment của các học viên đã nhận chứng nhận trong seed:
 * - Đặt completedLectures = tất cả lecture IDs trong khóa học
 * - Đặt completedQuizzes = tất cả quiz IDs được gắn vào lectures (với điểm hợp lý)
 * - Đặt progress = 100, isGradeLocked = true
 * 
 * Điều kiện nhận chứng nhận mới (sau khi sửa logic):
 *   canReceiveCertificate = progress >= 100 AND allQuizzesDone
 *   allQuizzesDone = đã làm hết mọi quiz (kể cả finalQuiz)
 * 
 * Usage: node scripts/fix-enrollment-data.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI;

async function main() {
  console.log('=== FIX ENROLLMENT DATA ===');
  console.log('Muc tieu: Dam bao hoc vien da co chung nhan du dieu kien nhan (completedLectures + completedQuizzes day du)\n');

  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;

  // 1. Lay thong tin hoc vien
  const studentPhuc = await db.collection('users').findOne({ email: 'joydaide2004@gmail.com' });
  const studentHoaiAnh = await db.collection('users').findOne({ email: 'judoit204@gmail.com' });
  const studentThang = await db.collection('users').findOne({ email: 'quocthang@gmail.com' });

  console.log('Hoc vien:', {
    phuc: studentPhuc?.full_name || 'Khong tim thay',
    hoaiAnh: studentHoaiAnh?.full_name || 'Khong tim thay',
    thang: studentThang?.full_name || 'Khong tim thay'
  });

  // 2. Lay khoa hoc
  const courseHtml = await db.collection('courses').findOne({ title: { $regex: 'HTML', $options: 'i' } });
  const courseGolang = await db.collection('courses').findOne({ title: { $regex: 'Golang', $options: 'i' } });

  if (!courseHtml || !courseGolang) {
    console.error('Khong tim thay khoa hoc HTML hoac Golang!');
    process.exit(1);
  }

  console.log('\nKhoa hoc:', {
    html: courseHtml.title,
    golang: courseGolang.title
  });

  /**
   * Lay tat ca lecture IDs va quiz IDs tu mot course document
   */
  function extractCourseContent(course) {
    const lectureIds = [];
    const quizIds = [];

    (course.sections || []).forEach(sec => {
      (sec.lectures || []).forEach(lec => {
        const lecId = lec.id || lec._id?.toString();
        if (lecId) lectureIds.push(lecId);
        
        // Neu lecture co gan quiz (va khong phai finalQuiz)
        if (lec.quizId && lec.quizId !== course.finalQuizId) {
          if (!quizIds.includes(lec.quizId.toString())) {
            quizIds.push(lec.quizId.toString());
          }
        }
      });
    });

    // Them finalQuiz neu co
    if (course.finalQuizId && !quizIds.includes(course.finalQuizId.toString())) {
      quizIds.push(course.finalQuizId.toString());
    }

    return { lectureIds, quizIds };
  }

  /**
   * Tao completedQuizzes array tu danh sach quiz IDs
   */
  function buildCompletedQuizzes(quizIds, grade = 8.5, finalQuizId = null) {
    const now = new Date();
    return quizIds.map((qId, idx) => {
      const isFinal = qId === finalQuizId;
      // finalQuiz co diem tuong duong grade, regular quiz cao hon chut
      const baseScore = isFinal ? grade : Math.min(10, grade + 0.3);
      const score = Number(baseScore.toFixed(1));
      return {
        quizId: qId,
        score: score,
        completedAt: new Date(now.getTime() - (quizIds.length - idx) * 3600000)
      };
    });
  }

  /**
   * Cap nhat enrollment cua hoc vien trong mot khoa hoc
   */
  async function updateEnrollment(course, student, gradeScore, letterGrade, gpa) {
    if (!student) {
      console.log('  Skip: hoc vien khong ton tai');
      return;
    }

    const { lectureIds, quizIds } = extractCourseContent(course);
    const completedQuizzes = buildCompletedQuizzes(quizIds, gradeScore, course.finalQuizId);

    console.log(`\nCap nhat enrollment: ${student.full_name} -> ${course.title}`);
    console.log(`  - Tong bai giang: ${lectureIds.length}`);
    console.log(`  - Tong quiz: ${quizIds.length}`);
    console.log(`  - Grade: ${gradeScore} (${letterGrade}, GPA: ${gpa})`);

    const result = await db.collection('courses').updateOne(
      {
        _id: course._id,
        'enrolledStudents.userId': student._id
      },
      {
        $set: {
          'enrolledStudents.$.completedLectures': lectureIds,
          'enrolledStudents.$.completedQuizzes': completedQuizzes,
          'enrolledStudents.$.progress': 100,
          'enrolledStudents.$.grade': gradeScore,
          'enrolledStudents.$.gpa': gpa,
          'enrolledStudents.$.letterGrade': letterGrade,
          'enrolledStudents.$.isGradeLocked': true,
          'enrolledStudents.$.lastLectureId': lectureIds[lectureIds.length - 1] || ''
        }
      }
    );

    if (result.modifiedCount === 0) {
      // Hoc vien chua enrolled -> them moi
      console.log(`  Hoc vien chua co trong enrolledStudents, dang them moi...`);
      await db.collection('courses').updateOne(
        { _id: course._id },
        {
          $push: {
            enrolledStudents: {
              userId: student._id,
              enrolledAt: new Date(Date.now() - 30 * 24 * 3600000), // 30 ngay truoc
              progress: 100,
              completedLectures: lectureIds,
              lastLectureId: lectureIds[lectureIds.length - 1] || '',
              completedQuizzes: completedQuizzes,
              downloadedDocuments: [],
              grade: gradeScore,
              gpa: gpa,
              letterGrade: letterGrade,
              isGradeLocked: true
            }
          }
        }
      );
      console.log(`  Da them enrollment moi`);
    } else {
      console.log(`  Da cap nhat enrollment (modified: ${result.modifiedCount})`);
    }
  }

  // 3. Cap nhat enrollment cho tung hoc vien co chung nhan trong seed

  // Phuc - HTML (grade 9.5, A)
  await updateEnrollment(courseHtml, studentPhuc, 9.5, 'A', 3.7);

  // Hoai Anh - HTML (grade 8.8, B+)
  await updateEnrollment(courseHtml, studentHoaiAnh, 8.8, 'B+', 3.5);

  // Thang - Golang (grade 6.0, C - da thu hoi chung nhan, nhung enrollment van can du dieu kien)
  await updateEnrollment(courseGolang, studentThang, 6.0, 'C', 2.0);

  console.log('\n=== KET QUA ===');
  console.log('Da cap nhat enrollment data cho cac hoc vien');
  console.log('Dieu kien canReceiveCertificate sau khi fix:');
  console.log('  - progress = 100% (da xem het tat ca bai hoc)');
  console.log('  - allQuizzesDone = true (da lam het tat ca bai kiem tra)');
  console.log('\nLuu y: Hoc vien Thang da thu hoi chung nhan (isRevoked: true)');
  console.log('nhung enrollment van du dieu kien hoc tap.');

  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
