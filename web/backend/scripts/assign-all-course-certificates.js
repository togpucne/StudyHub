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
  console.log('🚀 Gán chứng nhận tương ứng cho TẤT CẢ các khóa học (Dữ liệu thật)...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  // 1. Tìm các giảng viên
  const teacher1 = await User.findOne({ email: 'teacher@gmail.com' });
  const teacher2 = await User.findOne({ email: 'helloboy240626@gmail.com' });

  if (!teacher1) throw new Error('Không tìm thấy giảng viên teacher@gmail.com');
  console.log(`👨‍🏫 Giảng viên 1: ${teacher1.full_name} (${teacher1._id})`);
  if (teacher2) {
    console.log(`👨‍🏫 Giảng viên 2: ${teacher2.full_name} (${teacher2._id})`);
  }

  // 2. Tạo/Đảm bảo đầy đủ các mẫu chứng nhận chuẩn mực cho Giảng viên 1 (Nguyễn Giáo Viên)
  async function getOrCreateTemplate(teacherId, title, templateId, colorId) {
    let tpl = await Certificate.findOne({ teacher_id: teacherId, title });
    if (!tpl) {
      tpl = await Certificate.create({
        teacher_id: teacherId,
        title,
        template_id: templateId,
        color_id: colorId,
        student_name: 'Nguyễn Văn B',
        course_name: 'Khóa học Mẫu',
        issue_date: '27/09/2026',
        instructor_name: 'Nguyễn Giáo Viên',
        status: 'active',
        type: 'course'
      });
      console.log(`  ➕ Tạo mẫu mới: ${title} (${tpl._id})`);
    } else {
      console.log(`  ✓ Đã có mẫu: ${title} (${tpl._id})`);
    }
    return tpl;
  }

  console.log('\n--- CÁC MẪU CHỨNG NHẬN CỦA NGUYỄN GIÁO VIÊN ---');
  const tplClassic = await getOrCreateTemplate(teacher1._id, 'Mẫu 1 - Phong cách Cổ điển (Classic Navy)', 'tpl-01', 'navy');
  const tplModern = await getOrCreateTemplate(teacher1._id, 'Mẫu 2 - Phong cách Hiện đại (Modern Emerald)', 'tpl-02', 'emerald');
  const tplDoubleFrame = await getOrCreateTemplate(teacher1._id, 'Mẫu 3 - Phong cách Khung đôi (Double Frame Violet)', 'tpl-03', 'violet');
  const tplMinimal = await getOrCreateTemplate(teacher1._id, 'Mẫu 4 - Phong cách Tối giản (Minimal Amber)', 'tpl-04', 'amber');
  const tplCorner = await getOrCreateTemplate(teacher1._id, 'Mẫu 5 - Phong cách Góc cạnh (Corner Ruby)', 'tpl-05', 'rose');

  // Mẫu cho Giảng viên 2 (Hello Boy)
  let tplHb1, tplHb2, tplHb3;
  if (teacher2) {
    console.log('\n--- CÁC MẪU CHỨNG NHẬN CỦA HELLO BOY ---');
    tplHb1 = await getOrCreateTemplate(teacher2._id, 'Mẫu 1 - Phong cách Kỹ thuật (Tech Blue)', 'tpl-01', 'navy');
    tplHb2 = await getOrCreateTemplate(teacher2._id, 'Mẫu 2 - Phong cách Sáng tạo (Creative Emerald)', 'tpl-02', 'emerald');
    tplHb3 = await getOrCreateTemplate(teacher2._id, 'Mẫu 3 - Phong cách Chuyên nghiệp (Pro Amber)', 'tpl-04', 'amber');
  }

  // 3. Danh sách cấu hình chuẩn tương ứng cho từng khóa học
  const courseConfigs = [
    // ── Khóa học của Nguyễn Giáo Viên ──
    {
      code: 'COURSE_898143', // Lập trình HTML Cơ Bản
      template: tplClassic,
      certCourseName: 'Lập trình HTML & CSS Cơ Bản',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_353763', // Golang Cơ Bản – Lập Trình Backend Với Go
      template: tplModern,
      certCourseName: 'Lập trình Backend Chuyên Sâu Với Golang',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_662513', // Java Cơ Bản – Nền Tảng Lập Trình Hướng Đối Tượng
      template: tplClassic,
      certCourseName: 'Lập trình Hướng Đối Tượng với Java Core & OOP',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_001287', // Node.js Cơ Bản – Lập Trình Backend Với JavaScript
      template: tplModern,
      certCourseName: 'Lập trình Backend RESTful API với Node.js & Express',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_023280', // Lập trình .NET cơ bản
      template: tplMinimal,
      certCourseName: 'Lập trình Ứng dụng Doanh nghiệp với C# & .NET Core',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_179328', // Lập trình Reacjts Cho người mới bắt đầu
      template: tplDoubleFrame,
      certCourseName: 'Lập trình Single Page Application với ReactJS',
      instructor: teacher1.full_name,
      issueDate: '27/09/2026'
    },

    // ── Khóa học của Hello Boy ──
    {
      code: 'COURSE_654817', // Python Cơ Bản – Lập Trình Từ Cơ Bản Đến Thực Hành
      template: tplHb1 || tplClassic,
      certCourseName: 'Lập trình Ứng dụng & Khoa học Dữ liệu với Python',
      instructor: teacher2?.full_name || 'Hello Boy',
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_401901', // GitHub Cơ Bản Cho Người Mới Bắt Đầu
      template: tplHb2 || tplModern,
      certCourseName: 'Quản lý Phiên bản và Làm việc Nhóm với Git & GitHub',
      instructor: teacher2?.full_name || 'Hello Boy',
      issueDate: '27/09/2026'
    },
    {
      code: 'COURSE_776662', // Lập trình PHP
      template: tplHb3 || tplMinimal,
      certCourseName: 'Lập trình Web Động & Cơ sở Dữ liệu với PHP & MySQL',
      instructor: teacher2?.full_name || 'Hello Boy',
      issueDate: '27/09/2026'
    }
  ];

  console.log('\n--- GÁN CHỨNG NHẬN VÀO CÁC KHÓA HỌC THẬT ---');
  for (const cfg of courseConfigs) {
    const course = await Course.findOne({ code: cfg.code });
    if (!course) {
      console.warn(`  ⚠️ Không tìm thấy khóa học với mã: ${cfg.code}`);
      continue;
    }

    course.certificate_id = cfg.template._id;
    course.certificateId = cfg.template._id.toString();
    course.certificate_template = cfg.template.template_id;
    course.certificate_color = cfg.template.color_id;
    course.certificate_title = cfg.template.title;
    course.certificate_course_name = cfg.certCourseName;
    course.certificate_issue_date = cfg.issueDate;
    course.certificate_instructor = cfg.instructor;

    await course.save();
    console.log(`  ✅ [${course.code}] "${course.title}" => Mẫu: ${cfg.template.title} | Tên trên CC: "${cfg.certCourseName}" | GV: ${cfg.instructor}`);
  }

  // 4. Cấp chứng chỉ thật trên blockchain cho các sinh viên đã hoàn thành khóa học
  const allStudents = await User.find({ role: 'student' });
  const studentMap = Object.fromEntries(allStudents.map(s => [s._id.toString(), s]));

  const allCourses = await Course.find({ certificate_id: { $ne: null } });

  console.log('\n--- KIỂM TRA VÀ CẤP CHỨNG CHỈ ON-CHAIN CHO HỌC VIÊN ĐÃ HOÀN THÀNH ---');
  for (const course of allCourses) {
    if (!course.enrolledStudents || course.enrolledStudents.length === 0) continue;

    for (const enrollment of course.enrolledStudents) {
      if (enrollment.progress >= 100) {
        const student = studentMap[enrollment.userId.toString()];
        if (!student) continue;

        // Kiểm tra xem đã có IssuedCertificate chưa
        const existing = await IssuedCertificate.findOne({
          student_id: student._id,
          reference_id: course._id.toString(),
          cert_type: 'course'
        });

        if (existing) {
          console.log(`  ✓ Học viên ${student.full_name} đã có chứng chỉ khóa "${course.certificate_course_name || course.title}" (Token #${existing.token_id || existing._id})`);
          continue;
        }

        // Cấp mới chứng chỉ thật
        console.log(`  🎓 Phát hành chứng chỉ mới cho: ${student.full_name} (${student.email}) - Khóa: "${course.certificate_course_name || course.title}"`);

        let studentWallet = student.walletAddress;
        if (!studentWallet) {
          const seed = `studyhub-custodial-${student._id.toString()}`;
          const hash = ethers.keccak256(ethers.toUtf8Bytes(seed));
          studentWallet = new ethers.Wallet(hash).address.toLowerCase();
        }

        const issued = await IssuedCertificate.create({
          student_id: student._id,
          student_name: student.full_name,
          student_wallet: studentWallet.toLowerCase(),
          cert_type: 'course',
          reference_id: course._id.toString(),
          reference_title: course.certificate_course_name || course.title,
          certificate_template_id: course.certificate_id,
          issuer_id: course.created_by,
          issuer_name: course.certificate_instructor || 'Giảng viên StudyHub',
          grade: enrollment.grade || 8.5,
          gpa: enrollment.gpa || 3.5,
          letter_grade: enrollment.letterGrade || 'B+',
          issue_date: new Date(),
          blockchain_status: 'minting',
          network: process.env.BLOCKCHAIN_NETWORK || 'localhost'
        });

        if (blockchainService.isBlockchainEnabled()) {
          try {
            const metadata = ipfsService.buildCourseMetadata({
              studentName: student.full_name,
              courseName: course.certificate_course_name || course.title,
              courseId: course._id.toString(),
              instructorName: course.certificate_instructor || 'Giảng viên StudyHub',
              grade: enrollment.grade || 8.5,
              letterGrade: enrollment.letterGrade || 'B+',
              gpa: enrollment.gpa || 3.5,
              issueDate: new Date().toLocaleDateString('vi-VN'),
              templateId: course.certificate_template || 'tpl-01',
              colorId: course.certificate_color || 'navy',
              imageUri: ''
            });

            const ipfsUri = await ipfsService.uploadMetadataToIPFS(metadata);
            issued.ipfs_metadata_uri = ipfsUri;

            const result = await blockchainService.mintCourseCertificate(
              issued.student_wallet,
              course._id.toString(),
              ipfsUri
            );

            issued.blockchain_status = 'minted';
            issued.token_id = result.tokenId;
            issued.tx_hash = result.txHash;
            issued.block_number = result.blockNumber;
            issued.contract_address = process.env.BLOCKCHAIN_CONTRACT_ADDRESS;
            await issued.save();

            console.log(`    ✅ Đã mint SBT on-chain! Token #${result.tokenId}, Tx: ${result.txHash}`);
          } catch (err) {
            console.warn(`    ⚠️ Mint on-chain lỗi: ${err.message}. Đặt pending.`);
            issued.blockchain_status = 'pending';
            await issued.save();
          }
        } else {
          issued.blockchain_status = 'pending';
          await issued.save();
        }
      }
    }
  }

  console.log('\n🎉 ĐÃ GÁN ĐẦY ĐỦ CHỨNG NHẬN VÀ CẤP XONG CHỨNG CHỈ THẬT CHO TẤT CẢ KHÓA HỌC!');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
