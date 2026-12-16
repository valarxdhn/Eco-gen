import { setTimeout as pause } from "node:timers/promises";
import { enCriptedAES, WQMIS_BASE_URL, normalizeWq2SampleRow, parseWqmisDmyDate } from "../src/lib/wqmisCollector.js";

const endpoint = WQMIS_BASE_URL + "/Report/Get_lab_source_list_details";
export const columns = ["0", "StateName", "DistrictName", "BlockName", "Grampanchayat", "Village", "sample_sourceName",
  "SampleId", "labname", "sample_collection_time", "s_report_approval_action_time", "Status",
  "Contaminated_parameters", "chemical_parameter", "bact_parameter", "Remedial_chem_remarks", "Remedial_bact_remarks"];

export async function fetchDetails(session, year, districtId, block, status, start, pageSize) {
  const body = new URLSearchParams({ draw: "1", start: String(start), length: String(pageSize), "order[0][column]": "1",
    "order[0][dir]": "asc", "search[value]": "", "search[regex]": "false" });
  columns.forEach((column, index) => {
    const properties = { data: column, name: index ? column : "", searchable: "false", orderable: "false",
      "search][value": "", "search][regex": "false" };
    for (const [key, value] of Object.entries(properties)) body.set(`columns[${index}][${key}]`, value);
  });
  for (const [key, value] of Object.entries({ currentstatus: status, fy: year, stid: 15, dtid: districtId,
    blid: block, gpid: 0, villid: 0, catid: 3, subcatid: 1 })) body.set(key, enCriptedAES(value));
  await pause(500);
  const response = await fetch(endpoint, { method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(45_000),
    headers: { Referer: session.referer, Cookie: session.cookieHeader, "X-Requested-With": "XMLHttpRequest" } });
  if (!response.ok) throw Error(`L2 sample endpoint returned HTTP ${response.status}`);
  return response.json();
}


const summaryColumns = ["0", "", "Sample_Submited_online", "Sample_Submited_online_not_received",
  "Sample_Received_labs", "Sample_Received_labs_not_tested", "Sample_tested", "Sample_tested_chem",
  "Sample_tested_bact", "Sample_Inconclusive_testing_res", "Samples_contaminated", "Samples_chemical_contamination",
  "Samples_bacteriological_contamination", "Sample_remedials_contaminated", "Samples_remedial_chemicalcontamination",
  "Samples_remedial_bacteriologicalcontamination"];

export async function householdTotals(session, year, districtId = 0) {
  const body = new URLSearchParams({ draw: "1", start: "0", length: "50", "order[0][column]": "1",
    "order[0][dir]": "asc", "search[value]": "", "search[regex]": "false" });
  summaryColumns.forEach((data, i) => {
    const props = { data, name: i === 0 ? "" : i === 1 ? "StateName" : data,
      searchable: i === 0, orderable: i <= 1, "search][value": "", "search][regex": false };
    for (const [key,value] of Object.entries(props)) body.set(`columns[${i}][${key}]`, value);
  });
  for (const [key,value] of Object.entries({ stid:15, dtid:districtId, blockid:0, gpid:0, villageid:0,
    fin_year:year, catid:3, subcatid:1 })) body.set(key,enCriptedAES(value));
  await pause(600);
  const response = await fetch(WQMIS_BASE_URL + "/Report/Get_lab_source_list", {
    method:"POST", body, redirect:"manual", signal:AbortSignal.timeout(30000),
    headers:{ Referer:session.referer, Cookie:session.cookieHeader, "X-Requested-With":"XMLHttpRequest" },
  });
  if (!response.ok) throw Error("L2 summary HTTP " + response.status);
  const {data,recordsTotal,recordsFiltered} = await response.json();
  if (!Array.isArray(data) || data.length !== Number(recordsTotal) || data.length !== Number(recordsFiltered) ||
      (!districtId && data.length !== 31) || new Set(data.map(r => districtId ? r.BlockId : r.DistrictId)).size !== data.length ||
      data.some(r => r.StateId !== 15 || (districtId && r.DistrictId !== districtId) ||
        !Number.isSafeInteger(r.Sample_tested) || !Number.isSafeInteger(r.Samples_contaminated) ||
        r.Samples_contaminated < 0 || r.Sample_tested < r.Samples_contaminated)) throw Error("Invalid L2 summary");
  return data;
}

export function normalizeHousehold(scope, row, blockName, isContaminated) {
  const year = scope.financial_year;
  const fy = /^(\d{4})-(\d{4})$/.exec(year);
  const text = value => String(value ?? "").normalize("NFC").trim();
  const label = value => text(value).toLowerCase();
  const sampleId = item => text(item.SampleId);
  const testingDate = parseWqmisDmyDate(row.s_report_approval_action_time);
  const sampleDate = testingDate && new Date(testingDate);
  if (label(row.StateName) !== label(scope.state) || label(row.DistrictName) !== label(scope.district) ||
      label(row.BlockName) !== label(blockName) || !text(row.Village) || !text(row.Grampanchayat) ||
      label(row.Status) !== "tested in lab" || !testingDate || !Number.isFinite(sampleDate.getTime()) ||
      !sampleDate.toISOString().startsWith(testingDate) || testingDate < `${fy[1]}-04-01` || testingDate > `${fy[2]}-03-31`) {
    throw Error("L2 geographic scope, tested status or fiscal-year date disagrees with the report");
  }
  const remarks = [row.Remedial_chem_remarks, row.Remedial_bact_remarks].map(text).filter(Boolean).join("\n");
  const { record: measured } = normalizeWq2SampleRow({
    ...row, ParameterName: [row.chemical_parameter, row.bact_parameter].map(text).filter(Boolean).join(", "),
    remedial_action_remarks: remarks,
  }, { DistrictName: row.DistrictName, BlockName: row.BlockName, PanchayatName: row.Grampanchayat,
    VillageName: row.Village }, { state: scope.state, financialYear: year });
  return {
    ...measured, source: "JJM_WQMIS", report_type: "L2", source_record_id: `l2:${sampleId(row)}`, sample_id: sampleId(row),
    state: scope.state, district: text(row.DistrictName), block: text(row.BlockName), village: text(row.Village),
    gram_panchayat: text(row.Grampanchayat), laboratory_name: text(row.labname), testing_date: testingDate,
    sample_collection_date: parseWqmisDmyDate(row.sample_collection_time), financial_year: year,
    contamination_status: isContaminated ? "contaminated" : "unknown", remedial_action_remarks: remarks,
    raw_data: { report_type: "L2", endpoint, category: scope.category, financial_year: year,
      sample_row: Object.fromEntries(columns.slice(1).map(key => [key, row[key] ?? null])) },
  };
}

// District and block IDs from the first pilot. Keep these checks independent of display spelling.
export const pilotRechecks = new Set(["188/2487","213/2648","208/10266","199/10289",
  "199/2557","199/2558","202/2580","690/10256"]);
