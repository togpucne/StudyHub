import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const { Course } = await import('../models/course/index.model.js');
  const { default: User } = await import('../models/user/user.model.js');
  const { default: Roadmap } = await import('../models/roadmap/roadmap.model.js');
  const { default: IssuedCertificate } = await import('../models/certificate/issuedCertificate.model.js');

  const students = await User.find({ role: 'student' }).lean();
  console.log('=== REAL STUDENTS ===');
  students.forEach(s => console.log(`- ${s._id} | ${s.full_name} | ${s.email} | wallet: ${s.wallet_address}`));

  const courses = await Course.find({}).lean();
  console.log('\n=== REAL COURSES & ENROLLMENTS ===');
  courses.forEach(c => {
    const enrollments = c.enrolledStudents || [];
    console.log(`Course [${c._id}] "${c.title}" (Cert: ${c.certificate_id || c.certificateId || 'None'}) - Enrolled count: ${enrollments.length}`);
    enrollments.forEach(e => {
      const student = students.find(s => s._id.toString() === e.userId?.toString());
      console.log(`   -> Student: ${student?.full_name || e.userId} | Progress: ${e.progress}% | Grade: ${e.grade}`);
    });
  });

  const roadmaps = await Roadmap.find({}).lean();
  console.log('\n=== REAL ROADMAPS ===');
  roadmaps.forEach(r => {
    console.log(`Roadmap [${r._id}] "${r.title}" (CertTemplate: ${r.certificateId}) - Steps: ${r.steps?.length} courses, minRequired: ${r.minRequiredCourses}`);
    r.steps?.forEach((st, idx) => {
      console.log(`   Step ${idx + 1}: ${st.courseTitle} (ID: ${st.courseId})`);
    });
  });

  const issued = await IssuedCertificate.find({}).lean();
  console.log('\n=== CURRENT ISSUED CERTIFICATES ===');
  console.log(`Total count: ${issued.length}`);

  process.exit(0);
}
run();
