import {Label} from "@/context/LanguageContext";
import { Database, Files, FlaskConical, Waves } from "lucide-react";
import { panel, ReleaseHeader, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { groundwaterDatasets, levelResources, groundwaterSourceLink } from "@/lib/nwdpGroundwater";
import { captureDay, districtFields, districtReports, laboratoryCapture, laboratoryDirectory, laboratoryTesting } from "@/lib/wqmisPublished";

export const metadata = { title: "Data Sources · EcoGene" };

export default function Sources() {
  return <>
    <ReleaseHeader title="Data sources" icon={Database}><p><Label>Official Karnataka sources, report capture dates, and what each dataset covers.</Label></p></ReleaseHeader>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Files size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title"><Label>WQMIS district snapshots</Label></h2>
        </div>
        {districtReports ? <>
          <p className="mt-3 text-sm text-[#50665c]"><Label>Jal Jeevan Mission reports cover all 31 districts for FY</Label> {ACTIVE_WATER_SCOPE.financialYearLabel}. The statewide totals reconcile with the district rows.</p>
          <ul className="mt-3 divide-y divide-[#dce6de]">
            {Object.entries(districtFields).map(([code, section]) => <li key={code} className="pb-3">
              <SourceNote captured={captureDay} link={districtReports[code].source_url} label={<>{code} · <Label>{section.title}</Label></>} />
            </li>)}
          </ul>
          <p className="mt-2 text-sm text-[#50665c]"><Label>WQ5 entries cover all reported test modes. Availability of individual village samples varies.</Label></p>
        </> : <p role="status"><Label>District snapshots unavailable.</Label></p>}
      </section>
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><FlaskConical size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title"><Label>Laboratory reports</Label></h2>
        </div>
        {laboratoryDirectory && <SourceNote captured={laboratoryCapture} link={laboratoryDirectory.source_url} label="WQ3 laboratory directory" />}
        {laboratoryTesting && <SourceNote captured={laboratoryCapture} link={laboratoryTesting.source_url} label="L2 laboratory testing activity" />}
        <p className="mt-4 text-sm text-[#50665c]"><Label>Jal Jeevan Mission publishes these totals independently of the individual sample records available here.</Label></p>
      </section>
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Waves size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title"><Label>Groundwater observations</Label></h2>
        </div>
        {[...levelResources,groundwaterDatasets.quality].map(item => <SourceNote key={item.id} link={groundwaterSourceLink(null,item)} label={item.title} />)}
        <p className="mt-4 text-sm text-[#50665c]"><Label>The Central Ground Water Board provides historical level and chemistry observations through the National Water Data Portal.</Label></p>
      </section>
    </div>
  </>;
}
