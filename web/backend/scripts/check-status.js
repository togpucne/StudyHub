import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const { default: User } = await import('../models/user/user.model.js');
  const { Course } = await import('../models/course/index.model.js');
  const { default: IssuedCertificate } = await import('../models/certificate/issuedCertificate.model.js');
  const { default: Roadmap } = await import('../models/roadmap/roadmap.model.js');

  console.log('=== USERS (STUDENTS) ===');
  const students = await User.find({ role: 'student' }).select('_id full_name email walletAddress').lean();
  students.forEach(s => console.log(s._id.toString(), '|', s.full_name, '|', s.email, '|', s.walletAddress || 'no-wallet'));

  console.log('\n=== ROADMAPS ===');
  const roadmaps = await Roadmap.find().lean();
  roadmaps.forEach(r => {
    console.log(r._id.toString(), '|', r.title, '| Min:', r.minRequiredCourses, '| Steps:', r.steps?.map(s => s.courseTitle).join(', '));
  });

  console.log('\n=== ISSUED CERTIFICATES ===');
  const issued = await IssuedCertificate.find().lean();
  console.log('Total Issued:', issued.length);
  issued.forEach(c => console.log(c._id.toString(), '| Type:', c.cert_type, '| Student:', c.student_name, '| Title:', c.reference_title, '| Date:', c.issue_date, '| Status:', c.blockchain_status, '| TokenId:', c.token_id));

  console.log('\n=== COMPLETED COURSES (Progress >= 100) ===');
  const courses = await Course.find({ 'enrolledStudents.0': { $exists: true } }).select('_id title enrolledStudents').lean();
  for (const c of courses) {
    for (const e of c.enrolledStudents) {
      if (e.progress >= 100) {
        const student = students.find(s => s._id.toString() === e.userId?.toString());
        console.log('Student:', student ? student.full_name : e.userId, '| Course:', c.title, '| Grade:', e.grade, '| Enrolled:', e.enrolledAt, '| CompletedAt:', e.completedAt || e.lastAccessedAt);
      }
    }
  }

  process.exit(0);
}
run();
