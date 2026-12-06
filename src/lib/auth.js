import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
  isSupabaseConfigured,
  isDemoModeEnabled,
  isDemoDataMode,
} from "./supabase.js";
import { getDemoStore } from "./demoStore.js";

export const DEMO_ADMIN_COOKIE = "ecogene_admin_session";

function getDemoSecret() {
  return process.env.ECOGENE_ADMIN_SECRET || "ecogene-local-demo-admin";
}

export function createDemoSessionToken(email = "admin@ecogene.local", role = "admin") {
  const payload = Buffer.from(JSON.stringify({ email, role, iat: Date.now() })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDemoSessionToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto
    .createHmac("sha256", getDemoSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed && (parsed.role === "admin" || parsed.role === "moderator")) {
      return { email: parsed.email || "admin@ecogene.local", role: parsed.role };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolve current authenticated staff user (admin or moderator) on the server.
 * Uses Supabase Auth + profiles table when configured, or signed demo session cookie
 * in zero-DB demo mode.
 *
 * @returns {Promise<{ email: string, role: "admin" | "moderator" } | null>}
 */
export async function getStaffSession() {
  if (isDemoDataMode()) {
    try {
      const cookieStore = await cookies();
      const token = cookieStore.get(DEMO_ADMIN_COOKIE)?.value;
      return verifyDemoSessionToken(token);
    } catch {
      return null;
    }
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const adminClient = createAdminSupabaseClient() || supabase;
        const { data: profile } = await adminClient
          .from("profiles")
          .select("role, email")
          .eq("id", user.id)
          .single();
        if (profile && (profile.role === "admin" || profile.role === "moderator")) {
          return { email: profile.email || user.email, role: profile.role };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  if (!isDemoModeEnabled()) {
    return null;
  }

  // Zero-DB demo mode: verify signed HttpOnly cookie
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEMO_ADMIN_COOKIE)?.value;
    return verifyDemoSessionToken(token);
  } catch {
    return null;
  }
}

export async function recordAuditLog({ actor, actor_role, action, target_type, target_id, details = {} }) {
  const entry = {
    id: crypto.randomUUID(),
    actor,
    actor_role,
    action,
    target_type,
    target_id: String(target_id),
    details,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin.from("audit_logs").insert(entry);
      return entry;
    }
  }

  const store = getDemoStore();
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 200) {
    store.auditLogs.length = 200;
  }
  return entry;
}
