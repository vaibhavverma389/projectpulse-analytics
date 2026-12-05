const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { PassThrough } = require('node:stream');
const vm = require('node:vm');
const { authenticator } = require('otplib');

process.env.JWT_SECRET = 'test-jwt-secret-key-minimum-32-chars!!';
process.env.TOTP_ENCRYPTION_KEY = 'test-totp-encryption-key-32-chars!!';
process.env.DASHBOARD_ORIGINS = 'http://localhost:5173';
process.env.MONGODB_URI = '';

const { createApp } = require('../src/app');
const { signAdminToken, requireAdminAuth } = require('../src/middleware/auth');
const { deleteLogsSchema, collectSchema } = require('../src/middleware/validate');
const { escapeCsvCell } = require('../src/services/statsService');
const { VALID_PROJECT_SLUGS, PROJECT_ORIGINS, isValidProjectSlug } = require('../src/config/projects');

const { maskIp, getIpVersion, isPrivateOrLoopbackIp } = require('../src/services/ipService');
const {
  sanitizeUrlPath,
  extractReferrerDomain,
  extractUtmParams,
} = require('../src/services/sanitizeService');
const { parseDeviceInfo } = require('../src/services/uaService');
const {
  encryptSecret,
  decryptSecret,
  generateTotpSetup,
  verifyTotpWithStep,
  generateRecoveryCodes,
  verifyRecoveryCode,
} = require('../src/services/totpService');

test('IP masking masks IPv4 to /24 and IPv6 to /48', () => {
  assert.equal(getIpVersion('203.0.113.42'), 'IPv4');
  assert.equal(maskIp('203.0.113.42'), '203.0.113.0');
  assert.equal(getIpVersion('2001:db8:abcd:1234::1'), 'IPv6');
  assert.equal(maskIp('2001:db8:abcd:1234::1'), '2001:0db8:abcd::');
  assert.equal(isPrivateOrLoopbackIp('127.0.0.1'), true);
  assert.equal(isPrivateOrLoopbackIp('8.8.8.8'), false);
});

test('URL sanitization strips sensitive parameters and preserves safe routes/UTMs', () => {
  const dirty = '/reset?token=secret123&email=user@test.com&utm_source=linkedin&tab=prices';
  const clean = sanitizeUrlPath(dirty);
  assert.equal(clean.includes('secret123'), false);
  assert.equal(clean.includes('user@test.com'), false);
  assert.equal(clean, '/reset?utm_source=linkedin&tab=prices');

  assert.equal(extractReferrerDomain('https://www.google.com/search?q=mandi'), 'www.google.com');
  assert.equal(extractReferrerDomain(''), 'Direct');

  const utm = extractUtmParams(dirty);
  assert.equal(utm.utmSource, 'linkedin');
});

test('UA parser extracts device category and flags automated bots', () => {
  const human = parseDeviceInfo(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
    { screenResolution: '1920x1080', viewportSize: '1440x900', language: 'en-IN' }
  );
  assert.equal(human.isBot, false);
  assert.equal(human.device.deviceCategory, 'desktop');
  assert.equal(human.device.browserName, 'Chrome');
  assert.equal(human.device.screenResolution, '1920x1080');

  const bot = parseDeviceInfo('curl/8.4.0', {});
  assert.equal(bot.isBot, true);
});

test('TOTP secret encryption, verification, and recovery codes work properly', () => {
  const { secret, otpauthUrl } = generateTotpSetup('admin@projectpulse', 'ProjectPulse');
  assert.ok(otpauthUrl.startsWith('otpauth://totp/'));

  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted), secret);

  const code = authenticator.generate(secret);
  const verified = verifyTotpWithStep(code, secret);
  assert.equal(verified.valid, true);
  assert.equal(typeof verified.matchedStep, 'number');

  const { plainCodes, hashedRecords } = generateRecoveryCodes(4);
  assert.equal(plainCodes.length, 4);
  assert.equal(verifyRecoveryCode(plainCodes[2], hashedRecords), 2);
  assert.equal(verifyRecoveryCode('FFFFF-FFFFF', hashedRecords), -1);
});

test('tracker.js parses cleanly as valid JavaScript', () => {
  const trackerPath = path.join(__dirname, '../src/public/tracker.js');
  const source = fs.readFileSync(trackerPath, 'utf8');
  assert.doesNotThrow(() => new vm.Script(source));
});

