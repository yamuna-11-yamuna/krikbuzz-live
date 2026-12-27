import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import {
  buildFallbackCommentary,
  generateAICommentary,
} from './aiService.js';
import {
  buildEventLabel,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  generateDeliveryOutcome,
  scorePredictionBucket,
} from './cricketEngine.js';
import { emitToMatch } from './socketService.js';
import { createInitialInningsStats, ensureDemoMatch } from '../utils/seed.js';

// Per-match sequential queue so deliveries never collide or emit out of order
const matchLocks = new Map();
const simulatorTimers = new Map();

function withMatchLock(matchId, task) {
  const key = String(matchId).toLowerCase();
  const previous = matchLocks.get(key) || Promise.resolve();
  const next = previous.then(task, task);
  matchLocks.set(key, next);
  next.finally(() => {
    if (matchLocks.get(key) === next) {
      matchLocks.delete(key);
    }
  });
  return next;
}

export async function getLeaderboardData(matchId) {
  const normalizedId = String(matchId).toLowerCase();
  const rows = await Prediction.aggregate([
    { $match: { matchId: normalizedId } },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        totalPoints: { $sum: '$pointsAwarded' },
        predictionsCount: { $sum: 1 },
        scoredCount: { $sum: { $cond: ['$scored', 1, 0] } },
        exactHits: { $sum: { $cond: [{ $eq: ['$resultType', 'exact'] }, 1, 0] } },
        adjacentHits: { $sum: { $cond: [{ $eq: ['$resultType', 'adjacent'] }, 1, 0] } },
        misses: { $sum: { $cond: [{ $eq: ['$resultType', 'miss'] }, 1, 0] } },
      },
    },
    { $sort: { totalPoints: -1, exactHits: -1, adjacentHits: -1, userName: 1 } },
    { $limit: 50 },
  ]);

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row._id.toString(),
    name: row.userName,
    totalPoints: row.totalPoints,
    points: row.totalPoints,
    predictionsCount: row.predictionsCount,
    scoredCount: row.scoredCount,
    exactHits: row.exactHits,
    adjacentHits: row.adjacentHits,
    misses: row.misses,
    accuracy:
      row.scoredCount > 0
        ? Math.round(((row.exactHits + row.adjacentHits) / row.scoredCount) * 100)
        : 0,
  }));
}

async function scoreCompletedOverPredictions(match, overNumber) {
  const overBalls = await Ball.find({
    matchId: match.matchId,
    edition: match.edition,
    inningsNumber: match.inningsNumber,
    over: overNumber,
  }).lean();

  const actualRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);

  const pendingPredictions = await Prediction.find({
    matchId: match.matchId,
    edition: match.edition,
    inningsNumber: match.inningsNumber,
    over: overNumber,
    scored: false,
  });

  if (pendingPredictions.length === 0) {
    return { actualRuns, scoredCount: 0 };
  }

  for (const pred of pendingPredictions) {
    const { actualBucket, points, resultType } = scorePredictionBucket(pred.bucket, actualRuns);
    pred.locked = true;
    pred.scored = true;
    pred.actualRuns = actualRuns;
    pred.actualBucket = actualBucket;
    pred.pointsAwarded = points;
    pred.resultType = resultType;
    await pred.save();
  }

  const leaderboard = await getLeaderboardData(match.matchId);
  emitToMatch(match.matchId, 'prediction:scored', {
    matchId: match.matchId,
    edition: match.edition,
    inningsNumber: match.inningsNumber,
    over: overNumber,
    actualRuns,
    scoredCount: pendingPredictions.length,
    leaderboard,
  });
  emitToMatch(match.matchId, 'leaderboard:update', {
    matchId: match.matchId,
    leaderboard,
  });

  return { actualRuns, scoredCount: pendingPredictions.length };
}

