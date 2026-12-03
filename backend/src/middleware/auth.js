const jwt = require('jsonwebtoken');
const cookie = require('cookie');
const env = require('../config/env');

function signAdminToken() {
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be configured (at least 16 characters)');
  }
  return jwt.sign(
    {
      role: 'admin',
      sub: 'primary_admin',
    },
    env.jwtSecret,
    { expiresIn: '24h' }
  );
}

function verifyAdminToken(token) {
  if (!token || !env.jwtSecret) return null;
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (decoded?.sub !== 'primary_admin' || decoded?.role !== 'admin') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
  };
}

function requireAdminAuth(req, res, next) {
  const token = req.cookies?.[env.cookieName];
  const decoded = verifyAdminToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.admin = decoded;
  return next();
}

function socketAuthMiddleware(socket, next) {
  try {
    const rawCookie = socket.handshake.headers?.cookie || '';
    const parsedCookies = cookie.parse(rawCookie);
    const token = parsedCookies[env.cookieName];
    const decoded = verifyAdminToken(token);
    if (!decoded) {
      return next(new Error('Unauthorized'));
    }
    socket.data.admin = decoded;
    return next();
  } catch {
    return next(new Error('Unauthorized'));
  }
}

module.exports = {
  signAdminToken,
  verifyAdminToken,
  getCookieOptions,
  requireAdminAuth,
  socketAuthMiddleware,
};
