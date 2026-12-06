import crypto from "node:crypto";
import { parseHtmlTableRows } from "./wqmisFileParser.js";
import { normalizeWqmisRow } from "./wqmisNormalizer.js";

export const WQMIS_BASE_URL = "https://www.ejalshakti.gov.in/WQMIS";

const WQMIS_AES_KEY = Buffer.from("8080808080808080", "utf8");

export function enCriptedAES(value) {
  const cipher = crypto.createCipheriv("aes-128-cbc", WQMIS_AES_KEY, WQMIS_AES_KEY);
  return Buffer.concat([cipher.update(String(value ?? ""), "utf8"), cipher.final()]).toString(
    "base64"
  );
}

export const WQMIS_REPORTS = {
  WQ1: {
    code: "WQ1",
    name: "PWS Infrastructure & Delivery Point",
    path: "/Report/Report_L",
    exportPath: "/Report/ExportToExcel",
  },
  WQ2: {
    code: "WQ2",
    name: "Remedial Action",
    path: "/Report/Report_remedial",
    exportPath: "/Report/ExportToExcel",
  },
  WQ3: {
    code: "WQ3",
    name: "Laboratory Management",
    path: "/Report/Report_lab",
    exportPath: "/Report/ExportToExcel",
  },
  WQ4: {
    code: "WQ4",
    name: "Parameter-wise Laboratory Testing",
    path: "/Report/Report_p",
    ajaxPath: "/Report/get_report_parameter_wise_list_detail_excel_print/",
    exportPath: "/Report/ExportToExcel",
  },
  WQ5: {
    code: "WQ5",
    name: "FTK Testing",
    path: "/Report/rpt_ftk_testing_village",
    ajaxPath: "/Report/Get_rpt_ftk_testing_village_list_excel_print/",
    exportPath: "/Report/ExportToExcel",
  },
  WQ6: {
    code: "WQ6",
    name: "Contaminant-wise Village Details",
    path: "/Report/Contaminantwise",
    ajaxPath: "/Report/GetContaminantwiseData",
    exportPath: "/Report/ExportToExcel",
  },
};

export const WQMIS_STATES = [
  { id: "15", name: "Karnataka" },
  { id: "16", name: "Kerala" },
  { id: "20", name: "Jharkhand" },
  { id: "27", name: "Maharashtra" },
  { id: "33", name: "Tamil Nadu" },
  { id: "09", name: "Uttar Pradesh" },
  { id: "10", name: "Bihar" },
  { id: "21", name: "Odisha" },
  { id: "08", name: "Rajasthan" },
  { id: "24", name: "Gujarat" },
];

