import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
  getSupabaseConfigurationStatus,
  getAppDataMode,
} from "@/lib/supabase";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const serviceRoleConfigured = isSupabaseAdminConfigured();
  const configuration = getSupabaseConfigurationStatus();

  let supabaseStatus = "missing_env";
  let schemaError = null;

  if (serviceRoleConfigured) {
    try {
      const admin = createAdminSupabaseClient();
      const { error } = await admin
        .from("wqmis_normalized_records")
        .select("id")
        .limit(1);
      if (error) {
        supabaseStatus = "schema_missing";
        schemaError = error.message;
      } else {
        supabaseStatus = "connected";
      }
    } catch (err) {
      supabaseStatus = "schema_missing";
      schemaError = err?.message || "Supabase query failed";
    }
  } else if (supabaseConfigured) {
    supabaseStatus = "missing_env";
    schemaError = "SUPABASE_SERVICE_ROLE_KEY is not configured.";
  }

  return NextResponse.json({
    ok: supabaseConfigured ? supabaseStatus === "connected" : false,
    service: "ecogene-watch",
    supabaseStatus,
    ...(schemaError ? { schemaError } : {}),
    database: serviceRoleConfigured
      ? "supabase-postgresql"
      : supabaseConfigured
        ? "supabase-missing-service-key"
        : "local-json-fallback",
    supabaseConfigured,
    serviceRoleConfigured,
    configuration,
    appDataMode: getAppDataMode(),
    timestampUtc: new Date().toISOString(),
  });
}
