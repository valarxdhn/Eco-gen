import crypto from "node:crypto";
import { elapsedMs, logPerformance, startTimer } from "./performance.js";
import { BIS_LIMITS } from "./wqmisNormalizer.js";

export const WQMIS_BASE_URL = "https://ejalshakti.gov.in/WQMIS";
const WQMIS_AES_KEY = Buffer.from("8080808080808080", "utf8");
const DEFAULT_TIMEOUT_MS = 20000;
const DEFAULT_RATE_LIMIT_MS = 200;

export function enCriptedAES(value) {
  const cipher = crypto.createCipheriv("aes-128-cbc", WQMIS_AES_KEY, WQMIS_AES_KEY);
  return Buffer.concat([cipher.update(String(value ?? ""), "utf8"), cipher.final()]).toString("base64");
}

export const WQMIS_REPORTS = {
  WQ1: { code: "WQ1", name: "PWS Infrastructure & Delivery Point", path: "/Report/Report_L" },
  WQ2: { code: "WQ2", name: "Remedial Action & Lab Sample Details", path: "/Report/Report_remedial" },
  WQ3: { code: "WQ3", name: "Laboratory Management & Accreditation", path: "/Report/Report_lab" },
  WQ4: { code: "WQ4", name: "Parameter-wise Laboratory Testing", path: "/Report/Report_p" },
  WQ5: { code: "WQ5", name: "FTK Testing in Villages", path: "/Report/rpt_ftk_testing_village" },
  WQ6: { code: "WQ6", name: "Contaminant-wise Village Details", path: "/Report/Contaminantwise" },
  L2: { code: "L2", name: "Laboratory Testing Data", path: "/Report/Labtesting_source_deleivery" },
};

export const WQMIS_STATES = [
  { id: "15", name: "Karnataka" }, { id: "16", name: "Kerala" },
  { id: "20", name: "Jharkhand" }, { id: "27", name: "Maharashtra" },
  { id: "33", name: "Tamil Nadu" }, { id: "09", name: "Uttar Pradesh" },
  { id: "10", name: "Bihar" }, { id: "21", name: "Odisha" },
  { id: "08", name: "Rajasthan" }, { id: "24", name: "Gujarat" },
];

const sleep = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

async function fetchWithRetry(url, options = {}, retries = 2, timeoutMs = DEFAULT_TIMEOUT_MS) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const startedAt = startTimer();
    try {
      const res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });
      logPerformance("government_request", {
        route: "jjm_wqmis",
        status: res.ok ? "ok" : "error",
        http_status: res.status,
        attempt: attempt + 1,
        retry_count: attempt,
        duration_ms: elapsedMs(startedAt),
      });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status} from ${url}`);
    } catch (err) {
      logPerformance("government_request", {
        route: "jjm_wqmis",
        status: "error",
        timeout: err?.name === "TimeoutError",
        attempt: attempt + 1,
        retry_count: attempt,
        duration_ms: elapsedMs(startedAt),
      });
      lastErr = err;
    }
    if (attempt < retries) {
      await sleep(Math.min(5000, 600 * (2 ** attempt)));
    }
  }
  throw lastErr;
}

function extractCookies(res) {
  const list = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [res.headers.get("set-cookie")].filter(Boolean);
  return list.map((c) => c.split(";")[0]).filter(Boolean).join("; ");
}

/**
 * Initialize an anonymous public ASP.NET MVC session + antiforgery token
 * from the WQMIS report page.
 */
export async function initWqmisSession(
  pagePath = "/Report/Report_remedial",
  partialPath = "/Report/Load_remeidalRpt",
  partialParams = { type: "1" }
) {
  const pageRes = await fetchWithRetry(`${WQMIS_BASE_URL}${pagePath}`, {
    headers: { "User-Agent": "EcoGeneWatch/1.0 (Public Water Quality Sync)", Accept: "text/html" },
  });
  const cookieHeader = extractCookies(pageRes);
  const html = await pageRes.text();
  const token = html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/i)?.[1] || "";

  if (partialPath) {
    await fetchWithRetry(`${WQMIS_BASE_URL}${partialPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "EcoGeneWatch/1.0 (Public Water Quality Sync)",
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      body: new URLSearchParams(partialParams),
    });
  }

  return { cookieHeader, token, referer: `${WQMIS_BASE_URL}${pagePath}` };
}

