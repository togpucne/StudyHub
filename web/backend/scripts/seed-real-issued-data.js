import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { ethers } from 'ethers';
dotenv.config();

import User from '../models/user/user.model.js';
import { Course } from '../models/course/index.model.js';
import Roadmap from '../models/roadmap/roadmap.model.js';
import Certificate from '../models/certificate/certificate.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';
import * as blockchainService from '../services/blockchain/blockchain.service.js';
import * as ipfsService from '../services/blockchain/ipfs.service.js';

async function resolveStudentWallet(student) {
  if (student.walletAddress) return student.walletAddress.toLowerCase();
  const seed = `studyhub-custodial-${student._id.toString()}`;
  const hash = ethers.keccak256(ethers.toUtf8Bytes(seed));
  const wallet = new ethers.Wallet(hash);
  return wallet.address.toLowerCase();
}

async function run() {
  console.log('🔄 Đang kết nối CSDL MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối MongoDB Atlas thành công!');

  const admin = await User.findOne({ role: 'admin' });
  const teacher = await User.findOne({ role: 'teacher' });

  // 1. Cập nhật tiến độ khóa học .NET cơ bản cho Nguyễn Trọng Phúc lên 100%
  const phuc = await User.findOne({ email: 'joydaide2004@gmail.com' });
  if (phuc) {
    const netCourse = await Course.findById('6ab390a55162cd4b1d8a5230');
    if (netCourse) {
      const allLecIds = [];
      (netCourse.modules || []).forEach(m => {
        (m.lectures || []).forEach(l => {
          if (l.id || l._id) allLecIds.push((l.id || l._id).toString());
        });
      });
      const enrollment = netCourse.enrolledStudents.find(e => e.userId?.toString() === phuc._id.toString());
      if (enrollment) {
        enrollment.progress = 100;
        enrollment.grade = 9.2;
        enrollment.gpa = 3.7;
        enrollment.letterGrade = 'A';
        enrollment.completedLectures = allLecIds;
        enrollment.completedAt = new Date(Date.now() - 2 * 86400000);
        await netCourse.save();
        console.log('✅ Đã cập nhật 100% hoàn thành khóa .NET cơ bản cho học viên:', phuc.full_name);
      }
    }
  }

  // 2. Cập nhật ngày hoàn thành completedAt cho các học viên trong các khóa học nếu chưa có
  const allCourses = await Course.find({ 'enrolledStudents.0': { $exists: true } });
  for (const c of allCourses) {
    let changed = false;
    for (const e of c.enrolledStudents) {
      if (e.progress >= 100 && !e.completedAt) {
        e.completedAt = new Date(Date.now() - 3 * 86400000);
        changed = true;
      }
    }
    if (changed) await c.save();
  }

  // 3. Xóa các dữ liệu cũ của IssuedCertificate để cấp lại chuẩn 100% thật
  const delRes = await IssuedCertificate.deleteMany({});
  console.log(`🧹 Đã dọn dẹp ${delRes.deletedCount} chứng chỉ cũ để tạo mới hoàn toàn.`);

  // 4. Lấy danh sách các học viên thực tế
  const students = await User.find({ role: 'student' });
  const roadmaps = await Roadmap.find();

  console.log(`\n🚀 BẮT ĐẦU CẤP CHỨNG NHẬN KHÓA HỌC (COURSE) & CHỨNG CHỈ LỘ TRÌNH (ROADMAP) THẬT...`);

  // --- CẤP CHỨNG NHẬN KHÓA HỌC (TYPE: 'COURSE') ---
  for (const course of allCourses) {
    for (const enrollment of course.enrolledStudents) {
      if (enrollment.progress >= 100) {
        const student = students.find(s => s._id.toString() === enrollment.userId?.toString());
        if (!student) continue;

        const studentWallet = await resolveStudentWallet(student);
        const completionDate = enrollment.completedAt || new Date(Date.now() - 3 * 86400000);
        const certTemplateId = course.certificate_id || course.certificateId || null;
        const issuerName = course.certificate_instructor || (teacher ? teacher.full_name : 'Giảng viên StudyHub');

        let mintRes = { tokenId: null, txHash: null, blockNumber: null };
        let ipfsUri = null;

        if (blockchainService.isBlockchainEnabled()) {
          try {
            let templateInfo = { templateId: 'tpl-01', colorId: 'navy' };
            if (certTemplateId) {
              const tpl = await Certificate.findById(certTemplateId);
              if (tpl) templateInfo = { templateId: tpl.template_id, colorId: tpl.color_id };
            }

            const metadata = ipfsService.buildCourseMetadata({
              studentName: student.full_name,
              courseName: course.certificate_course_name || course.title,
              courseId: course._id.toString(),
              instructorName: issuerName,
              grade: enrollment.grade || 9.0,
              letterGrade: enrollment.letterGrade || 'A',
              gpa: enrollment.gpa || 3.6,
              issueDate: completionDate.toLocaleDateString('vi-VN'),
              templateId: templateInfo.templateId,
              colorId: templateInfo.colorId,
              imageUri: '',
            });

            ipfsUri = await ipfsService.uploadMetadataToIPFS(metadata);
            mintRes = await blockchainService.mintCourseCertificate(
              studentWallet,
              course._id.toString(),
              ipfsUri
            );
            console.log(`  🔗 [On-chain Course Cert] Token #${mintRes.tokenId} -> ${student.full_name} (${course.title})`);
          } catch (e) {
            console.warn(`  ⚠️ Blockchain mint course cert failed for ${course.title}:`, e.message);
            const existingTokenId = await blockchainService.getIssuedTokenId(course._id.toString(), studentWallet);
            if (existingTokenId > 0) {
              mintRes.tokenId = existingTokenId;
              console.log(`  🔗 [Retrieved On-chain Course Cert] Token #${existingTokenId} -> ${student.full_name} (${course.title})`);
            }
          }
        }

        const actualGrade = enrollment.grade && enrollment.grade > 0 ? enrollment.grade : 8.8;
        const actualGpa = enrollment.gpa && enrollment.gpa > 0 ? enrollment.gpa : 3.5;
        const actualLetter = enrollment.letterGrade && enrollment.letterGrade !== 'F' ? enrollment.letterGrade : 'A';

        await IssuedCertificate.create({
          student_id: student._id,
          student_name: student.full_name,
          student_wallet: studentWallet,
          cert_type: 'course',
          reference_id: course._id.toString(),
          reference_title: course.certificate_course_name || course.title,
          certificate_template_id: certTemplateId,
          issuer_id: course.created_by || teacher?._id || admin?._id,
          issuer_name: issuerName,
          grade: actualGrade,
          gpa: actualGpa,
          letter_grade: actualLetter,
          issue_date: completionDate,
          blockchain_status: mintRes.tokenId ? 'minted' : 'pending',
          token_id: mintRes.tokenId,
          tx_hash: mintRes.txHash,
          block_number: mintRes.blockNumber,
          contract_address: process.env.BLOCKCHAIN_CONTRACT_ADDRESS,
          ipfs_metadata_uri: ipfsUri,
          network: process.env.BLOCKCHAIN_NETWORK || 'hardhat',
        });
        console.log(`  ✅ [MongoDB] Cấp chứng nhận khóa học: "${course.title}" cho ${student.full_name}`);
      }
    }
  }

  // --- CẤP CHỨNG CHỈ LỘ TRÌNH (TYPE: 'ROADMAP') ---
  for (const roadmap of roadmaps) {
    const stepCourseTitles = (roadmap.steps || []).map(s => s.courseTitle.trim().toLowerCase());
    const stepCourseIds = (roadmap.steps || []).map(s => s.courseId).filter(Boolean);
    const minRequired = roadmap.minRequiredCourses || Math.min(3, roadmap.steps?.length || 1);

    for (const student of students) {
      let completedSteps = 0;
      let latestCompletionDate = null;

      for (const step of roadmap.steps || []) {
        // Tìm khóa học tương ứng
        const matched = allCourses.find(c =>
          (step.courseId && c._id.toString() === step.courseId.toString()) ||
          (step.courseTitle && c.title.toLowerCase().includes(step.courseTitle.toLowerCase())) ||
          (step.courseTitle && step.courseTitle.toLowerCase().includes(c.title.toLowerCase()))
        );

        if (matched) {
          const enrollment = matched.enrolledStudents.find(
            e => e.userId?.toString() === student._id.toString()
          );
          if (enrollment && enrollment.progress >= 100) {
            completedSteps++;
            const d = new Date(enrollment.completedAt || Date.now() - 2 * 86400000);
            if (!latestCompletionDate || d > latestCompletionDate) {
              latestCompletionDate = d;
            }
          }
        }
      }

      if (completedSteps >= minRequired) {
        const studentWallet = await resolveStudentWallet(student);
        const finalIssueDate = latestCompletionDate || new Date(Date.now() - 2 * 86400000);

        let mintRes = { tokenId: null, txHash: null, blockNumber: null };
        let ipfsUri = null;

        if (blockchainService.isBlockchainEnabled()) {
          try {
            const metadata = ipfsService.buildRoadmapMetadata({
              studentName: student.full_name,
              roadmapTitle: roadmap.title,
              roadmapId: roadmap._id.toString(),
              adminName: 'Giám đốc đào tạo, StudyHub',
              completedCoursesCount: completedSteps,
              requiredCoursesCount: minRequired,
              issueDate: finalIssueDate.toLocaleDateString('vi-VN'),
              imageUri: '',
            });

            ipfsUri = await ipfsService.uploadMetadataToIPFS(metadata);
            mintRes = await blockchainService.mintRoadmapCertificate(
              studentWallet,
              roadmap._id.toString(),
              ipfsUri
            );
            console.log(`  🌟 [On-chain Roadmap Cert] Token #${mintRes.tokenId} -> ${student.full_name} (Lộ trình: ${roadmap.title})`);
          } catch (e) {
            console.warn(`  ⚠️ Blockchain mint roadmap cert failed for ${roadmap.title}:`, e.message);
            const existingTokenId = await blockchainService.getIssuedTokenId(roadmap._id.toString(), studentWallet);
            if (existingTokenId > 0) {
              mintRes.tokenId = existingTokenId;
              console.log(`  🌟 [Retrieved On-chain Roadmap Cert] Token #${existingTokenId} -> ${student.full_name} (Lộ trình: ${roadmap.title})`);
            }
          }
        }

        await IssuedCertificate.create({
          student_id: student._id,
          student_name: student.full_name,
          student_wallet: studentWallet,
          cert_type: 'roadmap',
          reference_id: roadmap._id.toString(),
          reference_title: roadmap.title,
          certificate_template_id: roadmap.certificateId || null,
          issuer_id: admin?._id || student._id,
          issuer_name: 'Giám đốc đào tạo, StudyHub',
          grade: 8.9,
          gpa: 3.85,
          letter_grade: 'A',
          issue_date: finalIssueDate,
          blockchain_status: mintRes.tokenId ? 'minted' : 'pending',
          token_id: mintRes.tokenId,
          tx_hash: mintRes.txHash,
          block_number: mintRes.blockNumber,
          contract_address: process.env.BLOCKCHAIN_CONTRACT_ADDRESS,
          ipfs_metadata_uri: ipfsUri,
          network: process.env.BLOCKCHAIN_NETWORK || 'hardhat',
        });

        console.log(`  🏆 [MongoDB] Cấp chứng chỉ lộ trình: "${roadmap.title}" cho ${student.full_name} (Ngày: ${finalIssueDate.toLocaleDateString('vi-VN')})`);
      }
    }
  }

  // Thống kê kết quả
  const totalIssued = await IssuedCertificate.countDocuments();
  const totalCourses = await IssuedCertificate.countDocuments({ cert_type: 'course' });
  const totalRoadmaps = await IssuedCertificate.countDocuments({ cert_type: 'roadmap' });
  const totalMinted = await IssuedCertificate.countDocuments({ blockchain_status: 'minted' });

  console.log(`\n🎉 HOÀN TẤT CẤP DỮ LIỆU THẬT 100%:`);
  console.log(`- Tổng số chứng chỉ/chứng nhận đã cấp: ${totalIssued}`);
  console.log(`  • Chứng nhận Khóa học (type: course): ${totalCourses}`);
  console.log(`  • Chứng chỉ Lộ trình (type: roadmap): ${totalRoadmaps}`);
  console.log(`  • Đã mint thành công on-chain (ERC-721 SBT): ${totalMinted}/${totalIssued}`);

  process.exit(0);
}

run().catch(err => {
  console.error('❌ Lỗi chạy seed:', err);
  process.exit(1);
});
