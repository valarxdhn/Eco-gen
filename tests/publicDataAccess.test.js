import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyDatabaseError, isServerSupabaseKey } from "../src/lib/supabase.js";
import { publicAlert, publicReport, publicWqmisSync } from "../src/lib/publicDataPolicy.js";

test("server credential preflight rejects public keys and mismatched legacy project claims", () => {
  const url = "https://example.supabase.co";
  const jwt = (role, ref) => `header.${Buffer.from(JSON.stringify({ role, ref })).toString("base64url")}.fixture`;
  assert.equal(isServerSupabaseKey("sb_publishable_test", url), false);
  assert.equal(isServerSupabaseKey(jwt("anon", "example"), url), false);
  assert.equal(isServerSupabaseKey(jwt("service_role", "other"), url), false);
  assert.equal(isServerSupabaseKey(jwt("service_role", "example"), url), true);
  assert.equal(isServerSupabaseKey("sb_secret_test", url, "sb_secret_test"), false);
  assert.equal(isServerSupabaseKey("sb_secret_test", url, "sb_publishable_test"), true);
});

test("database access errors avoid exposing private table names and are not mislabeled as missing schema", () => {
  const result = classifyDatabaseError({ code: "42501", message: "permission denied for column secret of table private" });
  assert.equal(result.status, 503);
  assert.equal(result.errorCode, "database_access_unavailable");
  assert.doesNotMatch(result.message, /private|secret|row-level security/i);
  assert.equal(classifyDatabaseError({ code: "ECOGENE_SERVER_DB_CONFIG" }).errorCode, "supabase_auth_error");
});

test("only approved water-quality alerts are projected without device or operator details", () => {
  const row = { id: "a", alert_type: "threshold_crossing", severity: "warning", status: "active",
    recorded_at: "2026-12-07", explanation: "private notes", acknowledged_by: "private account", device_id: "node-1" };
  assert.equal(publicAlert(row), null);
  assert.equal(publicAlert({ ...row, alert_type: "sensor_fault", publicly_approved: true }), null);
  const result = publicAlert({ ...row, publicly_approved: true });
  assert.equal(result.id, row.id);
  assert.notEqual(result.explanation, row.explanation);
  assert.equal("device_id" in result, false);
  assert.equal("acknowledged_by" in result, false);
});

test("a public report requires a separate approval and never copies user text or attachments", () => {
  const row = { id: "r", status: "resolved", category: "Visible particles", concern_date: "2026-12-07",
    title: "street address", area: "street address", description: "private details", image_path: "reports/secret",
    review_notes: "private notes", reviewed_by: "private account" };
  assert.equal(publicReport(row), null);
  assert.equal(publicReport({ ...row, status: "under_review", publicly_approved: true }), null);
  const result = publicReport({ ...row, publicly_approved: true });
  assert.equal(result.concern_date, "2026-12");
  assert.equal(result.title, row.category);
  for (const key of ["image_path", "review_notes", "area", "reviewed_by"]) assert.equal(key in result, false);
});

test("public WQMIS history exposes operational counts without uploader identity and errors", () => {
  const result = publicWqmisSync({ status: "success", records_imported: 2, triggered_by: "private account",
    error_message: "private details", metadata: { secret: true } });
  assert.equal(result.records_imported, 2);
  for (const key of ["triggered_by", "error_message", "metadata"]) assert.equal(key in result, false);
});
