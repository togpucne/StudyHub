import express from 'express';
import multer from 'multer';
import {
  connect,
  oauthCallback,
  listSettings,
  activateSetting,
  deleteSetting,
  listFiles,
  getFilesForOwner,
  uploadFiles,
  deleteFile,
  downloadFile,
} from '../../controllers/googleDrive/index.controller.js';
import { protect, optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// ── Admin Google Drive OAuth & Settings ───────────────────────────────────────
router.get ('/admin/drive/connect',                    optionalProtect, connect);
router.get ('/admin/drive/oauth/callback',             oauthCallback);
router.get ('/admin/drive/settings',                   optionalProtect, listSettings);
router.post('/admin/drive/settings/:id/activate',      optionalProtect, activateSetting);
router.delete('/admin/drive/settings/:id',             optionalProtect, deleteSetting);

// ── Admin Drive File Management ───────────────────────────────────────────────
router.get   ('/admin/drive/files',        optionalProtect, listFiles);
router.get   ('/admin/drive/files/db',     protect, getFilesForOwner);
router.post  ('/admin/drive/upload',       protect, upload.array('files'), uploadFiles);
router.delete('/admin/drive/files/:id',    protect, deleteFile);
router.get   ('/admin/drive/download/:id', protect, downloadFile);

export default router;
