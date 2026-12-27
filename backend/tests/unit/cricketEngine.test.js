import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEventLabel,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  generateDeliveryOutcome,
  getBucketForRuns,
  isLegalDelivery,
  scorePredictionBucket,
} from '../../src/services/cricketEngine.js';

describe('cricketEngine unit tests', () => {
  it('formats overs accurately from legal balls', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(1), '0.1');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(13), '2.1');
    assert.equal(formatOvers(120), '20.0');
  });

  it('calculates run rate and required run rate correctly', () => {
    assert.equal(calculateRunRate(0, 0), 0);
    assert.equal(calculateRunRate(12, 6), 12);
    assert.equal(calculateRunRate(45, 30), 9);
    assert.equal(calculateRequiredRunRate(100, 70, 90, 20), 6);
    assert.equal(calculateRequiredRunRate(null, 50, 30, 20), null);
  });

  it('identifies legal vs extra deliveries', () => {
    assert.equal(isLegalDelivery('none'), true);
    assert.equal(isLegalDelivery('bye'), true);
    assert.equal(isLegalDelivery('leg-bye'), true);
    assert.equal(isLegalDelivery('wide'), false);
    assert.equal(isLegalDelivery('no-ball'), false);
  });

  it('maps runs to buckets and awards 10/3/0 points', () => {
    assert.equal(getBucketForRuns(0), '0-5');
    assert.equal(getBucketForRuns(5), '0-5');
    assert.equal(getBucketForRuns(6), '6-10');
    assert.equal(getBucketForRuns(10), '6-10');
    assert.equal(getBucketForRuns(11), '11+');
    assert.equal(getBucketForRuns(24), '11+');

    assert.deepEqual(scorePredictionBucket('0-5', 4), {
      actualBucket: '0-5',
      points: 10,
      resultType: 'exact',
    });
    assert.deepEqual(scorePredictionBucket('0-5', 8), {
      actualBucket: '6-10',
      points: 3,
      resultType: 'adjacent',
    });
    assert.deepEqual(scorePredictionBucket('0-5', 14), {
      actualBucket: '11+',
      points: 0,
      resultType: 'miss',
    });
    assert.deepEqual(scorePredictionBucket('11+', 7), {
      actualBucket: '6-10',
      points: 3,
      resultType: 'adjacent',
    });
  });

  it('builds readable event labels and supports deterministic overrides', () => {
    assert.equal(buildEventLabel({ runsOffBat: 4 }), '4');
    assert.equal(buildEventLabel({ runsOffBat: 6 }), '6');
    assert.equal(buildEventLabel({ isWicket: true }), 'W');
    assert.equal(buildEventLabel({ extraType: 'wide', extras: 1 }), 'wd');
    assert.equal(buildEventLabel({ extraType: 'no-ball', runsOffBat: 2, extras: 1 }), '3nb');

    const wide = generateDeliveryOutcome({ extraType: 'wide', runs: 1 });
    assert.equal(wide.legalBall, false);
    assert.equal(wide.totalRuns, 1);

    const six = generateDeliveryOutcome({ runs: 6 });
    assert.equal(six.legalBall, true);
    assert.equal(six.runsOffBat, 6);
  });
});