/**
 * Retrieve the list of districts for a given state ID from WQMIS.
 */
export async function fetchWqmisDistricts(stateId, session) {
  const res = await fetchWithRetry(`${WQMIS_BASE_URL}/Common/District_Bind_without_session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Requested-With": "XMLHttpRequest",
      Referer: session.referer,
      ...(session.cookieHeader ? { Cookie: session.cookieHeader } : {}),
    },
    body: new URLSearchParams({
      state_id: enCriptedAES(stateId),
      ...(session.token ? { __RequestVerificationToken: session.token } : {}),
    }),
  });
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data
    .filter((d) => String(d.JJM_DistrictId || "").trim() && Number(d.JJM_DistrictId) > 0)
    .map((d) => ({ id: String(d.JJM_DistrictId).trim(), name: String(d.DistrictName || "").trim() }));
}

async function postWqmisDataTable(path, session, params, { start = 0, length = 50, orderColName = "StateName" } = {}) {
  const body = new URLSearchParams({
    draw: "1",
    start: String(start),
    length: String(length),
    "order[0][column]": "1",
    "order[0][dir]": "asc",
    "search[value]": "",
    "search[regex]": "false",
    "columns[1][data]": orderColName,
    "columns[1][name]": orderColName,
    ...params,
  });

  const res = await fetchWithRetry(`${WQMIS_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Requested-With": "XMLHttpRequest",
      Referer: session.referer,
      ...(session.cookieHeader ? { Cookie: session.cookieHeader } : {}),
    },
    body,
  });
  const text = await res.text();
  if (!text.trim().startsWith("{")) {
    throw new Error(`WQMIS ${path} returned non-JSON response (len=${text.length})`);
  }
  return JSON.parse(text);
}

export async function getKarnatakaVillageReport(year) {
  const session = await initWqmisSession();
  const filters = {fy:year, stid:15, dtid:0, blid:0, gpid:0, schemetype:1, typeid:2, delivery_point_check:1};
  const report = await postWqmisDataTable("/Report/get_both_structure_delivery_remedial", session,
    Object.fromEntries(Object.entries(filters).map(([key,value])=>[key,enCriptedAES(value)])),
    {length:50,orderColName:"DistrictName"});
  if (Number(report.recordsTotal) !== 31 || report.data?.length !== 31) throw new Error("Incomplete Karnataka district summary");
  return report.data;
}

/**
 * Parse DD/MM/YYYY date string from WQMIS into ISO YYYY-MM-DD without inventing dates.
 */
