import { DistrictCoverage } from "@/components/DistrictCoverage";
import { displayCount, panel, ReleaseHeader, SectionLink, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, districtFields, districtReports, districtTable } from "@/lib/wqmisPublished";

const headline = { WQ1: "achieved", WQ2: "storage_tested", WQ5: "samples_tested" };

export default function Overview() {
  return <>
    <ReleaseHeader title="Karnataka water quality">
      <p>Financial year {ACTIVE_WATER_SCOPE.financialYearLabel}. Explore district coverage and source reports from the Jal Jeevan Mission Water Quality Management Information System (WQMIS).</p>
    </ReleaseHeader>
    {districtReports ? <div className="mb-7 grid gap-4 lg:grid-cols-3">
      {Object.entries(districtFields).map(([code, section]) => <section className={panel} key={code}>
        <h2 className="font-semibold">{section.title}</h2>
        <p className="my-3 text-3xl font-semibold tabular-nums">{displayCount(districtReports[code].totals[headline[code]])}</p>
        <p className="text-sm">{section.fields[headline[code]]} across Karnataka</p>
        <SourceNote captured={captureDay} link={districtReports[code].source_url} label={`WQMIS ${code} snapshot source`} />
      </section>)}
    </div> : <p role="status">WQMIS snapshot unavailable.</p>}
    <DistrictCoverage districts={districtTable} />
    <div className="mt-6"><SectionLink href="/sources">See all data sources and coverage notes</SectionLink></div>
  </>;
}
