import crypto from "node:crypto";

export const DEMO_SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function getDemoSecret() {
  return process.env.ECOGENE_ADMIN_SECRET || "ecogene-local-demo-admin";
}

export function createDemoSessionToken(email = "admin@ecogene.local", role = "admin") {
  const payload = Buffer.from(JSON.stringify({ email, role, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", getDemoSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDemoSessionToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", getDemoSecret()).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed && ["admin", "moderator", "staff"].includes(parsed.role) &&
      Number.isFinite(parsed.iat) && parsed.iat <= Date.now() &&
      Date.now() - parsed.iat <= DEMO_SESSION_MAX_AGE_MS) {
      return { email: parsed.email || "admin@ecogene.local", role: parsed.role };
    }
  } catch {
    return null;
  }
  return null;
}
