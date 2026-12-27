import { Server } from 'socket.io';
import { getAllowedOrigins } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';

let ioInstance = null;

export function getRoomName(matchId) {
  return `match:${String(matchId || 'demo').toLowerCase()}`;
}

export function initSocketServer(httpServer) {
  const allowedOrigins = getAllowedOrigins();

  ioInstance = new Server(httpServer, {
    path: '/ws',
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        // Allow localhost dev ports seamlessly
        if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.on('connection', async (socket) => {
    const rawMatchId = socket.handshake.query?.matchId || socket.handshake.auth?.matchId || 'demo';
    const matchId = String(rawMatchId).trim().toLowerCase() || 'demo';
    const rawSince = socket.handshake.query?.since ?? socket.handshake.auth?.since;
    const hasSince = rawSince !== undefined && rawSince !== null && rawSince !== '';
    const since = hasSince ? Math.max(0, Number(rawSince) || 0) : null;

    const room = getRoomName(matchId);
    socket.join(room);

    try {
      const match = await Match.findOne({ matchId });
      const latestSeq = match ? match.currentSeq : 0;

      // Always send initial match sync metadata
      socket.emit('sync', {
        matchId,
        latestSeq,
        since,
        match: match ? match.toSummaryObject() : null,
      });

      // Replay missed deliveries in strict ascending sequence order when ?since= is provided
      if (since !== null) {
        const missedBalls = await Ball.find({
          matchId,
          seq: { $gt: since },
        })
          .sort({ seq: 1 })
          .lean();

        const replayPayload = missedBalls.map((b) => ({
          id: b._id.toString(),
          matchId: b.matchId,
          seq: b.seq,
          edition: b.edition,
          inningsNumber: b.inningsNumber,
          over: b.over,
          ballInOver: b.ballInOver,
          overDisplay: b.overDisplay,
          legalBall: b.legalBall,
          runs: b.totalRuns,
          runsOffBat: b.runsOffBat,
          extras: b.extras,
          extraType: b.extraType,
          totalRuns: b.totalRuns,
          isWicket: b.isWicket,
          wicketType: b.wicketType,
          batter: b.batter,
          bowler: b.bowler,
          eventLabel: b.eventLabel,
          scoreSnapshot: b.scoreSnapshot,
          overCompleted: b.overCompleted,
          commentary: b.commentary,
          commentarySource: b.commentarySource,
          timestamp: b.timestamp,
          replayed: true,
        }));

        socket.emit('replay', {
          matchId,
          since,
          count: replayPayload.length,
          latestSeq,
          balls: replayPayload,
        });

        for (const ball of replayPayload) {
          socket.emit('ball', ball);
        }
      }
    } catch (err) {
      console.error('[SOCKET] Replay error:', err.message);
      socket.emit('sync:error', { error: 'Failed to sync missed deliveries.' });
    }

    // Allow client to request explicit replay on demand after brief network stall
    socket.on('sync:request', async ({ matchId: reqMatchId, since: reqSince } = {}) => {
      const targetMatch = String(reqMatchId || matchId).trim().toLowerCase();
      const targetSince = Math.max(0, Number(reqSince) || 0);
      try {
        const balls = await Ball.find({ matchId: targetMatch, seq: { $gt: targetSince } })
          .sort({ seq: 1 });
        const dtoList = balls.map((b) => ({ ...b.toDTO(), replayed: true }));
        socket.emit('replay', {
          matchId: targetMatch,
          since: targetSince,
          count: dtoList.length,
          balls: dtoList,
        });
      } catch (err) {
        socket.emit('sync:error', { error: err.message });
      }
    });

    socket.on('disconnect', () => {
      // Room cleanup handled automatically by Socket.IO
    });
  });

  console.log('[SOCKET] Socket.IO initialized on path /ws');
  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToMatch(matchId, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(getRoomName(matchId)).emit(event, payload);
}
