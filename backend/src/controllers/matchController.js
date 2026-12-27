import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import {
  resetMatchScoreboard,
  setSimulatorPaused,
  simulateSingleDelivery,
} from '../services/simulator.js';
import { ensureDemoMatch } from '../utils/seed.js';

export async function listMatches(_req, res, next) {
  try {
    // Always ensure the mandatory demo match exists
    await ensureDemoMatch('demo');
    const matches = await Match.find().sort({ updatedAt: -1 });
    return res.status(200).json({
      matches: matches.map((m) => m.toSummaryObject()),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchById(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }
    return res.status(200).json({
      match: match.toSummaryObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchBalls(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const sinceRaw = req.query.since;
    const since = sinceRaw !== undefined && sinceRaw !== '' ? Number(sinceRaw) : 0;
    if (Number.isNaN(since) || since < 0) {
      return res.status(400).json({ error: 'Query parameter "since" must be a non-negative number.' });
    }

    const limitRaw = req.query.limit;
    const limit = limitRaw ? Math.min(500, Math.max(1, Number(limitRaw) || 200)) : 200;

    const query = {
      matchId,
      seq: { $gt: since },
    };

    const balls = await Ball.find(query).sort({ seq: 1 }).limit(limit);
    const dtoList = balls.map((b) => b.toDTO());

    return res.status(200).json({
      matchId,
      since,
      latestSeq: match.currentSeq,
      count: dtoList.length,
      balls: dtoList,
    });
  } catch (err) {
    return next(err);
  }
}

export async function simulateMatch(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const action = typeof req.body?.action === 'string' ? req.body.action.toLowerCase() : 'step';

    if (action === 'pause') {
      const match = await setSimulatorPaused(matchId, true);
      return res.status(200).json({ action: 'pause', match });
    }

    if (action === 'resume' || action === 'start') {
      const match = await setSimulatorPaused(matchId, false);
      return res.status(200).json({ action: 'resume', match });
    }

    if (action === 'reset') {
      const match = await resetMatchScoreboard(matchId);
      return res.status(200).json({ action: 'reset', match });
    }

    const hasOverride =
      req.body &&
      (req.body.runs !== undefined ||
        req.body.runsOffBat !== undefined ||
        req.body.isWicket !== undefined ||
        req.body.extraType !== undefined);

    const override = hasOverride
      ? {
          runs: req.body.runs ?? req.body.runsOffBat,
          isWicket: req.body.isWicket,
          extraType: req.body.extraType,
          wicketType: req.body.wicketType,
        }
      : null;

    const result = await simulateSingleDelivery(matchId, override);
    return res.status(201).json({
      action: 'step',
      ball: result.ball,
      match: result.match,
      newlyLockedOver: result.newlyLockedOver,
      overCompleted: result.overCompleted,
      predictionScoring: result.predictionScoring,
      transition: result.transition,
    });
  } catch (err) {
    return next(err);
  }
}
