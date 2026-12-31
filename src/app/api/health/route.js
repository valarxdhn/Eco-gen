import { probeRead } from "@/lib/healthProbe";
import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  publicReadClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
  getSupabaseConfigurationStatus,
  getAppDataMode,
  classifyDatabaseError,
} from "@/lib/supabase";
import { elapsedMs, logPerformance, measureSupabaseRequest, startTimer } from "@/lib/performance";

export async function GET() {
  const startedAt = startTimer();
  const supabaseConfigured = isSupabaseConfigured();
  const serviceRoleConfigured = isSupabaseAdminConfigured();
  const configuration = getSupabaseConfigurationStatus();

  let supabaseStatus = "missing_env";
  let errorCode = null;
  let publishedRecordsPresent = null;

  if (serviceRoleConfigured) {
    try {
      const signal = AbortSignal.timeout(6500);
      const probe = (client, table) => probeRead(() => measureSupabaseRequest(
        table, "health_probe", client.from(table).select("id").limit(1).abortSignal(signal)
      ), signal);
      // The public view grants SELECT to the public reader, not the service role.
      const [base, published] = await Promise.all([
        probe(createAdminSupabaseClient(), "wqmis_normalized_records"),
        probe(publicReadClient(), "published_wqmis_normalized_records"),
      ]);
      const error = base.error || published.error;
      if (error) console.warn("health_probe_failed", { base: base.status, published: published.status });
      const data = published.data;
      if (error) {
        errorCode = classifyDatabaseError(error).errorCode;
        supabaseStatus = errorCode;
      } else {
        supabaseStatus = "connected";
        publishedRecordsPresent = Boolean(data?.length);
      }
    } catch (err) {
      errorCode = classifyDatabaseError(err).errorCode;
      supabaseStatus = errorCode;
    }
  } else if (supabaseConfigured) {
    supabaseStatus = "missing_env";
    errorCode = "supabase_auth_error";
  }

  logPerformance("api_route", { route: "/api/health", status: supabaseStatus, duration_ms: elapsedMs(startedAt) });
  const ok = supabaseConfigured && supabaseStatus === "connected" && publishedRecordsPresent === true;
  return NextResponse.json({
    ok,
    publishedRecordsPresent,
    service: "ecogene-watch",
    supabaseStatus,
    ...(errorCode ? { errorCode } : {}),
    database: serviceRoleConfigured
      ? "supabase-postgresql"
      : supabaseConfigured
        ? "supabase-missing-service-key"
        : "supabase-unavailable",
    supabaseConfigured,
    serviceRoleConfigured,
    configuration,
    appDataMode: getAppDataMode(),
    timestampUtc: new Date().toISOString(),
  }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
