import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerMatchQuestionFromFacts,
  buildFallbackCommentary,
  moderateChatMessage,
} from '../../src/services/aiService.js';

describe('aiService fallback unit tests', () => {
  it('blocks abusive and spam messages via local moderation', async () => {
    const abusive = await moderateChatMessage('you are an idiot and a fucking loser');
    assert.equal(abusive.allowed, false);
    assert.ok(abusive.reason.length > 0);

    const spam = await moderateChatMessage('aaaaaaaaaaaaa');
    assert.equal(spam.allowed, false);

    const clean = await moderateChatMessage('What a cracking cover drive! Go Mumbai!');
    assert.equal(clean.allowed, true);
  });

  it('builds grounded fallback commentary without hallucinations', () => {
    const text = buildFallbackCommentary({
      batter: 'Aarav Sharma',
      bowler: 'Zaid Khan',
      overDisplay: '1.2',
      runsOffBat: 6,
      extraType: 'none',
      extras: 0,
      isWicket: false,
      scoreSnapshot: { runs: 18, wickets: 0 },
    });

    assert.match(text, /SIX/);
    assert.match(text, /Aarav Sharma/);
    assert.match(text, /Zaid Khan/);
    assert.match(text, /18\/0/);
  });

  it('answers Ask the Match strictly from provided facts', () => {
    const facts = {
      title: 'Mumbai Mavericks vs Bengaluru Titans',
      venue: 'Chinnaswamy',
      status: 'live',
      inningsNumber: 1,
      oversLimit: 20,
      battingTeam: 'Mumbai Mavericks',
      bowlingTeam: 'Bengaluru Titans',
      target: null,
      runs: 54,
      wickets: 2,
      legalBalls: 36,
      overs: '6.0',
      runRate: 9,
      requiredRunRate: null,
      fours: 6,
      sixes: 2,
      extras: { total: 4, wides: 3, noBalls: 1, byes: 0, legByes: 0 },
      batters: [{ name: 'Aarav Sharma', runs: 31, balls: 18, fours: 4, sixes: 1 }],
      bowlers: [{ name: 'Zaid Khan', overs: '2.0', runsConceded: 16, wickets: 2 }],
      striker: { name: 'Aarav Sharma', runs: 31, balls: 18 },
      nonStriker: { name: 'Vikram Iyer', runs: 12, balls: 10 },
      currentBowler: { name: 'Zaid Khan', overs: '2.0', runsConceded: 16, wickets: 2 },
      fallOfWickets: [],
      recentBalls: [],
      lastCompletedOver: { over: 6, runs: 11, wickets: 0, balls: ['1', '4', '0', '6', '0', '0'] },
    };

    const scoreAns = answerMatchQuestionFromFacts('What is the current score?', facts);
    assert.match(scoreAns, /54\/2/);
    assert.match(scoreAns, /6\.0/);

    const boundaryAns = answerMatchQuestionFromFacts('How many fours and sixes?', facts);
    assert.match(boundaryAns, /6 fours/);
    assert.match(boundaryAns, /2 sixes/);

    const extrasAns = answerMatchQuestionFromFacts('How many wides and extras?', facts);
    assert.match(extrasAns, /4/);
    assert.match(extrasAns, /wides: 3/);
  });
});
