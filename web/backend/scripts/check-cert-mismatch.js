import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import Course from '../models/course/course.model.js';
import User from '../models/user/user.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to DB');

  const courses = await Course.find().populate('created_by', 'full_name email username').lean();
  console.log('\n--- COURSES ---');
  const courseMap = {};
  courses.forEach(c => {
    const creator = c.created_by;
    const instructorName = c.instructor || c.certificate_instructor || (creator ? creator.full_name : 'Unknown');
    courseMap[c._id.toString()] = {
      title: c.title,
      creatorId: creator?._id,
      creatorName: creator?.full_name,
      instructorName,
      rawInstructor: c.instructor,
      certInstructor: c.certificate_instructor
    };
    console.log(`Course ID: ${c._id} | Title: "${c.title}" | Creator: ${creator?.full_name} (${creator?.email}) | instructor field: "${c.instructor}" | cert_instructor: "${c.certificate_instructor}"`);
  });

  const issued = await IssuedCertificate.find().lean();
  console.log(`\n--- ISSUED CERTIFICATES (${issued.length}) ---`);
  issued.forEach(ic => {
    const matchedCourse = courseMap[ic.reference_id];
    console.log(`Token #${ic.token_id || 'N/A'} | Type: ${ic.cert_type} | Student: ${ic.student_name}`);
    console.log(`  Current ref_title: "${ic.reference_title}" | Current issuer_name: "${ic.issuer_name}"`);
    if (ic.cert_type === 'course') {
      if (matchedCourse) {
        console.log(`  -> Actual Course Title: "${matchedCourse.title}" | Actual Creator: "${matchedCourse.creatorName}" | Expected Issuer: "${matchedCourse.instructorName}"`);
      } else {
        console.log(`  -> WARNING: No matching course found for reference_id: ${ic.reference_id}`);
      }
    }
  });

  await mongoose.disconnect();
}

check().catch(console.error);
