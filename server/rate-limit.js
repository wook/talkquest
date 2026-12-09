/** Tiny fixed-window rate limiter keyed by client IP (single dyno; resets on restart). */
export function rateLimit({ windowMs = 60_000, max = 60 } = {}) {
  const hits = new Map();
  let last = Date.now();
  return (req, res, next) => {
    const now = Date.now();
    if (now - last > windowMs) {
      hits.clear();
      last = now;
    }
    const key = req.ip || 'unknown';
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - n)));
    if (n > max) {
      res.setHeader('Retry-After', String(Math.ceil((windowMs - (now - last)) / 1000)));
      res.status(429).json({ error: 'rate_limited' });
      return;
    }
    next();
  };
}
