import { NextResponse } from "next/server";
import { listWqmisSyncHistory } from "@/lib/wqmisService";
import { getStaffSession } from "@/lib/auth";

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const history = await listWqmisSyncHistory(30);
    return NextResponse.json({ history });
  } catch (err) {
    console.error("[/api/wqmis/history] error:", err);
    const missing =
      err?.code === "42P01" ||
      err?.code === "PGRST205" ||
      /could not find the table|does not exist/i.test(err?.message || "");
    return NextResponse.json(
      {
        error: missing
          ? "WQMIS sync history table is not initialized."
          : "Failed to load WQMIS sync history",
      },
      { status: missing ? 503 : 500 }
    );
  }
}
