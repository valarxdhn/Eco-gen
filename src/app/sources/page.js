import { Database, Files, FlaskConical, Waves } from "lucide-react";
import { panel, ReleaseHeader, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { groundwaterDatasets, groundwaterSourceLink } from "@/lib/nwdpGroundwater";
import { captureDay, districtFields, districtReports, laboratoryCapture, laboratoryDirectory, laboratoryTesting } from "@/lib/wqmisPublished";

export const metadata = { title: "Data Sources · EcoGene Watch" };

export default function Sources() {
  return <>
    <ReleaseHeader title="Data sources" icon={Database}><p>Official Karnataka sources, report capture dates, and what each dataset covers.</p></ReleaseHeader>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Files size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title">WQMIS district snapshots</h2>
        </div>
        {districtReports ? <>
          <p className="mt-3 text-sm text-[#50665c]">Jal Jeevan Mission reports cover all 31 districts for FY {ACTIVE_WATER_SCOPE.financialYearLabel}. The statewide totals reconcile with the district rows.</p>
          <ul className="mt-3 divide-y divide-[#dce6de]">
            {Object.entries(districtFields).map(([code, section]) => <li key={code} className="pb-3">
              <SourceNote captured={captureDay} link={districtReports[code].source_url} label={`${code} · ${section.title}`} />
            </li>)}
          </ul>
          <p className="mt-2 text-sm text-[#50665c]">WQ5 entries cover all reported test modes. Availability of individual village samples varies.</p>
        </> : <p role="status">District snapshots unavailable.</p>}
      </section>
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><FlaskConical size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title">Laboratory reports</h2>
        </div>
        {laboratoryDirectory && <SourceNote captured={laboratoryCapture} link={laboratoryDirectory.source_url} label="WQ3 laboratory directory" />}
        {laboratoryTesting && <SourceNote captured={laboratoryCapture} link={laboratoryTesting.source_url} label="L2 laboratory testing activity" />}
        <p className="mt-4 text-sm text-[#50665c]">Jal Jeevan Mission publishes these totals independently of the individual sample records available here.</p>
      </section>
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Waves size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title">Groundwater observations</h2>
        </div>
        {Object.entries(groundwaterDatasets).map(([key, item]) => <SourceNote key={key} link={groundwaterSourceLink(key)} label={item.title} />)}
        <p className="mt-4 text-sm text-[#50665c]">The Central Ground Water Board provides historical level and chemistry observations through the National Water Data Portal.</p>
      </section>
    </div>
  </>;
}
