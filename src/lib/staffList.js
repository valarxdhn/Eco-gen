import { getStaffSession } from "./auth.js";
import { createServerSupabaseClient, isDemoDataMode } from "./supabase.js";

export async function staffList(table, columns, orderBy, key) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Staff access required" }, { status: 401 });
  if (isDemoDataMode()) return null;
  const client = await createServerSupabaseClient();
  const { data } = await client.from(table).select(columns).order(orderBy, { ascending: false }).throwOnError();
  return Response.json({ [key]: data }, { headers: { "Cache-Control": "private, no-store" } });
}
