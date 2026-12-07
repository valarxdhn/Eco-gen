const SAFE_FIELD_ALLOWLIST = new Set([
  "route", "table", "operation", "status", "http_status", "duration_ms",
  "records", "rows", "imported", "duplicates", "failed", "attempt", "format",
  "timeout", "retry_count", "database_duration_ms",
]);

export function logPerformance(event, fields = {}) {
  const safeFields = Object.fromEntries(
    Object.entries(fields).filter(([key, value]) => SAFE_FIELD_ALLOWLIST.has(key) &&
      (typeof value === "number" || typeof value === "boolean" || typeof value === "string"))
  );
  console.info(JSON.stringify({ event, ...safeFields }));
}

export function startTimer() {
  return performance.now();
}

export function elapsedMs(startedAt) {
  return Math.max(0, Math.round(performance.now() - startedAt));
}

export async function measureSupabaseRequest(table, operation, request) {
  const startedAt = startTimer();
  try {
    const result = await request;
    logPerformance("supabase_request", {
      table,
      operation,
      status: result?.error ? "error" : "ok",
      duration_ms: elapsedMs(startedAt),
      rows: Array.isArray(result?.data) ? result.data.length : Number.isInteger(result?.count) ? result.count : undefined,
    });
    return result;
  } catch (error) {
    logPerformance("supabase_request", { table, operation, status: "error", duration_ms: elapsedMs(startedAt) });
    throw error;
  }
}
