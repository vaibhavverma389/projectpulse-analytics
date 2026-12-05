const VisitorSession = require('../models/VisitorSession');
const VisitorEvent = require('../models/VisitorEvent');
const Project = require('../models/Project');
const env = require('../config/env');
const { getProjectMeta } = require('../config/projects');
const { extractClientIp } = require('./ipService');
const { lookupNetworkInfo } = require('./geoService');
const { parseDeviceInfo } = require('./uaService');
const {
  cleanString,
  sanitizeUrlPath,
  extractReferrerDomain,
  extractUtmParams,
  sanitizeMetadata,
} = require('./sanitizeService');

function computeInactivityCutoff() {
  return new Date(Date.now() - env.sessionInactivityMs);
}

/**
 * Marks sessions inactive when no heartbeat or activity has been seen for 90s.
 * Returns the list of newly deactivated sessions so Socket.IO can notify the dashboard.
 */
async function sweepInactiveSessions() {
  const cutoff = computeInactivityCutoff();
  const staleSessions = await VisitorSession.find({
    status: 'active',
    lastActivity: { $lt: cutoff },
  })
    .select('_id sessionId projectSlug')
    .limit(200)
    .lean();

  if (staleSessions.length === 0) return [];

  const ids = staleSessions.map((s) => s._id);
  await VisitorSession.updateMany(
    { _id: { $in: ids }, status: 'active' },
    { $set: { status: 'inactive' } }
  );

  return staleSessions;
}

let lastServerlessSweepAt = 0;
const SERVERLESS_SWEEP_INTERVAL_MS = 30 * 1000;

/**
 * Throttled session sweep for serverless environments where setInterval cannot run continuously.
 */
async function maybeSweepInactiveSessions() {
  if (!env.isServerless) return [];
  const now = Date.now();
  if (now - lastServerlessSweepAt < SERVERLESS_SWEEP_INTERVAL_MS) {
    return [];
  }
  lastServerlessSweepAt = now;
  return sweepInactiveSessions();
}

