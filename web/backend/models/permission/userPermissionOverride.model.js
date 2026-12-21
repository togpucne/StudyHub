import mongoose from 'mongoose';

const userPermissionOverrideSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required']
    },
    resource_key: {
      type: String,
      required: [true, 'Resource key is required'],
      trim: true
    },
    level: {
      type: String,
      enum: ['none', 'view', 'edit', 'full', 'admin'],
      required: [true, 'Permission level is required']
    },
    updated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

userPermissionOverrideSchema.index({ user_id: 1, resource_key: 1 }, { unique: true });

const UserPermissionOverride = mongoose.model('UserPermissionOverride', userPermissionOverrideSchema);
export default UserPermissionOverride;