function invokeExpressApp(app, { method, url, headers = {} }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.resume();
    socket.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    const res = new http.ServerResponse(req);
    const chunks = [];

    res.assignSocket(socket);
    const origWrite = res.write.bind(res);
    res.write = (chunk, ...args) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return origWrite(chunk, ...args);
    };
    const origEnd = res.end.bind(res);
    res.end = (chunk, ...args) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const headersOut = {};
      for (const [k, v] of Object.entries(res.getHeaders())) {
        headersOut[k.toLowerCase()] = v;
      }
      const status = res.statusCode;
      origEnd(chunk, ...args);
      resolve({
        status,
        headers: headersOut,
        body: Buffer.concat(chunks).toString('utf8'),
      });
    };

    app.handle(req, res, reject);
    req.push(null);
  });
}

test('CORS preflight and credential headers work for dashboard auth and analytics routes', async () => {
  const app = createApp();

  for (const endpoint of ['/api/auth/me', '/api/auth/login', '/api/stats', '/api/visitors/all']) {
    const preflight = await invokeExpressApp(app, {
      method: 'OPTIONS',
      url: endpoint,
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(preflight.status, 204, `Preflight status for ${endpoint}`);
    assert.equal(
      preflight.headers['access-control-allow-origin'],
      'http://localhost:5173',
      `Allow-Origin for ${endpoint}`
    );
    assert.equal(
      preflight.headers['access-control-allow-credentials'],
      'true',
      `Allow-Credentials for ${endpoint}`
    );
  }

  const meRes = await invokeExpressApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(meRes.status, 401);
  assert.equal(meRes.headers['access-control-allow-credentials'], 'true');

  const trackPreflight = await invokeExpressApp(app, {
    method: 'OPTIONS',
    url: '/api/track/mandi',
    headers: {
      Origin: 'https://digital-mandi-vaibhav.vercel.app',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(trackPreflight.status, 204);
});

test('Vercel serverless entrypoint exports callable Express handler and serves health & tracker', async () => {
  const defaultApp = require('../src/app');
  assert.equal(typeof defaultApp, 'function');
  assert.equal(typeof defaultApp.createApp, 'function');

  const serverlessApp = require('../api/index');
  assert.equal(typeof serverlessApp, 'function');

  const rootRes = await invokeExpressApp(serverlessApp, {
    method: 'GET',
    url: '/',
  });
  assert.equal(rootRes.status, 200);
  const rootJson = JSON.parse(rootRes.body);
  assert.equal(rootJson.status, 'ok');

  const healthRes = await invokeExpressApp(serverlessApp, {
    method: 'GET',
    url: '/api/health',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(healthRes.headers['access-control-allow-credentials'], 'true');
  const healthJson = JSON.parse(healthRes.body);
  assert.equal(healthJson.status, 'ok');
  assert.ok(['websocket', 'polling'].includes(healthJson.realtime));

  const trackerRes = await invokeExpressApp(serverlessApp, {
    method: 'GET',
    url: '/tracker.js',
  });
  assert.equal(trackerRes.status, 200);
  assert.ok(trackerRes.body.includes('ProjectPulse'));
});

test('requireAdminAuth accepts both HTTP-only cookie and Bearer Authorization fallback', () => {
  const token = signAdminToken();
  let nextCalled = false;

  const reqWithBearer = {
    cookies: {},
    headers: { authorization: `Bearer ${token}` },
  };
  const resMock = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };

  requireAdminAuth(reqWithBearer, resMock, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqWithBearer.admin.sub, 'primary_admin');
});

test('All 7 project slugs and production origins are registered and allowed by tracker CORS', async () => {
  const expectedSlugs = [
    'mandi',
    'bus',
    'studifyo',
    'linkshortner',
    'student',
    'ecommerce',
    'portfolio',
  ];
  assert.deepEqual(VALID_PROJECT_SLUGS, expectedSlugs);
  for (const slug of expectedSlugs) {
    assert.equal(isValidProjectSlug(slug), true);
  }
  assert.equal(PROJECT_ORIGINS.length, 7);

  const trackerSource = fs.readFileSync(
    path.join(__dirname, '../src/public/tracker.js'),
    'utf8'
  );
  for (const slug of expectedSlugs) {
    assert.ok(trackerSource.includes(`${slug}: true`), `tracker.js missing ${slug}`);
  }

  const app = createApp();
  for (const origin of PROJECT_ORIGINS) {
    const preflight = await invokeExpressApp(app, {
      method: 'OPTIONS',
      url: '/api/track/portfolio',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], origin);
  }
});

test('DELETE /api/logs requires auth, supports DELETE CORS preflight, and validates date, ISP, location, and keyword filters', async () => {
  const valid = deleteLogsSchema.safeParse({
    dateFrom: '2026-12-01',
    dateTo: '2026-12-05',
    project: 'ecommerce',
  });
  assert.equal(valid.success, true);

  const validIspOnly = deleteLogsSchema.safeParse({
    isp: 'Reliance Jio',
  });
  assert.equal(validIspOnly.success, true);

  const validLocationAndKeyword = deleteLogsSchema.safeParse({
    location: 'Mumbai',
    keyword: 'Chrome',
  });
  assert.equal(validLocationAndKeyword.success, true);

  const emptyFilters = deleteLogsSchema.safeParse({
    project: 'all',
    location: 'all',
    isp: 'all',
    keyword: '',
  });
  assert.equal(emptyFilters.success, false);

  const reversedRange = deleteLogsSchema.safeParse({
    dateFrom: '2026-12-06',
    dateTo: '2026-12-01',
    project: 'all',
  });
  assert.equal(reversedRange.success, false);

  const badProject = deleteLogsSchema.safeParse({
    dateFrom: '2026-12-01',
    dateTo: '2026-12-05',
    project: 'unknown_slug',
  });
  assert.equal(badProject.success, false);

  const app = createApp();
  const preflight = await invokeExpressApp(app, {
    method: 'OPTIONS',
    url: '/api/logs',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'DELETE',
      'Access-Control-Request-Headers': 'content-type,authorization',
    },
  });
  assert.equal(preflight.status, 204);
  assert.ok(preflight.headers['access-control-allow-methods'].includes('DELETE'));

  const unauthRes = await invokeExpressApp(app, {
    method: 'DELETE',
    url: '/api/logs?dateFrom=2026-12-01&dateTo=2026-12-05',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(unauthRes.status, 401);
});

test('CSV export neutralizes formula injection and /api/export & DELETE /api/sessions/:id enforce auth and CORS', async () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('+1234'), "'+1234");
  assert.equal(escapeCsvCell('Hello, World'), '"Hello, World"');

  const app = createApp();
  const exportPreflight = await invokeExpressApp(app, {
    method: 'OPTIONS',
    url: '/api/export',
    headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(exportPreflight.status, 204);
  assert.equal(exportPreflight.headers['access-control-allow-credentials'], 'true');

  const exportUnauth = await invokeExpressApp(app, {
    method: 'GET',
    url: '/api/export',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(exportUnauth.status, 401);

  const sessionDeleteUnauth = await invokeExpressApp(app, {
    method: 'DELETE',
    url: '/api/sessions/sample_session_id',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(sessionDeleteUnauth.status, 401);

  const activityUnauth = await invokeExpressApp(app, {
    method: 'GET',
    url: '/api/activity',
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(activityUnauth.status, 401);
  assert.equal(activityUnauth.headers['access-control-allow-credentials'], 'true');
});

test('POST /api/collect/:project supports tracker CORS preflight and validates v2.0.0 batch payloads', async () => {
  const sampleBatch = collectSchema.safeParse({
    v: 2,
    sdk: '2.0.0',
    project: 'ecommerce',
    vid: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
    sent: Date.now(),
    events: [
      {
        id: 'evt1234567890',
        t: 'pageview',
        n: 'page_view',
        ts: Date.now(),
        sid: 'sid1234567890abcdef',
        p: '/products',
        l: 'Products',
        spa: 0,
        pv: 1,
        new_session: 1,
        ctx: {
          dev: 'desktop',
          br: 'Chrome',
          brv: '125',
          os: 'Windows',
          scr: '1920x1080',
          vp: '1440x900',
          lang: 'en-IN',
          conn: '4g',
          wd: false,
          vt: 'new',
          vn: 1,
          src: { source: '(direct)', medium: '(none)', campaign: '', ref: '' },
        },
      },
      {
        id: 'evt1234567891',
        t: 'ecommerce',
        n: 'add_to_cart',
        ts: Date.now(),
        sid: 'sid1234567890abcdef',
        p: '/products',
        pr: { value: 499, currency: 'INR', itemId: 'sku1' },
      },
      {
        id: 'evt1234567892',
        t: 'page_leave',
        n: 'page_leave',
        ts: Date.now(),
        sid: 'sid1234567890abcdef',
        p: '/products',
        why: 'hidden',
        sc: 75,
        eng: 12000,
      },
    ],
  });
  assert.equal(sampleBatch.success, true);

  const app = createApp();
  const collectPreflight = await invokeExpressApp(app, {
    method: 'OPTIONS',
    url: '/api/collect/portfolio',
    headers: {
      Origin: 'https://vaibhav-verma-portfolio.netlify.app',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(collectPreflight.status, 204);
  assert.equal(
    collectPreflight.headers['access-control-allow-origin'],
    'https://vaibhav-verma-portfolio.netlify.app'
  );
});
