import mongoose from 'mongoose';

/**
 * IssuedCertificate — Luu tru cac chung nhan/chung chi da thuc su cap cho hoc vien
 * (khac voi Certificate - chi la mau thiet ke template)
 *
 * type='course'   -> Chung nhan Khoa hoc, do Teacher cap
 * type='roadmap'  -> Chung chi Lo trinh, do Admin cap
 */
const issuedCertificateSchema = new mongoose.Schema(
  {
    // ── Ai nhan? ─────────────────────────────────────────────────
    student_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    student_name: {
      type: String,
      required: true,
    },
    student_wallet: {
      type: String,
      default: null,  // Dia chi vi Web3 cua hoc vien (neu co)
      lowercase: true,
    },

    // ── Loai chung nhan ──────────────────────────────────────────
    cert_type: {
      type: String,
      enum: ['course', 'roadmap'],
      required: true,
    },

    // ── Tham chieu ───────────────────────────────────────────────
    reference_id: {
      type: String,
      required: true,  // MongoDB _id cua Course hoac Roadmap
    },
    reference_title: {
      type: String,
      required: true,  // Ten khoa hoc hoac lo trinh
    },

    // ── Mau thiet ke su dung ─────────────────────────────────────
    certificate_template_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Certificate',
      default: null,
    },

    // ── Nguoi cap ────────────────────────────────────────────────
    issuer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    issuer_name: {
      type: String,
      required: true,
    },
    issuer_wallet: {
      type: String,
      default: null,
      lowercase: true,
    },

    // ── Ket qua hoc tap ──────────────────────────────────────────
    grade: {
      type: Number,
      default: null,
    },
    gpa: {
      type: Number,
      default: null,
    },
    letter_grade: {
      type: String,
      default: null,
    },
    issue_date: {
      type: Date,
      default: Date.now,
    },


    // ── Thu hoi ─────────────────────────────────────────────────
    is_revoked: {
      type: Boolean,
      default: false,
    },
    revoked_reason: {
      type: String,
      default: null,
    },
    revoked_at: {
      type: Date,
      default: null,
    },
    revoked_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // ── Cấp lại (Re-issuance) ──────────────────────────────────
    is_reissued: {
      type: Boolean,
      default: false,
    },
    reissued_from_cert_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'IssuedCertificate',
      default: null,
    },
    superseded_by_cert_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'IssuedCertificate',
      default: null,
    },
    reissue_note: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Index de query nhanh
issuedCertificateSchema.index({ student_id: 1, cert_type: 1 });
issuedCertificateSchema.index(
  { reference_id: 1, student_id: 1 },
  { unique: true, partialFilterExpression: { is_revoked: false } }
);

const IssuedCertificate = mongoose.model('IssuedCertificate', issuedCertificateSchema);
export default IssuedCertificate;
