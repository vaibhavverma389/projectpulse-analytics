const geoip = require('geoip-lite');
const env = require('../config/env');
const { getIpVersion, isPrivateOrLoopbackIp, maskIp } = require('./ipService');

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_CACHE_ENTRIES = 5000;
const geoCache = new Map();

const HOSTING_KEYWORDS = [
  'amazon',
  'aws',
  'google cloud',
  'google llc',
  'microsoft',
  'azure',
  'digitalocean',
  'hetzner',
  'ovh',
  'linode',
  'akamai',
  'vultr',
  'cloudflare',
  'oracle cloud',
  'choopa',
  'leaseweb',
  'contabo',
  'scaleway',
  'render',
  'vercel',
  'heroku',
  'fly.io',
];

const VPN_KEYWORDS = [
  'nordvpn',
  'expressvpn',
  'surfshark',
  'protonvpn',
  'proton ag',
  'mullvad',
  'private internet access',
  'cyberghost',
  'windscribe',
  'tunnelbear',
  'warp',
  'tor exit',
  'vpn',
  'proxy',
];

function getCachedGeo(ip) {
  const entry = geoCache.get(ip);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    geoCache.delete(ip);
    return null;
  }
  return entry.data;
}

function setCachedGeo(ip, data) {
  if (geoCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geoCache.keys().next().value;
    if (oldestKey) geoCache.delete(oldestKey);
  }
  geoCache.set(ip, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function parseAsnAndOrg(orgString) {
  if (!orgString || typeof orgString !== 'string') {
    return { asn: 'Unknown', asnOrg: 'Unknown', org: 'Unknown' };
  }
  const match = orgString.trim().match(/^(AS\d+)\s+(.+)$/i);
  if (match) {
    return {
      asn: match[1].toUpperCase(),
      asnOrg: match[2].trim() || 'Unknown',
      org: match[2].trim() || 'Unknown',
    };
  }
  return {
    asn: 'Unknown',
    asnOrg: orgString.trim(),
    org: orgString.trim(),
  };
}

function inferNetworkFlags(orgText, ispText) {
  const combined = `${orgText || ''} ${ispText || ''}`.toLowerCase();
  const isHosting = HOSTING_KEYWORDS.some((kw) => combined.includes(kw));
  const isVpnOrProxy = VPN_KEYWORDS.some((kw) => combined.includes(kw));
  return { isHosting, isVpnOrProxy };
}

async function fetchIpinfo(ip) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const tokenQuery = env.ipinfoToken ? `?token=${encodeURIComponent(env.ipinfoToken)}` : '';
    const url = `https://ipinfo.io/${encodeURIComponent(ip)}/json${tokenQuery}`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const json = await res.json();
    if (!json || json.bogon || json.error) return null;
    return json;
  } catch {
    return null;
  }
}

async function lookupNetworkInfo(ip) {
  const ipVersion = getIpVersion(ip);
  const maskedIp = maskIp(ip);

  if (!ip || isPrivateOrLoopbackIp(ip)) {
    return {
      maskedIp: maskedIp === 'Unknown' ? '127.0.0.0' : maskedIp,
      ipVersion: ipVersion === 'Unknown' ? 'IPv4' : ipVersion,
      isp: 'Local Network',
      org: 'Localhost / Private Network',
      asn: 'Unknown',
      asnOrg: 'Unknown',
      country: 'Local',
      state: 'Local',
      city: 'Localhost',
      timezone: 'Asia/Kolkata',
      isVpnOrProxy: false,
      isHosting: false,
    };
  }

  const cached = getCachedGeo(ip);
  if (cached) {
    return cached;
  }

  const geoLocal = geoip.lookup(ip) || null;
  const ipinfo = await fetchIpinfo(ip);

  const parsedOrg = parseAsnAndOrg(ipinfo?.org || ipinfo?.asn?.name || '');
  const isp = ipinfo?.company?.name || parsedOrg.org || 'Unknown';
  const org = parsedOrg.org || ipinfo?.company?.name || 'Unknown';
  const asn = ipinfo?.asn?.asn || parsedOrg.asn || 'Unknown';
  const asnOrg = ipinfo?.asn?.name || parsedOrg.asnOrg || 'Unknown';

  const country = ipinfo?.country || geoLocal?.country || 'Unknown';
  const state = ipinfo?.region || geoLocal?.region || 'Unknown';
  const city = ipinfo?.city || geoLocal?.city || 'Unknown';
  const timezone = ipinfo?.timezone || geoLocal?.timezone || 'Unknown';

  const heuristics = inferNetworkFlags(org, isp);
  const isVpnOrProxy = Boolean(
    ipinfo?.privacy?.vpn ||
      ipinfo?.privacy?.proxy ||
      ipinfo?.privacy?.tor ||
      ipinfo?.privacy?.relay ||
      heuristics.isVpnOrProxy
  );
  const isHosting = Boolean(
    ipinfo?.privacy?.hosting ||
      ipinfo?.company?.type === 'hosting' ||
      ipinfo?.asn?.type === 'hosting' ||
      heuristics.isHosting
  );

  const result = {
    maskedIp,
    ipVersion,
    isp: isp || 'Unknown',
    org: org || 'Unknown',
    asn: asn || 'Unknown',
    asnOrg: asnOrg || 'Unknown',
    country: country || 'Unknown',
    state: state || 'Unknown',
    city: city || 'Unknown',
    timezone: timezone || 'Unknown',
    isVpnOrProxy,
    isHosting,
  };

  setCachedGeo(ip, result);
  return result;
}

module.exports = {
  lookupNetworkInfo,
};
