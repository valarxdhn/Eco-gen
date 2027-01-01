import { createHmac, timingSafeEqual } from "node:crypto";
import { REPORT_STATUSES } from "./schemas.js";

// The submission UUID may appear in correspondence. It is not a tracking credential.
function receiptKey(demo) {
  if (demo) return "local-demo-only";
  const key = process.env.REPORT_SIGNING_SECRET;
  return key?.length >= 32 ? key : process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function issueReceipt(id, demo = false) {
  const key = receiptKey(demo);
  if (!key || !id) return null;
  const prefix = demo ? "EGD" : "EG1";
  const mac = createHmac("sha256", key).update("ecogene:private-report-status:" + prefix + ":" + id).digest("base64url");
  return [prefix, id, mac].join(".");
}

export function receiptId(code, demo = false) {
  if (typeof code !== "string" || code.length > 128) return null;
  const id = code.split(".")[1];
  if (!id || !(demo ? /^report-demo-\d+$/ : /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/).test(id)) return null;
  const expected = issueReceipt(id, demo);
  if (!expected || Buffer.byteLength(code) !== expected.length) return null;
  return timingSafeEqual(Buffer.from(code), Buffer.from(expected)) ? id : null;
}

export function publicProgress(row) {
  if (!row || !REPORT_STATUSES.includes(row.status)) return null;
  return { status: row.status, submitted: row.created_at, reviewed: row.reviewed_at ?? null };
}
