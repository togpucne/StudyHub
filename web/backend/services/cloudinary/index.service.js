import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

/**
 * Upload image buffer to Cloudinary
 */
export const uploadImageToCloudinary = (fileBuffer, folder = 'studyhub/avatars') => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    uploadStream.end(fileBuffer);
  });
};

/**
 * Delete image from Cloudinary by URL
 */
export const deleteImageFromCloudinary = async (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.includes('res.cloudinary.com')) return;
  try {
    const parts = imageUrl.split('/');
    const uploadIndex = parts.indexOf('upload');
    if (uploadIndex === -1) return;

    const pathAfterUpload = parts.slice(uploadIndex + 1).join('/'); // v123456/studyhub/avatars/user.jpg
    const pathWithoutVersion = pathAfterUpload.replace(/^v\d+\//, ''); // studyhub/avatars/user.jpg
    const publicId = pathWithoutVersion.substring(0, pathWithoutVersion.lastIndexOf('.')); // studyhub/avatars/user

    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
      console.log(`[Cloudinary] Successfully deleted old image: ${publicId}`);
    }
  } catch (err) {
    console.warn('[Cloudinary] Error deleting image:', err.message);
  }
};
