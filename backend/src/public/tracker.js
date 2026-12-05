(function () {
  'use strict';

  if (window.__projectPulseLoaded) return; // prevent double init

  try {
    var script =
      document.currentScript ||
      document.querySelector('script[src*="tracker.js"]');
    if (!script) return;

    /* ------------------------------------------------------------------ */
    /* Config                                                              */
    /* ------------------------------------------------------------------ */
    var VERSION = '2.0.0';

    var HOST_TO_PROJECT = {
      'digital-mandi-vaibhav.vercel.app': 'mandi',
      'bus-bookings-project.vercel.app': 'bus',
      'studifyo.vercel.app': 'studifyo',
      'linkshortner-vaibhav.vercel.app': 'linkshortner',
      'student-management-system-vaibhav.vercel.app': 'student',
      'ecommerce-sales-analytics-dashboard-ten.vercel.app': 'ecommerce',
      'vaibhav-verma-portfolio.netlify.app': 'portfolio'
    };
    var VALID_PROJECTS = {
      mandi: 1, bus: 1, studifyo: 1, linkshortner: 1,
      student: 1, ecommerce: 1, portfolio: 1
    };

    var project = (
      script.getAttribute('data-project') ||
      HOST_TO_PROJECT[window.location.hostname] ||
      ''
    ).trim().toLowerCase();
    if (!VALID_PROJECTS[project]) return;

    window.__projectPulseLoaded = true;

    function attr(name) { return script.getAttribute(name); }
    function num(v, def, min, max) {
      var n = parseInt(v, 10);
      if (isNaN(n)) return def;
      return Math.max(min, Math.min(max, n));
    }

    var apiOrigin = 'https://backend-flax-sigma-33.vercel.app';
    try {
      apiOrigin = new URL(script.src, window.location.href).origin || apiOrigin;
    } catch (_e) { }

    var CFG = {
      endpoint: apiOrigin + '/api/collect/' + project,
      batchSize: num(attr('data-batch-size'), 10, 1, 50),
      flushMs: num(attr('data-flush-ms'), 5000, 1000, 60000),
      heartbeatMs: 30000,
      sessionTimeoutMs: 30 * 60 * 1000,
      idleMs: 30000,            // no interaction for this long => not "engaged"
      bounceMs: 10000,          // engaged >= 10s (or 2+ pages / conversion) => engaged session
      maxQueue: 200,
      maxBatch: 50,
      maxFailures: 5,
      dedupeMs: 800,
      requireConsent: attr('data-consent') === 'required',
      autoClick: attr('data-auto-click') === 'true',
      debug: attr('data-debug') === 'true'
    };

    var KEY = {
      optOut: 'projectpulse_opt_out',
      consent: 'projectpulse_consent',
      visitor: 'projectpulse_v_' + project,
      session: 'projectpulse_s_' + project,
      queue: 'projectpulse_q_' + project
    };

    var SENSITIVE_PARAMS = [
      'token', 'access_token', 'refresh_token', 'id_token', 'auth', 'auth_token',
      'password', 'pass', 'pwd', 'secret', 'key', 'apikey', 'api_key', 'jwt',
      'session', 'sessionid', 'session_id', 'sid', 'code', 'otp', 'totp',
      'email', 'mail', 'phone', 'mobile', 'tel', 'ssn', 'aadhaar', 'pan',
      'card', 'cvv', 'pin', 'reset'
    ];
    var ALLOWED_PARAMS = {
      utm_source: 1, utm_medium: 1, utm_campaign: 1, utm_term: 1, utm_content: 1,
      page: 1, tab: 1, category: 1, sort: 1, view: 1, lang: 1
    };
    var SENSITIVE_KEY_RE = /pass|pwd|secret|token|jwt|session|otp|email|mail|phone|mobile|card|cvv|ssn|aadhaar|address|^pin$|^pan$/i;
    var EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
    var DOWNLOAD_RE = /\.(pdf|zip|rar|7z|gz|tar|docx?|xlsx?|pptx?|csv|txt|apk|exe|dmg|msi|mp3|mp4|mov|png|jpe?g|svg)$/i;
    var ECOM_STEPS = {
      view_item: 1, view_item_list: 1, add_to_cart: 1, remove_from_cart: 1,
      view_cart: 1, begin_checkout: 1, add_payment_info: 1, purchase: 1
    };
    var INTERACTION_TYPES = {
      click: 1, cta: 1, form: 1, download: 1, outbound: 1,
      custom: 1, ecommerce: 1, conversion: 1, demo: 1
    };

    /* ------------------------------------------------------------------ */
    /* Utilities                                                           */
    /* ------------------------------------------------------------------ */
    function log() {
      if (!CFG.debug || !window.console) return;
      try { console.log.apply(console, ['[ProjectPulse]'].concat([].slice.call(arguments))); } catch (_e) { }
    }

    var mem = {}; // fallback when storage is blocked
    function store(area) {
      return {
        get: function (k) {
          try { return window[area].getItem(k); } catch (_e) { return mem[area + k] || null; }
        },
        set: function (k, v) {
          try { window[area].setItem(k, v); } catch (_e) { mem[area + k] = v; }
        },
        del: function (k) {
          try { window[area].removeItem(k); } catch (_e) { delete mem[area + k]; }
        }
      };
    }
    var ls = store('localStorage');
    var ss = store('sessionStorage');

    function parse(raw) {
      try { return raw ? JSON.parse(raw) : null; } catch (_e) { return null; }
    }

    function uid() {
      try {
        var c = window.crypto;
        if (c && typeof c.randomUUID === 'function') return c.randomUUID().replace(/-/g, '');
        if (c && c.getRandomValues) {
          var a = new Uint8Array(16);
          c.getRandomValues(a);
          return Array.prototype.map.call(a, function (b) {
            return ('0' + b.toString(16)).slice(-2);
          }).join('');
        }
      } catch (_e) { }
      var hex = '';
      for (var i = 0; i < 32; i++) {
        hex += Math.floor(Math.random() * 16).toString(16);
      }
      return hex;
    }

    function trunc(v, n) { return String(v == null ? '' : v).slice(0, n); }

    /* ------------------------------------------------------------------ */
    /* Consent                                                             */
    /* ------------------------------------------------------------------ */
    function getConsent() {
      return ls.get(KEY.consent) || 'unset'; // 'granted' | 'denied' | 'unset'
    }

    function allowed() {
      try {
        if (window.PROJECTPULSE_OPTOUT === true) return false;
        if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return false;
        if (ls.get(KEY.optOut) === 'true') return false;
        var c = getConsent();
        if (c === 'denied') return false;
        if (CFG.requireConsent && c !== 'granted') return false;
        return true;
      } catch (_e) {
        return false;
      }
    }

    /* ------------------------------------------------------------------ */
    /* URL / privacy helpers                                               */
    /* ------------------------------------------------------------------ */
    function scrubSegment(seg) {
      if (!seg) return seg;
      if (EMAIL_RE.test(seg)) return ':redacted';
      if (/^[0-9a-f]{24,}$/i.test(seg) || /^[A-Za-z0-9_-]{28,}$/.test(seg) || /^\d{6,}$/.test(seg)) return ':id';
      return seg;
    }

    function sanitizeUrl(href) {
      try {
        var url = new URL(href || window.location.href, window.location.href);
        var clean = new URLSearchParams();
        url.searchParams.forEach(function (val, key) {
          var lower = key.toLowerCase();
          if (SENSITIVE_PARAMS.indexOf(lower) !== -1) return;
          if (ALLOWED_PARAMS[lower]) clean.set(key, trunc(val, 80));
        });
        var path = (url.pathname || '/').split('/').map(scrubSegment).join('/');
        var qs = clean.toString();
        return path + (qs ? '?' + qs : '');
      } catch (_e) {
        return window.location.pathname || '/';
      }
    }

    function cleanProps(p) {
      if (!p || typeof p !== 'object') return undefined;
      var out = {}, n = 0, k;
      for (k in p) {
        if (!Object.prototype.hasOwnProperty.call(p, k)) continue;
        if (n >= 15) break;
        if (SENSITIVE_KEY_RE.test(k)) continue;
        var v = p[k];
        if (typeof v === 'string') {
          if (EMAIL_RE.test(v)) continue;
          v = v.slice(0, 100);
        } else if (typeof v === 'number') {
          if (!isFinite(v)) continue;
        } else if (typeof v !== 'boolean') {
          continue;
        }
        out[trunc(k, 40)] = v;
        n++;
      }
      return n ? out : undefined;
    }

    /* ------------------------------------------------------------------ */
    /* Device, browser, OS, traffic source (no raw UA is ever sent)        */
    /* ------------------------------------------------------------------ */
    function deviceType() {
      var ua = navigator.userAgent || '';
      if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'tablet';
      if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'mobile';
      return 'desktop';
    }

    function browserInfo() {
      var ua = navigator.userAgent || '';
      var m;
      if ((m = ua.match(/Edg(?:e|A|iOS)?\/(\d+)/))) return ['Edge', m[1]];
      if ((m = ua.match(/OPR\/(\d+)/))) return ['Opera', m[1]];
      if ((m = ua.match(/SamsungBrowser\/(\d+)/))) return ['Samsung Internet', m[1]];
      if ((m = ua.match(/(?:Chrome|CriOS)\/(\d+)/))) return ['Chrome', m[1]];
      if ((m = ua.match(/(?:Firefox|FxiOS)\/(\d+)/))) return ['Firefox', m[1]];
      if ((m = ua.match(/Version\/(\d+).*Safari/))) return ['Safari', m[1]];
      return ['Other', ''];
    }

    function osName() {
      var ua = navigator.userAgent || '';
      if (/windows/i.test(ua)) return 'Windows';
      if (/android/i.test(ua)) return 'Android';
      if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
      if (/mac os x|macintosh/i.test(ua)) return 'macOS';
      if (/cros/i.test(ua)) return 'ChromeOS';
      if (/linux/i.test(ua)) return 'Linux';
      return 'Other';
    }

    function connectionType() {
      try {
        var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        return c ? trunc(c.effectiveType || c.type || 'unknown', 20) : 'unknown';
      } catch (_e) { return 'unknown'; }
    }

    function deviceContext() {
      var b = browserInfo();
      var scr = 'unknown', vp = 'unknown';
      try {
        if (screen.width && screen.height) scr = screen.width + 'x' + screen.height;
        if (window.innerWidth && window.innerHeight) vp = window.innerWidth + 'x' + window.innerHeight;
      } catch (_e) { }
      return {
        dev: deviceType(),
        br: b[0], brv: b[1],
        os: osName(),
        scr: scr, vp: vp,
        lang: trunc(navigator.language || 'unknown', 24),
        conn: connectionType(),
        wd: navigator.webdriver === true
      };
    }

    function classifySource() {
      var out = { source: '(direct)', medium: '(none)', campaign: '', term: '', content: '', ref: '' };
      var params;
      try { params = new URLSearchParams(window.location.search); } catch (_e) { params = null; }

      var refHost = '';
      try {
        if (document.referrer) {
          refHost = new URL(document.referrer).hostname;
          if (refHost === window.location.hostname) refHost = ''; // internal
        }
      } catch (_e) { }
      out.ref = refHost;

      var us = params && params.get('utm_source');
      if (us) {
        out.source = trunc(us, 80).toLowerCase();
        out.medium = trunc(params.get('utm_medium') || 'campaign', 80).toLowerCase();
        out.campaign = trunc(params.get('utm_campaign') || '', 80);
        out.term = trunc(params.get('utm_term') || '', 80);
        out.content = trunc(params.get('utm_content') || '', 80);
        return out;
      }
      if (refHost) {
        out.source = refHost.replace(/^www\./, '');
        if (/(google|bing|duckduckgo|yahoo|baidu|yandex|ecosia|brave)\./i.test(refHost)) out.medium = 'organic';
        else if (/(facebook|instagram|twitter|t\.co|x\.com|linkedin|lnkd\.in|reddit|youtube|youtu\.be|pinterest|whatsapp|telegram)/i.test(refHost)) out.medium = 'social';
        else out.medium = 'referral';
      }
      return out;
    }

    /* ------------------------------------------------------------------ */
    /* Visitor + session                                                   */
    /* ------------------------------------------------------------------ */
    var visitor = null;  // { id, first, visits }
    var sess = null;     // current session object
    var page = null;     // current page object

    function loadVisitor() {
      var v = parse(ls.get(KEY.visitor));
      if (!v || !/^[a-f0-9]{16,64}$/i.test(v.id || '')) {
        v = { id: uid(), first: Date.now(), visits: 0 };
      }
      return v;
    }
    function saveVisitor() { if (visitor) ls.set(KEY.visitor, JSON.stringify(visitor)); }
    function saveSession() { if (sess) ss.set(KEY.session, JSON.stringify(sess)); }

    function ensureSession() {
      var now = Date.now();
      if (!visitor) visitor = loadVisitor();

      var s = sess || parse(ss.get(KEY.session));
      if (!s || !s.id || now - (s.last || 0) > CFG.sessionTimeoutMs) {
        visitor.visits += 1;
        saveVisitor();
        s = {
          id: uid(),
          start: now,
          last: now,
          pages: 0,
          engaged: 0,
          ints: 0,
          conv: 0,
          fresh: true,
          vtype: visitor.visits <= 1 ? 'new' : 'returning',
          src: classifySource()
        };
      }
      s.last = now;
      sess = s;
      saveSession();
      return s;
    }

    /* ------------------------------------------------------------------ */
    /* Queue, batching, retry, duplicate prevention                        */
    /* ------------------------------------------------------------------ */
    var queue = parse(ls.get(KEY.queue)) || [];
    if (!Array.isArray(queue)) queue = [];
    var recent = {};          // dedupe map: key -> timestamp
    var sending = false;
    var failures = 0;
    var retryAt = 0;
    var flushTimer = null;

    function persistQueue() {
      if (!queue.length) { ls.del(KEY.queue); return; }
      ls.set(KEY.queue, JSON.stringify(queue));
    }

    function scheduleFlush(ms) {
      if (flushTimer) return;
      flushTimer = setTimeout(function () {
        flushTimer = null;
        flush(false);
      }, ms == null ? CFG.flushMs : ms);
    }

    function enqueue(type, name, label, props, extra) {
      if (!allowed()) return;
      var s = ensureSession();
      var now = Date.now();

      var dkey = type + '|' + name + '|' + (page ? page.path : '') + '|' + (label || '');
      if (type !== 'heartbeat' && recent[dkey] && now - recent[dkey] < CFG.dedupeMs) {
        log('duplicate dropped', dkey);
        return;
      }
      recent[dkey] = now;
      // keep dedupe map small
      var k, count = 0;
      for (k in recent) { if (now - recent[k] > 5000) delete recent[k]; else count++; }

      if (INTERACTION_TYPES[type]) s.ints += 1;
      if (type === 'conversion') s.conv += 1;

      var ev = {
        id: uid(),
        t: type,
        n: trunc(name || type, 80),
        ts: now,
        sid: s.id,
        p: page ? page.path : sanitizeUrl(),
        l: trunc(label, 120)
      };
      var cp = cleanProps(props);
      if (cp) ev.pr = cp;
      if (extra) { for (k in extra) ev[k] = extra[k]; }

      queue.push(ev);
      if (queue.length > CFG.maxQueue) queue.splice(0, queue.length - CFG.maxQueue); // drop oldest
      persistQueue();
      saveSession();
      log('queued', ev);

      if (queue.length >= CFG.batchSize) flush(false);
      else scheduleFlush();
    }

    function onSendSuccess(sentIds) {
      queue = queue.filter(function (e) { return !sentIds[e.id]; });
      persistQueue();
      failures = 0;
      retryAt = 0;
      if (queue.length) scheduleFlush(300);
    }

    function onSendFailure() {
      failures += 1;
      var delay;
      if (failures > CFG.maxFailures) {
        delay = 5 * 60 * 1000; // circuit breaker: pause 5 min
        failures = 0;
      } else {
        delay = Math.min(60000, 1000 * Math.pow(2, failures)) + Math.floor(Math.random() * 500);
      }
      retryAt = Date.now() + delay;
      log('send failed, retry in', delay, 'ms');
      setTimeout(function () { flush(false); }, delay);
    }

    function buildPayload(batch) {
      return JSON.stringify({
        v: 2,
        sdk: VERSION,
        project: project,
        vid: visitor ? visitor.id : '',
        sent: Date.now(),
        events: batch
      });
    }

    function flush(useBeacon) {
      try {
        if (!allowed()) {
          if (queue.length) { queue = []; persistQueue(); }
          return;
        }
        if (!queue.length) return;
        if (!visitor) visitor = loadVisitor();

        if (!useBeacon) {
          if (sending) return;
          if (navigator.onLine === false) return; // wait for 'online'
          if (Date.now() < retryAt) return;
        }

        var batch = queue.slice(0, CFG.maxBatch);
        var ids = {};
        batch.forEach(function (e) { ids[e.id] = true; });
        var body = buildPayload(batch);

        if (useBeacon && navigator.sendBeacon) {
          var ok = false;
          try {
            ok = navigator.sendBeacon(CFG.endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
          } catch (_e) { ok = false; }
          if (ok) { onSendSuccess(ids); return; }
          // fall through to keepalive fetch
        }

        if (typeof window.fetch !== 'function') return;
        sending = true;
        window.fetch(CFG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, // simple request: no CORS preflight
          body: body,
          keepalive: true,
          mode: 'cors',
          credentials: 'omit'
        }).then(function (res) {
          sending = false;
          var permanent = res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429;
          if (res.ok || permanent) onSendSuccess(ids); // don't retry rejected payloads forever
          else onSendFailure();
        }).catch(function () {
          sending = false;
          onSendFailure();
        });
      } catch (_e) {
        sending = false;
      }
    }

    /* ------------------------------------------------------------------ */
    /* Engagement time + real-time heartbeat                               */
    /* ------------------------------------------------------------------ */
    var lastInteraction = Date.now();
    var lastTick = Date.now();
    var tickTimer = null;
    var heartbeatTimer = null;
    var tickCount = 0;

    function markInteraction() {
      lastInteraction = Date.now();
      if (!allowed()) return;
      // session expired while tab was idle: start a fresh session + pageview
      if (sess && lastInteraction - sess.last > CFG.sessionTimeoutMs) {
        leavePage('timeout');
        sess = null;
        startPage(false);
      } else if (sess) {
        sess.last = lastInteraction;
      }
    }

    function tick() {
      var now = Date.now();
      var d = now - lastTick;
      lastTick = now;
      if (d > 3000) d = 1000; // timer throttled / device slept
      if (!allowed() || !sess) return;
      if (document.visibilityState === 'visible' && now - lastInteraction < CFG.idleMs) {
        sess.engaged += d;
      }
      tickCount += 1;
      if (tickCount % 5 === 0) saveSession();
    }

    function sendHeartbeat() {
      if (!allowed() || document.visibilityState !== 'visible' || !sess) return;
      enqueue('heartbeat', 'heartbeat', '', undefined, { eng: sess.engaged });
    }

    function startTimers() {
      stopTimers();
      lastTick = Date.now();
      tickTimer = setInterval(tick, 1000);
      heartbeatTimer = setInterval(sendHeartbeat, CFG.heartbeatMs);
    }
    function stopTimers() {
      if (tickTimer) clearInterval(tickTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      tickTimer = heartbeatTimer = null;
    }

    /* ------------------------------------------------------------------ */
    /* Pages, scroll depth, SPA routing                                    */
    /* ------------------------------------------------------------------ */
    function startPage(isSpa) {
      if (!allowed()) return;
      var s = ensureSession();
      var path = sanitizeUrl();
      s.pages += 1;
      page = { path: path, start: Date.now(), eng0: s.engaged, max: 0, marks: {} };

      var extra = { spa: isSpa ? 1 : 0, pv: s.pages };
      if (s.fresh) {
        extra.ctx = deviceContext();
        extra.ctx.vt = s.vtype;
        extra.ctx.vn = visitor ? visitor.visits : 0;
        extra.ctx.src = s.src;
        extra.new_session = 1;
        s.fresh = false;
      }
      var isNew = Boolean(extra.new_session);
      saveSession();
      enqueue('pageview', 'page_view', document.title || '', undefined, extra);
      if (isNew) flush(false);
    }

    function leavePage(reason) {
      if (!page || !sess || !allowed()) return;
      var engagedSession =
        sess.engaged >= CFG.bounceMs || sess.pages >= 2 || sess.conv > 0;
      enqueue('page_leave', 'page_leave', '', undefined, {
        ms: Date.now() - page.start,
        eng: sess.engaged - page.eng0,
        sc: page.max,
        se: sess.engaged,
        sp: sess.pages,
        si: sess.ints,
        es: engagedSession ? 1 : 0, // server: bounce = !es on last page_leave of session
        why: reason
      });
    }

    var lastScrollCheck = 0;
    function onScroll() {
      markInteraction();
      var now = Date.now();
      if (now - lastScrollCheck < 200 || !page) return;
      lastScrollCheck = now;
      try {
        var de = document.documentElement;
        var total = Math.max(de.scrollHeight, document.body ? document.body.scrollHeight : 0);
        if (!total) return;
        var pct = Math.min(100, Math.round(((window.pageYOffset || de.scrollTop) + window.innerHeight) / total * 100));
        if (pct > page.max) page.max = pct;
        [25, 50, 75, 100].forEach(function (m) {
          if (pct >= m && !page.marks[m]) {
            page.marks[m] = true;
            enqueue('scroll', 'scroll_depth', String(m));
          }
        });
      } catch (_e) { }
    }

    function handleRoute() {
      setTimeout(function () {
        if (!allowed()) return;
        var next = sanitizeUrl();
        if (page && next === page.path) return;
        leavePage('spa');
        startPage(true);
      }, 40);
    }

    function hookRouter() {
      try {
        var push = history.pushState, replace = history.replaceState;
        if (typeof push === 'function') {
          history.pushState = function () {
            var r = push.apply(this, arguments);
            handleRoute();
            return r;
          };
        }
        if (typeof replace === 'function') {
          history.replaceState = function () {
            var r = replace.apply(this, arguments);
            handleRoute();
            return r;
          };
        }
        window.addEventListener('popstate', handleRoute);
        window.addEventListener('hashchange', handleRoute);
      } catch (_e) { }
    }

    /* ------------------------------------------------------------------ */
    /* Event capture: clicks, CTAs, downloads, outbound, forms, ecommerce  */
    /* ------------------------------------------------------------------ */
    var CLICK_SELECTOR =
      '[data-pulse-click],[data-track-click],[data-pulse-cta],[data-pulse-demo],' +
      '[data-pulse-ecom],[data-pulse-goal],[data-pulse-event],button[data-pulse-approved],' +
      'a[data-pulse-approved],a[href]' + (CFG.autoClick ? ',button,[role="button"]' : '');

    function labelOf(el, fallback) {
      return trunc(
        el.getAttribute('data-pulse-label') ||
        el.getAttribute('aria-label') ||
        (el.textContent || '').replace(/\s+/g, ' ').trim() ||
        fallback, 80
      );
    }

    function ecomProps(el) {
      var p = {};
      var v = parseFloat(el.getAttribute('data-pulse-value'));
      if (isFinite(v)) p.value = v;
      var cur = el.getAttribute('data-pulse-currency');
      if (cur) p.currency = trunc(cur, 3).toUpperCase();
      var item = el.getAttribute('data-pulse-item-id');
      if (item) p.itemId = trunc(item, 60);
      var cat = el.getAttribute('data-pulse-category');
      if (cat) p.category = trunc(cat, 60);
      return p;
    }

    function onClick(e) {
      try {
        if (!allowed() || !e.target || !e.target.closest) return;
        var el = e.target.closest(CLICK_SELECTOR);
        if (!el || el.closest('[data-pulse-ignore]')) return;
        var tag = (el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        var demo = el.getAttribute('data-pulse-demo');
        if (demo) { enqueue('demo', demo, demo); return; }

        var ecom = el.getAttribute('data-pulse-ecom');
        if (ecom && ECOM_STEPS[ecom]) { enqueue('ecommerce', ecom, '', ecomProps(el)); return; }

        var goal = el.getAttribute('data-pulse-goal');
        if (goal) { enqueue('conversion', goal, labelOf(el, goal)); return; }

        var cta = el.getAttribute('data-pulse-cta');
        if (cta) { enqueue('cta', cta, labelOf(el, cta)); return; }

        var explicit =
          el.getAttribute('data-pulse-click') ||
          el.getAttribute('data-track-click') ||
          el.getAttribute('data-pulse-event');
        if (explicit) { enqueue('click', explicit, labelOf(el, explicit)); return; }

        if (tag === 'a') {
          var href = el.getAttribute('href') || '';
          if (/^mailto:|^tel:/i.test(href)) {
            enqueue('click', 'contact_link', href.split(':')[0].toLowerCase()); // type only, never the address/number
            return;
          }
          var u;
          try { u = new URL(el.href, window.location.href); } catch (_e) { return; }
          var file = (u.pathname || '').split('/').pop();
          if (el.hasAttribute('download') || DOWNLOAD_RE.test(file)) {
            var ext = (file.match(/\.([a-z0-9]+)$/i) || [])[1] || '';
            enqueue('download', 'file_download', trunc(file, 100), { ext: ext.toLowerCase(), host: u.hostname });
            return;
          }
          if (u.hostname && u.hostname !== window.location.hostname) {
            enqueue('outbound', 'outbound_click', u.hostname); // host only, no path/query
          }
          return;
        }

        // approved button or auto-click button
        enqueue('click', 'button_click', labelOf(el, 'button'));
      } catch (_e) { }
    }

    function formName(form) {
      return trunc(
        form.getAttribute('data-pulse-form') || form.id || form.getAttribute('name') || 'form', 60
      );
    }

    var startedForms = {};
    function onFocusIn(e) {
      try {
        if (!allowed() || !e.target || !e.target.closest) return;
        var form = e.target.closest('form');
        if (!form || form.closest('[data-pulse-ignore]')) return;
        var name = formName(form);
        var key = (page ? page.path : '') + '|' + name;
        if (startedForms[key]) return;
        startedForms[key] = true;
        enqueue('form', 'form_start', name);
      } catch (_e) { }
    }

    function onSubmit(e) {
      try {
        if (!allowed()) return;
        var form = e.target;
        if (!form || form.tagName !== 'FORM' || form.closest('[data-pulse-ignore]')) return;
        var fields = 0;
        try {
          fields = form.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea,select').length;
        } catch (_e2) { }
        // Only form identity + field count. Values are never read.
        enqueue('form', 'form_submit', formName(form), { fields: fields });
        flush(true); // submit may navigate away
      } catch (_e) { }
    }

    /* ------------------------------------------------------------------ */
    /* Lifecycle                                                           */
    /* ------------------------------------------------------------------ */
    function onHide() {
      leavePage('hidden');
      flush(true);
    }

    function setupListeners() {
      document.addEventListener('click', onClick, true);
      document.addEventListener('submit', onSubmit, true);
      document.addEventListener('focusin', onFocusIn, true);
      window.addEventListener('scroll', onScroll, { passive: true });
      ['pointerdown', 'keydown', 'touchstart', 'mousemove'].forEach(function (evt) {
        window.addEventListener(evt, function () { lastInteraction = Date.now(); }, { passive: true });
      });
      document.addEventListener('pointerdown', markInteraction, { passive: true, capture: true });

      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') onHide();
        else if (allowed()) { lastTick = Date.now(); sendHeartbeat(); }
      });
      window.addEventListener('pagehide', onHide);
      window.addEventListener('online', function () { retryAt = 0; flush(false); });
    }

    function start() {
      if (!allowed()) return;
      ensureSession();
      startPage(false);
      startTimers();
      if (queue.length) scheduleFlush(1000); // deliver anything left over from offline / previous page
    }

    /* ------------------------------------------------------------------ */
    /* Public API                                                          */
    /* ------------------------------------------------------------------ */
    function optOut() {
      ls.set(KEY.optOut, 'true');
      ls.set(KEY.consent, 'denied');
      stopTimers();
      queue = [];
      ls.del(KEY.queue);
      ls.del(KEY.visitor);
      ss.del(KEY.session);
      visitor = null; sess = null; page = null;
    }

    function optIn() {
      ls.del(KEY.optOut);
      ls.set(KEY.consent, 'granted');
      if (!allowed()) return; // e.g. Do Not Track still wins
      start();
    }

    window.ProjectPulse = {
      version: VERSION,
      project: project,

      /** Custom event: ProjectPulse.track('signup_click', { plan: 'pro' }) */
      track: function (name, props) { enqueue('custom', name || 'custom_event', name, props); },
      trackDemo: function (name, props) { enqueue('demo', name || 'demo_action', name, props); },
      trackClick: function (name, label, props) { enqueue('click', name || 'click', label || name, props); },
      cta: function (name, label, props) { enqueue('cta', name || 'cta', label || name, props); },

      /** Funnel step: ProjectPulse.ecommerce('add_to_cart', { value: 499, currency: 'INR', itemId: 'sku1' }) */
      ecommerce: function (step, props) {
        if (!ECOM_STEPS[step]) { log('unknown ecommerce step', step); return; }
        enqueue('ecommerce', step, '', props);
      },

      /** Conversion goal: ProjectPulse.goal('signup') */
      goal: function (name, props) { enqueue('conversion', name || 'goal', name, props); },

      /** Manual virtual pageview (e.g. for custom routers) */
      pageview: function () { leavePage('manual'); startPage(true); },

      getConsent: getConsent,
      setConsent: function (granted) { if (granted) optIn(); else optOut(); },
      optIn: optIn,
      optOut: optOut,
      flush: function () { flush(false); }
    };

    setupListeners();
    hookRouter();
    start();
  } catch (_err) {
    // Never break the host application
  }
})();