function transitionInningsOrReset(match) {
  if (match.inningsNumber === 1) {
    const firstSummary = {
      battingTeam: match.teams[match.battingTeamKey]?.name || 'Team A',
      runs: match.runs,
      wickets: match.wickets,
      overs: formatOvers(match.legalBalls),
      legalBalls: match.legalBalls,
    };

    const nextStats = createInitialInningsStats(match.teams.teamA, match.teams.teamB, 'teamB');
    match.firstInningsSummary = firstSummary;
    match.inningsNumber = 2;
    match.target = match.runs + 1;
    match.status = 'live';
    match.battingTeamKey = nextStats.battingTeamKey;
    match.bowlingTeamKey = nextStats.bowlingTeamKey;
    match.batters = nextStats.batters;
    match.bowlers = nextStats.bowlers;
    match.strikerIndex = nextStats.strikerIndex;
    match.nonStrikerIndex = nextStats.nonStrikerIndex;
    match.nextBatterIndex = nextStats.nextBatterIndex;
    match.currentBowlerIndex = nextStats.currentBowlerIndex;
    match.runs = 0;
    match.wickets = 0;
    match.legalBalls = 0;
    match.extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
    match.fours = 0;
    match.sixes = 0;
    match.startedOver = 0;
    match.completedOver = 0;
    match.runRate = 0;
    match.requiredRunRate = calculateRequiredRunRate(match.target, 0, 0, match.oversLimit);
    match.fallOfWickets = [];
    match.lastResult = `Innings break complete — ${match.teams.teamB.name} need ${match.target} to win.`;
    return 'innings_switch';
  }

  // 2nd innings finished — start a fresh match edition while keeping seq monotonic
  const chasingTeamName = match.teams[match.battingTeamKey]?.name || 'Team B';
  const defendingTeamName = match.teams[match.bowlingTeamKey]?.name || 'Team A';
  let resultText = 'Match tied!';
  if (match.target != null && match.runs >= match.target) {
    resultText = `${chasingTeamName} won by ${10 - match.wickets} wickets!`;
  } else if (match.target != null && match.runs < match.target - 1) {
    resultText = `${defendingTeamName} won by ${match.target - 1 - match.runs} runs!`;
  }

  const freshStats = createInitialInningsStats(match.teams.teamA, match.teams.teamB, 'teamA');
  match.edition += 1;
  match.inningsNumber = 1;
  match.target = null;
  match.firstInningsSummary = { battingTeam: null, runs: 0, wickets: 0, overs: '0.0', legalBalls: 0 };
  match.status = 'live';
  match.battingTeamKey = freshStats.battingTeamKey;
  match.bowlingTeamKey = freshStats.bowlingTeamKey;
  match.batters = freshStats.batters;
  match.bowlers = freshStats.bowlers;
  match.strikerIndex = freshStats.strikerIndex;
  match.nonStrikerIndex = freshStats.nonStrikerIndex;
  match.nextBatterIndex = freshStats.nextBatterIndex;
  match.currentBowlerIndex = freshStats.currentBowlerIndex;
  match.runs = 0;
  match.wickets = 0;
  match.legalBalls = 0;
  match.extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
  match.fours = 0;
  match.sixes = 0;
  match.startedOver = 0;
  match.completedOver = 0;
  match.runRate = 0;
  match.requiredRunRate = null;
  match.fallOfWickets = [];
  match.lastResult = `${resultText} Starting Edition #${match.edition}.`;
  return 'new_edition';
}

export async function resetMatchScoreboard(matchId) {
  return withMatchLock(matchId, async () => {
    const match = await ensureDemoMatch(matchId);
    const freshStats = createInitialInningsStats(match.teams.teamA, match.teams.teamB, 'teamA');

    match.edition += 1;
    match.inningsNumber = 1;
    match.target = null;
    match.firstInningsSummary = { battingTeam: null, runs: 0, wickets: 0, overs: '0.0', legalBalls: 0 };
    match.status = 'live';
    match.battingTeamKey = freshStats.battingTeamKey;
    match.bowlingTeamKey = freshStats.bowlingTeamKey;
    match.batters = freshStats.batters;
    match.bowlers = freshStats.bowlers;
    match.strikerIndex = freshStats.strikerIndex;
    match.nonStrikerIndex = freshStats.nonStrikerIndex;
    match.nextBatterIndex = freshStats.nextBatterIndex;
    match.currentBowlerIndex = freshStats.currentBowlerIndex;
    match.runs = 0;
    match.wickets = 0;
    match.legalBalls = 0;
    match.extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
    match.fours = 0;
    match.sixes = 0;
    match.startedOver = 0;
    match.completedOver = 0;
    match.runRate = 0;
    match.requiredRunRate = null;
    match.fallOfWickets = [];
    match.simulatorPaused = false;
    match.lastResult = `Match reset by admin. Edition #${match.edition} is live.`;
    await match.save();

    const summary = match.toSummaryObject();
    emitToMatch(match.matchId, 'match:update', summary);
    return summary;
  });
}

function generateCommentaryAsync(matchId, seq, ballDTO, matchTitle) {
  // Run asynchronously so ball delivery emission is never blocked by AI API latency
  setImmediate(async () => {
    try {
      const { commentary, source } = await generateAICommentary(ballDTO, { title: matchTitle });
      if (source !== 'fallback' || commentary !== ballDTO.commentary) {
        await Ball.updateOne(
          { matchId, seq },
          { $set: { commentary, commentarySource: source } }
        );
        emitToMatch(matchId, 'ball:commentary', {
          matchId,
          seq,
          commentary,
          commentarySource: source,
        });
      }
    } catch {
      // Fallback commentary is already persisted and emitted
    }
  });
}

/**
 * Generates, persists, scores predictions for, and broadcasts one cricket delivery.
 */
