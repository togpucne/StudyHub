import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { ethers } from 'ethers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

import Course from '../models/course/course.model.js';
import User from '../models/user/user.model.js';
import Certificate from '../models/certificate/certificate.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';
import * as blockchainService from '../services/blockchain/blockchain.service.js';
import * as ipfsService from '../services/blockchain/ipfs.service.js';

async function main() {
  console.log('🚀 Starting Clean Real Certificate Data Reset & Reseed...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  // ── 1. XÓA TOÀN BỘ DỮ LIỆU RÁC ─────────────────────────────────────────────
  const delCerts = await Certificate.deleteMany({});
  console.log(`🗑️ Đã xóa ${delCerts.deletedCount} mẫu chứng nhận rác cũ`);

  const delIssued = await IssuedCertificate.deleteMany({});
  console.log(`🗑️ Đã xóa ${delIssued.deletedCount} chứng nhận đã cấp rác cũ`);

  await Course.updateMany({}, {
    $set: {
      certificate_id: null,
      certificateId: '',
      certificate_template: '',
      certificate_color: '',
      certificate_title: '',
      certificate_course_name: '',
      certificate_issue_date: '',
      certificate_instructor: ''
    }
  });
  console.log('🧹 Đã dọn dẹp các trường chứng nhận rác trên tất cả khóa học');

  // ── 2. TÌM GIẢNG VIÊN VÀ HỌC VIÊN THẬT ──────────────────────────────────────
  const teacher = await User.findOne({ role: 'teacher', email: 'teacher@gmail.com' });
  if (!teacher) throw new Error('Không tìm thấy giảng viên teacher@gmail.com');
  console.log(`👨‍🏫 Giảng viên: ${teacher.full_name} (${teacher._id})`);

  const studentPhuc = await User.findOne({ email: 'joydaide2004@gmail.com' });
  const studentHoaiAnh = await User.findOne({ email: 'judoit204@gmail.com' });
  const studentThang = await User.findOne({ email: 'quocthang@gmail.com' });

  if (!studentPhuc || !studentHoaiAnh || !studentThang) {
    throw new Error('Không tìm thấy đủ học viên thật');
  }

  // ── 3. TẠO CÁC MẪU CHỨNG NHẬN PHÔI THẬT (REUSABLE TEMPLATES) ─────────────
  // Người dùng yêu cầu:
  // "Luồng là khi bấm vào Chứng nhận sẽ tạo ra các mẫu ví dụ mẫu 1, mẫu 2, mẫu 3.
  //  Sau khi bấm vào tạo mẫu chứng chỉ thì nó hiện ra tên mẫu (mẫu 1, mẫu 2 mẫu 3 chẳng hạn)
  //  và cho đổi cái mẫu giao diện template, màu sắc chủ đạo."
  const template1 = await Certificate.create({
    teacher_id: teacher._id,
    title: 'Mẫu 1 - Phong cách Cổ điển (Classic Navy)',
    template_id: 'tpl-01',
    color_id: 'navy',
    student_name: 'Nguyễn Văn B',
    course_name: 'Khóa học Lập trình Web Fullstack',
    issue_date: '27/09/2026',
    instructor_name: teacher.full_name,
    status: 'active',
    type: 'course'
  });

  const template2 = await Certificate.create({
    teacher_id: teacher._id,
    title: 'Mẫu 2 - Phong cách Hiện đại (Modern Emerald)',
    template_id: 'tpl-02',
    color_id: 'emerald',
    student_name: 'Nguyễn Văn B',
    course_name: 'Khóa học Lập trình Backend Chuyên sâu',
    issue_date: '27/09/2026',
    instructor_name: teacher.full_name,
    status: 'active',
    type: 'course'
  });

  const template3 = await Certificate.create({
    teacher_id: teacher._id,
    title: 'Mẫu 3 - Phong cách Khung đôi (Double Frame Violet)',
    template_id: 'tpl-03',
    color_id: 'violet',
    student_name: 'Nguyễn Văn B',
    course_name: 'Khóa học Lập trình Frontend Nâng cao',
    issue_date: '27/09/2026',
    instructor_name: teacher.full_name,
    status: 'active',
    type: 'course'
  });

  console.log(`✅ Đã tạo 3 mẫu phôi chứng nhận chuẩn:
    - ${template1.title} (${template1._id})
    - ${template2.title} (${template2._id})
    - ${template3.title} (${template3._id})`);

  // ── 4. GÁN MẪU VÀO CÁC KHÓA HỌC THẬT (WITH CUSTOMIZATION OVERRIDES) ────────
  // Khóa HTML
  const courseHtml = await Course.findOne({ code: 'COURSE_898143' });
  if (courseHtml) {
    courseHtml.certificate_id = template1._id;
    courseHtml.certificateId = template1._id.toString();
    courseHtml.certificate_template = template1.template_id;
    courseHtml.certificate_color = template1.color_id;
    courseHtml.certificate_title = template1.title;
    courseHtml.certificate_course_name = 'Lập trình HTML & CSS Cơ Bản';
    courseHtml.certificate_issue_date = ''; // Auto-fill on completion
    courseHtml.certificate_instructor = teacher.full_name;
    await courseHtml.save();
    console.log(`🔗 Đã gắn Mẫu 1 vào khóa học: ${courseHtml.title}`);
  }

  // Khóa Golang
  const courseGolang = await Course.findOne({ code: 'COURSE_353763' });
  if (courseGolang) {
    courseGolang.certificate_id = template2._id;
    courseGolang.certificateId = template2._id.toString();
    courseGolang.certificate_template = template2.template_id;
    courseGolang.certificate_color = template2.color_id;
    courseGolang.certificate_title = template2.title;
    courseGolang.certificate_course_name = 'Lập trình Backend Chuyên Sâu Với Golang';
    courseGolang.certificate_issue_date = '';
    courseGolang.certificate_instructor = teacher.full_name;
    await courseGolang.save();
    console.log(`🔗 Đã gắn Mẫu 2 vào khóa học: ${courseGolang.title}`);
  }

  // Khóa ReactJS
  const courseReact = await Course.findOne({ code: 'COURSE_179328' });
  if (courseReact) {
    courseReact.certificate_id = template3._id;
    courseReact.certificateId = template3._id.toString();
    courseReact.certificate_template = template3.template_id;
    courseReact.certificate_color = template3.color_id;
    courseReact.certificate_title = template3.title;
    courseReact.certificate_course_name = 'Lập trình ReactJS & Frontend Toàn Diện';
    courseReact.certificate_issue_date = '';
    courseReact.certificate_instructor = teacher.full_name;
    await courseReact.save();
    console.log(`🔗 Đã gắn Mẫu 3 vào khóa học: ${courseReact.title}`);
  }

  // ── 5. CẤP CHỨNG CHỈ THẬT & MINT ON-CHAIN ──────────────────────────────────
  // Học viên hoàn thành 100%:
  // Phúc & Hoài Anh đã xong khóa HTML -> Cấp chứng chỉ HTML
  // Thắng đã xong khóa Golang -> Cấp chứng chỉ Golang

  const issueList = [
    {
      student: studentPhuc,
      course: courseHtml,
      template: template1,
      grade: 9.0,
      letterGrade: 'A',
      gpa: 3.8
    },
    {
      student: studentHoaiAnh,
      course: courseHtml,
      template: template1,
      grade: 8.5,
      letterGrade: 'B+',
      gpa: 3.5
    },
    {
      student: studentThang,
      course: courseGolang,
      template: template2,
      grade: 9.5,
      letterGrade: 'A+',
      gpa: 4.0
    }
  ];

  for (const item of issueList) {
    if (!item.course) continue;

    console.log(`\n🎓 Cấp chứng nhận thật cho học viên: ${item.student.full_name} (${item.student.email})`);
    console.log(`   Khóa học: ${item.course.certificate_course_name || item.course.title}`);

    // Resolve wallet (dùng wallet thật nếu có, hoặc fallback custodial)
    let studentWallet = item.student.walletAddress;
    if (!studentWallet) {
      const seed = `studyhub-custodial-${item.student._id.toString()}`;
      const hash = ethers.keccak256(ethers.toUtf8Bytes(seed));
      studentWallet = new ethers.Wallet(hash).address.toLowerCase();
    }

    const issued = await IssuedCertificate.create({
      student_id: item.student._id,
      student_name: item.student.full_name, // Real student account name
      student_wallet: studentWallet.toLowerCase(),
      cert_type: 'course',
      reference_id: item.course._id.toString(),
      reference_title: item.course.certificate_course_name || item.course.title,
      certificate_template_id: item.template._id,
      issuer_id: teacher._id,
      issuer_name: item.course.certificate_instructor || teacher.full_name,
      grade: item.grade,
      gpa: item.gpa,
      letter_grade: item.letterGrade,
      issue_date: new Date(),
      blockchain_status: 'minting',
      network: process.env.BLOCKCHAIN_NETWORK || 'localhost'
    });

    // Mint on-chain nếu blockchain khả dụng
    if (blockchainService.isBlockchainEnabled()) {
      try {
        const metadata = ipfsService.buildCourseMetadata({
          studentName: item.student.full_name,
          courseName: item.course.certificate_course_name || item.course.title,
          courseId: item.course._id.toString(),
          instructorName: item.course.certificate_instructor || teacher.full_name,
          grade: item.grade,
          letterGrade: item.letterGrade,
          gpa: item.gpa,
          issueDate: new Date().toLocaleDateString('vi-VN'),
          templateId: item.template.template_id,
          colorId: item.template.color_id,
          imageUri: ''
        });

        const ipfsUri = await ipfsService.uploadMetadataToIPFS(metadata);
        issued.ipfs_metadata_uri = ipfsUri;

        const result = await blockchainService.mintCourseCertificate(
          issued.student_wallet,
          item.course._id.toString(),
          ipfsUri
        );

        issued.blockchain_status = 'minted';
        issued.token_id = result.tokenId;
        issued.tx_hash = result.txHash;
        issued.block_number = result.blockNumber;
        issued.contract_address = process.env.BLOCKCHAIN_CONTRACT_ADDRESS;
        await issued.save();

        console.log(`   ✅ SBT Minted thành công! Token ID: #${result.tokenId}, Tx: ${result.txHash}`);
      } catch (err) {
        console.warn(`   ⚠️ Mint on-chain gặp lỗi: ${err.message}. Đánh dấu pending.`);
        issued.blockchain_status = 'pending';
        await issued.save();
      }
    } else {
      issued.blockchain_status = 'pending';
      await issued.save();
    }
  }

  console.log('\n🎉 Hoàn thành xuất sắc việc reset và tạo dữ liệu thật 100%!');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Script failed:', err);
  process.exit(1);
});
