import { DistrictAnalytics } from "@/components/DistrictAnalytics";
import { panel, ReleaseHeader, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, districtCoverage, districtReports } from "@/lib/wqmisPublished";

export const metadata = { title: "Analytics · EcoGene Watch" };

export default function Analytics() {
  return <>
    <ReleaseHeader title="Source testing by district"><p>Compare reported WQ1 test counts for Karnataka in FY {ACTIVE_WATER_SCOPE.financialYearLabel}.</p></ReleaseHeader>
    {districtReports ? <section className={panel}>
      <DistrictAnalytics districts={districtCoverage.map(({ name, WQ1 }) => ({ name, planned: WQ1.planned, achieved: WQ1.achieved }))} />
      <SourceNote captured={captureDay} link={districtReports.WQ1.source_url} label="WQMIS WQ1 source testing report" />
    </section> : <p role="status">WQ1 snapshot unavailable.</p>}
  </>;
}
