import http from 'http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { startAutoSimulator, stopAutoSimulator } from './services/simulator.js';
import { initSocketServer } from './services/socketService.js';
import { ensureDefaultUsers, ensureDemoMatch } from './utils/seed.js';

async function bootstrap() {
  try {
    await connectDB();
    await ensureDemoMatch(env.defaultMatchId);
    await ensureDefaultUsers();

    const app = createApp();
    const server = http.createServer(app);

    initSocketServer(server);

    server.listen(env.port, () => {
      console.log(`[SERVER] Krikbuzz Live backend listening on http://localhost:${env.port}`);
      console.log(`[SERVER] Health check: http://localhost:${env.port}/api/health`);
      console.log(`[SERVER] Socket.IO path: ws://localhost:${env.port}/ws`);

      if (env.simulatorEnabled) {
        startAutoSimulator(env.defaultMatchId, env.simulatorIntervalMs);
      }
    });

    const shutdown = async (signal) => {
      console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);
      stopAutoSimulator();
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 5000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[BOOTSTRAP FAILED]', err.message);
    process.exit(1);
  }
}

bootstrap();
