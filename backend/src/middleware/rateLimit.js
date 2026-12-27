/**
 * Sliding-window per-user rate limiter.
 * Enforces max 5 messages per 10 seconds per user for Fan Chat.
 */
export function createSlidingWindowLimiter({ maxRequests = 5, windowMs = 10_000 } = {}) {
  const hits = new Map();

  function check(key) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (hits.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterMs = Math.max(1, oldest + windowMs - now);
      hits.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs,
        limit: maxRequests,
        windowMs,
      };
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - timestamps.length),
      retryAfterMs: 0,
      limit: maxRequests,
      windowMs,
    };
  }

  function reset(key) {
    if (key) hits.delete(key);
    else hits.clear();
  }

  function middleware(req, res, next) {
    const userKey = req.user?._id?.toString() || req.ip || 'anonymous';
    const result = check(`${req.params.id || 'global'}:${userKey}`);

    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));

    if (!result.allowed) {
      const retrySeconds = Math.ceil(result.retryAfterMs / 1000);
      res.setHeader('Retry-After', String(retrySeconds));
      return res.status(429).json({
        error: `Rate limit exceeded. Maximum ${maxRequests} messages per ${windowMs / 1000} seconds.`,
        retryAfterMs: result.retryAfterMs,
      });
    }

    return next();
  }

  return { check, reset, middleware };
}

export const chatRateLimiter = createSlidingWindowLimiter({
  maxRequests: 5,
  windowMs: 10_000,
});
