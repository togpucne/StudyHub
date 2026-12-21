import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Resource key is required'],
      unique: true,
      trim: true
    },
    name: {
      type: String,
      required: [true, 'Resource name is required'],
      trim: true
    },
    group: {
      type: String,
      default: null,
      trim: true
    },
    path: {
      type: String,
      default: null,
      trim: true
    },
    has_crud: {
      type: Boolean,
      default: false
    },
    allowed_levels: [
      {
        type: String,
        enum: ['none', 'view', 'edit', 'full', 'admin']
      }
    ],
    portal_scope: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      required: true
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const Resource = mongoose.model('Resource', resourceSchema);
export default Resource;
