import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();

import Certificate from '../models/certificate/certificate.model.js';
import Roadmap from '../models/roadmap/roadmap.model.js';
import User from '../models/user/user.model.js';

async function seedRoadmapCertificates() {
  console.log('🚀 Bắt đầu khởi tạo các Mẫu Chứng chỉ Lộ trình (type: roadmap)...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối MongoDB Atlas');

  // Tìm tài khoản admin
  let admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    admin = await User.findOne({});
  }
  const adminId = admin ? admin._id : new mongoose.Types.ObjectId();

  // Xóa các mẫu roadmap cũ nếu có để tạo mới đồng bộ
  await Certificate.deleteMany({ type: 'roadmap' });
  console.log('🧹 Đã dọn dẹp các mẫu chứng chỉ lộ trình cũ');

  const roadmapTemplates = [
    {
      teacher_id: adminId,
      title: 'Mẫu 1 - Phong cách Cổ điển (Classic Gold)',
      template_id: 'theme-classic',
      color_id: 'classic',
      student_name: 'Nguyễn Văn A',
      course_name: 'Lộ trình Chuyên sâu',
      issue_date: '25/08/2026',
      instructor_name: 'Giám đốc',
      status: 'active',
      type: 'roadmap',
      advanced_settings: {
        kicker: 'StudyHub trân trọng trao tặng',
        cert_title: 'Chứng chỉ hoàn thành lộ trình',
        body_text: 'đã hoàn thành xuất sắc toàn bộ lộ trình <b>{roadmap_name}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.',
        sign_title: 'Giám đốc đào tạo, StudyHub',
        show_stamp: true
      }
    },
    {
      teacher_id: adminId,
      title: 'Mẫu 2 - Phong cách Hiện đại (Modern Blue)',
      template_id: 'theme-modern',
      color_id: 'navy',
      student_name: 'Nguyễn Văn A',
      course_name: 'Lộ trình Chuyên sâu',
      issue_date: '25/08/2026',
      instructor_name: 'Giám đốc',
      status: 'active',
      type: 'roadmap',
      advanced_settings: {
        kicker: 'StudyHub trân trọng trao tặng',
        cert_title: 'Chứng chỉ hoàn thành lộ trình',
        body_text: 'đã hoàn thành xuất sắc toàn bộ lộ trình <b>{roadmap_name}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.',
        sign_title: 'Giám đốc đào tạo, StudyHub',
        show_stamp: true
      }
    },
    {
      teacher_id: adminId,
      title: 'Mẫu 3 - Phong cách Cao cấp (Premium Emerald)',
      template_id: 'theme-premium',
      color_id: 'gold',
      student_name: 'Nguyễn Văn A',
      course_name: 'Lộ trình Chuyên sâu',
      issue_date: '25/08/2026',
      instructor_name: 'Giám đốc',
      status: 'active',
      type: 'roadmap',
      advanced_settings: {
        kicker: 'StudyHub trân trọng trao tặng',
        cert_title: 'Chứng chỉ hoàn thành lộ trình',
        body_text: 'đã hoàn thành xuất sắc toàn bộ lộ trình <b>{roadmap_name}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.',
        sign_title: 'Giám đốc đào tạo, StudyHub',
        show_stamp: true
      }
    },
    {
      teacher_id: adminId,
      title: 'Mẫu 4 - Phong cách Tối giản (Minimalist Slate)',
      template_id: 'theme-mono',
      color_id: 'slate',
      student_name: 'Nguyễn Văn A',
      course_name: 'Lộ trình Chuyên sâu',
      issue_date: '25/08/2026',
      instructor_name: 'Giám đốc',
      status: 'active',
      type: 'roadmap',
      advanced_settings: {
        kicker: 'StudyHub trân trọng trao tặng',
        cert_title: 'Chứng chỉ hoàn thành lộ trình',
        body_text: 'đã hoàn thành xuất sắc toàn bộ lộ trình <b>{roadmap_name}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.',
        sign_title: 'Giám đốc đào tạo, StudyHub',
        show_stamp: true
      }
    }
  ];

  const createdCerts = await Certificate.insertMany(roadmapTemplates);
  console.log(`✅ Đã tạo thành công ${createdCerts.length} Mẫu Chứng chỉ Lộ trình:`);
  createdCerts.forEach(c => console.log(`  - [${c._id}] ${c.title} (${c.template_id})`));

  // Gán chứng chỉ tương ứng cho 4 lộ trình
  const roadmaps = await Roadmap.find({});
  if (roadmaps.length >= 4) {
    roadmaps[0].certificateId = createdCerts[1]._id.toString(); // Frontend -> Mẫu 2 Modern
    roadmaps[0].certificateTitle = createdCerts[1].title;
    await roadmaps[0].save();

    roadmaps[1].certificateId = createdCerts[2]._id.toString(); // Fullstack JS -> Mẫu 3 Premium
    roadmaps[1].certificateTitle = createdCerts[2].title;
    await roadmaps[1].save();

    roadmaps[2].certificateId = createdCerts[0]._id.toString(); // PHP -> Mẫu 1 Classic
    roadmaps[2].certificateTitle = createdCerts[0].title;
    await roadmaps[2].save();

    roadmaps[3].certificateId = createdCerts[3]._id.toString(); // .NET -> Mẫu 4 Mono
    roadmaps[3].certificateTitle = createdCerts[3].title;
    await roadmaps[3].save();

    console.log('✅ Đã liên kết 4 lộ trình với các Mẫu Chứng chỉ tương ứng thành công!');
  }

  process.exit(0);
}

seedRoadmapCertificates().catch(err => {
  console.error('❌ Lỗi khi khởi tạo mẫu chứng chỉ:', err);
  process.exit(1);
});