async function recordTrackVisit(req, projectSlug, payload) {
  const project = getProjectMeta(projectSlug);
  if (!project) {
    throw new Error('Invalid project slug');
  }

  const now = new Date();
  const sessionId = cleanString(payload.sessionId, '', 80);
  const page = sanitizeUrlPath(payload.page || '/');
  const title = cleanString(payload.title, 'Unknown', 120);
  const referrerDomain = extractReferrerDomain(payload.referrer);
  const utm = extractUtmParams(payload.rawUrl || payload.page, payload.utm);
  const visitorType = ['new', 'returning'].includes(payload.visitorType)
    ? payload.visitorType
    : 'unknown';
  const visitNumber =
    typeof payload.visitNumber === 'number' && payload.visitNumber >= 1
      ? Math.round(payload.visitNumber)
      : 1;
  const sdkVersion = cleanString(payload.sdkVersion, '1.0.0', 24);
  const utmTerm = cleanString(payload.utm?.utmTerm, 'Unknown', 80);
  const utmContent = cleanString(payload.utm?.utmContent, 'Unknown', 80);

  const clientIp = extractClientIp(req);
  const networkBase = await lookupNetworkInfo(clientIp, req.headers);
  const uaResult = parseDeviceInfo(req.headers['user-agent'], {
    screenResolution: payload.screenResolution,
    viewportSize: payload.viewportSize,
    language: payload.language,
    connectionType: payload.connectionType,
    isOnline: payload.isOnline,
    webdriver: payload.webdriver,
  });

  const network = {
    ...networkBase,
    isBot: uaResult.isBot,
    botReason: uaResult.botReason,
  };

  const existing = await VisitorSession.findOne({ projectSlug, sessionId }).lean();

  let session;
  let isNewSession = false;

  if (!existing) {
    isNewSession = true;
    session = await VisitorSession.findOneAndUpdate(
      { projectSlug, sessionId },
      {
        $setOnInsert: {
          sessionId,
          projectSlug,
          projectName: project.name,
          entryPage: page,
          previousPage: 'None',
          referrerDomain,
          utmSource: utm.utmSource,
          utmMedium: utm.utmMedium,
          utmCampaign: utm.utmCampaign,
          utmTerm,
          utmContent,
          visitNumber,
          sdkVersion,
          firstActivity: now,
          createdAt: now,
          visitorType,
          network,
        },
        $set: {
          status: 'active',
          currentPage: page,
          lastActivity: now,
          device: uaResult.device,
        },
        $inc: {
          pageViews: 1,
        },
        $push: {
          navigationHistory: {
            $each: [{ page, title, type: payload.isSpa ? 'spa' : 'entry', timestamp: now }],
            $slice: -100,
          },
        },
      },
      { upsert: true, new: true }
    ).lean();
  } else {
    const previousPage = existing.currentPage && existing.currentPage !== page
      ? existing.currentPage
      : existing.previousPage || 'None';
    const durationSeconds = Math.max(
      0,
      Math.round((now.getTime() - new Date(existing.firstActivity).getTime()) / 1000)
    );

    session = await VisitorSession.findOneAndUpdate(
      { projectSlug, sessionId },
      {
        $set: {
          status: 'active',
          currentPage: page,
          previousPage,
          lastActivity: now,
          durationSeconds,
          'device.viewportSize': uaResult.device.viewportSize,
          'device.connectionType': uaResult.device.connectionType,
          'device.isOnline': uaResult.device.isOnline,
        },
        $inc: {
          pageViews: 1,
        },
        $push: {
          navigationHistory: {
            $each: [{ page, title, type: payload.isSpa ? 'spa' : 'pageview', timestamp: now }],
            $slice: -100,
          },
        },
      },
      { new: true }
    ).lean();
  }

  // Record atomic VisitorEvent & Project aggregates (exclude bots from project totals)
  await VisitorEvent.create({
    sessionId,
    projectSlug,
    projectName: project.name,
    eventType: 'pageview',
    eventName: payload.isSpa ? 'spa_navigation' : 'page_view',
    page,
    label: title,
    isBot: network.isBot,
    timestamp: now,
  });

  if (!network.isBot) {
    await Project.updateOne(
      { slug: projectSlug },
      {
        $inc: {
          totalVisitors: isNewSession ? 1 : 0,
          totalPageViews: 1,
        },
        $set: { lastEventAt: now },
      }
    );
  }

  return { session, isNewSession };
}

async function recordHeartbeat(projectSlug, payload) {
  const sessionId = cleanString(payload.sessionId, '', 80);
  const now = new Date();
  const page = payload.page ? sanitizeUrlPath(payload.page) : null;

  const existing = await VisitorSession.findOne({ projectSlug, sessionId })
    .select('firstActivity currentPage')
    .lean();

  if (!existing) {
    return null;
  }

  const durationSeconds = Math.max(
    0,
    Math.round((now.getTime() - new Date(existing.firstActivity).getTime()) / 1000)
  );

  const updateFields = {
    status: 'active',
    lastActivity: now,
    durationSeconds,
  };

  if (typeof payload.engagedSeconds === 'number' && payload.engagedSeconds >= 0) {
    const engSec = Math.round(payload.engagedSeconds);
    updateFields.engagedSeconds = engSec;
    if (engSec >= 10) {
      updateFields.isEngaged = true;
    }
  }

  if (page) {
    updateFields.currentPage = page;
  }
  if (typeof payload.isOnline === 'boolean') {
    updateFields['device.isOnline'] = payload.isOnline;
  }
  if (typeof payload.viewportSize === 'string' && /^\d{2,5}x\d{2,5}$/.test(payload.viewportSize.trim())) {
    updateFields['device.viewportSize'] = payload.viewportSize.trim();
  }
  if (typeof payload.connectionType === 'string' && payload.connectionType.trim()) {
    updateFields['device.connectionType'] = cleanString(payload.connectionType.toLowerCase(), 'Unknown', 20);
  }

  const session = await VisitorSession.findOneAndUpdate(
    { projectSlug, sessionId },
    { $set: updateFields },
    { new: true }
  ).lean();

  return session;
}

const CLICK_LIKE_TYPES = new Set(['click', 'cta', 'form', 'download', 'outbound']);
const DEMO_LIKE_TYPES = new Set(['demo', 'ecommerce', 'conversion', 'custom']);

