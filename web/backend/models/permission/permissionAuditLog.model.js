import mongoose from 'mongoose';

const permissionAuditLogSchema = new mongoose.Schema(
  {
    actor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor ID is required']
    },
    target_type: {
      type: String,
      enum: ['role', 'user'],
      required: [true, 'Target type is required']
    },
    target_role: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      default: null
    },
    target_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    resource_key: {
      type: String,
      required: [true, 'Resource key is required'],
      trim: true
    },
    old_level: {
      type: String,
      enum: ['none', 'view', 'edit', 'full', 'admin', null],
      default: null
    },
    new_level: {
      type: String,
      enum: ['none', 'view', 'edit', 'full', 'admin'],
      required: [true, 'New level is required']
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

permissionAuditLogSchema.index({ actor_id: 1, created_at: -1 });
permissionAuditLogSchema.index({ resource_key: 1, created_at: -1 });

const PermissionAuditLog = mongoose.model('PermissionAuditLog', permissionAuditLogSchema);
export default PermissionAuditLog;
