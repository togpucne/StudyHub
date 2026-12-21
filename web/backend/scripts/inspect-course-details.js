import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import User from '../models/user/user.model.js';
import Course from '../models/course/course.model.js';

async function inspect() {
  await mongoose.connect(process.env.MONGODB_URI);
  const courses = await Course.find().populate('created_by', 'full_name email username role').lean();
  courses.forEach(c => {
    console.log({
      id: c._id.toString(),
      title: c.title,
      created_by: c.created_by?.full_name,
      certificate_instructor: c.certificate_instructor,
      certificate_course_name: c.certificate_course_name,
      instructor: c.instructor,
      certificate_id: c.certificate_id,
      certificate_template: c.certificate_template
    });
  });
  await mongoose.disconnect();
}

inspect().catch(console.error);
