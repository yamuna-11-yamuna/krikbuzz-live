import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { getLeaderboardData } from '../services/simulator.js';
import { emitToMatch } from '../services/socketService.js';
import { validatePredictionInput } from '../utils/validators.js';

export async function createPrediction(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const validation = validatePredictionInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.errors[0],
        details: validation.errors,
      });
    }

    const { over, bucket } = validation;

    if (over > match.oversLimit) {
      return res.status(400).json({
        error: `Over ${over} exceeds the match limit of ${match.oversLimit} overs.`,
      });
    }

    // Lock predictions once the over has started
    if (over <= match.startedOver) {
      return res.status(409).json({
        error: `Predictions for over ${over} are locked because over ${over} has already started.`,
        locked: true,
        startedOver: match.startedOver,
      });
    }

    const existing = await Prediction.findOne({
      matchId,
      edition: match.edition,
      inningsNumber: match.inningsNumber,
      over,
      userId: req.user._id,
    });

    if (existing) {
      return res.status(409).json({
        error: `You have already submitted a prediction (${existing.bucket}) for over ${over}. Only one prediction per over is allowed.`,
      });
    }

    const prediction = await Prediction.create({
      matchId,
      edition: match.edition,
      inningsNumber: match.inningsNumber,
      over,
      userId: req.user._id,
      userName: req.user.name,
      bucket,
      locked: false,
      scored: false,
    });

    emitToMatch(matchId, 'prediction:new', {
      matchId,
      over,
      userName: req.user.name,
      bucket,
    });

    return res.status(201).json({
      prediction: {
        id: prediction._id.toString(),
        matchId: prediction.matchId,
        edition: prediction.edition,
        inningsNumber: prediction.inningsNumber,
        over: prediction.over,
        userId: prediction.userId.toString(),
        userName: prediction.userName,
        bucket: prediction.bucket,
        locked: prediction.locked,
        scored: prediction.scored,
        actualRuns: prediction.actualRuns,
        actualBucket: prediction.actualBucket,
        pointsAwarded: prediction.pointsAwarded,
        resultType: prediction.resultType,
        createdAt: prediction.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserPredictions(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const predictions = await Prediction.find({
      matchId,
      userId: req.user._id,
    })
      .sort({ edition: -1, inningsNumber: -1, over: -1 })
      .limit(40);

    return res.status(200).json({
      matchId,
      predictions: predictions.map((p) => ({
        id: p._id.toString(),
        matchId: p.matchId,
        edition: p.edition,
        inningsNumber: p.inningsNumber,
        over: p.over,
        bucket: p.bucket,
        locked: p.locked,
        scored: p.scored,
        actualRuns: p.actualRuns,
        actualBucket: p.actualBucket,
        pointsAwarded: p.pointsAwarded,
        resultType: p.resultType,
        createdAt: p.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getLeaderboard(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const leaderboard = await getLeaderboardData(matchId);
    return res.status(200).json({
      matchId,
      scoringRules: {
        exact: 10,
        adjacent: 3,
        miss: 0,
        buckets: ['0-5', '6-10', '11+'],
      },
      leaderboard,
    });
  } catch (err) {
    return next(err);
  }
}
