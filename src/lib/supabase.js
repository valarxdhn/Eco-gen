import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
}

function getSupabasePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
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
  return configured === "demo" && isDemoModeEnabled() ? "demo" : "live";
}

export function isDemoDataMode() {
  return getAppDataMode() === "demo";
}

export function matchesProjectHost(url) {
  try {
    return new URL(url).origin === "https://ytbzwvtcptjdswrgumyz.supabase.co";
  } catch {
    return false;
  }
}

export function getSupabaseConfigurationStatus() {
  const url = getSupabaseUrl();
  const publicKey = getSupabasePublicKey();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  return {
    urlConfigured: Boolean(url),
    expectedHost: matchesProjectHost(url),
    publicKeyConfigured: Boolean(publicKey),
    serviceRoleConfigured: isServerSupabaseKey(serviceRoleKey, url, publicKey),
    supabaseConfigured: Boolean(url && publicKey),
    demoModeEnabled: isDemoModeEnabled(),
  };
}

export function isServerSupabaseKey(key, url, publicKey) {
  if (!key || !url || key === publicKey) return false;
  if (key.startsWith("sb_secret_")) return key.length > "sb_secret_".length;
  try {
    const [, claims, signature] = key.split(".");
    if (!signature) return false;
    const payload = JSON.parse(Buffer.from(claims, "base64url").toString("utf8"));
    const host = new URL(url).hostname;
    return payload.role === "service_role" &&
      (!host.endsWith(".supabase.co") || payload.ref === host.split(".")[0]);
  } catch {
    return false;
  }
}

export function isSupabaseAdminConfigured() {
  return isServerSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY, getSupabaseUrl(), getSupabasePublicKey());
}

export function publicReadClient() {
  if (!isSupabaseConfigured()) {
    throw Object.assign(new Error("Supabase public connection is not configured."), {
      code: "ECOGENE_SERVER_DB_CONFIG",
    });
  }
  return createClient(getSupabaseUrl(), getSupabasePublicKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") throw new Error("Privileged Supabase access is server-only.");
  if (!isSupabaseAdminConfigured()) {
    return null;
  }
  return createClient(
    getSupabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );
}

export function requireAdminSupabaseClient() {
  const client = createAdminSupabaseClient();
  if (!client) {
    throw Object.assign(new Error("Valid server database credentials are required."), {
      code: "ECOGENE_SERVER_DB_CONFIG",
    });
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
  if (code === "ECOGENE_PUBLIC_FILTER") {
    return { status: 400, errorCode: "invalid_filter", message: msg };
  }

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
        "This data source is unavailable because its database table is missing.",
    };
  }
  if (code === "42703" || code === "PGRST204") {
    return {
      status: 503,
      errorCode: "missing_column",
      message:
        "This data source is unavailable because its database schema is incomplete.",
    };
  }
  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied")
  ) {
    return {
      status: 503,
      errorCode: lower.includes("row-level security") ? "rls_denied" : "database_access_unavailable",
      message: "This section is temporarily unavailable because its database access failed.",
    };
  }
  if (
    code === "ECOGENE_SERVER_DB_CONFIG" ||
    lower.includes("invalid api key") ||
    lower.includes("jwt") ||
    err?.status === 401 ||
    err?.status === 403
  ) {
    return {
      status: 503,
      errorCode: "supabase_auth_error",
      message: "This section is temporarily unavailable because its server database connection is not configured.",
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
