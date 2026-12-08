import { connection } from "next/server";
import { isDemoDataMode, isSupabaseConfigured, publicReadClient, requireAdminSupabaseClient } from "@/lib/supabase";
import snapshot from "../../data/official/wqmis-karnataka-2026-27.json";

const formatCount = new Intl.NumberFormat("en-IN").format;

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

async function loadGeographyCoverage() {
  if (isDemoDataMode() || !isSupabaseConfigured()) return null;
  await connection();
  const db = requireAdminSupabaseClient();
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db
      .from("wqmis_detail_snapshots")
      .select("geographic_level,district_id,area_name,block_id,gram_panchayat_id,metrics")
      .eq("state", snapshot.state)
      .eq("financial_year", snapshot.financial_year)
      .eq("captured_on", snapshot.captured_on)
      .eq("report_type", "WQ1")
      .eq("test_mode", "all")
      .in("geographic_level", ["block", "gram_panchayat", "village"])
      .order("area_key")
      .range(offset, offset + 999)
      .abortSignal(AbortSignal.timeout(15000));
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function WqmisDistrictSnapshot() {
  const published = await loadPublishedReports();
  const geography = await loadGeographyCoverage();
  const { WQ1, WQ2, WQ5 } = published ?? snapshot.reports;
  const wq1Districts = new Map(WQ1.records.map(record => [record.district_id, record.metrics]));
  const wq5Districts = new Map(WQ5.records.map(record => [record.district_id, record.metrics]));
  const districtNames = new Map(WQ1.records.map(record => [record.district_id, record.district]));
  const coverage = new Map();
  for (const row of geography ?? []) {
    const item = coverage.get(row.district_id) ?? { blocks: 0, panchayats: 0, villages: 0 };
    if (row.geographic_level === "block") item.blocks++;
    if (row.geographic_level === "gram_panchayat") item.panchayats++;
    if (row.geographic_level === "village") item.villages++;
    coverage.set(row.district_id, item);
  }
  return (
    <details className="rounded-lg border border-[#D6E2EC] bg-white p-4 text-[#101C2C]">
      <summary className="cursor-pointer font-semibold">
        Karnataka district reports · FY 2026–27 · 31 districts
      </summary>
      <p className="my-3 text-sm text-[#3D566B]">
        Official district aggregates downloaded on 8 December 2026. Counts in each column reconcile
        to its source report. WQ5 All mode reports 25,26,635 tests, made up of 23,12,304
        field-kit tests and 2,14,331 lab tests. The WQMIS homepage dated 7 December reports
        23,12,472 field-kit tests, 168 above WQ5’s FTK-only figure.
      </p>
      <p className="my-3 text-sm text-[#3D566B]">
        Data source {published ? "· Supabase district snapshot" : "· Bundled government export snapshot"}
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
            </tr>
          </tfoot>
        </table>
      </div>
      <section className="mt-6" aria-labelledby="wqmis-geography-heading">
        <h3 id="wqmis-geography-heading" className="font-semibold">WQ1 geographic coverage</h3>
        <p className="my-2 text-sm text-[#3D566B]">
          FY 2026–27 block, gram panchayat, and village aggregates from Supabase.
          {geography ? ` ${coverage.size} of ${WQ1.records.length} districts have detail rows.` : " Coverage is unavailable."}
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
                  <td className="p-2 text-right">{formatCount(item.blocks)}</td>
                  <td className="p-2 text-right">{formatCount(item.panchayats)}</td>
                  <td className="p-2 text-right">{formatCount(item.villages)}</td>
                </tr>;
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="p-2">Saved total</th>
                <td className="p-2 text-right">{formatCount(geography?.filter(row => row.geographic_level === "block").length ?? 0)}</td>
                <td className="p-2 text-right">{formatCount(geography?.filter(row => row.geographic_level === "gram_panchayat").length ?? 0)}</td>
                <td className="p-2 text-right">{formatCount(geography?.filter(row => row.geographic_level === "village").length ?? 0)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <div className="mt-3 flex flex-wrap gap-4 text-sm text-[#3D566B]">
        <a className="underline" href={WQ1.source_url}>WQ1 source testing</a>
        <a className="underline" href={WQ2.source_url}>WQ2 remedial action</a>
        <a className="underline" href={WQ5.source_url}>WQ5 field-kit testing</a>
      </div>
    </details>
  );
}
