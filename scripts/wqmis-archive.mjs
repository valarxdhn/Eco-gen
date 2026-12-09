import { isDeepStrictEqual } from "node:util";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

export async function archiveWqmisRows(reportType, rows) {
  const db = requireAdminSupabaseClient();
  const source = "JJM_WQMIS";
  const records = rows.map(row => ({ ...row, source, report_type: reportType }));
  const { data: inserted, error } = await db.from("wqmis_raw_records")
    .upsert(records, { onConflict: "source,report_type,source_record_id", ignoreDuplicates: true })
    .select("source_record_id");
  if (error) throw new Error(`${reportType} archive failed (${error.code}) ${error.message}`);
  const { data, error: verificationError } = await db.from("wqmis_raw_records")
    .select("source_record_id,raw_data").eq("source", source).eq("report_type", reportType)
    .in("source_record_id", rows.map(row => row.source_record_id));
  if (verificationError) throw new Error(`${reportType} verification failed (${verificationError.code}) ${verificationError.message}`);
  const stored = new Map(data.map(row => [row.source_record_id, row.raw_data]));
  if (stored.size !== rows.length || rows.some(row => !isDeepStrictEqual(stored.get(row.source_record_id), row.raw_data))) {
    throw new Error(`${reportType} archived rows differ from the checked source report`);
  }
  return { verified: stored.size, inserted: inserted.length, existing: stored.size - inserted.length };
}
