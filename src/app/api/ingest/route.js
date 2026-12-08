import { NextResponse } from "next/server";
import { IngestPayloadSchema } from "@/lib/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { authenticateDevice, ingestDeviceReadings } from "@/lib/dataService";

function extractDeviceKey(request) {
  const headerKey = request.headers.get("x-device-key");
  if (headerKey) return headerKey.trim();
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`ingest:${ip}`, 60, 60_000).catch(() => null);
  if (!rl) return NextResponse.json({ error: "Submission service unavailable." }, { status: 503 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Retry later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const parsed = IngestPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.readings?.length > 1 && parsed.data.readings.some(row => !row.recorded_at)) {
    return NextResponse.json({ error: "Each batched measurement requires its acquisition timestamp." }, { status: 400 });
  }

  const apiKey = extractDeviceKey(request);
  const device = await authenticateDevice(parsed.data.device_id, apiKey);
  if (!device) {
    return NextResponse.json(
      { error: "Unauthorized device or invalid API key" },
      { status: 401 }
    );
  }

  if (device.status === "inactive") {
    return NextResponse.json(
      { error: "Device is marked inactive by an administrator" },
      { status: 403 }
    );
  }

  const incomingReadings = parsed.data.readings
    ? parsed.data.readings
    : [
        {
          turbidity_ntu: parsed.data.turbidity_ntu,
          tds_ppm: parsed.data.tds_ppm,
          recorded_at: parsed.data.recorded_at,
        },
      ];

  if (
    incomingReadings.some(
      (r) => typeof r.turbidity_ntu !== "number" || typeof r.tds_ppm !== "number"
    )
  ) {
    return NextResponse.json(
      { error: "Each reading must include numeric turbidity_ntu and tds_ppm" },
      { status: 400 }
    );
  }

  try {
    const result = await ingestDeviceReadings(device, incomingReadings);
    return NextResponse.json(
      {
        ok: true,
        device_id: device.device_id,
        data_source: "LIVE_ESP32",
        ...result,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[/api/ingest] error:", err);
    return NextResponse.json(
      { error: "Failed to persist sensor readings" },
      { status: 500 }
    );
  }
}