async function recordVisitorEvent(projectSlug, payload) {
  const project = getProjectMeta(projectSlug);
  if (!project) {
    throw new Error('Invalid project slug');
  }

  const sessionId = cleanString(payload.sessionId, '', 80);
  const now = new Date();
  const eventType = payload.eventType; // click | demo | exit
  const eventName = cleanString(payload.eventName, eventType, 80);
  const page = sanitizeUrlPath(payload.page || '/');
  const label = cleanString(payload.label, '', 120);
  const metadata = sanitizeMetadata(payload.metadata);

  const existing = await VisitorSession.findOne({ projectSlug, sessionId })
    .select('firstActivity network.isBot')
    .lean();

  if (!existing) {
    return null;
  }

  const durationSeconds = Math.max(
    0,
    Math.round((now.getTime() - new Date(existing.firstActivity).getTime()) / 1000)
  );

  const updateDoc = {
    $set: {
      lastActivity: now,
      durationSeconds,
    },
  };

  if (eventType === 'exit') {
    updateDoc.$set.exitPage = page;
    updateDoc.$set.status = 'inactive';
    updateDoc.$push = {
      navigationHistory: {
        $each: [{ page, title: label || 'Session Exit', type: 'exit', timestamp: now }],
        $slice: -100,
      },
    };
  } else {
    updateDoc.$set.status = 'active';
    updateDoc.$inc = {
      clickCount: CLICK_LIKE_TYPES.has(eventType) ? 1 : 0,
      demoEventCount: DEMO_LIKE_TYPES.has(eventType) ? 1 : 0,
    };
  }

  const [session, event] = await Promise.all([
    VisitorSession.findOneAndUpdate({ projectSlug, sessionId }, updateDoc, { new: true }).lean(),
    VisitorEvent.create({
      sessionId,
      projectSlug,
      projectName: project.name,
      eventType,
      eventName,
      page,
      label,
      metadata,
      isBot: Boolean(existing.network?.isBot),
      timestamp: now,
    }),
  ]);

  return { session, event };
}

