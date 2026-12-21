import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const { default: Certificate } = await import('../models/certificate/certificate.model.js');
  const { default: Roadmap } = await import('../models/roadmap/roadmap.model.js');
  const { Course } = await import('../models/course/index.model.js');
  
  const certs = await Certificate.find({}).lean();
  console.log('--- CERTIFICATES (count: ' + certs.length + ') ---');
  certs.forEach(c => console.log(c._id.toString(), '| Type:', c.type, '| Title:', c.title, '| Template:', c.template_id, '| CourseName:', c.course_name));

  const roadmaps = await Roadmap.find({}).lean();
  console.log('--- ROADMAPS (count: ' + roadmaps.length + ') ---');
  roadmaps.forEach(r => console.log(r._id.toString(), '| Title:', r.title, '| certId:', r.certificateId));

  const coursesWithCert = await Course.find({
    $or: [
      { certificate_id: { $exists: true, $ne: null } },
      { certificateId: { $exists: true, $ne: null } }
    ]
  }).select('title certificate_id certificateId').lean();
  console.log('--- COURSES WITH CERT (count: ' + coursesWithCert.length + ') ---');
  coursesWithCert.forEach(c => console.log(c._id.toString(), '| Title:', c.title, '| cert_id:', c.certificate_id || c.certificateId));

  process.exit(0);
}
run();
