import mongoose from 'mongoose';

const careerGoalSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    parentGoal: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'career_goals',
  }
);

/**
 * Add an alias to a career goal in the background (deduplicated, max 50 items)
 */
careerGoalSchema.statics.addAlias = async function (key, alias) {
  if (!key || !alias) return null;
  const cleanAlias = String(alias).trim();
  if (cleanAlias.length < 2) return null;

  try {
    const goal = await this.findOne({ key: key.toLowerCase().trim() });
    if (!goal) return null;

    const lower = cleanAlias.toLowerCase();
    const existing = (goal.aliases || []).map((a) => a.toLowerCase());
    if (!existing.includes(lower)) {
      if (!goal.aliases) goal.aliases = [];
      if (goal.aliases.length >= 50) {
        goal.aliases.shift(); // keep max 50 recent aliases
      }
      goal.aliases.push(cleanAlias);
      await goal.save();
    }
    return goal;
  } catch (err) {
    console.warn('[CareerGoal] addAlias error:', err.message);
    return null;
  }
};

const CareerGoal = mongoose.models.CareerGoal || mongoose.model('CareerGoal', careerGoalSchema);

export default CareerGoal;
