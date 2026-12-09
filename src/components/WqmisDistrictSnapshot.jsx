import { connection } from "next/server";
import { isDemoDataMode, isSupabaseConfigured, publicReadClient, requireAdminSupabaseClient } from "@/lib/supabase";
import snapshot from "../../data/official/wqmis-karnataka-2026-27.json";
import parameterSnapshot from "../../data/official/wqmis-karnataka-2026-27-wq4.json";

const formatCount = new Intl.NumberFormat("en-IN").format;
const geographyCapturedOn = "2026-12-08";
const deliveryLabels = { village: "Villages", school: "Schools", anganwadi: "Anganwadi centres" };
const parameterColumns = {
  sources: "Sources", water_treatment_plants: "Water treatment plants", storage_structures: "Storage structures",
  villages: "Villages", schools: "Schools", anganwadi_centres: "Anganwadi centres",
};

async function loadPublishedReports() {
  if (isDemoDataMode() || !isSupabaseConfigured()) return null;
  await connection();
  const { data, error } = await publicReadClient()
    .from("wqmis_district_snapshots")
    .select("report_type,district_id,district,metrics,source_sha256")
    .eq("state", snapshot.state)
    .eq("financial_year", snapshot.financial_year)
    .eq("captured_on", snapshot.captured_on)
    .abortSignal(AbortSignal.timeout(4000));
  if (error || !data) return null;

  const rows = new Map(data.map(record => [`${record.report_type}:${record.district_id}`, record]));
  const reports = {};
  for (const [type, report] of Object.entries(snapshot.reports)) {
    const records = [];
    for (const expected of report.records) {
      const stored = rows.get(`${type}:${expected.district_id}`);
      if (stored?.district !== expected.district || stored?.source_sha256 !== report.sha256 ||
          Object.entries(expected.metrics).some(([name, value]) => stored.metrics?.[name] !== value)) {
        return null;
      }
      records.push(stored);
    }
    reports[type] = { ...report, records };
  }
  return reports;
}

