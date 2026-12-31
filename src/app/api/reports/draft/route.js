import { draftInput, prepareLetter, deliveryEnabled } from "@/lib/reportLetter";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isDemoDataMode } from "@/lib/supabase";

export async function POST(request) {
  const fail = (error, status) => Response.json({ error }, { status });
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      !(Number(request.headers.get("content-length")) <= 16000)) return fail("Invalid draft request.", 400);
  const data = await request.json().catch(() => null);
  const parsed = draftInput.safeParse(data);
  if (data?.website || !parsed.success) return fail("Check the district, block and report fields.", 400);
  try {
    const limit = await checkRateLimit("report-draft:" + getClientIp(request), 5, 60000);
    if (!limit.allowed) return fail("Please wait a minute before drafting another report.", 429);
    const draft = await prepareLetter(parsed.data, null, deliveryEnabled() && !isDemoDataMode());
    return Response.json(draft, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return fail("Draft unavailable. You can still file a community report.", 503); }
}
