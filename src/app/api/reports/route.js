import { issueReceipt } from "@/lib/reportReceipt";
import { approvedLetter, sendLetter } from "@/lib/reportLetter";
import { validArea } from "@/lib/reportBlocks";
import sharp from "sharp";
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
  validateUploadSignature,
} from "@/lib/upload";
import { getAdminSession, getStaffSession, recordAuditLog } from "@/lib/auth";
import {
  createReport,
  listReports,
  listPublishedReports,
  updateReportModeration,
} from "@/lib/dataService";
import {
  requireAdminSupabaseClient,
  isDemoDataMode,
  classifyDatabaseError,
} from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const internal = searchParams.get("scope") === "staff";
    if (internal && !(await getStaffSession())) {
      return NextResponse.json({ error: "Staff sign-in is required to view report submissions." }, { status: 401 });
    }
    const reports = await (internal ? listReports : listPublishedReports)({ status });
    return NextResponse.json({ reports }, { headers: { "Cache-Control": "private, no-store" } });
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
  let rl;
  try { rl = await checkRateLimit(`reports:${ip}`, 10, 60_000); } catch {
    return NextResponse.json({error:"Report submissions are temporarily unavailable."}, {status:503});
  }
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait before submitting again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const maxBytes = MAX_REPORT_IMAGE_BYTES + 32768;
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return NextResponse.json({ error: "Report exceeds the upload limit." }, { status: 413 });
  }
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Missing report." }, { status: 400 });
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        return NextResponse.json({ error: "Report exceeds the upload limit." }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return NextResponse.json({ error: "Incomplete report." }, { status: 400 });
  }
  const body = new Response(new Blob(chunks), {headers: request.headers});
  const contentType = request.headers.get("content-type") || "";
  let payload;
  let review;
  let uploadedFile = null;

  if (contentType.includes("multipart/form-data")) {
    let form;
    try { form = await body.formData(); } catch { return NextResponse.json({ error: "Invalid report form." }, { status: 400 }); }
    // Basic honeypot spam check
    if (form.get("website")) {
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }
    if (!validArea(form.get("district"), form.get("block")) || String(form.get("area") || "").trim().length < 3) {
      return NextResponse.json({ error: "Select a valid Karnataka district and block." }, { status: 400 });
    }
    if (form.has("approved_letter")) {
      try { review = JSON.parse(form.get("approved_letter")); } catch { review = {}; }
    }
    payload = {
      submission_id: form.get("submission_id") || undefined,
      title: String(form.get("title") || ""),
      description: String(form.get("description") || ""),
      area: [String(form.get("area") || "").trim(), form.get("block"), form.get("district")].join(", "),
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
      if (!(await validateUploadSignature(file))) {
        return NextResponse.json({ error: "Image content does not match its declared type." }, { status: 400 });
      }
      try {
        uploadedFile = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 })
          .rotate().resize({width:2000,height:2000,fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
      } catch {
        return NextResponse.json({ error: "Cannot decode this photo. Choose a smaller valid image." }, { status: 400 });
      }
    }
  } else {
    try {
      const json = await body.json();
      if (json.website) {
        return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
      }
      if (json.district !== undefined || json.block !== undefined) {
        if (!validArea(json.district, json.block)) return NextResponse.json({error:"Invalid location."}, {status:400});
        json.area = [json.area, json.block, json.district].join(", ");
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

  const letter = review && !isDemoDataMode() ? approvedLetter(review, parsed.data) : null;
  if (review !== undefined && !letter) {
    return NextResponse.json({ error: "Refresh the email draft and review it again before sending." }, { status: 400 });
  }

  let image_path = null;
  let image_mime = null;
  let saved = false;

  try {
    const admin = isDemoDataMode() ? null : requireAdminSupabaseClient();
    if (uploadedFile) {
      const objectName = `reports/${crypto.randomUUID()}`;
      image_mime = "image/webp";
      if (admin) {
        const buffer = uploadedFile;
        const { error: uploadErr } = await admin.storage
          .from("community-report-images")
          .upload(objectName, buffer, { contentType: image_mime, upsert: false });
        if (uploadErr) {
          return NextResponse.json({ error: "Image upload failed. Please try again." }, { status: 500 });
        }
        image_path = objectName;
      } else {
        image_path = `demo-upload://${objectName}`;
      }
    }

    const report = await createReport({
      ...parsed.data,
      image_path,
      image_mime,
    });
    saved = true;
    const delivery = letter ? await sendLetter(letter, report.id) : undefined;
    return NextResponse.json({
      delivery, trackingCode: issueReceipt(report.id, isDemoDataMode()),
      report: { id: report.id, status: report.status },
    }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    // A confirmed rejected insert cannot reference our new object. On ambiguous
    // transport failure never delete an image that a committed row might own.
    if (!saved && image_path?.startsWith("reports/") && /^(22|23|42)/.test(err?.code || "")) {
      try {
        const cleanup=await requireAdminSupabaseClient().storage.from("community-report-images").remove([image_path]);
        if(cleanup.error) console.error("Report image cleanup requires review");
      } catch { console.error("Report image cleanup requires review"); }
    }
    if (err?.code === "23505") {
      return NextResponse.json({ error: "Duplicate submission. Check the original receipt before retrying." }, { status: 409 });
    }
    console.error("Report submission failed");
    const classified = classifyDatabaseError(err);
    return NextResponse.json({ error: classified.message }, { status: classified.status });
  }
}

export async function PATCH(request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Only administrators can moderate reports." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CommunityReportUpdateSchema.safeParse(body);
  if (!parsed.success || (parsed.data.publicly_approved && parsed.data.status !== "resolved")) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const updated = await updateReportModeration(
    parsed.data.id,
    parsed.data,
    session.email
  );
  if (!updated) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  try {
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "report_moderated",
      target_type: "community_report",
      target_id: parsed.data.id,
      details: { status: parsed.data.status, publicly_approved: parsed.data.publicly_approved },
    });
  } catch {
    console.error("Report moderation saved but audit write failed", parsed.data.id);
    return NextResponse.json({
      error: "Moderation saved. Audit logging failed. Request administrator review before retrying.",
      moderationSaved: true,
    }, { status: 500 });
  }

  return NextResponse.json({ report: updated });
}
