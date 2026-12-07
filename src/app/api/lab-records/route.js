import { NextResponse } from "next/server";
import { LabRecordCreateSchema, LabRecordVerifySchema } from "@/lib/schemas";
import {
  ALLOWED_LAB_DOC_MIMES,
  MAX_LAB_DOC_BYTES,
  validateUploadFile,
  validateUploadSignature,
} from "@/lib/upload";
import { getAdminSession, getStaffSession, recordAuditLog } from "@/lib/auth";
import {
  createLabRecord,
  listLabRecords,
  verifyLabRecord,
} from "@/lib/dataService";
import {
  requireAdminSupabaseClient,
  isDemoDataMode,
  classifyDatabaseError,
} from "@/lib/supabase";

export async function GET(request) {
  try {
    if (!isDemoDataMode()) {
      const { searchParams } = new URL(request.url);
      if (searchParams.get("scope") !== "staff") {
        return NextResponse.json({ records: [], access: "staff_only" });
      }
      if (!(await getStaffSession())) {
        return NextResponse.json({ error: "Staff sign-in is required to view private laboratory records." }, { status: 401 });
      }
    }
    const records = await listLabRecords();
    return NextResponse.json({ records }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[/api/lab-records GET] error:", err);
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
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  let payload;
  let uploadedDoc = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    payload = {
      parameter: String(form.get("parameter") || ""),
      result_value: String(form.get("result_value") || ""),
      unit: String(form.get("unit") || ""),
      tested_at: String(form.get("tested_at") || ""),
      lab_name: String(form.get("lab_name") || ""),
      reference_info: String(form.get("reference_info") || ""),
    };
    const file = form.get("document");
    if (file && typeof file === "object" && "size" in file && file.size > 0) {
      const check = validateUploadFile(file, ALLOWED_LAB_DOC_MIMES, MAX_LAB_DOC_BYTES);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      if (!(await validateUploadSignature(file))) {
        return NextResponse.json({ error: "Document content does not match its declared type." }, { status: 400 });
      }
      uploadedDoc = { file, safeName: check.safeName };
    }
  } else {
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
  }

  const parsed = LabRecordCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let document_path = null;
  let document_mime = null;

  if (uploadedDoc) {
    const objectName = `lab/${Date.now()}-${uploadedDoc.safeName}`;
    document_mime = uploadedDoc.file.type;
    if (!isDemoDataMode()) {
      const admin = requireAdminSupabaseClient();
      const buffer = Buffer.from(await uploadedDoc.file.arrayBuffer());
      const { error: uploadErr } = await admin.storage
        .from("lab-documents")
        .upload(objectName, buffer, { contentType: document_mime, upsert: false });
      if (uploadErr) {
        return NextResponse.json({ error: "Document upload failed" }, { status: 500 });
      }
      document_path = objectName;
    } else {
      document_path = `demo-upload://${objectName}`;
    }
  }

  const record = await createLabRecord(
    { ...parsed.data, document_path, document_mime },
    session.email
  );

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: "lab_record_created",
    target_type: "lab_record",
    target_id: record.id,
    details: { parameter: record.parameter, lab_name: record.lab_name },
  });

  return NextResponse.json({ record }, { status: 201 });
}

export async function PATCH(request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = LabRecordVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload" }, { status: 400 });
  }

  const updated = await verifyLabRecord(parsed.data.id, parsed.data.verified, session.email);
  if (!updated) {
    return NextResponse.json({ error: "Lab record not found" }, { status: 404 });
  }

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: parsed.data.verified ? "lab_record_verified" : "lab_record_unverified",
    target_type: "lab_record",
    target_id: parsed.data.id,
    details: { verified: parsed.data.verified },
  });

  return NextResponse.json({ record: updated });
}
