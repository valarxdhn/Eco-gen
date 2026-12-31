import {Label} from "@/context/LanguageContext";
import { ChartNoAxesCombined } from "lucide-react";
import { DistrictAnalytics } from "@/components/DistrictAnalytics";
import { panel, ReleaseHeader } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, laboratoryCapture, districtReports, laboratoryDirectory } from "@/lib/wqmisPublished";

import {districtRows,evidenceDay} from "@/lib/districtEvidence";
import {canonicalDistrict} from "@/lib/karnatakaScope";

export const metadata = { title: "Analytics · EcoGene" };

export default async function Analytics({searchParams}) {
  const {district}=await searchParams;
  const initial=districtRows.find(row=>row.id===district || row.name===canonicalDistrict(district))?.name || "";
  return <>
    <ReleaseHeader title="Source testing by district" icon={ChartNoAxesCombined}
      action={{ href: "/districts", label: "Browse districts" }}>
      <p><Label>Compare planned and achieved source tests reported by WQMIS for FY</Label> {ACTIVE_WATER_SCOPE.financialYearLabel}.</p>
    </ReleaseHeader>
    {districtReports ? <section className={panel}>
      <DistrictAnalytics key={initial} initial={initial} districts={districtRows}
        meta={{captureDay,evidenceDay,laboratoryCapture,labLink:laboratoryDirectory?.source_url,
          wq1:districtReports.WQ1.source_url,wq2:districtReports.WQ2.source_url,wq5:districtReports.WQ5.source_url}}/>
    </section> : <p role="status"><Label>WQ1 snapshot unavailable.</Label></p>}
  </>;
}
