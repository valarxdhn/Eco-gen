import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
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
      const admin = createAdminSupabaseClient();
      const { data, error } = await measureSupabaseRequest(
        "published_wqmis_normalized_records", "health_probe",
        admin.from("published_wqmis_normalized_records").select("id").limit(1).abortSignal(AbortSignal.timeout(6500))
      );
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
