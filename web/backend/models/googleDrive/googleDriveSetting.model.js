import mongoose from 'mongoose';

const googleDriveSettingSchema = new mongoose.Schema(
    {
        googleEmail: { type: String, required: true, unique: true, trim: true },
        googleUserId: { type: String, default: null },
        refreshToken: { type: String, required: true },
        accessToken: { type: String, default: null },
        rootFolderId: { type: String, default: null },
        rootFolderName: { type: String, default: 'StudyHub' },
        rootFolderUrl: { type: String, default: null },
        isActive: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export default mongoose.model('GoogleDriveSetting', googleDriveSettingSchema);