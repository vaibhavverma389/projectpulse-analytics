(function () {
  'use strict';

  try {
    var currentScript =
      document.currentScript ||
      document.querySelector('script[src*="tracker.js"]');

    if (!currentScript) return;

    var hostToProject = {
      'digital-mandi-vaibhav.vercel.app': 'mandi',
      'bus-bookings-project.vercel.app': 'bus',
      'studifyo.vercel.app': 'studifyo',
      'linkshortner-vaibhav.vercel.app': 'linkshortner',
      'student-management-system-vaibhav.vercel.app': 'student',
      'ecommerce-sales-analytics-dashboard-ten.vercel.app': 'ecommerce',
      'vaibhav-verma-portfolio.netlify.app': 'portfolio',
    };

    var project = (
      currentScript.getAttribute('data-project') ||
      hostToProject[window.location.hostname] ||
      ''
    )
      .trim()
      .toLowerCase();
    var validProjects = {
      mandi: true,
      bus: true,
      studifyo: true,
      linkshortner: true,
      student: true,
      ecommerce: true,
      portfolio: true,
    };
    if (!validProjects[project]) return;

    var apiOrigin = 'https://backend-flax-sigma-33.vercel.app';
    try {
      apiOrigin = new URL(currentScript.src, window.location.href).origin || apiOrigin;
    } catch (_e) {
      // Keep default backend origin
    }

    var OPT_OUT_KEY = 'projectpulse_opt_out';
    var CONSENT_KEY = 'projectpulse_consent';
    var VISITED_KEY = 'projectpulse_visited_' + project;
    var SESSION_KEY = 'projectpulse_sid_' + project;
    var HEARTBEAT_MS = 30000;

    var SENSITIVE_PARAMS = [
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
    ];

    var ALLOWED_PARAMS = {
      utm_source: true,
      utm_medium: true,
      utm_campaign: true,
      page: true,
      tab: true,
      category: true,
      sort: true,
      view: true,
      lang: true,
    };

    function isOptedOut() {
      try {
        if (window.PROJECTPULSE_OPTOUT === true) return true;
        if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return true;
        if (localStorage.getItem(OPT_OUT_KEY) === 'true') return true;
        if (localStorage.getItem(CONSENT_KEY) === 'denied') return true;
      } catch (_e) {}
      return false;
    }

    function hasReturningConsent() {
      try {
        if (isOptedOut()) return false;
        var consent = localStorage.getItem(CONSENT_KEY);
        return consent !== 'denied';
      } catch (_e) {
        return false;
      }
    }

    function getSessionId() {
      try {
        var existing = sessionStorage.getItem(SESSION_KEY);
        if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
          return existing;
        }
        var sid = '';
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
          sid = window.crypto.randomUUID().replace(/-/g, '');
        } else {
          sid =
            Date.now().toString(36) +
            Math.random().toString(36).slice(2, 12) +
            Math.random().toString(36).slice(2, 8);
        }
        sessionStorage.setItem(SESSION_KEY, sid);
        return sid;
      } catch (_e) {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      }
    }

    function getVisitorType() {
      try {
        if (!hasReturningConsent()) return 'unknown';
        var visited = localStorage.getItem(VISITED_KEY);
        if (visited === '1') return 'returning';
        localStorage.setItem(VISITED_KEY, '1');
        return 'new';
      } catch (_e) {
        return 'unknown';
      }
    }

    function sanitizeUrl(href) {
      try {
        var url = new URL(href || window.location.href);
        var cleanParams = new URLSearchParams();
        url.searchParams.forEach(function (val, key) {
          var lower = key.toLowerCase();
          if (SENSITIVE_PARAMS.indexOf(lower) !== -1) return;
          if (ALLOWED_PARAMS[lower]) {
            cleanParams.set(key, String(val).slice(0, 80));
          }
        });
        var qs = cleanParams.toString();
        return (url.pathname || '/') + (qs ? '?' + qs : '');
      } catch (_e) {
        return window.location.pathname || '/';
      }
    }

    function getUtmParams() {
      var out = {};
      try {
        var params = new URLSearchParams(window.location.search);
        if (params.get('utm_source')) out.utmSource = params.get('utm_source').slice(0, 80);
        if (params.get('utm_medium')) out.utmMedium = params.get('utm_medium').slice(0, 80);
        if (params.get('utm_campaign')) out.utmCampaign = params.get('utm_campaign').slice(0, 80);
      } catch (_e) {}
      return out;
    }

    function getConnectionType() {
      try {
        var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (!conn) return 'Unknown';
        return String(conn.effectiveType || conn.type || 'Unknown').slice(0, 20);
      } catch (_e) {
        return 'Unknown';
      }
    }

    function getDeviceSnapshot() {
      var screenRes = 'Unknown';
      var viewport = 'Unknown';
      try {
        if (window.screen && window.screen.width && window.screen.height) {
          screenRes = window.screen.width + 'x' + window.screen.height;
        }
        if (window.innerWidth && window.innerHeight) {
          viewport = window.innerWidth + 'x' + window.innerHeight;
        }
      } catch (_e) {}

      return {
        screenResolution: screenRes,
        viewportSize: viewport,
        language: (navigator.language || 'Unknown').slice(0, 24),
        connectionType: getConnectionType(),
        isOnline: typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
        webdriver: navigator.webdriver === true,
      };
    }

    function sendPost(endpoint, payload, useBeacon) {
      if (isOptedOut()) return;
      var url = apiOrigin + endpoint;
      var body = JSON.stringify(payload);

      try {
        if (useBeacon && navigator.sendBeacon) {
          var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
          navigator.sendBeacon(url, blob);
          return;
        }

        if (typeof window.fetch === 'function') {
          window
            .fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: body,
              keepalive: true,
              mode: 'cors',
              credentials: 'omit',
            })
            .catch(function () {});
        }
      } catch (_e) {
        // Silent failure: never interrupt host application
      }
    }

    var sessionId = getSessionId();
    var visitorType = getVisitorType();
    var lastTrackedPage = '';
    var lastHeartbeatAt = 0;
    var heartbeatTimer = null;
    var exitSent = false;

    function trackPage(isSpa) {
      if (isOptedOut()) return;
      var currentPage = sanitizeUrl(window.location.href);
      if (isSpa && currentPage === lastTrackedPage) return;
      lastTrackedPage = currentPage;
      lastHeartbeatAt = Date.now();

      var dev = getDeviceSnapshot();
      sendPost(
        '/api/track/' + project,
        {
          sessionId: sessionId,
          page: currentPage,
          rawUrl: currentPage,
          title: (document.title || 'Unknown').slice(0, 120),
          referrer: document.referrer || '',
          isSpa: Boolean(isSpa),
          visitorType: visitorType,
          screenResolution: dev.screenResolution,
          viewportSize: dev.viewportSize,
          language: dev.language,
          connectionType: dev.connectionType,
          isOnline: dev.isOnline,
          webdriver: dev.webdriver,
          utm: getUtmParams(),
        },
        false
      );
    }

    function sendHeartbeat() {
      if (isOptedOut()) return;
      if (document.visibilityState !== 'visible') return;
      lastHeartbeatAt = Date.now();
      var dev = getDeviceSnapshot();
      sendPost(
        '/api/heartbeat/' + project,
        {
          sessionId: sessionId,
          page: sanitizeUrl(window.location.href),
          viewportSize: dev.viewportSize,
          connectionType: dev.connectionType,
          isOnline: dev.isOnline,
        },
        false
      );
    }

    function startHeartbeatLoop() {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(function () {
        if (document.visibilityState === 'visible') {
          sendHeartbeat();
        }
      }, HEARTBEAT_MS);
    }

    function sendEvent(eventType, eventName, label, metadata, useBeacon) {
      if (isOptedOut()) return;
      sendPost(
        '/api/events/' + project,
        {
          sessionId: sessionId,
          eventType: eventType,
          eventName: String(eventName || eventType).slice(0, 80),
          page: sanitizeUrl(window.location.href),
          label: String(label || '').slice(0, 120),
          metadata: metadata && typeof metadata === 'object' ? metadata : undefined,
        },
        Boolean(useBeacon)
      );
    }

    function handleSpaNavigation() {
      setTimeout(function () {
        trackPage(true);
      }, 40);
    }

    function hookSpaRouter() {
      try {
        var origPushState = window.history.pushState;
        var origReplaceState = window.history.replaceState;

        if (typeof origPushState === 'function') {
          window.history.pushState = function () {
            var res = origPushState.apply(this, arguments);
            handleSpaNavigation();
            return res;
          };
        }

        if (typeof origReplaceState === 'function') {
          window.history.replaceState = function () {
            var res = origReplaceState.apply(this, arguments);
            handleSpaNavigation();
            return res;
          };
        }

        window.addEventListener('popstate', handleSpaNavigation);
        window.addEventListener('hashchange', handleSpaNavigation);
      } catch (_e) {}
    }

    function setupApprovedClickTracking() {
      document.addEventListener(
        'click',
        function (e) {
          try {
            if (isOptedOut()) return;
            var target = e.target && e.target.closest ? e.target.closest('[data-pulse-click], [data-track-click], [data-pulse-demo], button[data-pulse-approved], a[data-pulse-approved]') : null;
            if (!target) return;
            if (target.closest('[data-pulse-ignore]')) return;

            var tag = (target.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            var demoName = target.getAttribute('data-pulse-demo');
            if (demoName) {
              sendEvent('demo', demoName, demoName, { source: 'attribute' }, false);
              return;
            }

            var eventName =
              target.getAttribute('data-pulse-click') ||
              target.getAttribute('data-track-click') ||
              target.getAttribute('data-pulse-event') ||
              'approved_button_click';
            var label =
              target.getAttribute('data-pulse-label') ||
              target.getAttribute('aria-label') ||
              (target.textContent || '').trim().slice(0, 80) ||
              eventName;

            sendEvent('click', eventName, label, undefined, false);
          } catch (_e) {}
        },
        true
      );
    }

    function setupVisibilityAndExit() {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          if (Date.now() - lastHeartbeatAt >= 25000) {
            sendHeartbeat();
          }
        }
      });

      window.addEventListener('online', sendHeartbeat);
      window.addEventListener('offline', sendHeartbeat);

      var handleExit = function () {
        if (exitSent || isOptedOut()) return;
        exitSent = true;
        sendEvent('exit', 'session_exit', 'Page Exit', undefined, true);
      };

      window.addEventListener('pagehide', handleExit);
      window.addEventListener('beforeunload', handleExit);
    }

    // Public lightweight API for consent controls & custom demo usage events
    window.ProjectPulse = {
      project: project,
      trackDemo: function (name, metadata) {
        sendEvent('demo', name || 'demo_action', name || 'Demo Action', metadata, false);
      },
      trackClick: function (name, label, metadata) {
        sendEvent('click', name || 'approved_click', label || name, metadata, false);
      },
      optOut: function () {
        try {
          localStorage.setItem(OPT_OUT_KEY, 'true');
          localStorage.setItem(CONSENT_KEY, 'denied');
        } catch (_e) {}
        if (heartbeatTimer) clearInterval(heartbeatTimer);
      },
      optIn: function () {
        try {
          localStorage.removeItem(OPT_OUT_KEY);
          localStorage.setItem(CONSENT_KEY, 'granted');
        } catch (_e) {}
        trackPage(false);
        startHeartbeatLoop();
      },
      setConsent: function (allowed) {
        if (allowed) {
          this.optIn();
        } else {
          this.optOut();
        }
      },
    };

    if (!isOptedOut()) {
      trackPage(false);
      startHeartbeatLoop();
    }
    hookSpaRouter();
    setupApprovedClickTracking();
    setupVisibilityAndExit();
  } catch (_err) {
    // Never interrupt host application
  }
})();
