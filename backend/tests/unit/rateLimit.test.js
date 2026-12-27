import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSlidingWindowLimiter } from '../../src/middleware/rateLimit.js';

describe('sliding-window rate limiter unit tests', () => {
  it('allows up to 5 requests per 10s window and blocks the 6th', () => {
    const limiter = createSlidingWindowLimiter({ maxRequests: 5, windowMs: 10_000 });

    for (let i = 1; i <= 5; i++) {
      const res = limiter.check('user-1');
      assert.equal(res.allowed, true, `Request ${i} should be allowed`);
      assert.equal(res.remaining, 5 - i);
    }

    const blocked = limiter.check('user-1');
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterMs > 0);

    // Different user has independent quota
    const otherUser = limiter.check('user-2');
    assert.equal(otherUser.allowed, true);
  });
});
