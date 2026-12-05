const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const env = require('./config/env');
const { connectDB } = require('./config/db');
const { PROJECT_ORIGINS } = require('./config/projects');
const authRoutes = require('./routes/authRoutes');
const trackRoutes = require('./routes/trackRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

function createApp() {
  const app = express();

  // Trust proxy (e.g. Render, Cloudflare, Vercel edge) for real client IP extraction
  const trustProxyVal = /^\d+$/.test(String(env.trustProxy))
    ? Number(env.trustProxy)
    : env.trustProxy;
  app.set('trust proxy', trustProxyVal);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '64kb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  const dashboardCors = cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (env.dashboardOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by dashboard CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const trackerCors = cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (env.trackerOrigins.length === 0 || env.trackerOrigins.includes('*')) {
        return callback(null, true);
      }
      if (
        env.trackerOrigins.includes(normalized) ||
        env.dashboardOrigins.includes(normalized) ||
        PROJECT_ORIGINS.includes(normalized)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by tracker CORS policy'));
    },
    credentials: false,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });

  const buildHealthPayload = async () => {
    let dbError = null;
    if (env.mongodbUri && mongoose.connection.readyState !== 1) {
      try {
        await connectDB();
      } catch (err) {
        dbError = err?.message || 'Database connection failed';
      }
    } else if (!env.mongodbUri) {
      dbError = 'MONGODB_URI is not configured';
    }

    const dbConnected = mongoose.connection.readyState === 1;
    return {
      status: 'ok',
      service: 'ProjectPulse Backend',
      mode: env.isServerless ? 'serverless' : 'server',
      realtime: env.isServerless ? 'polling' : 'websocket',
      dbConnected,
      ...(dbError && !dbConnected ? { dbError } : {}),
      timestamp: new Date().toISOString(),
    };
  };

  app.get('/', async (_req, res) => {
    res.json(await buildHealthPayload());
  });

  app.get('/api/health', dashboardCors, async (_req, res) => {
    res.json(await buildHealthPayload());
  });

  // Common lightweight tracking script
  app.get('/tracker.js', trackerCors, (_req, res) => {
    const candidatePaths = [
      path.join(__dirname, 'public', 'tracker.js'),
      path.join(process.cwd(), 'src', 'public', 'tracker.js'),
    ];
    const trackerFilePath = candidatePaths.find((p) => fs.existsSync(p)) || candidatePaths[0];
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.sendFile(trackerFilePath);
  });

  // Protected admin authentication & analytics APIs
  app.use('/api/auth', dashboardCors, authRoutes);
  app.use(
    ['/api/visitors', '/api/stats', '/api/sessions', '/api/logs', '/api/export', '/api/activity'],
    dashboardCors
  );
  app.use('/api', analyticsRoutes);

  // Public ingestion endpoints (for tracked projects)
  app.use(['/api/track', '/api/heartbeat', '/api/events', '/api/collect'], trackerCors);
  app.use('/api', trackRoutes);

  // CORS / general error handler
  app.use((err, _req, res, _next) => {
    if (err && err.message && err.message.includes('CORS')) {
      return res.status(403).json({ error: err.message });
    }
    console.error('[Express Error]', err?.message || err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const defaultApp = createApp();
defaultApp.createApp = createApp;

module.exports = defaultApp;
