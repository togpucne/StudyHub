import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import User from '../models/user/user.model.js';
import Course from '../models/course/course.model.js';
import Roadmap from '../models/roadmap/roadmap.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';

async function checkDetails() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const issued = await IssuedCertificate.find().lean();
  console.log(`Total issued certificates: ${issued.length}`);

  for (const ic of issued) {
    if (ic.cert_type === 'course') {
      const course = await Course.findById(ic.reference_id).populate('created_by', 'full_name email').lean();
      if (!course) {
        console.log(`[Token #${ic.token_id}] COURSE NOT FOUND: ref_id=${ic.reference_id}`);
      } else {
        const creatorName = course.created_by?.full_name || 'No Creator';
        const expectedInstructor = course.certificate_instructor || creatorName;
        const titleMismatch = ic.reference_title !== course.title;
        const issuerMismatch = ic.issuer_name !== expectedInstructor;
        const issuerIdMismatch = course.created_by && ic.issuer_id?.toString() !== course.created_by._id?.toString();

        console.log(`[Token #${ic.token_id}] Student: ${ic.student_name}`);
        console.log(`   Course ID: ${course._id}`);
        console.log(`   Title: Issued="${ic.reference_title}" | ActualCourse="${course.title}" | Mismatch=${titleMismatch}`);
        console.log(`   Instructor: Issued="${ic.issuer_name}" | Expected="${expectedInstructor}" (Creator: ${creatorName}) | Mismatch=${issuerMismatch}`);
        console.log(`   IssuerId: Issued="${ic.issuer_id}" | CourseCreatorId="${course.created_by?._id}" | Mismatch=${issuerIdMismatch}`);
        console.log(`   Course.certificate_course_name="${course.certificate_course_name}" | Course.certificate_instructor="${course.certificate_instructor}"`);
      }
    } else if (ic.cert_type === 'roadmap') {
      const roadmap = await Roadmap.findById(ic.reference_id).lean();
      console.log(`[Token #${ic.token_id}] ROADMAP Student: ${ic.student_name}`);
      console.log(`   Roadmap ID: ${ic.reference_id}`);
      console.log(`   Title: Issued="${ic.reference_title}" | ActualRoadmap="${roadmap?.title || roadmap?.name}"`);
      console.log(`   Issuer: Issued="${ic.issuer_name}"`);
    }
  }

  await mongoose.disconnect();
}

checkDetails().catch(console.error);
