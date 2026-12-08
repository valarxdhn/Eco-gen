import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { requireAdminSupabaseClient, isDemoDataMode } from "./supabase.js";

const buckets = new Map();
let nextSweep = 0;

/**
 * Simple in-memory sliding-window rate limiter.
 * @param {string} key
 * @param {number} [limit=30]
 * @param {number} [windowMs=60000]
 * @returns {{ allowed: boolean, remaining: number, retryAfterSec: number }}
 */
export async function checkRateLimit(key, limit = 30, windowMs = 60000) {
  if (!isDemoDataMode()) {
    const client = requireAdminSupabaseClient();
    const keyHash = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY).update(key).digest("hex");
    const { data } = await client.rpc("ecogene_request_limit", {
      key_hash: keyHash, maximum: limit, seconds: Math.ceil(windowMs / 1000),
    }).throwOnError();
    return data;
  }
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [id, bucket] of buckets) if (bucket.expires <= now) buckets.delete(id);
    nextSweep = now + 60000;
  }
  const timestamps = buckets.get(key)?.timestamps || [];
  const fresh = timestamps.filter((t) => now - t < windowMs);

  if (fresh.length >= limit) {
    const oldest = fresh[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, { timestamps: fresh, expires: now + windowMs });
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  fresh.push(now);
  buckets.set(key, { timestamps: fresh, expires: now + windowMs });
  return { allowed: true, remaining: limit - fresh.length, retryAfterSec: 0 };
}

export function getClientIp(request) {
  const header = process.env.ECOGENE_TRUSTED_IP_HEADER;
  const value = header ? request.headers.get(header)?.trim() : null;
  return value && isIP(value) ? value : "shared";
}