async function fetchWithRetry(url, options = {}, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/**
 * Retrieve publicly accessible WQMIS report page data with polite rate limiting.
 * Discovers CSRF token, state options, and any server-rendered HTML tables.
 * If the report requires client-side enCriptedAES() drill-down for village-level rows,
 * returns status="fallback_required" so the admin can upload the ExportToExcel file directly.
 */
export async function collectWqmisReport({
  reportType = "WQ4",
  state = "Karnataka",
  district = "",
  financialYear = "2025-2026",
}) {
  const spec = WQMIS_REPORTS[reportType];
  if (!spec) {
    throw new Error(`Unsupported WQMIS report type: ${reportType}`);
  }

  const pageUrl = `${WQMIS_BASE_URL}${spec.path}`;
  let res;
  try {
    res = await fetchWithRetry(pageUrl, {
      headers: {
        "User-Agent": "EcoGeneWatch/1.0 (Community Water Telemetry)",
        Accept: "text/html",
      },
    });
  } catch (err) {
    return {
      status: "failed",
      failureReason: "request_failed",
      reportType,
      financialYear,
      pageUrl,
      districtsDiscovered: 0,
      records: [],
      failed: [],
      message: `HTTP request to ${pageUrl} failed (${err?.message || "network error"}). Use the Bulk Importer with a downloaded WQMIS Excel/CSV file.`,
    };
  }

  const html = await res.text();
  const hasToken = /__RequestVerificationToken/.test(html);
  const usesAesParams = /enCriptedAES/.test(html);
  const tokenMatch = html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/i);
  const token = tokenMatch ? tokenMatch[1] : "";
  const cookies = (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");

  const stateEntry = WQMIS_STATES.find((s) => s.name.toLowerCase() === state.toLowerCase());
  const stateId = stateEntry ? stateEntry.id : "15";

  // 1. Discover live districts via Common/District_Bind_without_session using AES-128-CBC
  let districtsDiscovered = 0;
  let matchedDistrictId = " ";
  try {
    const dRes = await fetchWithRetry(`${WQMIS_BASE_URL}/Common/District_Bind_without_session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookies,
      },
      body: new URLSearchParams({
        state_id: enCriptedAES(stateId),
        __RequestVerificationToken: token,
      }),
    });
    const dJson = await dRes.json().catch(() => []);
    if (Array.isArray(dJson)) {
      const validDistricts = dJson.filter((d) => String(d.JJM_DistrictId || "").trim());
      districtsDiscovered = validDistricts.length;
      if (district) {
        const hit = validDistricts.find((d) =>
          String(d.DistrictName || "").toLowerCase().includes(district.toLowerCase())
        );
        if (hit) matchedDistrictId = String(hit.JJM_DistrictId);
      }
    }
  } catch {
    // Continue to report extraction
  }

  // 2. For WQ4, attempt the official Load_ParameterRpt + get_Report_Parameter_wise JSON endpoint
  let rows = [];
  if (reportType === "WQ4") {
    try {
      const lpRes = await fetchWithRetry(`${WQMIS_BASE_URL}/Report/Load_ParameterRpt`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookies },
        body: new URLSearchParams({ type: "1" }),
      });
      const lpCookies = (lpRes.headers.getSetCookie?.() || [])
        .map((c) => c.split(";")[0])
        .join("; ");
      const allCookies = [cookies, lpCookies].filter(Boolean).join("; ");

      const dataRes = await fetchWithRetry(`${WQMIS_BASE_URL}/Report/get_Report_Parameter_wise`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Referer: pageUrl,
          Cookie: allCookies,
        },
        body: new URLSearchParams({
          fy: enCriptedAES(financialYear),
          stid: enCriptedAES(stateId),
          dtid: enCriptedAES(matchedDistrictId),
          blid: enCriptedAES(""),
          gpid: enCriptedAES(""),
          ParameterId: enCriptedAES("11"),
          draw: "1",
          start: "0",
          length: "50",
        }),
      });
      const contentType = dataRes.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const json = await dataRes.json().catch(() => null);
        if (json && Array.isArray(json.data)) {
          if (json.data.length === 0) {
            return {
              status: "failed",
              failureReason: "no_records",
              reportType,
              financialYear,
              pageUrl,
              hasToken,
              usesAesParams,
              districtsDiscovered,
              records: [],
              failed: [],
              message: `${reportType} (${financialYear}) returned 0 rows for ${state}${district ? ` / ${district}` : ""}.`,
            };
          }
          rows = json.data;
        }
      }
    } catch {
      // Fall through to HTML table check
    }
  }

  // 3. Fallback to any server-rendered HTML table present
  if (rows.length === 0) {
    const parsed = parseHtmlTableRows(html);
    rows = parsed.rows;
  }

  const normalized = [];
  const failed = [];
  for (const row of rows) {
    const out = normalizeWqmisRow(row, {
      reportType,
      stateFallback: state,
    });
    if (out.ok) normalized.push(out.record);
    else failed.push({ raw_data: row, error_message: out.error });
  }

  if (rows.length > 0 && normalized.length === 0) {
    return {
      status: "failed",
      failureReason: "parse_failed",
      reportType,
      financialYear,
      pageUrl,
      hasToken,
      usesAesParams,
      districtsDiscovered,
      records: [],
      failed,
      message: `${reportType} returned ${rows.length} row(s), but none could be parsed into the ${reportType} schema.`,
    };
  }

  if (normalized.length === 0) {
    return {
      status: "fallback_required",
      failureReason: "session_required",
      reportType,
      financialYear,
      pageUrl,
      hasToken,
      usesAesParams,
      districtsDiscovered,
      records: [],
      failed,
      message: `Connected to ejalshakti.gov.in (${districtsDiscovered} ${state} districts verified), but ${reportType} (${financialYear}) sample tables require an interactive browser session. Export the Excel/CSV on ${pageUrl} and upload it in Bulk Import.`,
    };
  }

  return {
    status: "success",
    failureReason: "success",
    reportType,
    financialYear,
    pageUrl,
    hasToken,
    usesAesParams,
    districtsDiscovered,
    records: normalized,
    failed,
    message: `Extracted ${normalized.length} public row(s) from ${reportType} (${financialYear}).`,
  };
}
