import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';

async function main() {
  console.log('🧹 Đang xóa tất cả các chứng nhận và chứng chỉ đã cấp cho học viên...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  const beforeCount = await IssuedCertificate.countDocuments();
  console.log(`Số chứng nhận hiện tại trong hệ thống: ${beforeCount}`);

  const deleteResult = await IssuedCertificate.deleteMany({});
  console.log(`✅ Đã xóa thành công ${deleteResult.deletedCount} chứng nhận đã cấp.`);

  const afterCount = await IssuedCertificate.countDocuments();
  console.log(`Số chứng nhận còn lại: ${afterCount}`);

  console.log('🎉 Hoàn tất dọn sạch dữ liệu chứng nhận đã cấp!');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
