// npm install googleapis --save
import { google } from 'googleapis';
import GoogleDriveSetting from '../../models/googleDrive/googleDriveSetting.model.js';

export const STANDARD_FOLDERS = {
    coursesFolderId: 'Courses',
    lessonsFolderId: 'Lessons',
    quizzesFolderId: 'Quizzes',
    submissionsFolderId: 'Submissions',
};

export const ROOT_FOLDER_NAME = 'StudyHub';

const tokenCache = new Map(); // key: setting._id -> { accessToken, expiresAt }

export function createOAuthClient() {
    return new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
}

export function getAuthUrl(state) {
    const client = createOAuthClient();
    return client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent select_account',
        scope: [
            'https://www.googleapis.com/auth/drive.file',
            'https://www.googleapis.com/auth/userinfo.email',
            'https://www.googleapis.com/auth/userinfo.profile',
        ],
        state,
    });
}

export async function getActiveConnection() {
    return GoogleDriveSetting.findOne({ isActive: true }).sort({ createdAt: -1 });
}

export async function getConnectionById(id) {
    return GoogleDriveSetting.findById(id);
}

export async function getAuthorizedClient(conn) {
    if (!conn || !conn.refreshToken) return null;

    const client = createOAuthClient();
    const cached = tokenCache.get(String(conn._id));

    if (cached && cached.expiresAt > Date.now()) {
        client.setCredentials({ access_token: cached.accessToken, refresh_token: conn.refreshToken });
        return client;
    }

    client.setCredentials({ refresh_token: conn.refreshToken });
    const { credentials } = await client.refreshAccessToken();

    tokenCache.set(String(conn._id), {
        accessToken: credentials.access_token,
        expiresAt: Date.now() + 55 * 60 * 1000,
    });

    conn.accessToken = credentials.access_token;
    await conn.save();

    client.setCredentials(credentials);
    return client;
}

export async function getActiveDriveService() {
    const conn = await getActiveConnection();
    if (!conn) return { service: null, conn: null };
    const client = await getAuthorizedClient(conn);
    if (!client) return { service: null, conn: null };
    return { service: google.drive({ version: 'v3', auth: client }), conn };
}

export async function findOrCreateFolder(service, name, parentId = 'root') {
    const safeName = name.replace(/'/g, "\\'");
    const q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and '${parentId}' in parents and trashed = false`;

    const list = await service.files.list({ q, fields: 'files(id, name, webViewLink)', pageSize: 1 });
    if (list.data.files && list.data.files.length > 0) return list.data.files[0];

    const created = await service.files.create({
        requestBody: { name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
        fields: 'id, name, webViewLink',
    });
    return created.data;
}

export async function ensureStandardFolders(service, rootFolderId) {
    const result = {};
    for (const [key, folderName] of Object.entries(STANDARD_FOLDERS)) {
        const folder = await findOrCreateFolder(service, folderName, rootFolderId);
        result[key] = folder.id;
    }
    return result;
}

/**
 * Ensure path: StudyHub/Courses/{courseId}/
 * Returns the Drive folder object for the course subfolder.
 */
export async function getOrCreateCourseFolder(service, rootFolderId, courseId) {
    // 1. Ensure the top-level "Courses" folder exists under StudyHub root
    const coursesFolder = await findOrCreateFolder(service, 'Courses', rootFolderId);
    // 2. Ensure a subfolder named by courseId exists under Courses
    const courseFolder = await findOrCreateFolder(service, String(courseId), coursesFolder.id);
    return courseFolder;
}

/**
 * Delete a file or folder on Google Drive by ID.
 */
export async function deleteDriveFileOrFolder(service, fileOrFolderId) {
    if (!service || !fileOrFolderId) return;
    try {
        await service.files.delete({ fileId: fileOrFolderId });
    } catch (e) {
        console.warn(`[GoogleDrive] Delete ${fileOrFolderId} failed or already removed:`, e.message);
    }
}

/**
 * Delete course folder "StudyHub/Courses/{courseId}/" and all associated Drive files when a course is deleted.
 */
export async function deleteCourseFolderFromDrive(courseId) {
    try {
        const DriveFile = (await import('../../models/googleDrive/driveFile.model.js')).default;
        const { service, conn } = await getActiveDriveService();
        if (!service || !conn) return;

        // 1. Delete all drive files under this course from Drive
        const files = await DriveFile.find({ ownerType: 'course', ownerId: { $in: [String(courseId), courseId] } });
        for (const f of files) {
            if (f.googleFileId) {
                await deleteDriveFileOrFolder(service, f.googleFileId);
            }
        }
        await DriveFile.deleteMany({ ownerType: 'course', ownerId: { $in: [String(courseId), courseId] } });

        // 2. Find and delete the course folder "StudyHub/Courses/{courseId}"
        const coursesFolder = await findOrCreateFolder(service, 'Courses', conn.rootFolderId);
        const safeName = String(courseId).replace(/'/g, "\\'");
        const q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and '${coursesFolder.id}' in parents and trashed = false`;
        const list = await service.files.list({ q, fields: 'files(id, name)', pageSize: 1 });
        if (list.data.files && list.data.files.length > 0) {
            const folderId = list.data.files[0].id;
            await deleteDriveFileOrFolder(service, folderId);
        }
    } catch (err) {
        console.warn(`[GoogleDrive] deleteCourseFolderFromDrive error for course ${courseId}:`, err.message);
    }
}