const crypto = require('crypto');
const { authenticator } = require('otplib');
const env = require('../config/env');

authenticator.options = {
  step: 30,
  window: 1,
};

function deriveEncryptionKey() {
  const raw = env.totpEncryptionKey || env.jwtSecret;
  if (!raw || raw.length < 16) {
    throw new Error('TOTP_ENCRYPTION_KEY (or JWT_SECRET) must be at least 16 characters');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function encryptSecret(plainSecret) {
  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainSecret, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(payload) {
  const parts = String(payload || '').split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted TOTP secret format');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = deriveEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function hashValue(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function generateTotpSetup(label = env.totpLabel, issuer = env.totpIssuer) {
  const secret = authenticator.generateSecret(20);
  const otpauthUrl = authenticator.keyuri(label, issuer, secret);
  return { secret, otpauthUrl };
}

function generateRecoveryCodes(count = 8) {
  const plainCodes = [];
  const hashedRecords = [];

  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
    plainCodes.push(formatted);
    hashedRecords.push({
      codeHash: hashValue(formatted),
      used: false,
      usedAt: null,
    });
  }

  return { plainCodes, hashedRecords };
}

/**
 * Verifies a 6-digit TOTP code and returns the matched 30s time step for replay prevention.
 */
function verifyTotpWithStep(token, secret) {
  const cleanCode = String(token || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, matchedStep: null };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const currentStep = Math.floor(nowSec / 30);

  // Check window [-1, 0, +1] explicitly so we know the exact step for replay prevention
  for (const offset of [0, -1, 1]) {
    const stepEpochMs = (currentStep + offset) * 30 * 1000;
    const instance = authenticator.clone({ epoch: stepEpochMs });
    if (instance.check(cleanCode, secret)) {
      return { valid: true, matchedStep: currentStep + offset };
    }
  }

  return { valid: false, matchedStep: null };
}

function verifyRecoveryCode(inputCode, recoveryCodes = []) {
  const normalized = String(inputCode || '').trim().toUpperCase();
  if (!/^[A-F0-9]{5}-[A-F0-9]{5}$/.test(normalized)) {
    return -1;
  }
  const inputHash = hashValue(normalized);
  return recoveryCodes.findIndex((item) => !item.used && item.codeHash === inputHash);
}

module.exports = {
  encryptSecret,
  decryptSecret,
  hashValue,
  generateTotpSetup,
  generateRecoveryCodes,
  verifyTotpWithStep,
  verifyRecoveryCode,
};
