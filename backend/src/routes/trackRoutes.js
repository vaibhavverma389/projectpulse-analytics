const express = require('express');
const { ensureDatabase } = require('../config/db');
const {
  validateProjectParam,
  parseBody,
  trackSchema,
  heartbeatSchema,
  eventSchema,
  collectSchema,
} = require('../middleware/validate');
const { trackingLimiter } = require('../middleware/rateLimit');
const {
  recordTrackVisit,
  recordHeartbeat,
  recordVisitorEvent,
  recordCollectBatch,
} = require('../services/sessionService');
const { emitVisitorUpdate } = require('../socket/socketHandler');

const router = express.Router();

router.post(
  '/track/:project',
  trackingLimiter,
  validateProjectParam,
  parseBody(trackSchema),
  ensureDatabase,
  async (req, res) => {
    try {
      const { session, isNewSession } = await recordTrackVisit(
        req,
        req.params.project,
        req.validatedBody
      );

      if (session && !session.network?.isBot) {
        emitVisitorUpdate(isNewSession ? 'visitor:new' : 'visitor:update', {
          projectSlug: req.params.project,
          session,
        });
      }

      return res.status(200).json({ ok: true, status: session?.status || 'active' });
    } catch (err) {
      console.error('[Track Error]', err.message);
      return res.status(200).json({ ok: false });
    }
  }
);

router.post(
  '/heartbeat/:project',
  trackingLimiter,
  validateProjectParam,
  parseBody(heartbeatSchema),
  ensureDatabase,
  async (req, res) => {
    try {
      const session = await recordHeartbeat(req.params.project, req.validatedBody);
      if (session && !session.network?.isBot) {
        emitVisitorUpdate('visitor:heartbeat', {
          projectSlug: req.params.project,
          sessionId: session.sessionId,
          lastActivity: session.lastActivity,
          durationSeconds: session.durationSeconds,
          currentPage: session.currentPage,
          status: session.status,
          isOnline: session.device?.isOnline,
        });
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[Heartbeat Error]', err.message);
      return res.status(200).json({ ok: false });
    }
  }
);

router.post(
  '/events/:project',
  trackingLimiter,
  validateProjectParam,
  parseBody(eventSchema),
  ensureDatabase,
  async (req, res) => {
    try {
      const result = await recordVisitorEvent(req.params.project, req.validatedBody);
      if (result?.session && !result.session.network?.isBot) {
        emitVisitorUpdate('visitor:event', {
          projectSlug: req.params.project,
          session: result.session,
          event: result.event,
        });
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[Event Error]', err.message);
      return res.status(200).json({ ok: false });
    }
  }
);

router.post(
  '/collect/:project',
  trackingLimiter,
  validateProjectParam,
  parseBody(collectSchema),
  ensureDatabase,
  async (req, res) => {
    try {
      const { processed, notifications } = await recordCollectBatch(
        req,
        req.params.project,
        req.validatedBody
      );
      for (const item of notifications) {
        emitVisitorUpdate(item.eventName, item.payload);
      }
      return res.status(200).json({ ok: true, processed });
    } catch (err) {
      console.error('[Collect Batch Error]', err.message);
      return res.status(200).json({ ok: false });
    }
  }
);

module.exports = router;
