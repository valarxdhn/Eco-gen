const buckets = new Map();

/**
 * Simple in-memory sliding-window rate limiter.
 * @param {string} key
 * @param {number} [limit=30]
 * @param {number} [windowMs=60000]
 * @returns {{ allowed: boolean, remaining: number, retryAfterSec: number }}
 */
export function checkRateLimit(key, limit = 30, windowMs = 60000) {
  const now = Date.now();
  const timestamps = buckets.get(key) || [];
  const fresh = timestamps.filter((t) => now - t < windowMs);

  if (fresh.length >= limit) {
    const oldest = fresh[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, fresh);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  fresh.push(now);
  buckets.set(key, fresh);
  return { allowed: true, remaining: limit - fresh.length, retryAfterSec: 0 };
}

export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}
