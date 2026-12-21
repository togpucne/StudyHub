import { google } from 'googleapis';
import { Readable } from 'stream';
import GoogleDriveSetting from '../../models/googleDrive/googleDriveSetting.model.js';
import DriveFile from '../../models/googleDrive/driveFile.model.js';
import * as driveService from '../../services/googleDrive/googleDrive.service.js';
import { googleUserOauthCallback } from '../auth/index.controller.js';

// GET /api/admin/drive/connect
export const connect = (req, res) => {
    const state = Buffer.from(JSON.stringify({ adminId: req.user?._id || null })).toString('base64');
    const url = driveService.getAuthUrl(state);
    res.redirect(url);
};

// GET /api/admin/drive/oauth/callback (cũng là endpoint /auth/google/callback được Google Cloud chấp thuận)
export const oauthCallback = async (req, res) => {
    const { code, state, error, error_description } = req.query;

    if (state) {
        try {
            const parsedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
            if (parsedState.type === 'user_auth') {
                return googleUserOauthCallback(req, res);
            }
        } catch (e) {
            // Không phải state JSON của user_auth
        }
    }

    if (error) {
        return res.status(400).send(`Google không cấp quyền: ${error} — ${error_description || ''}`);
    }
    if (!code) {
        return res.status(400).send('Thiếu code từ Google callback.');
    }

    try {
        const client = driveService.createOAuthClient();
        const { tokens } = await client.getToken(code);

        client.setCredentials(tokens);
        const oauth2 = google.oauth2({ version: 'v2', auth: client });
        const { data: userInfo } = await oauth2.userinfo.get();

        const existingConn = await GoogleDriveSetting.findOne({ googleEmail: userInfo.email });
        const refreshToken = tokens.refresh_token || existingConn?.refreshToken;

        if (!refreshToken) {
            return res
                .status(400)
                .send('Không có refresh token từ Google. Vào https://myaccount.google.com/permissions gỡ quyền ứng dụng rồi thử lại.');
        }

        const service = google.drive({ version: 'v3', auth: client });
        const rootFolder = await driveService.findOrCreateFolder(service, driveService.ROOT_FOLDER_NAME, 'root');

        await GoogleDriveSetting.updateMany({}, { isActive: false });

        const conn = await GoogleDriveSetting.findOneAndUpdate(
            { googleEmail: userInfo.email },
            {
                googleEmail: userInfo.email,
                googleUserId: userInfo.id,
                refreshToken: refreshToken,
                accessToken: tokens.access_token,
                rootFolderId: rootFolder.id,
                rootFolderName: driveService.ROOT_FOLDER_NAME,
                rootFolderUrl: rootFolder.webViewLink,
                isActive: true,
            },
            { upsert: true, new: true }
        );

        await driveService.ensureStandardFolders(service, rootFolder.id);

        let frontendHost = (process.env.ADMIN_FRONTEND_URL || 'http://localhost:5173').trim().replace(/\/$/, '');
        const returnUrl = frontendHost.endsWith('/admin')
            ? `${frontendHost}/settings/drive`
            : `${frontendHost}/admin/settings/drive`;
        return res.redirect(returnUrl);
    } catch (e) {
        console.error('Drive OAuth callback error:', e);
        return res.status(500).send('Lỗi Callback: ' + e.message);
    }
};

// GET /api/admin/drive/settings
export const listSettings = async (req, res) => {
    const settings = await GoogleDriveSetting.find()
        .select('googleEmail rootFolderName rootFolderUrl rootFolderId isActive createdAt')
        .sort({ _id: -1 });
    res.json({ success: true, settings });
};

// POST /api/admin/drive/settings/:id/activate
export const activateSetting = async (req, res) => {
    const { id } = req.params;
    const conn = await GoogleDriveSetting.findById(id);
    if (!conn) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });

    await GoogleDriveSetting.updateMany({}, { isActive: false });
    conn.isActive = true;
    await conn.save();

    if (conn.rootFolderId) {
        const client = await driveService.getAuthorizedClient(conn);
        if (client) {
            const service = google.drive({ version: 'v3', auth: client });
            await driveService.ensureStandardFolders(service, conn.rootFolderId);
        }
    }

    res.json({ success: true, message: `Đã chuyển sang tài khoản: ${conn.googleEmail}` });
};

// DELETE /api/admin/drive/settings/:id
export const deleteSetting = async (req, res) => {
    const { id } = req.params;
    const target = await GoogleDriveSetting.findById(id);
    if (!target) return res.status(404).json({ success: false, message: 'Không tìm thấy.' });

    const wasActive = target.isActive;
    await target.deleteOne();

    if (wasActive) {
        const latest = await GoogleDriveSetting.findOne().sort({ _id: -1 });
        if (latest) {
            latest.isActive = true;
            await latest.save();
        }
    }

    res.json({ success: true, message: 'Đã gỡ liên kết thành công.' });
};

