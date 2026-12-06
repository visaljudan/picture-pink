import { sendError } from "../utils/response.js";

const resolveClientIp = (req) =>
  req.ip || req.socket?.remoteAddress || "0.0.0.0";

/**
 * Creates a lightweight fixed-window in-memory rate limiter middleware with
 * standard RateLimit-* headers and periodic memory cleanup.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = "Too many requests. Please try again later.",
  errorCode = "RATE_LIMIT_EXCEEDED",
  keyGenerator = resolveClientIp,
  skip = () => process.env.NODE_ENV === "test",
} = {}) => {
  const hits = new Map();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 60_000));
  cleanupInterval.unref?.();

  const middleware = (req, res, next) => {
    if (skip(req)) {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req));
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil(Math.max(0, entry.resetAt - now) / 1000);

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(resetSeconds));
      return sendError(res, 429, message, null, errorCode);
    }

    return next();
  };

  middleware.reset = () => hits.clear();
  middleware.stop = () => clearInterval(cleanupInterval);

  return middleware;
};

export const apiRateLimiter = createRateLimiter({
  windowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS || "", 10) || 15 * 60 * 1000,
  max: Number.parseInt(process.env.RATE_LIMIT_MAX || "", 10) || 300,
  message: "Too many requests. Please try again later.",
  errorCode: "RATE_LIMIT_EXCEEDED",
});

export const authRateLimiter = createRateLimiter({
  windowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS || "", 10) || 15 * 60 * 1000,
  max: Number.parseInt(process.env.RATE_LIMIT_AUTH_MAX || "", 10) || 20,
  message: "Too many authentication attempts. Please try again later.",
  errorCode: "AUTH_RATE_LIMIT_EXCEEDED",
  keyGenerator: (req) => {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const ip = resolveClientIp(req);
    return email ? `${ip}:${email}` : ip;
  },
});

export const contactRateLimiter = createRateLimiter({
  windowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS || "", 10) || 15 * 60 * 1000,
  max: Number.parseInt(process.env.RATE_LIMIT_CONTACT_MAX || "", 10) || 10,
  message: "Too many contact submissions. Please try again later.",
  errorCode: "CONTACT_RATE_LIMIT_EXCEEDED",
});
