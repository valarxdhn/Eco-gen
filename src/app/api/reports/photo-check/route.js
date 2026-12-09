import { loadProviderEnvironment } from "@/lib/ecogene-ai/catalog";
import { checkReportPhoto } from "@/lib/ecogene-ai/photoCheck";
import { MAX_REPORT_IMAGE_BYTES } from "@/lib/upload";

export const runtime = "nodejs";
const limit = MAX_REPORT_IMAGE_BYTES + 32768;
const unavailable = (status) =>
  Response.json(
    { error: "Photo check unavailable. You can still submit your report." },
    { status, headers: { "Cache-Control": "no-store" } },
  );
let windowStart = 0,
  count = 0;
export async function POST(request) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
    return unavailable(415);
  if (Number(request.headers.get("content-length")) > limit)
    return unavailable(413);
  if (Date.now() - windowStart >= 60000) {
    windowStart = Date.now();
    count = 0;
  }
  if (++count > 12) return unavailable(429);
  const reader = request.body?.getReader();
  if (!reader) return unavailable(400);
  let size = 0;
  const chunks = [];
  let form;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return unavailable(413);
      }
      chunks.push(value);
    }
    form = await new Response(new Blob(chunks), {
      headers: request.headers,
    }).formData();
  } catch {
    return unavailable(400);
  }
  try {
    await loadProviderEnvironment();
    const result = await checkReportPhoto(form, {
      apiKey: process.env.GEMINI_API_KEY,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return unavailable(e.status === 400 ? 400 : 503);
  }
}
