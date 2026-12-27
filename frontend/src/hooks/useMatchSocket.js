import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getWsBaseUrl } from '../api/client';

/**
 * Connects to Socket.IO at the required /ws path with ?matchId=<id>&since=<seq>.
 * Handles strict ordering, deduplication by seq, and replay on reconnection.
 */
export function useMatchSocket(matchId = 'demo') {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [messages, setMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [lastSeq, setLastSeq] = useState(0);
  const [replayCount, setReplayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scoreEvent, setScoreEvent] = useState(null);

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const socketRef = useRef(null);

  const mergeBalls = useCallback((incomingList = []) => {
    if (!incomingList.length) return;
    let maxSeq = lastSeqRef.current;
    for (const b of incomingList) {
      if (b && typeof b.seq === 'number') {
        seenSeqsRef.current.add(b.seq);
        if (b.seq > maxSeq) {
          maxSeq = b.seq;
        }
      }
    }
    if (maxSeq > lastSeqRef.current) {
      lastSeqRef.current = maxSeq;
      setLastSeq(maxSeq);
    }

    setBalls((prev) => {
      const map = new Map();
      for (const b of prev) map.set(b.seq, b);
      for (const b of incomingList) {
        if (b && typeof b.seq === 'number') {
          map.set(b.seq, b);
        }
      }
      const sorted = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
      // Keep last 120 balls in memory for crisp UI performance
      return sorted.length > 120 ? sorted.slice(-120) : sorted;
    });
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}/leaderboard`);
      setLeaderboard(res.data?.leaderboard || []);
    } catch {
      // Ignore transient leaderboard fetch failure
    }
  }, [matchId]);

  useEffect(() => {
    let active = true;
    seenSeqsRef.current = new Set();
    lastSeqRef.current = 0;

    async function loadInitialState() {
      setLoading(true);
      setError('');
      try {
        const [matchRes, ballsRes, chatRes, lbRes] = await Promise.all([
          api.get(`/matches/${matchId}`),
          api.get(`/matches/${matchId}/balls?since=0&limit=100`),
          api.get(`/matches/${matchId}/chat?limit=60`),
          api.get(`/matches/${matchId}/leaderboard`),
        ]);

        if (!active) return;
        setMatch(matchRes.data.match);
        const initialBalls = ballsRes.data?.balls || [];
        mergeBalls(initialBalls);
        const latest = Math.max(
          matchRes.data?.match?.currentSeq || 0,
          ballsRes.data?.latestSeq || 0,
          lastSeqRef.current
        );
        lastSeqRef.current = latest;
        setLastSeq(latest);
        setMessages(chatRes.data?.messages || []);
        setLeaderboard(lbRes.data?.leaderboard || []);
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.error || 'Unable to connect to Krikbuzz Live server.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialState();

    const wsBase = getWsBaseUrl();
    const socket = io(wsBase, {
      path: '/ws',
      query: {
        matchId,
        since: String(lastSeqRef.current),
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (!active) return;
      setConnected(true);
      setReconnecting(false);
      // Update handshake query for future automatic reconnects & request any missed deliveries
      socket.io.opts.query = { matchId, since: String(lastSeqRef.current) };
      if (lastSeqRef.current > 0) {
        socket.emit('sync:request', { matchId, since: lastSeqRef.current });
      }
    });

    socket.on('disconnect', () => {
      if (!active) return;
      setConnected(false);
    });

    const handleReconnectAttempt = () => {
      if (!active) return;
      setReconnecting(true);
      socket.io.opts.query = { matchId, since: String(lastSeqRef.current) };
    };
    socket.io.on('reconnect_attempt', handleReconnectAttempt);

    socket.on('sync', (payload) => {
      if (!active) return;
      if (payload?.match) {
        setMatch(payload.match);
      }
    });

    socket.on('replay', (payload) => {
      if (!active) return;
      if (Array.isArray(payload?.balls) && payload.balls.length > 0) {
        const unseenCount = payload.balls.filter((b) => !seenSeqsRef.current.has(b.seq)).length;
        if (unseenCount > 0) {
          setReplayCount((c) => c + unseenCount);
        }
        mergeBalls(payload.balls);
      }
    });

    socket.on('ball', (ball) => {
      if (!active || !ball) return;
      mergeBalls([ball]);
      if (socket.io?.opts) {
        socket.io.opts.query = { matchId, since: String(lastSeqRef.current) };
      }
    });

    socket.on('ball:commentary', ({ seq, commentary, commentarySource }) => {
      if (!active) return;
      setBalls((prev) =>
        prev.map((b) =>
          b.seq === seq ? { ...b, commentary, commentarySource } : b
        )
      );
    });

    socket.on('match:update', (updatedMatch) => {
      if (!active || !updatedMatch) return;
      setMatch(updatedMatch);
    });

    socket.on('chat:message', (msg) => {
      if (!active || !msg) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        const next = [...prev, msg];
        return next.length > 100 ? next.slice(-100) : next;
      });
    });

    socket.on('leaderboard:update', (payload) => {
      if (!active) return;
      if (Array.isArray(payload?.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    });

    socket.on('prediction:scored', (payload) => {
      if (!active) return;
      setScoreEvent({ ...payload, receivedAt: Date.now() });
      if (Array.isArray(payload?.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    });

    return () => {
      active = false;
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [matchId, mergeBalls]);

  const forceResync = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('sync:request', { matchId, since: lastSeqRef.current });
    }
  }, [matchId]);

  return {
    match,
    balls,
    messages,
    leaderboard,
    connected,
    reconnecting,
    lastSeq,
    replayCount,
    loading,
    error,
    scoreEvent,
    refreshLeaderboard,
    forceResync,
    setMessages,
    setMatch,
  };
}