async function recordCollectBatch(req, projectSlug, payload) {
  const project = getProjectMeta(projectSlug);
  if (!project) {
    throw new Error('Invalid project slug');
  }

  const events = [...payload.events].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const notifications = [];

  for (const ev of events) {
    if (ev.t === 'pageview') {
      const src = ev.ctx?.src;
      const referrerUrl = src?.ref
        ? src.ref.startsWith('http')
          ? src.ref
          : `https://${src.ref}`
        : '';
      const utmSource =
        src?.source && src.source !== '(direct)' ? src.source : undefined;
      const utmMedium =
        src?.medium && src.medium !== '(none)' ? src.medium : undefined;
      const utmCampaign = src?.campaign || undefined;
      const utmTerm = src?.term || undefined;
      const utmContent = src?.content || undefined;

      const { session, isNewSession } = await recordTrackVisit(req, projectSlug, {
        sessionId: ev.sid,
        page: ev.p || '/',
        title: ev.l || 'Unknown',
        referrer: referrerUrl,
        isSpa: Boolean(ev.spa),
        visitorType: ev.ctx?.vt || 'unknown',
        visitNumber: ev.ctx?.vn,
        sdkVersion: payload.sdk || '2.0.0',
        screenResolution: ev.ctx?.scr,
        viewportSize: ev.ctx?.vp,
        language: ev.ctx?.lang,
        connectionType: ev.ctx?.conn,
        webdriver: ev.ctx?.wd,
        utm:
          utmSource || utmMedium || utmCampaign || utmTerm || utmContent
            ? { utmSource, utmMedium, utmCampaign, utmTerm, utmContent }
            : undefined,
      });

      if (session && !session.network?.isBot) {
        notifications.push({
          eventName: isNewSession ? 'visitor:new' : 'visitor:update',
          payload: { projectSlug, session },
        });
      }
      continue;
    }

    if (ev.t === 'heartbeat') {
      const session = await recordHeartbeat(projectSlug, {
        sessionId: ev.sid,
        page: ev.p,
        engagedSeconds: typeof ev.eng === 'number' ? Math.round(ev.eng / 1000) : undefined,
      });
      if (session && !session.network?.isBot) {
        notifications.push({
          eventName: 'visitor:heartbeat',
          payload: {
            projectSlug,
            sessionId: session.sessionId,
            lastActivity: session.lastActivity,
            durationSeconds: session.durationSeconds,
            currentPage: session.currentPage,
            status: session.status,
            isOnline: session.device?.isOnline,
          },
        });
      }
      continue;
    }

    if (ev.t === 'page_leave') {
      const maxPatch = {};
      if (typeof ev.sc === 'number' && ev.sc >= 0) {
        maxPatch.maxScrollPercent = Math.min(100, Math.round(ev.sc));
      }
      if (typeof ev.se === 'number' && ev.se >= 0) {
        maxPatch.engagedSeconds = Math.round(ev.se / 1000);
      } else if (typeof ev.eng === 'number' && ev.eng >= 0) {
        maxPatch.engagedSeconds = Math.round(ev.eng / 1000);
      }

      const leaveUpdate = {};
      if (Object.keys(maxPatch).length > 0) {
        leaveUpdate.$max = maxPatch;
      }
      if (ev.es === 1) {
        leaveUpdate.$set = { isEngaged: true };
      }
      if (Object.keys(leaveUpdate).length > 0) {
        await VisitorSession.updateOne({ projectSlug, sessionId: ev.sid }, leaveUpdate);
      }

      const isFinalExit = ev.why === 'hidden' || ev.why === 'timeout';
      if (!isFinalExit) continue;

      if (ev.t === 'scroll') {
      const scrollPct = Math.min(100, Math.max(0, Math.round(Number(ev.l) || 0)));
      await VisitorSession.updateOne(
        { projectSlug, sessionId: ev.sid },
        { $max: { maxScrollPercent: scrollPct }, $set: { lastActivity: new Date() } }
      );
    }

    const result = await recordVisitorEvent(projectSlug, {
        sessionId: ev.sid,
        eventType: 'exit',
        eventName: ev.why === 'timeout' ? 'session_timeout' : 'session_exit',
        page: ev.p || '/',
        label: ev.why || 'hidden',
        metadata: {
          ...(typeof ev.sc === 'number' ? { maxScrollPct: ev.sc } : {}),
          ...(typeof ev.eng === 'number' ? { engagedMs: ev.eng } : {}),
          ...(typeof ev.ms === 'number' ? { pageMs: ev.ms } : {}),
        },
      });
      if (result?.session && !result.session.network?.isBot) {
        notifications.push({
          eventName: 'visitor:event',
          payload: {
            projectSlug,
            session: result.session,
            event: result.event,
          },
        });
      }
      continue;
    }

    const allowedV2Types = new Set([
      'click',
      'demo',
      'cta',
      'form',
      'download',
      'outbound',
      'ecommerce',
      'conversion',
      'custom',
      'scroll',
    ]);
    if (!allowedV2Types.has(ev.t)) continue;

    if (ev.t === 'scroll') {
      const scrollPct = Math.min(100, Math.max(0, Math.round(Number(ev.l) || 0)));
      await VisitorSession.updateOne(
        { projectSlug, sessionId: ev.sid },
        { $max: { maxScrollPercent: scrollPct }, $set: { lastActivity: new Date() } }
      );
    }

    const result = await recordVisitorEvent(projectSlug, {
      sessionId: ev.sid,
      eventType: ev.t,
      eventName: ev.n || ev.t,
      page: ev.p || '/',
      label: ev.l || '',
      metadata: ev.pr || {},
    });
    if (result?.session && !result.session.network?.isBot) {
      notifications.push({
        eventName: 'visitor:event',
        payload: {
          projectSlug,
          session: result.session,
          event: result.event,
        },
      });
    }
  }

  return { processed: events.length, notifications };
}

module.exports = {
  sweepInactiveSessions,
  maybeSweepInactiveSessions,
  recordTrackVisit,
  recordHeartbeat,
  recordVisitorEvent,
  recordCollectBatch,
};
