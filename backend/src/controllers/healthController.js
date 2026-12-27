import { getDBStatus } from '../config/db.js';
import { env } from '../config/env.js';
import { isSimulatorRunning } from '../services/simulator.js';

export function getHealth(_req, res) {
  const db = getDBStatus();
  const aiConfigured = Boolean(env.geminiApiKey || env.groqApiKey);

  return res.status(db.ready ? 200 : 503).json({
    status: db.ready ? 'ok' : 'degraded',
    service: 'krikbuzz-live-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database: db,
    simulator: {
      defaultMatchId: env.defaultMatchId,
      running: isSimulatorRunning(env.defaultMatchId),
      intervalMs: env.simulatorIntervalMs,
    },
    ai: {
      provider: env.aiProvider,
      configured: aiConfigured,
      fallbackReady: true,
    },
  });
}
