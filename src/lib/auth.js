import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
  isSupabaseConfigured,
  isDemoDataMode,
} from "./supabase.js";
import { getDemoStore } from "./demoStore.js";
import { verifyDemoSessionToken } from "./sessionToken.js";

export { createDemoSessionToken, verifyDemoSessionToken } from "./sessionToken.js";

export const DEMO_ADMIN_COOKIE = "ecogene_admin_session";

export async function readStaffProfile(client, user) {
  if (!user || user.is_anonymous) return null;
  const { data, error } = await client.from("profiles").select("role, email").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (!data || !["admin", "moderator", "staff"].includes(data.role)) return null;
  return { email: data.email || user.email, role: data.role };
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
      return await readStaffProfile(supabase, user);
    } catch {
      return null;
    }
  }
  return null;
}

export async function getAdminSession() {
  const session = await getStaffSession();
  return session?.role === "admin" ? session : null;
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
      const { error } = await admin.from("audit_logs").insert(entry);
      if (error) throw new Error("Audit write failed");
      return entry;
    }
  }
  if (!isDemoDataMode()) throw new Error("Audit storage unavailable");

  const store = getDemoStore();
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 200) {
    store.auditLogs.length = 200;
  }
  return entry;
}
