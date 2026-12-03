const UAParser = require('ua-parser-js');

const BOT_PATTERNS = [
  /bot\b/i,
  /crawler/i,
  /spider/i,
  /slurp/i,
  /bingpreview/i,
  /facebookexternalhit/i,
  /whatsapp/i,
  /telegrambot/i,
  /discordbot/i,
  /slackbot/i,
  /headlesschrome/i,
  /phantomjs/i,
  /puppeteer/i,
  /playwright/i,
  /selenium/i,
  /webdriver/i,
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /axios\//i,
  /node-fetch/i,
  /go-http-client/i,
  /uptime/i,
  /lighthouse/i,
  /gtmetrix/i,
];

function detectBot(userAgent, clientHints = {}) {
  if (!userAgent || typeof userAgent !== 'string' || userAgent.trim().length < 8) {
    return { isBot: true, botReason: 'Missing or invalid User-Agent' };
  }

  if (clientHints.webdriver === true) {
    return { isBot: true, botReason: 'Automated WebDriver flag detected' };
  }

  for (const pattern of BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return { isBot: true, botReason: `Matched bot signature (${pattern.source})` };
    }
  }

  return { isBot: false, botReason: '' };
}

function mapDeviceCategory(rawType) {
  if (!rawType) return 'desktop';
  const normalized = rawType.toLowerCase();
  if (normalized === 'mobile') return 'mobile';
  if (normalized === 'tablet') return 'tablet';
  if (normalized === 'smarttv' || normalized === 'wearable' || normalized === 'console') {
    return 'Unknown';
  }
  return 'desktop';
}

function parseDeviceInfo(userAgent, clientPayload = {}) {
  const parser = new UAParser(userAgent || '');
  const parsed = parser.getResult();
  const botCheck = detectBot(userAgent, clientPayload);

  const browserName = parsed.browser?.name || 'Unknown';
  const browserVersion = parsed.browser?.version || 'Unknown';
  const osName = parsed.os?.name || 'Unknown';
  const osVersion = parsed.os?.version || 'Unknown';

  // ua-parser-js returns undefined device.type for desktop browsers
  const deviceCategory = browserName === 'Unknown' && osName === 'Unknown'
    ? 'Unknown'
    : mapDeviceCategory(parsed.device?.type);

  return {
    device: {
      browserName,
      browserVersion,
      osName,
      osVersion,
      deviceCategory,
      screenResolution: cleanDimension(clientPayload.screenResolution),
      viewportSize: cleanDimension(clientPayload.viewportSize),
      language: cleanLanguage(clientPayload.language),
      connectionType: cleanConnectionType(clientPayload.connectionType),
      isOnline: typeof clientPayload.isOnline === 'boolean' ? clientPayload.isOnline : true,
    },
    isBot: botCheck.isBot,
    botReason: botCheck.botReason,
  };
}

function cleanDimension(val) {
  if (typeof val !== 'string') return 'Unknown';
  return /^\d{2,5}x\d{2,5}$/.test(val.trim()) ? val.trim() : 'Unknown';
}

function cleanLanguage(val) {
  if (typeof val !== 'string') return 'Unknown';
  const trimmed = val.trim().slice(0, 24);
  return /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(trimmed) ? trimmed : 'Unknown';
}

function cleanConnectionType(val) {
  if (typeof val !== 'string') return 'Unknown';
  const trimmed = val.trim().toLowerCase().slice(0, 20);
  const allowed = new Set(['slow-2g', '2g', '3g', '4g', '5g', 'wifi', 'ethernet', 'cellular', 'bluetooth', 'none']);
  return allowed.has(trimmed) ? trimmed : 'Unknown';
}

module.exports = {
  parseDeviceInfo,
  detectBot,
};
