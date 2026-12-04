const express = require('express');
const Admin = require('../models/Admin');
const env = require('../config/env');
const { ensureDatabase } = require('../config/db');
const {
  decryptSecret,
  hashValue,
  verifyTotpWithStep,
  verifyRecoveryCode,
} = require('../services/totpService');
const {
  signAdminToken,
  getCookieOptions,
  requireAdminAuth,
} = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');
const { loginSchema, parseBody } = require('../middleware/validate');

const router = express.Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

router.post('/login', loginLimiter, parseBody(loginSchema), ensureDatabase, async (req, res) => {
  try {
    const { code, mode } = req.validatedBody;

    const admin = await Admin.findOne({ singletonKey: 'primary_admin' }).select(
      '+totpSecretEncrypted +lastUsedCodeHash +recoveryCodes'
    );

    if (!admin) {
      return res.status(503).json({
        error: 'Admin authenticator is not initialized. Run backend setup CLI first.',
      });
    }

    if (admin.lockUntil && admin.lockUntil.getTime() > Date.now()) {
      const waitSeconds = Math.ceil((admin.lockUntil.getTime() - Date.now()) / 1000);
      return res.status(429).json({
        error: `Account temporarily locked due to failed attempts. Try again in ${waitSeconds}s.`,
      });
    }

    if (mode === 'recovery') {
      const matchIndex = verifyRecoveryCode(code, admin.recoveryCodes);
      if (matchIndex === -1) {
        await recordFailedAttempt(admin);
        return res.status(401).json({ error: 'Invalid or already used recovery code' });
      }

      admin.recoveryCodes[matchIndex].used = true;
      admin.recoveryCodes[matchIndex].usedAt = new Date();
      admin.failedAttempts = 0;
      admin.lockUntil = null;
      admin.lastLoginAt = new Date();
      await admin.save();

      const remainingRecoveryCodes = admin.recoveryCodes.filter((c) => !c.used).length;
      const token = signAdminToken();
      res.cookie(env.cookieName, token, getCookieOptions());

      return res.json({
        authenticated: true,
        method: 'recovery',
        token,
        remainingRecoveryCodes,
        admin: {
          label: admin.label,
          lastLoginAt: admin.lastLoginAt,
        },
      });
    }

    const secret = decryptSecret(admin.totpSecretEncrypted);
    const { valid, matchedStep } = verifyTotpWithStep(code, secret);

    if (!valid || matchedStep === null) {
      await recordFailedAttempt(admin);
      return res.status(401).json({ error: 'Invalid 6-digit authenticator code' });
    }

    // Prevent OTP replay attacks within the same or earlier TOTP time step
    const codeHash = hashValue(code);
    if (matchedStep <= admin.lastUsedStep || (admin.lastUsedCodeHash && admin.lastUsedCodeHash === codeHash && matchedStep === admin.lastUsedStep)) {
      return res.status(401).json({
        error: 'This authenticator code has already been used. Wait for the next 30-second code.',
      });
    }

    admin.lastUsedStep = matchedStep;
    admin.lastUsedCodeHash = codeHash;
    admin.failedAttempts = 0;
    admin.lockUntil = null;
    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signAdminToken();
    res.cookie(env.cookieName, token, getCookieOptions());

    return res.json({
      authenticated: true,
      method: 'totp',
      token,
      admin: {
        label: admin.label,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (err) {
    console.error('[Auth Login Error]', err.message);
    return res.status(500).json({ error: 'Authentication error' });
  }
});

async function recordFailedAttempt(admin) {
  admin.failedAttempts = (admin.failedAttempts || 0) + 1;
  if (admin.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    admin.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
    admin.failedAttempts = 0;
  }
  await admin.save();
}

router.post('/logout', (req, res) => {
  const cookieOpts = getCookieOptions();
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
    path: '/',
  });
  return res.json({ authenticated: false, message: 'Logged out' });
});

router.get('/me', requireAdminAuth, ensureDatabase, async (req, res) => {
  const admin = await Admin.findOne({ singletonKey: 'primary_admin' })
    .select('label lastLoginAt')
    .lean();

  return res.json({
    authenticated: true,
    admin: admin || { label: env.totpLabel },
  });
});

module.exports = router;
