import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import User from '../models/user/user.model.js';
import Course from '../models/course/course.model.js';
import Roadmap from '../models/roadmap/roadmap.model.js';
import Certificate from '../models/certificate/certificate.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';

async function syncCertCourseInfo() {
  console.log('🔄 Bắt đầu đồng bộ thông tin Chứng nhận & Khóa học (Tên khóa học & Tên giảng viên sở hữu)...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối MongoDB Atlas');

  // 1. Đồng bộ Certificate Templates (Mẫu chứng chỉ)
  console.log('\n--- 1. ĐỒNG BỘ CÁC MẪU CHỨNG CHỈ (Certificate Templates) ---');
  const templates = await Certificate.find().populate('teacher_id', 'full_name email role');
  for (const tpl of templates) {
    let newInstructorName = tpl.instructor_name;
    if (tpl.teacher_id && tpl.teacher_id.full_name) {
      newInstructorName = tpl.teacher_id.full_name;
    } else if (tpl.title && (tpl.title.includes('Hello Boy') || tpl.title.includes('Kỹ thuật') || tpl.title.includes('Sáng tạo') || tpl.title.includes('Chuyên nghiệp'))) {
      // Hello Boy's templates
      newInstructorName = 'Hello Boy';
    } else if (tpl.title && tpl.title.includes('Giám đốc')) {
      newInstructorName = 'Giám đốc đào tạo, StudyHub';
    }

    if (tpl.instructor_name !== newInstructorName) {
      console.log(`  Mẫu "${tpl.title}" (${tpl._id}): Đổi instructor_name "${tpl.instructor_name}" -> "${newInstructorName}"`);
      tpl.instructor_name = newInstructorName;
      await tpl.save();
    } else {
      console.log(`  Mẫu "${tpl.title}" (${tpl._id}): instructor_name = "${tpl.instructor_name}" (Chuẩn)`);
    }
  }

  // 2. Đồng bộ Course (Khóa học)
  console.log('\n--- 2. ĐỒNG BỘ KHÓA HỌC (Courses) ---');
  const courses = await Course.find().populate('created_by', 'full_name email role');
  const courseMap = {};

  for (const course of courses) {
    const creatorName = course.created_by?.full_name || 'Nguyễn Giáo Viên';
    const oldCertCourseName = course.certificate_course_name;
    const oldCertInstructor = course.certificate_instructor;

    course.certificate_course_name = course.title;
    course.certificate_instructor = creatorName;
    await course.save();

    courseMap[course._id.toString()] = {
      title: course.title,
      creatorId: course.created_by?._id,
      creatorName,
      instructor: creatorName
    };

    console.log(`  Khóa học [${course._id}] "${course.title}"`);
    console.log(`    -> certificate_course_name: "${oldCertCourseName}" -> "${course.certificate_course_name}"`);
    console.log(`    -> certificate_instructor: "${oldCertInstructor}" -> "${course.certificate_instructor}" (Chủ sở hữu: ${creatorName})`);
  }

  // 3. Đồng bộ Roadmaps
  console.log('\n--- 3. ĐỒNG BỘ LỘ TRÌNH (Roadmaps) ---');
  const roadmaps = await Roadmap.find().lean();
  const roadmapMap = {};
  for (const r of roadmaps) {
    const rTitle = r.title || r.name;
    roadmapMap[r._id.toString()] = rTitle;
    console.log(`  Lộ trình [${r._id}] "${rTitle}"`);
  }

  // 4. Đồng bộ IssuedCertificate (Chứng nhận đã cấp)
  console.log('\n--- 4. ĐỒNG BỘ CÁC CHỨNG NHẬN ĐÃ CẤP (Issued Certificates) ---');
  const issuedList = await IssuedCertificate.find();
  let updatedCount = 0;

  for (const ic of issuedList) {
    let changed = false;
    const beforeTitle = ic.reference_title;
    const beforeIssuer = ic.issuer_name;
    const beforeIssuerId = ic.issuer_id?.toString();

    if (ic.cert_type === 'course') {
      const courseInfo = courseMap[ic.reference_id];
      if (courseInfo) {
        if (ic.reference_title !== courseInfo.title) {
          ic.reference_title = courseInfo.title;
          changed = true;
        }
        if (ic.issuer_name !== courseInfo.creatorName) {
          ic.issuer_name = courseInfo.creatorName;
          changed = true;
        }
        if (courseInfo.creatorId && (!ic.issuer_id || ic.issuer_id.toString() !== courseInfo.creatorId.toString())) {
          ic.issuer_id = courseInfo.creatorId;
          changed = true;
        }
      } else {
        console.warn(`  ⚠️ Không tìm thấy khóa học cho issued cert #${ic.token_id} (ref_id: ${ic.reference_id})`);
      }
    } else if (ic.cert_type === 'roadmap') {
      const rTitle = roadmapMap[ic.reference_id];
      if (rTitle && ic.reference_title !== rTitle) {
        ic.reference_title = rTitle;
        changed = true;
      }
      const defaultRoadmapIssuer = 'Giám đốc đào tạo, StudyHub';
      if (ic.issuer_name !== defaultRoadmapIssuer) {
        ic.issuer_name = defaultRoadmapIssuer;
        changed = true;
      }
    }

    if (changed) {
      await ic.save();
      updatedCount++;
      console.log(`  ✅ Cập nhật Token #${ic.token_id || ic._id} (${ic.cert_type}) cho học viên "${ic.student_name}":`);
      console.log(`     Tên khóa/lộ trình: "${beforeTitle}" -> "${ic.reference_title}"`);
      console.log(`     Người cấp (Giảng viên): "${beforeIssuer}" -> "${ic.issuer_name}"`);
      if (beforeIssuerId !== ic.issuer_id?.toString()) {
        console.log(`     Issuer ID: "${beforeIssuerId}" -> "${ic.issuer_id}"`);
      }
    } else {
      console.log(`  ✓ Token #${ic.token_id || ic._id} (${ic.cert_type}) đã chuẩn: "${ic.reference_title}" - "${ic.issuer_name}"`);
    }
  }

  console.log(`\n🎉 Hoàn thành! Đã cập nhật ${updatedCount}/${issuedList.length} chứng chỉ đã cấp.`);
  await mongoose.disconnect();
}

syncCertCourseInfo().catch(console.error);
