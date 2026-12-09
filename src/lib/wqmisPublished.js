import snapshot from "../../data/official/wqmis-karnataka-2026-12-08.json" with { type: "json" };
import latest from "../../data/official/wqmis-karnataka-2026-27.json" with { type: "json" };
import wq4Snapshot from "../../data/official/wqmis-karnataka-2026-27-wq4.json" with { type: "json" };
import { ACTIVE_WATER_SCOPE, canonicalDistrict } from "./karnatakaScope.js";

export const districtFields = {
  WQ1: { title: "Source testing", fields: { sources: "Listed sources", planned: "Tests planned", achieved: "Tests achieved" } },
  WQ2: { title: "Storage structure testing", fields: { storage_structures: "Listed storage structures", storage_tested: "Structures tested", storage_contaminated: "Reported contaminated", storage_remediated: "Remedial actions reported" } },
  WQ5: { title: "Village testing, all modes", fields: { villages: "Listed villages", villages_tested: "Villages tested", samples_tested: "Reported test entries" } },
};

export function validateDistrictReport(report, fields) {
  if (!Array.isArray(report?.records) || report.records.length !== 31 ||
      new Set(report.records.map(row => row.district_id)).size !== 31 ||
      new Set(report.records.map(row => canonicalDistrict(row.district))).size !== 31 ||
      report.records.some(row => !canonicalDistrict(row.district) || !/^\d+$/.test(row.district_id))) return false;
  return fields.every(key => {
    const values = report.records.map(row => row.metrics?.[key]);
    return values.every(value => Number.isSafeInteger(value) && value >= 0) &&
      values.reduce((sum, value) => sum + value, 0) === report.totals?.[key];
  });
}

export function loadDistrictReports(data) {
  if (data.state !== ACTIVE_WATER_SCOPE.state || data.financial_year !== ACTIVE_WATER_SCOPE.financialYear) return null;
  const reports = data.reports;
  if (!Object.entries(districtFields).every(([code, section]) => validateDistrictReport(reports?.[code], Object.keys(section.fields)))) return null;
  const reference = new Map(reports.WQ1.records.map(row => [row.district_id, canonicalDistrict(row.district)]));
  if (!Object.keys(districtFields).every(code => reports[code].records.every(row => reference.get(row.district_id) === canonicalDistrict(row.district)))) return null;
  return reports;
}

export const captureDay = snapshot.captured_on;
export const districtReports = loadDistrictReports(snapshot);
export const districtCoverage = districtReports ? districtReports.WQ1.records.map(row => ({
  id: row.district_id,
  name: canonicalDistrict(row.district),
  ...Object.fromEntries(Object.keys(districtFields).map(code => [code, districtReports[code].records.find(record => record.district_id === row.district_id).metrics])),
})) : [];

export function loadWq4Parameters(data, districts = districtCoverage) {
  if (data.state !== ACTIVE_WATER_SCOPE.state || data.financial_year !== ACTIVE_WATER_SCOPE.financialYear ||
      !Array.isArray(data.parameters) || !data.parameters.length || data.failures?.length) return null;
  const geography = new Map(districts.map(({ id, name }) => [id, canonicalDistrict(name)]));
  const fields = ["sources", "water_treatment_plants", "storage_structures", "villages", "schools", "anganwadi_centres"];
  if (geography.size !== 31 || new Set(data.parameters.map(item => item.id)).size !== data.parameters.length) return null;
  for (const parameter of data.parameters) {
    if (!parameter.name || parameter.records_total !== 31 ||
        !validateDistrictReport(parameter, fields) ||
        parameter.records.some(row => geography.get(row.district_id) !== canonicalDistrict(row.district))) return null;
  }
  return data;
}

export const wq4Parameters = loadWq4Parameters(wq4Snapshot);

const labReport = latest.laboratory_snapshot;
export const laboratoryDirectory = latest.state === ACTIVE_WATER_SCOPE.state && validateDistrictReport(labReport, ["laboratories", "accredited_laboratories"]) ? labReport : null;
export const laboratoryCapture = latest.captured_on;
const labTesting = latest.laboratory_testing_snapshot;
export const laboratoryTesting = latest.state === ACTIVE_WATER_SCOPE.state &&
  latest.financial_year === ACTIVE_WATER_SCOPE.financialYear &&
  validateDistrictReport(labTesting, ["samples_submitted", "samples_received", "samples_tested"]) ? labTesting : null;
export const districtTable = districtCoverage.map(row => ({
  id: row.id, name: row.name, sourceTests: row.WQ1.achieved, storage: row.WQ2.storage_tested, villages: row.WQ5.villages_tested,
}));
