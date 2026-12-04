const http = require('http');
const { Server } = require('socket.io');

const env = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { socketAuthMiddleware } = require('./middleware/auth');
const { initSocket, stopSocketSweeper } = require('./socket/socketHandler');

async function startServer() {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.dashboardOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use(socketAuthMiddleware);
  initSocket(io);

  server.listen(env.port, () => {
    console.log(`ProjectPulse backend running on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = () => {
    stopSocketSweeper();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module && !env.isServerless) {
  startServer().catch((err) => {
    console.error('Failed to start ProjectPulse backend:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
