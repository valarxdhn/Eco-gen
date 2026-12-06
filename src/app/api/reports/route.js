import { NextResponse } from "next/server";
import {
  CommunityReportCreateSchema,
  CommunityReportUpdateSchema,
} from "@/lib/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ALLOWED_REPORT_IMAGE_MIMES,
  MAX_REPORT_IMAGE_BYTES,
  validateUploadFile,
} from "@/lib/upload";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import {
  createReport,
  listReports,
  updateReportModeration,
} from "@/lib/dataService";
import {
  createAdminSupabaseClient,
  isSupabaseConfigured,
  classifyDatabaseError,
} from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const reports = await listReports({ status });
    return NextResponse.json({ reports });
  } catch (err) {
    console.error("[/api/reports GET] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      {
        error: classified.message,
        errorCode: classified.errorCode,
      },
      { status: classified.status }
    );
  }
}

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`reports:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait before submitting again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const contentType = request.headers.get("content-type") || "";
  let payload;
  let uploadedFile = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    // Basic honeypot spam check
    if (form.get("website")) {
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }
    payload = {
      title: String(form.get("title") || ""),
      description: String(form.get("description") || ""),
      area: String(form.get("area") || ""),
      concern_date: String(form.get("concern_date") || ""),
      category: String(form.get("category") || ""),
      language_code: String(form.get("language_code") || "en"),
    };
    const file = form.get("image");
    if (file && typeof file === "object" && "size" in file && file.size > 0) {
      const check = validateUploadFile(
        file,
        ALLOWED_REPORT_IMAGE_MIMES,
        MAX_REPORT_IMAGE_BYTES
      );
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      uploadedFile = { file, safeName: check.safeName };
    }
  } else {
    try {
      const json = await request.json();
      if (json.website) {
        return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
      }
      payload = json;
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
  }

  const parsed = CommunityReportCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let image_path = null;
  let image_mime = null;

  if (uploadedFile) {
    const objectName = `reports/${Date.now()}-${uploadedFile.safeName}`;
    image_mime = uploadedFile.file.type;
    if (isSupabaseConfigured()) {
      const admin = createAdminSupabaseClient();
      const buffer = Buffer.from(await uploadedFile.file.arrayBuffer());
      const { error: uploadErr } = await admin.storage
        .from("community-report-images")
        .upload(objectName, buffer, { contentType: image_mime, upsert: false });
      if (uploadErr) {
        return NextResponse.json(
          { error: "Image upload failed. Please try again." },
          { status: 500 }
        );
      }
      image_path = objectName;
    } else {
      image_path = `demo-upload://${objectName}`;
    }
  }

  try {
    const report = await createReport({
      ...parsed.data,
      image_path,
      image_mime,
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("[/api/reports POST] error:", err);
    return NextResponse.json({ error: "Failed to save report" }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CommunityReportUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const updated = await updateReportModeration(
    parsed.data.id,
    { status: parsed.data.status, review_notes: parsed.data.review_notes },
    session.email
  );
  if (!updated) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: "report_moderated",
    target_type: "community_report",
    target_id: parsed.data.id,
    details: { status: parsed.data.status },
  });

  return NextResponse.json({ report: updated });
}
