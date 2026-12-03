const mongoose = require('mongoose');

const recoveryCodeSchema = new mongoose.Schema(
  {
    codeHash: { type: String, required: true },
    used: { type: Boolean, default: false },
    usedAt: { type: Date, default: null },
  },
  { _id: false }
);

const adminSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'primary_admin',
      unique: true,
      immutable: true,
    },
    label: {
      type: String,
      default: 'admin@projectpulse',
      trim: true,
    },
    totpSecretEncrypted: {
      type: String,
      required: true,
      select: false,
    },
    lastUsedStep: {
      type: Number,
      default: -1,
    },
    lastUsedCodeHash: {
      type: String,
      default: null,
      select: false,
    },
    recoveryCodes: {
      type: [recoveryCodeSchema],
      default: [],
      select: false,
    },
    failedAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

adminSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.totpSecretEncrypted;
    delete ret.lastUsedCodeHash;
    delete ret.recoveryCodes;
    return ret;
  },
});

module.exports = mongoose.model('Admin', adminSchema);
