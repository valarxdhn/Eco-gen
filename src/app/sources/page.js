import { displayDay, panel, ReleaseHeader, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { groundwaterDatasets, groundwaterSourceLink } from "@/lib/nwdpGroundwater";
import { captureDay, districtFields, districtReports, laboratoryCapture, laboratoryDirectory, laboratoryTesting } from "@/lib/wqmisPublished";

export const metadata = { title: "Data Sources · EcoGene Watch" };

export default function Sources() {
  return <>
    <ReleaseHeader title="Data sources"><p>Government reports and measurement datasets used in EcoGene Watch for Karnataka.</p></ReleaseHeader>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel}>
        <h2 className="font-semibold">Jal Jeevan Mission · WQMIS district snapshots</h2>
        {districtReports ? <>
          <p className="mt-2 text-sm">All 31 districts, FY {ACTIVE_WATER_SCOPE.financialYearLabel}. The totals reconcile with the district rows captured on {displayDay(captureDay)}.</p>
          {Object.entries(districtFields).map(([code, section]) => <SourceNote key={code} link={districtReports[code].source_url} label={`${code} · ${section.title}`} />)}
          <p className="mt-3 text-sm">WQ5 entries cover all reported test modes. District coverage describes the published report and does not establish village-level sample coverage.</p>
        </> : <p role="status">District snapshots unavailable.</p>}
      </section>
      <section className={panel}>
        <h2 className="font-semibold">Jal Jeevan Mission · Laboratories and sample reports</h2>
        {laboratoryDirectory && <SourceNote captured={laboratoryCapture} link={laboratoryDirectory.source_url} label="WQ3 laboratory directory" />}
        {laboratoryTesting && <SourceNote captured={laboratoryCapture} link={laboratoryTesting.source_url} label="L2 laboratory testing activity" />}
        <p className="mt-3 text-sm">Individual results depend on the published sample detail available in the database. Laboratory totals describe the report’s coverage.</p>
      </section>
      <section className={panel}>
        <h2 className="font-semibold">Central Ground Water Board · National Water Data Portal</h2>
        {Object.entries(groundwaterDatasets).map(([key, item]) => <SourceNote key={key} link={groundwaterSourceLink(key)} label={item.title} />)}
        <p className="mt-3 text-sm">Historical level and chemistry datasets. Available observations and dates are shown on the Groundwater page.</p>
      </section>
    </div>
  </>;
}