async function loadGeographyCoverage(capturedOn) {
  if (isDemoDataMode() || !isSupabaseConfigured()) return null;
  await connection();
  const db = requireAdminSupabaseClient();
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db
      .from("wqmis_detail_snapshots")
      .select("geographic_level,district_id")
      .eq("state", snapshot.state)
      .eq("financial_year", snapshot.financial_year)
      .eq("captured_on", capturedOn)
      .eq("report_type", "WQ1")
      .eq("test_mode", "all")
      .in("geographic_level", ["block", "gram_panchayat", "village"])
      .order("geographic_level")
      .order("area_key")
      .range(offset, offset + 999)
      .abortSignal(AbortSignal.timeout(15000));
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function WqmisDistrictSnapshot() {
  const [published, geography, newerGeography] = await Promise.all([
    loadPublishedReports(),
    loadGeographyCoverage(geographyCapturedOn),
    snapshot.captured_on !== geographyCapturedOn ? loadGeographyCoverage(snapshot.captured_on) : null,
  ]);
  const { WQ1, WQ2, WQ5 } = published ?? snapshot.reports;
  const labs = snapshot.laboratory_snapshot;
  const labTesting = snapshot.laboratory_testing_snapshot;
  const { ftk, lab } = snapshot.wq5_modes ?? {};
  const wq1Districts = new Map(WQ1.records.map(record => [record.district_id, record.metrics]));
  const wq5Districts = new Map(WQ5.records.map(record => [record.district_id, record.metrics]));
  const ftkDistricts = new Map(ftk?.records.map(record => [record.district_id, record.metrics.samples_tested]));
  const labDistricts = new Map(lab?.records.map(record => [record.district_id, record.metrics.samples_tested]));
  const labDirectories = new Map(labs?.records.map(record => [record.district_id, record.metrics]));
  const labTestingDistricts = new Map(labTesting?.records.map(record => [record.district_id, record.metrics]));
  const districtNames = new Map(WQ1.records.map(record => [record.district_id, record.district]));
  const coverage = new Map();
  for (const row of geography ?? []) {
    const item = coverage.get(row.district_id) ?? { blocks: 0, panchayats: 0, villages: 0 };
    if (row.geographic_level === "block") item.blocks++;
    if (row.geographic_level === "gram_panchayat") item.panchayats++;
    if (row.geographic_level === "village") item.villages++;
    coverage.set(row.district_id, item);
  }
  const updatedCoverage = new Map();
  for (const { district_id, geographic_level } of newerGeography ?? []) {
    const counts = updatedCoverage.get(district_id) ?? { block: 0, gram_panchayat: 0, village: 0 };
    counts[geographic_level]++;
    updatedCoverage.set(district_id, counts);
  }
  return (
    <details className="rounded-lg border border-[#D6E2EC] bg-white p-4 text-[#101C2C]">
      <summary className="cursor-pointer font-semibold">
        Karnataka district reports · FY 2026–27 · 31 districts
      </summary>
      <p className="my-3 text-sm text-[#3D566B]">
        Government reports downloaded on {snapshot.captured_on}. WQ2 covers JJM ESR/GSR storage structures.
        {labs && " WQ3 shows the current district laboratory directory, which has no financial-year filter."}
      </p>
      <p className="my-3 text-sm text-[#3D566B]">
        WQ1, WQ2 and WQ5 All {published ? "· Supabase" : "· bundled exports"}.
        {(ftk || lab || labs || labTesting) && " WQ5 mode breakdown, WQ3 and L2 figures come from the reconciled exports."}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead>
            <tr className="border-b border-[#D6E2EC]">
              <th scope="col" className="p-2">District</th>
              <th scope="col" className="p-2 text-right">Source testing achieved</th>
              <th scope="col" className="p-2 text-right">Storage structures tested</th>
              <th scope="col" className="p-2 text-right">Contaminated</th>
              <th scope="col" className="p-2 text-right">Remediated</th>
              <th scope="col" className="p-2 text-right">WQ5 tests (all modes)</th>
              {ftk && <th scope="col" className="p-2 text-right">WQ5 FTK tests</th>}
              {lab && <th scope="col" className="p-2 text-right">WQ5 lab tests</th>}
              {labs && <th scope="col" className="p-2 text-right">WQ3 laboratories</th>}
              {labTesting && <th scope="col" className="p-2 text-right">L2 lab samples tested</th>}
            </tr>
          </thead>
          <tbody>
            {WQ2.records.map(({ district_id, district, metrics }) => (
              <tr key={district_id} className="border-b border-[#E6EEF4]">
                <th scope="row" className="p-2 font-medium">{district}</th>
                <td className="p-2 text-right">{formatCount(wq1Districts.get(district_id).achieved)}</td>
                <td className="p-2 text-right">{formatCount(metrics.storage_tested)}</td>
                <td className="p-2 text-right">{formatCount(metrics.storage_contaminated)}</td>
                <td className="p-2 text-right">{formatCount(metrics.storage_remediated)}</td>
                <td className="p-2 text-right">{formatCount(wq5Districts.get(district_id).samples_tested)}</td>
                {ftk && <td className="p-2 text-right">{formatCount(ftkDistricts.get(district_id))}</td>}
                {lab && <td className="p-2 text-right">{formatCount(labDistricts.get(district_id))}</td>}
                {labs && <td className="p-2 text-right">{formatCount(labDirectories.get(district_id).laboratories)}</td>}
                {labTesting && <td className="p-2 text-right">{formatCount(labTestingDistricts.get(district_id).samples_tested)}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="p-2">Karnataka</th>
              <td className="p-2 text-right">{formatCount(WQ1.totals.achieved)}</td>
              <td className="p-2 text-right">{formatCount(WQ2.totals.storage_tested)}</td>
              <td className="p-2 text-right">{formatCount(WQ2.totals.storage_contaminated)}</td>
              <td className="p-2 text-right">{formatCount(WQ2.totals.storage_remediated)}</td>
              <td className="p-2 text-right">{formatCount(WQ5.totals.samples_tested)}</td>
              {ftk && <td className="p-2 text-right">{formatCount(ftk.totals.samples_tested)}</td>}
              {lab && <td className="p-2 text-right">{formatCount(lab.totals.samples_tested)}</td>}
              {labs && <td className="p-2 text-right">{formatCount(labs.totals.laboratories)}</td>}
              {labTesting && <td className="p-2 text-right">{formatCount(labTesting.totals.samples_tested)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold">WQ2 delivery points · Karnataka totals</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-2">Delivery type</th>
                <th scope="col" className="p-2 text-right">Listed</th>
                <th scope="col" className="p-2 text-right">Tested</th>
                <th scope="col" className="p-2 text-right">Contaminated</th>
                <th scope="col" className="p-2 text-right">Remediated</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(snapshot.wq2_delivery ?? {}).map(([type, { totals }]) => (
                <tr key={type} className="border-b border-[#E6EEF4]">
                  <th scope="row" className="p-2 font-medium">{deliveryLabels[type]}</th>
                  {["delivery_points", "tested", "contaminated", "remediated"].map(key => (
                    <td key={key} className="p-2 text-right">{formatCount(totals[key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold">WQ4 parameter-wise testing · {parameterSnapshot.captured_on}</summary>
        <p className="my-2 text-sm text-[#3D566B]">Counts summed from the public district report for each parameter.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-2">Parameter</th>
                {Object.entries(parameterColumns).map(([key, label]) => (
                  <th key={key} scope="col" className="p-2 text-right">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parameterSnapshot.parameters.map(({ id, name, totals }) => (
                <tr key={id} className="border-b border-[#E6EEF4]">
                  <th scope="row" className="p-2 font-medium">{name}</th>
                  {Object.keys(parameterColumns).map(key => (
                    <td key={key} className="p-2 text-right">{formatCount(totals[key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <section className="mt-6" aria-labelledby="wqmis-geography-heading">
        <h3 id="wqmis-geography-heading" className="font-semibold">WQ1 geographic coverage</h3>
        <p className="my-2 text-sm text-[#3D566B]">
          FY 2026–27 geographic records captured on {geographyCapturedOn}.
          {geography ? ` ${coverage.size} districts have saved geographic records.` : " Supabase coverage is unavailable."}
        </p>
        <div className="max-h-80 overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#D6E2EC]">
                <th scope="col" className="p-2">District</th>
                <th scope="col" className="p-2 text-right">Blocks</th>
                <th scope="col" className="p-2 text-right">Panchayats</th>
                <th scope="col" className="p-2 text-right">Villages</th>
              </tr>
            </thead>
            <tbody>
              {WQ1.records.map(({ district_id }) => {
                const item = coverage.get(district_id) ?? { blocks: 0, panchayats: 0, villages: 0 };
                return <tr key={district_id} className="border-b border-[#E6EEF4]">
                  <th scope="row" className="p-2 font-medium">{districtNames.get(district_id)}</th>
                  <td className="p-2 text-right">{geography ? formatCount(item.blocks) : "—"}</td>
                  <td className="p-2 text-right">{geography ? formatCount(item.panchayats) : "—"}</td>
                  <td className="p-2 text-right">{geography ? formatCount(item.villages) : "—"}</td>
                </tr>;
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="p-2">Saved total</th>
                {["block", "gram_panchayat", "village"].map(level => (
                  <td key={level} className="p-2 text-right">
                    {geography ? formatCount(geography.filter(row => row.geographic_level === level).length) : "—"}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        {!!updatedCoverage.size && (
          <>
            <h4 className="mt-4 text-sm font-semibold">Additional WQ1 detail captured on {snapshot.captured_on}</h4>
            <ul className="my-2 list-disc space-y-1 pl-5 text-sm">
              {[...updatedCoverage].map(([districtId, counts]) => (
                <li key={districtId}>
                  {districtNames.get(districtId)} · {formatCount(counts.block)} blocks,
                  {" "}{formatCount(counts.gram_panchayat)} panchayats, {formatCount(counts.village)} villages
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <div className="mt-3 flex flex-wrap gap-4 text-sm text-[#3D566B]">
        <a className="underline" href={WQ1.source_url}>WQ1 source testing</a>
        <a className="underline" href={WQ2.source_url}>WQ2 remedial action</a>
        {labs && <a className="underline" href={labs.source_url}>WQ3 laboratory directory</a>}
        <a className="underline" href="https://ejalshakti.gov.in/WQMIS/Report/Report_p">WQ4 parameter-wise testing</a>
        <a className="underline" href={WQ5.source_url}>WQ5 field-kit testing</a>
        {labTesting && <a className="underline" href={labTesting.source_url}>L2 laboratory testing</a>}
      </div>
    </details>
  );
}
