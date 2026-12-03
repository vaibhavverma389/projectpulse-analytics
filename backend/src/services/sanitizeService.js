const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'auth',
  'auth_token',
  'password',
  'pass',
  'pwd',
  'secret',
  'key',
  'apikey',
  'api_key',
  'jwt',
  'session',
  'sessionid',
  'session_id',
  'sid',
  'code',
  'otp',
  'totp',
  'email',
  'mail',
  'phone',
  'mobile',
  'tel',
  'ssn',
  'aadhaar',
  'pan',
  'card',
  'cvv',
  'pin',
  'reset',
  'signature',
  'sig',
  'credential',
]);

const ALLOWED_QUERY_KEYS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'page',
  'tab',
  'category',
  'sort',
  'view',
  'lang',
]);

function cleanString(value, fallback = 'Unknown', maxLen = 160) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizeUrlPath(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '/';

  try {
    const parsed = new URL(rawUrl, 'https://placeholder.local');
    const cleanParams = new URLSearchParams();

    for (const [key, val] of parsed.searchParams.entries()) {
      const lower = key.toLowerCase();
      if (SENSITIVE_QUERY_KEYS.has(lower)) continue;
      if (ALLOWED_QUERY_KEYS.has(lower)) {
        cleanParams.set(key, val.slice(0, 80));
      }
    }

    const queryStr = cleanParams.toString();
    const pathname = parsed.pathname.replace(/\/{2,}/g, '/') || '/';
    const sanitized = queryStr ? `${pathname}?${queryStr}` : pathname;
    return sanitized.slice(0, 300);
  } catch {
    const pathOnly = rawUrl.split('#')[0].split('?')[0].trim();
    if (!pathOnly.startsWith('/')) return '/';
    return pathOnly.slice(0, 300) || '/';
  }
}

function extractReferrerDomain(rawReferrer) {
  if (typeof rawReferrer !== 'string' || !rawReferrer.trim()) return 'Direct';
  try {
    const parsed = new URL(rawReferrer);
    return parsed.hostname ? parsed.hostname.toLowerCase().slice(0, 120) : 'Direct';
  } catch {
    return 'Direct';
  }
}

function extractUtmParams(rawUrl, explicitUtm = {}) {
  const result = {
    utmSource: 'Unknown',
    utmMedium: 'Unknown',
    utmCampaign: 'Unknown',
  };

  try {
    if (typeof rawUrl === 'string' && rawUrl.trim()) {
      const parsed = new URL(rawUrl, 'https://placeholder.local');
      if (parsed.searchParams.get('utm_source')) {
        result.utmSource = cleanString(parsed.searchParams.get('utm_source'), 'Unknown', 80);
      }
      if (parsed.searchParams.get('utm_medium')) {
        result.utmMedium = cleanString(parsed.searchParams.get('utm_medium'), 'Unknown', 80);
      }
      if (parsed.searchParams.get('utm_campaign')) {
        result.utmCampaign = cleanString(parsed.searchParams.get('utm_campaign'), 'Unknown', 80);
      }
    }
  } catch {
    // ignore malformed URL
  }

  if (explicitUtm && typeof explicitUtm === 'object') {
    if (explicitUtm.utmSource && result.utmSource === 'Unknown') {
      result.utmSource = cleanString(explicitUtm.utmSource, 'Unknown', 80);
    }
    if (explicitUtm.utmMedium && result.utmMedium === 'Unknown') {
      result.utmMedium = cleanString(explicitUtm.utmMedium, 'Unknown', 80);
    }
    if (explicitUtm.utmCampaign && result.utmCampaign === 'Unknown') {
      result.utmCampaign = cleanString(explicitUtm.utmCampaign, 'Unknown', 80);
    }
  }

  return result;
}

function sanitizeMetadata(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const sanitized = {};
  const entries = Object.entries(meta).slice(0, 10);

  for (const [k, v] of entries) {
    const key = cleanString(k, '', 40);
    if (!key || SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) continue;
    if (typeof v === 'string') {
      sanitized[key] = cleanString(v, '', 120);
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      sanitized[key] = v;
    } else if (typeof v === 'boolean') {
      sanitized[key] = v;
    }
  }

  return sanitized;
}

module.exports = {
  cleanString,
  sanitizeUrlPath,
  extractReferrerDomain,
  extractUtmParams,
  sanitizeMetadata,
};
