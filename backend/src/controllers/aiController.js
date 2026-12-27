import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { askMatchAssistant } from '../services/aiService.js';
import { formatOvers } from '../services/cricketEngine.js';
import { validateAskInput } from '../utils/validators.js';

export async function askTheMatch(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const validation = validateAskInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const recentBalls = await Ball.find({
      matchId,
      edition: match.edition,
      inningsNumber: match.inningsNumber,
    })
      .sort({ seq: -1 })
      .limit(12)
      .lean();

    let lastCompletedOver = null;
    if (match.completedOver > 0) {
      const overBalls = await Ball.find({
        matchId,
        edition: match.edition,
        inningsNumber: match.inningsNumber,
        over: match.completedOver,
      })
        .sort({ seq: 1 })
        .lean();

      lastCompletedOver = {
        over: match.completedOver,
        runs: overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0),
        wickets: overBalls.filter((b) => b.isWicket).length,
        balls: overBalls.map((b) => b.eventLabel),
      };
    }

    const battingTeam = match.teams[match.battingTeamKey]?.name || 'Batting Team';
    const bowlingTeam = match.teams[match.bowlingTeamKey]?.name || 'Bowling Team';

    const facts = {
      matchId: match.matchId,
      title: match.title,
      venue: match.venue,
      status: match.status,
      edition: match.edition,
      inningsNumber: match.inningsNumber,
      oversLimit: match.oversLimit,
      battingTeam,
      bowlingTeam,
      target: match.target,
      runs: match.runs,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      overs: formatOvers(match.legalBalls),
      runRate: match.runRate,
      requiredRunRate: match.requiredRunRate,
      fours: match.fours,
      sixes: match.sixes,
      extras: match.extras,
      firstInningsSummary: match.firstInningsSummary,
      striker: match.batters[match.strikerIndex] || null,
      nonStriker: match.batters[match.nonStrikerIndex] || null,
      currentBowler: match.bowlers[match.currentBowlerIndex]
        ? {
            ...match.bowlers[match.currentBowlerIndex].toObject(),
            overs: formatOvers(match.bowlers[match.currentBowlerIndex].legalBalls),
          }
        : null,
      batters: match.batters
        .filter((b) => b.balls > 0 || b.runs > 0 || b.isOut)
        .map((b) => ({
          name: b.name,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          isOut: b.isOut,
        })),
      bowlers: match.bowlers
        .filter((b) => b.legalBalls > 0 || b.runsConceded > 0 || b.wickets > 0)
        .map((b) => ({
          name: b.name,
          overs: formatOvers(b.legalBalls),
          runsConceded: b.runsConceded,
          wickets: b.wickets,
          wides: b.wides,
          noBalls: b.noBalls,
        })),
      fallOfWickets: match.fallOfWickets,
      lastCompletedOver,
      recentBalls: recentBalls.slice(0, 6).map((b) => ({
        seq: b.seq,
        overDisplay: b.overDisplay,
        batter: b.batter,
        bowler: b.bowler,
        eventLabel: b.eventLabel,
        totalRuns: b.totalRuns,
        isWicket: b.isWicket,
        commentary: b.commentary,
      })),
    };

    const result = await askMatchAssistant(validation.question, facts);

    return res.status(200).json({
      matchId,
      question: validation.question,
      answer: result.answer,
      source: result.source,
      grounded: result.grounded,
      statsSnapshot: {
        score: `${facts.runs}/${facts.wickets}`,
        overs: facts.overs,
        runRate: facts.runRate,
        fours: facts.fours,
        sixes: facts.sixes,
        extras: facts.extras.total,
        currentSeq: match.currentSeq,
      },
    });
  } catch (err) {
    return next(err);
  }
}
