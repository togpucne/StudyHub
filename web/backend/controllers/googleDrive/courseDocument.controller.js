import { Readable } from 'stream';
import multer from 'multer';
import { google } from 'googleapis';
import DriveFile from '../../models/googleDrive/driveFile.model.js';
import * as driveService from '../../services/googleDrive/googleDrive.service.js';

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/teacher/drive-status  — Check if Google Drive is connected
// ─────────────────────────────────────────────────────────────────────────────
export const getDriveStatus = async (_req, res) => {
  try {
    const { service, conn } = await driveService.getActiveDriveService();
    if (service && conn) {
      return res.json({ success: true, connected: true, email: conn.email || '' });
    }
    return res.json({ success: true, connected: false });
  } catch (e) {
    return res.json({ success: true, connected: false, error: e.message });
  }
};

// Allowed MIME types: PDF, Word (.doc/.docx), Excel (.xls/.xlsx)
const ALLOWED_MIME = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const storage = multer.memoryStorage();
const fileFilter = (_req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Chỉ hỗ trợ file PDF, Word (.doc/.docx) và Excel (.xls/.xlsx).'), false);
    }
};

export const courseDocUpload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB per file
}).array('files', 10);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/teacher/courses/:courseId/documents
// ─────────────────────────────────────────────────────────────────────────────
export const listCourseDocuments = async (req, res) => {
    try {
        const { courseId } = req.params;
        const files = await DriveFile.find({ ownerType: 'course', ownerId: courseId })
            .sort({ createdAt: -1 });
        res.json({ success: true, files });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/teacher/courses/:courseId/documents
// ─────────────────────────────────────────────────────────────────────────────
export const uploadCourseDocuments = async (req, res) => {
    const { courseId } = req.params;

    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ success: false, message: 'Chưa chọn tệp tin để tải lên.' });
    }

    // Get active Drive connection
    const { service, conn } = await driveService.getActiveDriveService();
    if (!service || !conn) {
        return res.status(503).json({
            success: false,
            message: 'Google Drive chưa được kết nối. Admin cần kết nối Drive trước.',
        });
    }

    try {
        // Ensure folder: StudyHub/Courses/{courseId}/
        const courseFolder = await driveService.getOrCreateCourseFolder(
            service,
            conn.rootFolderId,
            courseId
        );

        const uploaded = [];
        const errors = [];

        for (const file of req.files) {
            try {
                // Upload to Drive
                const driveRes = await service.files.create({
                    requestBody: {
                        name: file.originalname,
                        parents: [courseFolder.id],
                    },
                    media: {
                        mimeType: file.mimetype,
                        body: Readable.from(file.buffer),
                    },
                    fields: 'id, name, webViewLink, webContentLink',
                });

                // Make file readable by anyone with the link
                await service.permissions.create({
                    fileId: driveRes.data.id,
                    requestBody: { type: 'anyone', role: 'reader' },
                });

                // Save record to DB
                const saved = await DriveFile.create({
                    driveSettingId: conn._id,
                    googleFileId: driveRes.data.id,
                    fileName: file.originalname,
                    mimeType: file.mimetype,
                    fileSize: file.size,
                    fileUrl: driveRes.data.webViewLink,
                    downloadUrl: driveRes.data.webContentLink || null,
                    folderId: courseFolder.id,
                    ownerType: 'course',
                    ownerId: courseId,
                    uploadedBy: req.user?._id || null,
                });

                uploaded.push(saved);
            } catch (fileErr) {
                errors.push(`${file.originalname}: ${fileErr.message}`);
            }
        }

        if (uploaded.length === 0 && errors.length > 0) {
            return res.status(500).json({ success: false, message: errors.join('; ') });
        }

        res.json({ success: true, uploaded, errors });
    } catch (e) {
        console.error('uploadCourseDocuments error:', e);
        res.status(500).json({ success: false, message: e.message });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/teacher/courses/:courseId/documents/:fileId
// ─────────────────────────────────────────────────────────────────────────────
export const deleteCourseDocument = async (req, res) => {
    const { courseId, fileId } = req.params;

    const row = await DriveFile.findOne({ _id: fileId, ownerType: 'course', ownerId: courseId });
    if (!row) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
    }

    // Delete from Drive (best-effort, ignore if already deleted on Drive)
    const { service } = await driveService.getActiveDriveService();
    if (service && row.googleFileId) {
        try {
            await service.files.delete({ fileId: row.googleFileId });
        } catch (_) {
            // File may have been manually deleted from Drive
        }
    }

    await row.deleteOne();
    res.json({ success: true, message: 'Đã xóa tài liệu thành công.' });
};
