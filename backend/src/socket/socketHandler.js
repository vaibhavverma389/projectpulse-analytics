const { sweepInactiveSessions } = require('../services/sessionService');
const { isValidProjectSlug } = require('../config/projects');

let ioInstance = null;
let sweepInterval = null;

function initSocket(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    socket.join('admins');

    socket.on('subscribe:project', (projectSlug) => {
      if (projectSlug === 'all' || isValidProjectSlug(projectSlug)) {
        socket.join(`project:${projectSlug}`);
      }
    });
  });

  if (!sweepInterval) {
    sweepInterval = setInterval(async () => {
      try {
        const deactivated = await sweepInactiveSessions();
        if (deactivated.length > 0 && ioInstance) {
          ioInstance.to('admins').emit('sessions:inactive', {
            sessionIds: deactivated.map((s) => s.sessionId),
            projects: [...new Set(deactivated.map((s) => s.projectSlug))],
            timestamp: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('[Socket Sweeper] Error:', err.message);
      }
    }, 15000);
  }
}

function emitVisitorUpdate(eventName, payload) {
  if (!ioInstance) return;
  ioInstance.to('admins').emit(eventName, payload);
}

function stopSocketSweeper() {
  if (sweepInterval) {
    clearInterval(sweepInterval);
    sweepInterval = null;
  }
}

module.exports = {
  initSocket,
  emitVisitorUpdate,
  stopSocketSweeper,
};
