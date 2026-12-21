import mongoose from 'mongoose';

const driveFileSchema = new mongoose.Schema(
    {
        driveSettingId: { type: mongoose.Schema.Types.ObjectId, ref: 'GoogleDriveSetting', required: true },
        googleFileId: { type: String, required: true },
        fileName: { type: String, required: true },
        mimeType: { type: String, default: null },
        fileSize: { type: Number, default: null },
        fileUrl: { type: String, default: null },
        downloadUrl: { type: String, default: null },
        folderId: { type: String, default: null },
        ownerType: { type: String, required: true },
        ownerId: { type: mongoose.Schema.Types.ObjectId, required: true },
        module: { type: String, default: null },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    },
    { timestamps: true }
);

driveFileSchema.index({ ownerType: 1, ownerId: 1 });
driveFileSchema.index({ module: 1 });

export default mongoose.model('DriveFile', driveFileSchema);