const net = require('net');

function normalizeIp(rawIp) {
  if (!rawIp || typeof rawIp !== 'string') return '';
  let ip = rawIp.split(',')[0].trim();

  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }

  // Strip port on IPv4 like 1.2.3.4:12345
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(':')[0];
  }

  return net.isIP(ip) ? ip : '';
}

function extractClientIp(req) {
  // Relies on Express `trust proxy` configuration so req.ip reflects trusted proxy headers
  const candidates = [
    req.ip,
    req.headers['cf-connecting-ip'],
    req.headers['x-real-ip'],
    req.headers['x-forwarded-for'],
    req.socket?.remoteAddress,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeIp(typeof candidate === 'string' ? candidate : '');
    if (normalized) return normalized;
  }
  return '';
}

function getIpVersion(ip) {
  const family = net.isIP(ip);
  if (family === 4) return 'IPv4';
  if (family === 6) return 'IPv6';
  return 'Unknown';
}

function isPrivateOrLoopbackIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip === '127.0.0.1') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.toLowerCase().startsWith('fc') || ip.toLowerCase().startsWith('fd') || ip.toLowerCase().startsWith('fe80:')) {
    return true;
  }
  return false;
}

function maskIp(ip) {
  if (!ip) return 'Unknown';
  const version = getIpVersion(ip);

  if (version === 'IPv4') {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
    return 'Unknown';
  }

  if (version === 'IPv6') {
    const expanded = expandIpv6(ip);
    if (!expanded) return 'Unknown';
    return `${expanded.slice(0, 3).join(':')}::`;
  }

  return 'Unknown';
}

function expandIpv6(ip) {
  if (!ip.includes(':')) return null;
  const halves = ip.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;

  const full = [
    ...left,
    ...Array(missing).fill('0000'),
    ...right,
  ].map((part) => part.padStart(4, '0'));

  return full.length === 8 ? full : null;
}

module.exports = {
  normalizeIp,
  extractClientIp,
  getIpVersion,
  isPrivateOrLoopbackIp,
  maskIp,
};
