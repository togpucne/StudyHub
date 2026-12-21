import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import Certificate from '../models/certificate/certificate.model.js';

async function inspectCerts() {
  await mongoose.connect(process.env.MONGODB_URI);
  const certs = await Certificate.find().lean();
  console.log(`Found ${certs.length} certificate templates:`);
  certs.forEach(c => {
    console.log({
      id: c._id.toString(),
      title: c.title,
      instructor_name: c.instructor_name,
      template_id: c.template_id,
      color_id: c.color_id,
      course_id: c.course_id,
      created_by: c.created_by
    });
  });
  await mongoose.disconnect();
}

inspectCerts().catch(console.error);
