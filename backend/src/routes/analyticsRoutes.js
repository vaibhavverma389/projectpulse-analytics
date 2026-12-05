const express = require('express');
const { ensureDatabase } = require('../config/db');
const { requireAdminAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimit');
const { deleteLogsSchema, parseBody } = require('../middleware/validate');
const { isValidProjectSlug } = require('../config/projects');
const {
  getVisitorsList,
  getDashboardStats,
  getSessionDetail,
  getRecentActivity,
  deleteSingleSession,
  exportVisitorsCsv,
  deleteLogsByDateRange,
} = require('../services/statsService');

const router = express.Router();

router.get('/visitors/:project', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const { project } = req.params;
    if (project !== 'all' && !isValidProjectSlug(project)) {
      return res.status(400).json({ error: 'Unknown project identifier' });
    }

    const data = await getVisitorsList(project, req.query);
    return res.json(data);
  } catch (err) {
    console.error('[Visitors API Error]', err.message);
    return res.status(500).json({ error: 'Failed to load visitors' });
  }
});

router.get('/stats', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const data = await getDashboardStats(req.query);
    return res.json(data);
  } catch (err) {
    console.error('[Stats API Error]', err.message);
    return res.status(500).json({ error: 'Failed to load analytics stats' });
  }
});

router.get('/sessions/:id', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const data = await getSessionDetail(req.params.id);
    if (!data) {
      return res.status(404).json({ error: 'Session not found' });
    }
    return res.json(data);
  } catch (err) {
    console.error('[Session Detail API Error]', err.message);
    return res.status(500).json({ error: 'Failed to load session details' });
  }
});

router.get('/activity', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const events = await getRecentActivity(req.query);
    return res.json({ events });
  } catch (err) {
    console.error('[Recent Activity API Error]', err.message);
    return res.status(500).json({ error: 'Failed to load recent activity' });
  }
});

router.get('/export', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const csv = await exportVisitorsCsv(req.query);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="projectpulse-visitors-${stamp}.csv"`
    );
    return res.send(csv);
  } catch (err) {
    console.error('[Export CSV Error]', err.message);
    return res.status(500).json({ error: 'Failed to export CSV' });
  }
});

router.delete('/sessions/:id', requireAdminAuth, apiLimiter, ensureDatabase, async (req, res) => {
  try {
    const result = await deleteSingleSession(req.params.id);
    if (!result) {
      return res.status(404).json({ error: 'Session not found' });
    }
    return res.json(result);
  } catch (err) {
    console.error('[Delete Session API Error]', err.message);
    return res.status(500).json({ error: 'Failed to delete session' });
  }
});

router.delete(
  '/logs',
  requireAdminAuth,
  apiLimiter,
  (req, _res, next) => {
    if (!req.body || (typeof req.body === 'object' && Object.keys(req.body).length === 0)) {
      req.body = req.query || {};
    }
    return next();
  },
  parseBody(deleteLogsSchema),
  ensureDatabase,
  async (req, res) => {
    try {
      const result = await deleteLogsByDateRange(req.validatedBody);
      return res.json({
        ok: true,
        ...result,
      });
    } catch (err) {
      console.error('[Delete Logs API Error]', err.message);
      return res.status(500).json({ error: 'Failed to delete visitor logs' });
    }
  }
);

module.exports = router;
