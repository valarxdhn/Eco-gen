export async function writeAudit(admin, entry) {
  const result = await admin.from("audit_logs").insert(entry);
  if (!result || result.error) throw new Error("Audit write failed");
  return entry;
}