export async function simulateSingleDelivery(matchId = 'demo', override = null) {
  return withMatchLock(matchId, async () => {
    const normalizedId = String(matchId).trim().toLowerCase();
    const match = await ensureDemoMatch(normalizedId);

    if (match.status === 'completed') {
      transitionInningsOrReset(match);
    }

    // If previous innings already ended before this ball, transition cleanly first
    const maxLegalBalls = match.oversLimit * 6;
    if (match.wickets >= 10 || match.legalBalls >= maxLegalBalls) {
      transitionInningsOrReset(match);
    }

    const overBeforeBall = Math.floor(match.legalBalls / 6) + 1; // 1-indexed
    const ballSlotInOver = (match.legalBalls % 6) + 1; // 1..6

    // If this over has NOT started yet, lock predictions for it immediately
    const newlyLockedOver = overBeforeBall > match.startedOver ? overBeforeBall : null;
    if (newlyLockedOver !== null) {
      match.startedOver = overBeforeBall;
      await Prediction.updateMany(
        {
          matchId: normalizedId,
          edition: match.edition,
          inningsNumber: match.inningsNumber,
          over: overBeforeBall,
          locked: false,
        },
        { $set: { locked: true } }
      );
      emitToMatch(normalizedId, 'over:locked', {
        matchId: normalizedId,
        edition: match.edition,
        inningsNumber: match.inningsNumber,
        over: overBeforeBall,
      });
    }

    const outcome = generateDeliveryOutcome(override);
    const striker = match.batters[match.strikerIndex];
    const bowler = match.bowlers[match.currentBowlerIndex];

    const batterName = striker?.name || 'Batter';
    const bowlerName = bowler?.name || 'Bowler';

    // Update totals
    match.runs += outcome.totalRuns;
    if (outcome.runsOffBat === 4) match.fours += 1;
    if (outcome.runsOffBat === 6) match.sixes += 1;

    if (outcome.extraType === 'wide') {
      match.extras.total += outcome.extras;
      match.extras.wides += outcome.extras;
      if (bowler) bowler.wides += 1;
    } else if (outcome.extraType === 'no-ball') {
      match.extras.total += outcome.extras;
      match.extras.noBalls += outcome.extras;
      if (bowler) bowler.noBalls += 1;
    } else if (outcome.extraType === 'bye') {
      match.extras.total += outcome.extras;
      match.extras.byes += outcome.extras;
    } else if (outcome.extraType === 'leg-bye') {
      match.extras.total += outcome.extras;
      match.extras.legByes += outcome.extras;
    }

    if (striker) {
      striker.runs += outcome.runsOffBat;
      if (outcome.legalBall || outcome.extraType === 'no-ball') {
        striker.balls += 1;
      }
      if (outcome.runsOffBat === 4) striker.fours += 1;
      if (outcome.runsOffBat === 6) striker.sixes += 1;
    }

    if (bowler) {
      // Byes and leg-byes don't count against bowler runs conceded
      if (outcome.extraType !== 'bye' && outcome.extraType !== 'leg-bye') {
        bowler.runsConceded += outcome.totalRuns;
      }
      if (outcome.legalBall) {
        bowler.legalBalls += 1;
      }
    }

    if (outcome.legalBall) {
      match.legalBalls += 1;
    }

    const overDisplay = outcome.legalBall
      ? `${overBeforeBall - 1}.${ballSlotInOver}`
      : `${overBeforeBall - 1}.${(match.legalBalls % 6)}*`;

    if (outcome.isWicket) {
      match.wickets += 1;
      if (striker) striker.isOut = true;
      if (bowler && outcome.wicketType !== 'run out') {
        bowler.wickets += 1;
      }
      match.fallOfWickets.push({
        wicketNumber: match.wickets,
        score: `${match.runs}/${match.wickets}`,
        overs: formatOvers(match.legalBalls),
        batter: batterName,
        dismissal: outcome.wicketType || 'caught',
      });
      if (match.nextBatterIndex < match.batters.length) {
        match.strikerIndex = match.nextBatterIndex;
        match.nextBatterIndex += 1;
      }
    }

    // Rotate strike on odd runs off bat (or odd bye/leg-bye)
    const runsForStrikeRotation =
      outcome.extraType === 'none' || outcome.extraType === 'no-ball'
        ? outcome.runsOffBat
        : outcome.extraType === 'bye' || outcome.extraType === 'leg-bye'
          ? outcome.extras
          : 0;
    if (runsForStrikeRotation % 2 === 1 && !outcome.isWicket) {
      const tmp = match.strikerIndex;
      match.strikerIndex = match.nonStrikerIndex;
      match.nonStrikerIndex = tmp;
    }

    match.runRate = calculateRunRate(match.runs, match.legalBalls);
    match.requiredRunRate =
      match.inningsNumber === 2
        ? calculateRequiredRunRate(match.target, match.runs, match.legalBalls, match.oversLimit)
        : null;

    const overCompleted = outcome.legalBall && match.legalBalls > 0 && match.legalBalls % 6 === 0;
    if (overCompleted) {
      match.completedOver = overBeforeBall;
      // Rotate strike at end of over
      const tmp = match.strikerIndex;
      match.strikerIndex = match.nonStrikerIndex;
      match.nonStrikerIndex = tmp;
      // Rotate bowler for next over
      match.currentBowlerIndex = (match.currentBowlerIndex + 1) % match.bowlers.length;
    }

    const nextSeq = match.currentSeq + 1;
    match.currentSeq = nextSeq;

    const eventLabel = buildEventLabel(outcome);
    const scoreSnapshot = {
      runs: match.runs,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      overs: formatOvers(match.legalBalls),
      runRate: match.runRate,
    };

    const tempBallObj = {
      batter: batterName,
      bowler: bowlerName,
      overDisplay,
      runsOffBat: outcome.runsOffBat,
      extraType: outcome.extraType,
      extras: outcome.extras,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      scoreSnapshot,
    };

    const initialCommentary = buildFallbackCommentary(tempBallObj);

    const ballDoc = await Ball.create({
      matchId: normalizedId,
      seq: nextSeq,
      edition: match.edition,
      inningsNumber: match.inningsNumber,
      over: overBeforeBall,
      ballInOver: ballSlotInOver,
      overDisplay,
      legalBall: outcome.legalBall,
      runsOffBat: outcome.runsOffBat,
      extras: outcome.extras,
      extraType: outcome.extraType,
      totalRuns: outcome.totalRuns,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      batter: batterName,
      bowler: bowlerName,
      eventLabel,
      scoreSnapshot,
      overCompleted,
      commentary: initialCommentary,
      commentarySource: 'fallback',
      timestamp: new Date(),
    });

    await match.save();

    const ballDTO = ballDoc.toDTO();

    // Immediately broadcast delivery in strict sequence order
    emitToMatch(normalizedId, 'ball', ballDTO);

    // Score predictions when an over completes
    let predictionScoring = null;
    if (overCompleted) {
      predictionScoring = await scoreCompletedOverPredictions(match, overBeforeBall);
    }

    // Check innings / match completion AFTER persisting this delivery & scoring its over
    let transition = null;
    const targetReached = match.inningsNumber === 2 && match.target != null && match.runs >= match.target;
    const inningsEnded = match.wickets >= 10 || match.legalBalls >= maxLegalBalls || targetReached;

    if (inningsEnded) {
      transition = transitionInningsOrReset(match);
      await match.save();
    }

    const matchSummary = match.toSummaryObject();
    emitToMatch(normalizedId, 'match:update', matchSummary);

    // Trigger asynchronous AI commentary enrichment (Gemini/Groq if configured)
    generateCommentaryAsync(normalizedId, nextSeq, ballDTO, match.title);

    return {
      ball: ballDTO,
      match: matchSummary,
      newlyLockedOver,
      overCompleted,
      predictionScoring,
      transition,
    };
  });
}

