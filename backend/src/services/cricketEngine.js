/**
 * Pure cricket rules & prediction scoring helpers.
 * Keeping these deterministic and side-effect free makes unit testing and
 * walkthrough explanations straightforward.
 */

export const BUCKETS = ['0-5', '6-10', '11+'];

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out', 'stumped'];

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls || 0));
  return `${Math.floor(safeBalls / 6)}.${safeBalls % 6}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function calculateRequiredRunRate(target, currentRuns, legalBalls, oversLimit) {
  if (target == null) return null;
  const runsNeeded = target - currentRuns;
  if (runsNeeded <= 0) return 0;
  const ballsRemaining = Math.max(0, oversLimit * 6 - legalBalls);
  if (ballsRemaining === 0) return null;
  return Number(((runsNeeded / ballsRemaining) * 6).toFixed(2));
}

export function isLegalDelivery(extraType = 'none') {
  return extraType !== 'wide' && extraType !== 'no-ball';
}

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Scoring rule:
 * - Exact bucket match = 10 points
 * - Adjacent bucket match = 3 points
 * - Opposite bucket (distance 2) = 0 points
 */
export function scorePredictionBucket(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIdx = BUCKETS.indexOf(predictedBucket);
  const actualIdx = BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) {
    return { actualBucket, points: 0, resultType: 'miss' };
  }

  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) {
    return { actualBucket, points: 10, resultType: 'exact' };
  }
  if (distance === 1) {
    return { actualBucket, points: 3, resultType: 'adjacent' };
  }
  return { actualBucket, points: 0, resultType: 'miss' };
}

export function buildEventLabel({ runsOffBat = 0, extras = 0, extraType = 'none', isWicket = false }) {
  if (isWicket) return 'W';
  if (extraType === 'wide') return extras > 1 ? `${extras}wd` : 'wd';
  if (extraType === 'no-ball') return runsOffBat > 0 ? `${runsOffBat + extras}nb` : 'nb';
  if (extraType === 'bye') return `${extras}b`;
  if (extraType === 'leg-bye') return `${extras}lb`;
  return String(runsOffBat);
}

/**
 * Generates a realistic T20 delivery outcome (or applies an admin override).
 */
export function generateDeliveryOutcome(override = null) {
  if (override && typeof override === 'object' && Object.keys(override).length > 0) {
    const extraType = ['none', 'wide', 'no-ball', 'bye', 'leg-bye'].includes(override.extraType)
      ? override.extraType
      : 'none';
    const isWicket = Boolean(override.isWicket) && extraType !== 'wide';
    const rawRuns = Math.max(0, Math.min(6, Number(override.runs ?? override.runsOffBat ?? 0) || 0));

    let runsOffBat = 0;
    let extras = 0;

    if (extraType === 'wide') {
      extras = rawRuns > 0 ? rawRuns : 1;
    } else if (extraType === 'no-ball') {
      extras = 1;
      runsOffBat = rawRuns;
    } else if (extraType === 'bye' || extraType === 'leg-bye') {
      extras = rawRuns > 0 ? rawRuns : 1;
    } else {
      runsOffBat = isWicket ? 0 : rawRuns;
    }

    return {
      runsOffBat,
      extras,
      extraType,
      totalRuns: runsOffBat + extras,
      isWicket,
      wicketType: isWicket ? override.wicketType || 'caught' : null,
      legalBall: isLegalDelivery(extraType),
    };
  }

  // Weighted T20 probabilities
  const r = Math.random();
  let outcome;

  if (r < 0.28) {
    outcome = { runsOffBat: 0, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.56) {
    outcome = { runsOffBat: 1, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.68) {
    outcome = { runsOffBat: 2, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.70) {
    outcome = { runsOffBat: 3, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.82) {
    outcome = { runsOffBat: 4, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.89) {
    outcome = { runsOffBat: 6, extras: 0, extraType: 'none', isWicket: false };
  } else if (r < 0.94) {
    outcome = {
      runsOffBat: 0,
      extras: 0,
      extraType: 'none',
      isWicket: true,
      wicketType: WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)],
    };
  } else if (r < 0.97) {
    outcome = { runsOffBat: 0, extras: 1, extraType: 'wide', isWicket: false };
  } else if (r < 0.985) {
    const nbRuns = Math.random() < 0.4 ? 1 : 0;
    outcome = { runsOffBat: nbRuns, extras: 1, extraType: 'no-ball', isWicket: false };
  } else {
    outcome = { runsOffBat: 0, extras: 1, extraType: 'leg-bye', isWicket: false };
  }

  return {
    ...outcome,
    wicketType: outcome.wicketType || null,
    totalRuns: outcome.runsOffBat + outcome.extras,
    legalBall: isLegalDelivery(outcome.extraType),
  };
}
