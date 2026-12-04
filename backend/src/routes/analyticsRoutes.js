const express = require('express');
const { ensureDatabase } = require('../config/db');
const { requireAdminAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimit');
const { isValidProjectSlug } = require('../config/projects');
const {
  getVisitorsList,
  getDashboardStats,
  getSessionDetail,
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

module.exports = router;