export async function setSimulatorPaused(matchId, paused) {
  const match = await ensureDemoMatch(matchId);
  match.simulatorPaused = Boolean(paused);
  await match.save();
  const summary = match.toSummaryObject();
  emitToMatch(match.matchId, 'match:update', summary);
  return summary;
}

export function startAutoSimulator(matchId = env.defaultMatchId || 'demo', intervalMs = env.simulatorIntervalMs) {
  const normalizedId = String(matchId).trim().toLowerCase();
  if (simulatorTimers.has(normalizedId)) {
    return;
  }

  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const match = await Match.findOne({ matchId: normalizedId }).select('simulatorPaused').lean();
      if (match?.simulatorPaused) return;
      await simulateSingleDelivery(normalizedId);
    } catch (err) {
      console.error(`[SIMULATOR] Tick error for "${normalizedId}":`, err.message);
    } finally {
      running = false;
    }
  }, intervalMs);

  // Do not hold process open during graceful shutdown/tests if unref'd
  if (typeof timer.unref === 'function') timer.unref();
  simulatorTimers.set(normalizedId, timer);
  console.log(`[SIMULATOR] Auto-simulator started for "${normalizedId}" every ${intervalMs}ms`);
}

export function stopAutoSimulator(matchId = null) {
  if (matchId) {
    const key = String(matchId).toLowerCase();
    const timer = simulatorTimers.get(key);
    if (timer) {
      clearInterval(timer);
      simulatorTimers.delete(key);
    }
    return;
  }
  for (const timer of simulatorTimers.values()) {
    clearInterval(timer);
  }
  simulatorTimers.clear();
}

export function isSimulatorRunning(matchId = 'demo') {
  return simulatorTimers.has(String(matchId).toLowerCase());
}
