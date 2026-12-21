import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    full_name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address'
      ]
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false // not returned by default in queries
    },
    avatar: {
      type: String,
      default: null
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
      unique: true
    },
    major: {
      type: String,
      trim: true,
      default: null
    },
    degree: {
      type: String,
      trim: true,
      default: null
    },
    specialties: [
      {
        type: String,
        trim: true
      }
    ],
    bio: {
      type: String,
      trim: true,
      default: null
    },
    experience: {
      type: String,
      trim: true,
      default: null
    },
    location: {
      type: String,
      trim: true,
      default: null
    },
    website: {
      type: String,
      trim: true,
      default: null
    },
    fieldId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Field',
      default: null
    },
    role: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      default: 'student'
    },
    last_login: {
      type: Date,
      default: null
    },
    is_online: {
      type: Boolean,
      default: false
    },
    last_active_at: {
      type: Date,
      default: null
    },
    status: {
      type: Boolean,
      default: true // true = active, false = banned/locked
    },
    google_id: {
      type: String,
      default: null,
      sparse: true
    },
    refresh_token: {
      type: String,
      default: null,
      select: false // not returned by default
    },
    coinBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    bankInfo: {
      bankName: { type: String, default: '(970415) VietinBank' },
      accountNumber: { type: String, default: '' },
      accountName: { type: String, default: '' },
    },
    level: {
      type: Number,
      default: 0,
      min: 0
    },
    xp: {
      type: Number,
      default: 0,
      min: 0
    },
    totalXp: {
      type: Number,
      default: 0,
      min: 0
    },
    lastActiveAt: {
      type: Date,
      default: null
    },
    onboarding_survey: {
      goal: { type: String, default: null },
      interests: [{ type: String }],
      selectedRoadmap: { type: String, default: null },
      level: { type: String, default: null },
      source: { type: String, default: null },
      weekly_time: { type: String, default: null },
      duration: { type: String, default: null },
      completed_at: { type: Date, default: null }
    },
    streakCount: {
      type: Number,
      default: 0,
      min: 0
    },
    lastCheckInDate: {
      type: String,
      default: null
    },
    checkInHistory: [
      {
        date: { type: String },
        coinsEarned: { type: Number },
        isSunday: { type: Boolean },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } // auto manage created_at and updated_at
  }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare entered password with stored hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Safe public view (strip sensitive fields)
userSchema.methods.toPublicJSON = function () {
  return {
    _id: this._id,
    id: this._id,
    name: this.full_name,
    full_name: this.full_name,
    email: this.email,
    avatar: this.avatar,
    phone: this.phone,
    major: this.major || null,
    degree: this.degree || null,
    specialties: this.specialties || [],
    bio: this.bio || null,
    experience: this.experience || null,
    location: this.location || null,
    website: this.website || null,
    fieldId: this.fieldId || null,
    role: this.role,
    status: this.status,
    coinBalance: this.coinBalance || 0,
    level: this.level !== undefined && this.level !== null ? this.level : 0,
    xp: this.xp || 0,
    totalXp: this.totalXp || 0,
    streakCount: this.streakCount || 0,
    lastCheckInDate: this.lastCheckInDate || null,
    is_online: this.is_online || false,
    last_active_at: this.last_active_at || this.lastActiveAt || null,
    lastActiveAt: this.last_active_at || this.lastActiveAt || null,
    last_login: this.last_login,
    created_at: this.created_at,
    updated_at: this.updated_at
  };
};

const User = mongoose.model('User', userSchema);
export default User;
