const createRateLimitMiddleware = ({
  windowMs = 15 * 60 * 1000,
  maxRequests = 100,
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || "unknown",
} = {}) => {
  if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new TypeError("Rate-limit windowMs must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 1) {
    throw new TypeError("Rate-limit maxRequests must be a positive safe integer.");
  }
  if (typeof keyGenerator !== "function") {
    throw new TypeError("Rate-limit keyGenerator must be a function.");
  }

  const clients = new Map();
  let nextCleanup = Date.now() + windowMs;

  return (req, res, next) => {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const [key, entry] of clients) {
        if (entry.resetAt <= now) clients.delete(key);
      }
      nextCleanup = now + windowMs;
    }

    const key = keyGenerator(req);
    if (typeof key !== "string" || !key) {
      return next(new TypeError("Rate-limit keyGenerator must return a non-empty string."));
    }

    let entry = clients.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }
    entry.count += 1;
    clients.set(key, entry);

    const remaining = Math.max(0, maxRequests - entry.count);
    res.set("RateLimit-Limit", String(maxRequests));
    res.set("RateLimit-Remaining", String(remaining));
    res.set("RateLimit-Reset", String(Math.ceil((entry.resetAt - now) / 1000)));

    if (entry.count > maxRequests) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message: "Too many requests. Please try again later." });
    }

    return next();
  };
};

const rateLimitMiddleware = createRateLimitMiddleware();

module.exports = rateLimitMiddleware;
module.exports.createRateLimitMiddleware = createRateLimitMiddleware;
