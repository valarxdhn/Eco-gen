import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isDemoDataMode } from "@/lib/supabase";
import { receiptId, publicProgress } from "@/lib/reportReceipt";
import { readReportProgress } from "@/lib/dataService";

function reply(body, status) {
  return Response.json(body, {status, headers: {"Cache-Control":"private, no-store"}});
}

export async function POST(request) {
  try {
    const limit = await checkRateLimit("report-status:" + getClientIp(request), 30, 60000);
    if (!limit.allowed) return reply({error:"rate_limit"}, 429);
    // Keep the bearer receipt out of URLs, referrers and request bodies.
    const token = request.headers.get("x-ecogene-receipt");
    const id = receiptId(token, isDemoDataMode());
    const progress = id && publicProgress(await readReportProgress(id));
    if (!progress) return reply({error:"unknown_receipt"}, 404);
    return reply(progress, 200);
  } catch {
    return reply({error:"unavailable"}, 503);
  }
}
