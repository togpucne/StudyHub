import mongoose from 'mongoose';

const adminWalletSchema = new mongoose.Schema(
  {
    systemReceivingBank: {
      bankName: {
        type: String,
        default: 'MBBank - MB',
      },
      accountNumber: {
        type: String,
        default: '0343635667',
      },
      accountName: {
        type: String,
        default: 'CTY TNHH STUDYHUB',
      },
      bankCode: {
        type: String,
        default: 'MB',
      },
    },
    commissionConfig: {
      defaultTeacherCommissionPercent: {
        type: Number,
        default: 80,
      },
      defaultPlatformFeePercent: {
        type: Number,
        default: 20,
      },
      holdPeriodDays: {
        type: Number,
        default: 7,
      },
    },
    totalPlatformVolume: {
      type: Number,
      default: 0,
    },
    totalPaidToTeachers: {
      type: Number,
      default: 0,
    },
    totalPlatformFeesCollected: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const AdminWallet = mongoose.models.AdminWallet || mongoose.model('AdminWallet', adminWalletSchema);

export default AdminWallet;
