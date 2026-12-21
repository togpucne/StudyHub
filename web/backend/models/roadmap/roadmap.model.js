import mongoose from 'mongoose';

const roadmapStepSchema = new mongoose.Schema({
  id: { type: String },
  courseId: { type: String, required: true },
  courseTitle: { type: String, required: true },
  fieldCategory: { type: String, default: 'Lĩnh vực Chuyên môn' },
  order: { type: Number, default: 1 },
  description: { type: String, default: '' },
  certificateId: { type: String, default: '' },
  certificateTitle: { type: String, default: '' }
});

const roadmapSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, trim: true },
    targetRole: { type: String, required: true, trim: true },
    minRequiredCourses: { type: Number, default: 3 },
    certificateId: { type: String, default: '' },
    certificateTitle: { type: String, default: '' },
    description: { type: String, default: '' },
    status: { type: String, enum: ['published', 'draft'], default: 'published' },
    steps: [roadmapStepSchema],
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('Roadmap', roadmapSchema);
