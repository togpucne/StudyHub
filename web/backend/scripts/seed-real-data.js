import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI;
const RPC_URL = process.env.LOCAL_BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545';
const CONTRACT_ADDRESS = process.env.BLOCKCHAIN_CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;

const abiPath = path.join(__dirname, '../services/blockchain/StudyHubSBT.abi.json');
const contractABI = JSON.parse(fs.readFileSync(abiPath, 'utf8'));

async function main() {
  console.log('=== SEEDING REAL CERTIFICATE TEMPLATES & BLOCKCHAIN DATA ===');

  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  const db = mongoose.connection.db;

  // 1. Get real users
  const teacher = await db.collection('users').findOne({ email: 'teacher@gmail.com' });
  const admin = await db.collection('users').findOne({ email: 'admin@gmail.com' });
  const studentPhuc = await db.collection('users').findOne({ email: 'joydaide2004@gmail.com' });
  const studentHoaiAnh = await db.collection('users').findOne({ email: 'judoit204@gmail.com' });
  const studentThang = await db.collection('users').findOne({ email: 'quocthang@gmail.com' });

  if (!teacher || !admin || !studentPhuc) {
    throw new Error('Missing core users in database');
  }

  // 2. Get real courses taught by teacher
  const courseHtml = await db.collection('courses').findOne({ title: { $regex: 'HTML', $options: 'i' } });
  const courseNode = await db.collection('courses').findOne({ title: { $regex: 'Node.js', $options: 'i' } });
  const courseReact = await db.collection('courses').findOne({ title: { $regex: 'Reacjts|React', $options: 'i' } });
  const courseGolang = await db.collection('courses').findOne({ title: { $regex: 'Golang', $options: 'i' } });

  // 3. Get real roadmaps managed by admin
  const roadmapFrontend = await db.collection('roadmaps').findOne({ title: { $regex: 'Frontend', $options: 'i' } });
  const roadmapFullstack = await db.collection('roadmaps').findOne({ title: { $regex: 'Fullstack', $options: 'i' } });

  console.log('Found courses:', {
    html: courseHtml?._id?.toString(),
    node: courseNode?._id?.toString(),
    react: courseReact?._id?.toString(),
    golang: courseGolang?._id?.toString(),
  });
  console.log('Found roadmaps:', {
    frontend: roadmapFrontend?._id?.toString(),
    fullstack: roadmapFullstack?._id?.toString(),
  });

  // 4. Create Real Certificate Templates for Teacher
  console.log('\n--- Creating Real Certificate Templates for Teacher ---');
  await db.collection('certificates').deleteMany({});

  const teacherTpl1 = {
    _id: new mongoose.Types.ObjectId(),
    teacher_id: teacher._id,
    title: 'Chứng nhận Hoàn thành khóa học Lập trình HTML Cơ Bản',
    template_id: 'tpl-01',
    color_id: 'navy',
    student_name: 'Nguyễn Văn B',
    course_name: courseHtml.title,
    issue_date: '2026-09-20',
    instructor_name: teacher.full_name || 'Nguyễn Giáo Viên',
    course_ids: [courseHtml._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng nhận hoàn thành khóa học',
      body_text: `đã hoàn thành xuất sắc toàn bộ khóa học <b>${courseHtml.title}</b>, đạt yêu cầu về kiến thức và kỹ năng thực hành.`,
      sign_title: 'Giảng viên phụ trách, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  const teacherTpl2 = {
    _id: new mongoose.Types.ObjectId(),
    teacher_id: teacher._id,
    title: 'Chứng nhận Hoàn thành khóa học Node.js Backend',
    template_id: 'tpl-02',
    color_id: 'emerald',
    student_name: 'Nguyễn Văn B',
    course_name: courseNode.title,
    issue_date: '2026-09-20',
    instructor_name: teacher.full_name || 'Nguyễn Giáo Viên',
    course_ids: [courseNode._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng nhận hoàn thành khóa học',
      body_text: `đã hoàn thành xuất sắc toàn bộ khóa học <b>${courseNode.title}</b>.`,
      sign_title: 'Giảng viên phụ trách, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  const teacherTpl3 = {
    _id: new mongoose.Types.ObjectId(),
    teacher_id: teacher._id,
    title: 'Chứng nhận Hoàn thành khóa học ReactJS Cơ Bản',
    template_id: 'tpl-03',
    color_id: 'violet',
    student_name: 'Nguyễn Văn B',
    course_name: courseReact.title,
    issue_date: '2026-09-20',
    instructor_name: teacher.full_name || 'Nguyễn Giáo Viên',
    course_ids: [courseReact._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng nhận hoàn thành khóa học',
      body_text: `đã hoàn thành xuất sắc toàn bộ khóa học <b>${courseReact.title}</b>.`,
      sign_title: 'Giảng viên phụ trách, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  const teacherTpl4 = {
    _id: new mongoose.Types.ObjectId(),
    teacher_id: teacher._id,
    title: 'Chứng nhận Hoàn thành khóa học Golang Backend',
    template_id: 'tpl-04',
    color_id: 'amber',
    student_name: 'Nguyễn Văn B',
    course_name: courseGolang.title,
    issue_date: '2026-09-20',
    instructor_name: teacher.full_name || 'Nguyễn Giáo Viên',
    course_ids: [courseGolang._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng nhận hoàn thành khóa học',
      body_text: `đã hoàn thành xuất sắc toàn bộ khóa học <b>${courseGolang.title}</b>.`,
      sign_title: 'Giảng viên phụ trách, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  // 5. Create Real Certificate Templates for Admin (Roadmaps)
  console.log('\n--- Creating Real Certificate Templates for Admin ---');
  const adminTpl1 = {
    _id: new mongoose.Types.ObjectId('6ab3ada3c1e75ddd43200702'), // Giữ ID mẫu có sẵn của admin
    teacher_id: admin._id,
    title: 'Chứng chỉ Chuyên sâu Frontend Web Developer',
    template_id: 'theme-classic',
    color_id: 'classic',
    student_name: 'Nguyễn Văn B',
    course_name: roadmapFrontend.title,
    issue_date: '2026-09-20',
    instructor_name: 'Giám đốc Đào tạo',
    course_ids: [roadmapFrontend._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng chỉ hoàn thành lộ trình',
      body_text: `đã hoàn thành xuất sắc toàn bộ lộ trình <b>${roadmapFrontend.title}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.`,
      sign_title: 'Giám đốc đào tạo, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  const adminTpl2 = {
    _id: new mongoose.Types.ObjectId(),
    teacher_id: admin._id,
    title: 'Chứng chỉ Chuyên sâu Fullstack JavaScript Developer',
    template_id: 'theme-modern',
    color_id: 'modern',
    student_name: 'Nguyễn Văn B',
    course_name: roadmapFullstack.title,
    issue_date: '2026-09-20',
    instructor_name: 'Hội đồng Khảo thí',
    course_ids: [roadmapFullstack._id.toString()],
    status: 'active',
    advanced_settings: {
      kicker: 'StudyHub trân trọng trao tặng',
      cert_title: 'Chứng chỉ hoàn thành lộ trình',
      body_text: `đã hoàn thành xuất sắc toàn bộ lộ trình <b>${roadmapFullstack.title}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.`,
      sign_title: 'Hội đồng Khảo thí, StudyHub',
      show_stamp: true
    },
    created_at: new Date(),
    updated_at: new Date()
  };

  await db.collection('certificates').insertMany([
    teacherTpl1,
    teacherTpl2,
    teacherTpl3,
    teacherTpl4,
    adminTpl1,
    adminTpl2
  ]);
  console.log('✅ Inserted 4 Teacher templates and 2 Admin templates into `certificates`');

  // 6. Update courses with real certificate IDs
  console.log('\n--- Linking Certificate Templates to Courses & Roadmaps ---');
  await db.collection('courses').updateOne(
    { _id: courseHtml._id },
    { $set: { certificate_id: teacherTpl1._id.toString(), certificateId: teacherTpl1._id.toString() } }
  );
  await db.collection('courses').updateOne(
    { _id: courseNode._id },
    { $set: { certificate_id: teacherTpl2._id.toString(), certificateId: teacherTpl2._id.toString() } }
  );
  await db.collection('courses').updateOne(
    { _id: courseReact._id },
    { $set: { certificate_id: teacherTpl3._id.toString(), certificateId: teacherTpl3._id.toString() } }
  );
  await db.collection('courses').updateOne(
    { _id: courseGolang._id },
    { $set: { certificate_id: teacherTpl4._id.toString(), certificateId: teacherTpl4._id.toString() } }
  );
  console.log('✅ Updated courses with real certificate template IDs');

  // Update roadmaps with real certificate IDs
  await db.collection('roadmaps').updateOne(
    { _id: roadmapFrontend._id },
    { $set: { certificateId: adminTpl1._id.toString() } }
  );
  await db.collection('roadmaps').updateOne(
    { _id: roadmapFullstack._id },
    { $set: { certificateId: adminTpl2._id.toString() } }
  );
  console.log('✅ Updated roadmaps with real certificate template IDs');

  // 7. Clear old issued certificates
  await db.collection('issuedcertificates').deleteMany({});
  console.log('✅ Cleared old issued certificates');

  // 8. Connect to Blockchain Node and Mint/Sync Real SBTs
  console.log('\n--- Minting / Syncing Real SBTs on Blockchain Node ---');
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const signer = new ethers.Wallet(PRIVATE_KEY, provider);
  const contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

  let currentNonce = await provider.getTransactionCount(signer.address, 'latest');
  console.log(`Starting account nonce: ${currentNonce}`);

  // Helper to ensure certificate is on-chain and in DB
  async function ensureCert({
    student,
    wallet,
    certType,
    refId,
    refTitle,
    templateId,
    issuer,
    grade,
    gpa,
    letterGrade,
    ipfsUri,
    isRevoked = false,
    revokeReason = ''
  }) {
    let tokenId = await contract.getIssuedTokenId(refId, wallet);
    let txHash = '0xseedtxhash0000000000000000000000000000000000000000000000000000000' + (tokenId || 1);
    let blockNumber = null;

    if (tokenId === 0n || tokenId === 0) {
      console.log(`Minting on-chain for ${student.full_name || wallet} (${refTitle})...`);
      let tx;
      if (certType === 'course') {
        tx = await contract.mintCourseCertificate(wallet, refId, ipfsUri, { nonce: currentNonce++ });
      } else {
        tx = await contract.mintRoadmapCertificate(wallet, refId, ipfsUri, { nonce: currentNonce++ });
      }
      const receipt = await tx.wait();
      txHash = receipt.hash;
      blockNumber = receipt.blockNumber;
      tokenId = await contract.getIssuedTokenId(refId, wallet);
      console.log(`-> Minted Token #${tokenId}! Tx: ${txHash}`);

      if (isRevoked) {
        console.log(`Revoking Token #${tokenId} on-chain...`);
        const txRev = await contract.revokeCertificate(Number(tokenId), revokeReason, { nonce: currentNonce++ });
        await txRev.wait();
        console.log(`-> Revoked Token #${tokenId} on-chain!`);
      }
    } else {
      console.log(`Token already exists on-chain: Token #${tokenId} for ${student?.full_name || wallet} (${refTitle})`);
      if (isRevoked) {
        const verifyRes = await contract.verifyCertificate(Number(tokenId));
        if (verifyRes.valid) {
          console.log(`Revoking Token #${tokenId} on-chain...`);
          const txRev = await contract.revokeCertificate(Number(tokenId), revokeReason, { nonce: currentNonce++ });
          await txRev.wait();
          console.log(`-> Revoked Token #${tokenId} on-chain!`);
        }
      }
    }

    const doc = {
      student_id: student?._id || new mongoose.Types.ObjectId(),
      student_name: student?.full_name || 'Học viên',
      student_wallet: wallet,
      cert_type: certType,
      reference_id: refId,
      reference_title: refTitle,
      certificate_template_id: templateId,
      issuer_id: issuer._id,
      issuer_name: issuer.full_name,
      issuer_wallet: signer.address,
      grade,
      gpa,
      letter_grade: letterGrade,
      issue_date: new Date(Date.now() - (isRevoked ? 7 * 86400000 : 0)),
      token_id: Number(tokenId),
      tx_hash: txHash,
      block_number: blockNumber,
      contract_address: CONTRACT_ADDRESS,
      network: 'localhost',
      ipfs_metadata_uri: ipfsUri,
      blockchain_status: isRevoked ? 'revoked' : 'minted',
      is_revoked: isRevoked,
      revoked_reason: isRevoked ? revokeReason : undefined,
      revoked_at: isRevoked ? new Date() : undefined,
      revoked_by: isRevoked ? issuer._id : undefined,
      created_at: new Date(Date.now() - (isRevoked ? 7 * 86400000 : 0)),
      updated_at: new Date()
    };

    await db.collection('issuedcertificates').insertOne(doc);
    return Number(tokenId);
  }

  // Token #1: Phuc - Course HTML
  await ensureCert({
    student: studentPhuc,
    wallet: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    certType: 'course',
    refId: courseHtml._id.toString(),
    refTitle: courseHtml.title,
    templateId: teacherTpl1._id,
    issuer: teacher,
    grade: 9.5,
    gpa: 3.8,
    letterGrade: 'A',
    ipfsUri: 'ipfs://bafkreiaa4h5n32t347f7d6q7g3f7z6l2m4n5o6p7q8r9s0t1u2v3w4x5y1'
  });

  // Token #2: Phuc - Roadmap Frontend
  await ensureCert({
    student: studentPhuc,
    wallet: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    certType: 'roadmap',
    refId: roadmapFrontend._id.toString(),
    refTitle: roadmapFrontend.title,
    templateId: adminTpl1._id,
    issuer: admin,
    grade: 9.0,
    gpa: 3.6,
    letterGrade: 'A',
    ipfsUri: 'ipfs://bafkreiaa4h5n32t347f7d6q7g3f7z6l2m4n5o6p7q8r9s0t1u2v3w4x5y2'
  });

  // Token #3: Hoai Anh - Course HTML
  await ensureCert({
    student: studentHoaiAnh,
    wallet: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    certType: 'course',
    refId: courseHtml._id.toString(),
    refTitle: courseHtml.title,
    templateId: teacherTpl1._id,
    issuer: teacher,
    grade: 8.8,
    gpa: 3.5,
    letterGrade: 'B+',
    ipfsUri: 'ipfs://bafkreiaa4h5n32t347f7d6q7g3f7z6l2m4n5o6p7q8r9s0t1u2v3w4x5y3'
  });

  // Token #4: Thang - Course Golang (Revoked)
  await ensureCert({
    student: studentThang,
    wallet: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
    certType: 'course',
    refId: courseGolang._id.toString(),
    refTitle: courseGolang.title,
    templateId: teacherTpl4._id,
    issuer: teacher,
    grade: 6.0,
    gpa: 2.0,
    letterGrade: 'C',
    ipfsUri: 'ipfs://bafkreiaa4h5n32t347f7d6q7g3f7z6l2m4n5o6p7q8r9s0t1u2v3w4x5y4',
    isRevoked: true,
    revokeReason: 'Phát hiện hành vi gian lận trong bài kiểm tra cuối khóa'
  });

  console.log('\n=============================================================');
  console.log('🎉 SEED DỮ LIỆU THẬT THÀNH CÔNG 100%!');
  console.log('1. Mẫu phôi Giảng viên (Teacher): 4 mẫu (HTML, Node.js, ReactJS, Golang)');
  console.log('2. Mẫu phôi Quản trị viên (Admin): 2 mẫu (Frontend, Fullstack)');
  console.log('3. Khóa học thật đã được gắn certificate_id tương ứng.');
  console.log('4. Lộ trình thật đã được gắn certificateId tương ứng.');
  console.log('5. Đã mint 4 Token On-Chain (1 bị thu hồi) khớp chuẩn 100%!');
  console.log('=============================================================');

  await mongoose.disconnect();
}

main().catch(err => {
  console.error('❌ Error seeding real data:', err);
  process.exit(1);
});