// GET /api/admin/drive/files
export const listFiles = async (req, res) => {
    const { service, conn } = await driveService.getActiveDriveService();
    if (!service || !conn?.rootFolderId) {
        return res.status(200).json({ success: false, message: 'Google Drive chưa được kết nối.' });
    }

    try {
        const result = await service.files.list({
            q: `'${conn.rootFolderId}' in parents and trashed = false`,
            fields: 'files(id, name, mimeType, modifiedTime, size, webViewLink)',
            orderBy: 'folder,name',
        });

        const files = (result.data.files || []).map((f) => ({
            id: f.id,
            name: f.name,
            type: f.mimeType === 'application/vnd.google-apps.folder' ? 'folder' : 'file',
            modified: f.modifiedTime,
            size: f.size || null,
            link: f.webViewLink,
        }));

        res.json({ success: true, files });
    } catch (e) {
        res.status(200).json({ success: false, message: e.message });
    }
};

// GET /api/admin/drive/files/db?ownerType=&ownerId=&module=
export const getFilesForOwner = async (req, res) => {
    const { ownerType, ownerId, module } = req.query;
    if (!ownerType) return res.status(400).json({ success: false, message: 'Thiếu ownerType.' });

    const query = { ownerType };
    if (ownerId) query.ownerId = ownerId;
    if (module) query.module = module;

    const files = await DriveFile.find(query).sort({ createdAt: -1 });
    res.json({ success: true, files });
};

// POST /api/admin/drive/upload
export const uploadFiles = async (req, res) => {
    const { ownerType, ownerId, module } = req.body;
    if (!ownerType || !ownerId) {
        return res.status(400).json({ success: false, message: 'Thiếu ownerType hoặc ownerId.' });
    }
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ success: false, message: 'Chưa chọn tệp tin để tải lên.' });
    }

    const { service, conn } = await driveService.getActiveDriveService();
    if (!service || !conn) {
        return res.status(200).json({ success: false, message: 'Google Drive chưa được kết nối.' });
    }

    const ownerTypeFolder = await driveService.findOrCreateFolder(
        service,
        ownerType.charAt(0).toUpperCase() + ownerType.slice(1),
        conn.rootFolderId
    );
    const targetFolder = await driveService.findOrCreateFolder(
        service,
        `${ownerType}_${ownerId}`,
        ownerTypeFolder.id
    );

    const uploaded = [];
    const errors = [];

    for (const file of req.files) {
        try {
            const result = await service.files.create({
                requestBody: { name: file.originalname, parents: [targetFolder.id] },
                media: { mimeType: file.mimetype, body: Readable.from(file.buffer) },
                fields: 'id, name, webViewLink',
            });

            await service.permissions.create({
                fileId: result.data.id,
                requestBody: { type: 'anyone', role: 'reader' },
            });

            const saved = await DriveFile.create({
                driveSettingId: conn._id,
                googleFileId: result.data.id,
                fileName: file.originalname,
                mimeType: file.mimetype,
                fileSize: file.size,
                fileUrl: result.data.webViewLink,
                folderId: targetFolder.id,
                ownerType,
                ownerId,
                module: module || null,
                uploadedBy: req.user?._id || null,
            });

            uploaded.push(saved);
        } catch (e) {
            errors.push(`${file.originalname}: ${e.message}`);
        }
    }

    if (uploaded.length === 0 && errors.length > 0) {
        return res.status(200).json({ success: false, message: errors.join('; ') });
    }
    res.json({ success: true, uploaded, errors });
};

// DELETE /api/admin/drive/files/:id
export const deleteFile = async (req, res) => {
    const { id } = req.params;
    const row = await DriveFile.findById(id);
    if (!row) return res.status(404).json({ success: false, message: 'Không tìm thấy tệp.' });

    const { service } = await driveService.getActiveDriveService();
    if (service && row.googleFileId) {
        try {
            await service.files.delete({ fileId: row.googleFileId });
        } catch (e) {
            // file có thể đã bị xoá tay trên Drive, vẫn xoá record DB
        }
    }

    await row.deleteOne();
    res.json({ success: true, message: 'Xóa tài liệu thành công.' });
};

// GET /api/admin/drive/download/:id
export const downloadFile = async (req, res) => {
    const { id } = req.params;
    const row = await DriveFile.findById(id);
    if (!row) return res.status(404).send('Không tìm thấy tệp.');

    const { service } = await driveService.getActiveDriveService();
    if (!service) return res.status(500).send('Lỗi kết nối dịch vụ Google Drive.');

    try {
        const driveRes = await service.files.get(
            { fileId: row.googleFileId, alt: 'media' },
            { responseType: 'stream' }
        );

        res.setHeader('Content-Type', row.mimeType || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(row.fileName)}"`);
        driveRes.data.pipe(res);
    } catch (e) {
        res.status(500).send('Lỗi khi tải tệp từ Google Drive: ' + e.message);
    }
};