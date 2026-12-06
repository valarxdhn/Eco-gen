import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
}

function getSupabasePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  );
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseUrl() && getSupabasePublicKey());
}

export function isDemoModeEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    (
      process.env.ECOGENE_ALLOW_DEMO_MODE === "true" ||
      process.env.npm_lifecycle_event === "test" ||
      Boolean(process.env.NODE_TEST_CONTEXT)
    )
  );
}

export function getAppDataMode() {
  const configured = String(process.env.NEXT_PUBLIC_APP_DATA_MODE || "")
    .trim()
    .toLowerCase();

  if (configured === "live") return "live";
  if (configured === "demo") return "demo";

  return process.env.NODE_ENV === "production" ? "live" : "demo";
}

export function isDemoDataMode() {
  return getAppDataMode() === "demo";
}

export function getSupabaseConfigurationStatus() {
  const url = getSupabaseUrl();
  const publicKey = getSupabasePublicKey();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  return {
    urlConfigured: Boolean(url),
    publicKeyConfigured: Boolean(publicKey),
    serviceRoleConfigured: Boolean(serviceRoleKey),
    supabaseConfigured: Boolean(url && publicKey),
    demoModeEnabled: isDemoModeEnabled(),
  };
}

export function isSupabaseAdminConfigured() {
  return Boolean(
    isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function createAdminSupabaseClient() {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }
  return createClient(
    getSupabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}

export function requireAdminSupabaseClient() {
  const client = createAdminSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase is partially configured: SUPABASE_SERVICE_ROLE_KEY is missing on the server."
    );
  }
  return client;
}

export async function createServerSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  return createServerClient(
    getSupabaseUrl(),
    getSupabasePublicKey(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignored when called from a Server Component
          }
        },
      },
    }
  );
}

export function hashApiKey(rawKey) {
  return crypto.createHash("sha256").update(String(rawKey)).digest("hex");
}

export function classifyDatabaseError(err) {
  const code = err?.code || "";
  const msg = err?.message || String(err || "Database error");
  const lower = msg.toLowerCase();

  if (
    code === "42P01" ||
    code === "PGRST205" ||
    lower.includes("could not find the table") ||
    (lower.includes("relation") && lower.includes("does not exist"))
  ) {
    return {
      status: 503,
      errorCode: "missing_table",
      message:
        "Required Supabase tables are not initialized. Apply supabase/migrations/20261206_ecogene_live_reconciliation.sql in the Supabase SQL Editor.",
    };
  }
  if (code === "42703" || code === "PGRST204" || lower.includes("column")) {
    return {
      status: 503,
      errorCode: "missing_column",
      message:
        "The live Supabase schema is missing required columns. Review and apply supabase/migrations/20261206_ecogene_live_reconciliation.sql.",
    };
  }
  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied")
  ) {
    return {
      status: 500,
      errorCode: "rls_denied",
      message: "Database row-level security policy denied access for this query.",
    };
  }
  if (
    lower.includes("service_role_key is missing") ||
    lower.includes("invalid api key") ||
    lower.includes("jwt") ||
    err?.status === 401 ||
    err?.status === 403
  ) {
    return {
      status: 500,
      errorCode: "supabase_auth_error",
      message: "Supabase authentication failed. Verify NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.",
    };
  }
  if (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout") ||
    lower.includes("econnrefused")
  ) {
    return {
      status: 503,
      errorCode: "db_connection_error",
      message: "Unable to reach Supabase database over the network.",
    };
  }
  return {
    status: 500,
    errorCode: "database_error",
    message: "Database query failed while loading records.",
  };
}