export function parseWqmisDmyDate(val) {
  const s = String(val ?? "").trim();
  if (!s) return null;
  const match = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const [, dd, mm, yyyy] = match;
    const day = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    const parsed = new Date(`${day}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day ? day : null;
  }
  return null;
}

/**
 * Parse "15.659637/ 75.188776" into { latitude, longitude } or nulls for "-/ -".
 */
export function parseWqmisLatLong(val) {
  const s = String(val ?? "").trim();
  if (!s || s === "-/ -" || s === "-/-") return { latitude: null, longitude: null };
  const parts = s.split("/").map((p) => Number(p.trim()));
  if (parts.length === 2 && Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180 && parts[0] !== 0 && parts[1] !== 0) {
    return { latitude: parts[0], longitude: parts[1] };
  }
  return { latitude: null, longitude: null };
}

/**
 * Parse WQMIS ParameterName string:
 * e.g. " Colour (Hazen units) : 5.000, Turbidity (NTU) : 0.800, pH (NA) : 8.050, TDS (mg/l) : 530.000"
 */
export function parseWqmisParameterString(paramStr) {
  const raw = String(paramStr ?? "").trim();
  if (!raw) return [];
  const results = [];
  for (const token of raw.split(",")) {
    const item = token.trim();
    if (!item) continue;
    const withUnit = item.match(/^(.+?)\s*\(([^()]+)\)\s*:\s*(.+)$/);
    if (withUnit) {
      const name = withUnit[1].trim();
      const rawUnit = withUnit[2].trim();
      const unit = rawUnit.toUpperCase() === "NA" ? "" : rawUnit;
      const rawValue = withUnit[3].trim();
      const num = Number(rawValue.replace(/,/g, ""));
      results.push({
        name,
        unit,
        rawValue,
        numericValue: Number.isFinite(num) ? num : null,
      });
      continue;
    }
    const noUnit = item.match(/^(.+?)\s*:\s*(.+)$/);
    if (noUnit) {
      const name = noUnit[1].trim();
      const rawValue = noUnit[2].trim();
      const num = Number(rawValue.replace(/,/g, ""));
      results.push({
        name,
        unit: "",
        rawValue,
        numericValue: Number.isFinite(num) ? num : null,
      });
    }
  }
  return results;
}

function mapParameterToCoreField(paramName) {
  const n = paramName.toLowerCase();
  if (n === "ph" || n.startsWith("ph ")) return "ph";
  if (n.startsWith("tds") || n.includes("total dissolved solids")) return "tds";
  if (n.startsWith("turbidity")) return "turbidity";
  if (n.startsWith("fluoride")) return "fluoride";
  if (n.startsWith("nitrate")) return "nitrate";
  if (n.startsWith("arsenic")) return "arsenic";
  if (n.startsWith("iron")) return "iron";
  if (n.startsWith("chloride")) return "chloride";
  if (n.includes("residual chlorine")) return "residual_chlorine";
  if (n.includes("e. coli") || n.includes("ecoli") || n.includes("coliform")) return "bacteriological_result";
  return null;
}

function computeContaminationStatus(core, additionalParams, { pType, remedialDate, remedialRemarks }) {
  // Check BIS IS 10500:2012 permissible limits on measured parameters
  const exceeds =
    (core.ph !== null && (core.ph < 6.5 || core.ph > 8.5)) ||
    (core.tds !== null && core.tds > BIS_LIMITS.tds.permissible) ||
    (core.turbidity !== null && core.turbidity > BIS_LIMITS.turbidity.permissible) ||
    (core.fluoride !== null && core.fluoride > BIS_LIMITS.fluoride.permissible) ||
    (core.nitrate !== null && core.nitrate > BIS_LIMITS.nitrate.permissible) ||
    (core.arsenic !== null && core.arsenic > BIS_LIMITS.arsenic.permissible) ||
    (core.iron !== null && core.iron > BIS_LIMITS.iron.permissible) ||
    (core.chloride !== null && core.chloride > BIS_LIMITS.chloride.permissible) ||
    (core.residual_chlorine !== null && core.residual_chlorine > BIS_LIMITS.residual_chlorine.permissible) ||
    (core.bacteriological_result !== null &&
      /(present|positive|detected|fail)/i.test(core.bacteriological_result) &&
      !/not\s+detected/i.test(core.bacteriological_result));

  if (exceeds || pType === "7" || pType === "8" || Boolean(remedialDate) || Boolean(remedialRemarks)) {
    return "contaminated";
  }

  // Only classify as "safe" when all 9 core parameters + bacteriological are measured and within limits
  const fullPanel = [
    core.ph, core.tds, core.turbidity, core.fluoride, core.nitrate,
    core.arsenic, core.iron, core.chloride, core.residual_chlorine,
  ].every((v) => v !== null) && Boolean(core.bacteriological_result);

  return fullPanel ? "safe" : "unknown";
}

/**
 * Normalize one WQ2 sample row into EcoGene Watch's wqmis_normalized_records shape.
 */
export function normalizeWq2SampleRow(sampleRow, villageRow, { state, financialYear, pType }) {
  const sampleId = String(sampleRow.SampleId || "").trim();
  const testingDate = parseWqmisDmyDate(sampleRow.s_report_approval_action_time);
  const collectionDate = parseWqmisDmyDate(sampleRow.sample_collection_time);
  const parsedParams = parseWqmisParameterString(sampleRow.ParameterName);

  if (!sampleId && !testingDate && parsedParams.length === 0) {
    return { ok: false, error: "Sample row missing SampleId, testing date, and parameters" };
  }
  if (parsedParams.length === 0) {
    return { ok: false, error: `Sample ${sampleId || "unknown"} has no measured parameters` };
  }

  const core = {
    ph: null,
    tds: null,
    turbidity: null,
    fluoride: null,
    nitrate: null,
    arsenic: null,
    iron: null,
    chloride: null,
    residual_chlorine: null,
    bacteriological_result: null,
  };

  for (const p of parsedParams) {
    const field = mapParameterToCoreField(p.name);
    if (!field) continue;
    if (field === "bacteriological_result") {
      core.bacteriological_result = p.rawValue;
    } else if (p.numericValue !== null) {
      core[field] = p.numericValue;
    }
  }

  const { latitude, longitude } = parseWqmisLatLong(sampleRow.Lat_Long);
  const remedialDate = parseWqmisDmyDate(sampleRow.remedial_action_date);
  const remedialRemarks = String(sampleRow.remedial_action_remarks || "").trim();
  const contaminationStatus = computeContaminationStatus(core, parsedParams, {
    pType,
    remedialDate,
    remedialRemarks,
  });

  const district = String(villageRow?.DistrictName || "").trim();
  const block = String(villageRow?.BlockName || "").trim();
  const gramPanchayat = String(villageRow?.PanchayatName || "").trim();
  const village = String(villageRow?.VillageName || sampleRow.HabitationName || "").trim();
  const villageCode = villageRow?.VillageId ? String(villageRow.VillageId) : "";

  const sourceRecordId = sampleId
    ? `wq2:${sampleId}`
    : `wq2:${crypto.createHash("sha256").update(`${state}|${district}|${village}|${testingDate}|${sampleRow.sample_sourceName || ""}`).digest("hex").slice(0, 24)}`;

  return {
    ok: true,
    record: {
      source: "JJM_WQMIS",
      report_type: "WQ2",
      source_record_id: sourceRecordId,
      state,
      district,
      block,
      gram_panchayat: gramPanchayat,
      village,
      village_code: villageCode,
      water_source_type: String(sampleRow.sample_sourceName || "").trim(),
      sample_id: sampleId,
      laboratory_name: String(sampleRow.labname || "").trim(),
      testing_date: testingDate,
      sample_collection_date: collectionDate,
      financial_year: financialYear,
      latitude,
      longitude,
      remedial_action_date: remedialDate,
      remedial_action_remarks: remedialRemarks,
      additional_parameters: parsedParams,
      ...core,
      contamination_status: contaminationStatus,
      acceptable_limit: null,
      permissible_limit: null,
      raw_data: {
        endpoint: "Report/get_both_structure_delivery_list_sample",
        financial_year: financialYear,
        p_type: pType,
        sample_collection_date: collectionDate,
        remedial_action_date: remedialDate,
        remedial_action_remarks: remedialRemarks,
        latitude,
        longitude,
        additional_parameters: parsedParams,
        village_row: villageRow || null,
        sample_row: sampleRow,
        retrieved_at: new Date().toISOString(),
      },
    },
  };
}

/**
 * Retrieve genuine sample-level laboratory testing records from JJM WQMIS (WQ2).
 * Supports controlled pagination, rate limiting, retries, timeouts, and incremental filtering.
 */
export async function collectWqmisReport({
  reportType = "WQ2",
  state = "Karnataka",
  district = "",
  financialYear = "2025-2026",
  pType = "7", // "7" = contaminated villages, "6" = tested villages, "8" = remedial villages
  maxVillages = 15,
  maxSamples = 100,
  rateLimitMs = DEFAULT_RATE_LIMIT_MS,
  existingRecordIds = null,
} = {}) {
  const spec = WQMIS_REPORTS[reportType];
  if (!spec) throw new Error(`Unsupported WQMIS report type: ${reportType}`);

  const stateEntry = WQMIS_STATES.find((item) => item.name.toLowerCase() === state.toLowerCase());
  if (!stateEntry) {
    return {
      status: "failed",
      failureReason: "unsupported_state",
      reportType,
      financialYear,
      pageUrl: `${WQMIS_BASE_URL}${spec.path}`,
      districtsDiscovered: 0,
      records: [],
      failed: [],
      message: `State "${state}" is not mapped in WQMIS_STATES.`,
    };
  }

  if (reportType !== "WQ2") {
    return {
      status: "fallback_required",
      failureReason: reportType === "WQ5" ? "aggregate_ftk_only" : "unsupported_sample_collector",
      reportType,
      financialYear,
      pageUrl: `${WQMIS_BASE_URL}${spec.path}`,
      districtsDiscovered: 0,
      records: [],
      failed: [],
      message: reportType === "WQ5" ? "WQ5 provides village-level FTK aggregate counts." :
        `${reportType} requires its report-specific export or synchronization script.`,
    };
  }

  let session;
  let districts = [];
  try {
    session = await initWqmisSession("/Report/Report_remedial", "/Report/Load_remeidalRpt", { type: "1" });
    districts = await fetchWqmisDistricts(stateEntry.id, session);
  } catch (err) {
    return {
      status: "failed",
      failureReason: "request_failed",
      reportType,
      financialYear,
      pageUrl: `${WQMIS_BASE_URL}${spec.path}`,
      districtsDiscovered: 0,
      records: [],
      failed: [],
      message: `Could not initialize WQMIS session: ${err?.message || err}`,
    };
  }

  // Pick target district(s)
  let targetDistricts = districts;
  if (district) {
    const matched = districts.filter((d) => d.name.toLowerCase().includes(district.toLowerCase()));
    if (matched.length === 0) {
      return {
        status: "failed",
        failureReason: "district_not_found",
        reportType,
        financialYear,
        pageUrl: `${WQMIS_BASE_URL}${spec.path}`,
        districtsDiscovered: districts.length,
        records: [],
        failed: [],
        message: `District "${district}" not found in ${state}.`,
      };
    }
    targetDistricts = matched;
  } else {
    // Query summary first to pick districts that actually have tested/contaminated villages
    try {
      const summary = await postWqmisDataTable(
        "/Report/get_both_structure_delivery_remedial",
        session,
        {
          fy: enCriptedAES(financialYear),
          stid: enCriptedAES(stateEntry.id),
          dtid: enCriptedAES("0"),
          blid: enCriptedAES("0"),
          gpid: enCriptedAES("0"),
          schemetype: enCriptedAES("1"),
          typeid: enCriptedAES("2"),
          delivery_point_check: enCriptedAES("1"),
        },
        { length: 50, orderColName: "DistrictName" }
      );
      const rows = Array.isArray(summary.data) ? summary.data : [];
      const active = rows.filter((r) =>
        pType === "7" ? r.Noofvillagescontaminated > 0 : r.Noofvillagestested > 0
      );
      if (active.length > 0) {
        targetDistricts = active.slice(0, 3).map((r) => ({
          id: String(r.DistrictId),
          name: String(r.DistrictName || "").trim(),
        }));
      } else {
        targetDistricts = districts.slice(0, 1);
      }
    } catch {
      targetDistricts = districts.slice(0, 1);
    }
  }

  const records = [];
  const failed = [];
  const seenSampleIds = new Set();
  let villagesProcessed = 0;

  for (const dist of targetDistricts) {
    if (villagesProcessed >= maxVillages || records.length >= maxSamples) break;

    // Paginate village list for this district
    const pageLen = 25;
    for (let start = 0; villagesProcessed < maxVillages && records.length < maxSamples; start += pageLen) {
      await sleep(rateLimitMs);
      let villagePage;
      try {
        villagePage = await postWqmisDataTable(
          "/Report/get_both_structure_delivery_remedial_list_detail",
          session,
          {
            p_type: enCriptedAES(pType),
            finY: enCriptedAES(financialYear),
            stid: enCriptedAES(stateEntry.id),
            dtid: enCriptedAES(dist.id),
            blid: enCriptedAES("0"),
            gpid: enCriptedAES("0"),
            villid: enCriptedAES("0"),
            schemetype: enCriptedAES("1"),
            typeid: enCriptedAES("2"),
            dp: enCriptedAES("1"),
          },
          { start, length: pageLen, orderColName: "BlockName" }
        );
      } catch (err) {
        failed.push({
          report_type: reportType,
          raw_data: { district: dist, start, pType, financialYear },
          error_message: `Village list fetch failed: ${err?.message || err}`,
        });
        break;
      }

      const villages = Array.isArray(villagePage.data) ? villagePage.data : [];
      if (villages.length === 0) break;

      for (const v of villages) {
        if (villagesProcessed >= maxVillages || records.length >= maxSamples) break;
        villagesProcessed++;

        const samplePageLen = 25;
        for (let sStart = 0; records.length < maxSamples; sStart += samplePageLen) {
          await sleep(rateLimitMs);
          let samplePage;
          try {
            samplePage = await postWqmisDataTable(
              "/Report/get_both_structure_delivery_list_sample",
              session,
              {
                p_type: enCriptedAES(pType),
                finY: enCriptedAES(financialYear),
                stid: enCriptedAES(stateEntry.id),
                dtid: enCriptedAES(String(v.DistrictId || dist.id)),
                blid: enCriptedAES(String(v.BlockId || 0)),
                gpid: enCriptedAES(String(v.GramPanchayatId || 0)),
                villid: enCriptedAES(String(v.VillageId || 0)),
                schemetype: enCriptedAES("1"),
                typeid: enCriptedAES("2"),
                dp: enCriptedAES("1"),
                SourceId: enCriptedAES("0"),
              },
              { start: sStart, length: samplePageLen, orderColName: "HabitationName" }
            );
          } catch (err) {
            failed.push({
              report_type: reportType,
              raw_data: { village: v, sStart, pType, financialYear },
              error_message: `Sample list fetch failed: ${err?.message || err}`,
            });
            break;
          }

          const sampleRows = Array.isArray(samplePage.data) ? samplePage.data : [];
          if (sampleRows.length === 0) break;

          for (const sRow of sampleRows) {
            if (records.length >= maxSamples) break;
            const norm = normalizeWq2SampleRow(sRow, v, { state: stateEntry.name, financialYear, pType });
            if (!norm.ok) {
              failed.push({
                report_type: reportType,
                raw_data: { village: v, sample: sRow },
                error_message: norm.error,
              });
              continue;
            }
            if (seenSampleIds.has(norm.record.source_record_id)) continue;
            if (existingRecordIds && existingRecordIds.has(norm.record.source_record_id)) continue;
            seenSampleIds.add(norm.record.source_record_id);
            records.push(norm.record);
          }

          if (sampleRows.length < samplePageLen) break;
        }
      }

      if (villages.length < pageLen) break;
    }
  }

  return {
    status: records.length > 0 ? (failed.length > 0 ? "partial" : "success") : (failed.length > 0 ? "failed" : "success"),
    failureReason: null,
    reportType,
    financialYear,
    pageUrl: `${WQMIS_BASE_URL}${spec.path}`,
    stateVerified: true,
    districtsDiscovered: districts.length,
    villagesProcessed,
    records,
    failed,
    message: `Retrieved ${records.length} genuine WQMIS sample record(s) across ${villagesProcessed} village(s) in ${state}${district ? ` (${district})` : ""} for FY ${financialYear}.`,
  };
}
