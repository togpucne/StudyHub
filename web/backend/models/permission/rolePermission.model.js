import mongoose from 'mongoose';

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      required: [true, 'Role is required']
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
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

rolePermissionSchema.index({ role: 1, resource_key: 1 }, { unique: true });

const RolePermission = mongoose.model('RolePermission', rolePermissionSchema);
export default RolePermission;
