const dotenv = require('dotenv');
const { PROJECT_ORIGINS } = require('./projects');

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isServerless: process.env.VERCEL === '1' || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME),
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY || process.env.JWT_SECRET || '',
  totpIssuer: process.env.TOTP_ISSUER || 'ProjectPulse',
  totpLabel: process.env.TOTP_LABEL || 'admin@projectpulse',
  ipinfoToken: process.env.IPINFO_TOKEN || '',
  trustProxy: process.env.TRUST_PROXY || '1',
  dashboardOrigins: parseOrigins(process.env.DASHBOARD_ORIGINS || 'http://localhost:5173'),
  trackerOrigins: [
    ...new Set([...PROJECT_ORIGINS, ...parseOrigins(process.env.TRACKER_ORIGINS || '')]),
  ],
  cookieName: process.env.COOKIE_NAME || 'pp_admin_token',
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : process.env.NODE_ENV === 'production',
  cookieSameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax'),
  sessionInactivityMs: Number(process.env.SESSION_INACTIVITY_MS) || 90 * 1000,
  rawRetentionDays: Number(process.env.RAW_RETENTION_DAYS) || 30,
};

module.exports = env;
