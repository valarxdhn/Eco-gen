import { Map } from "lucide-react";
import { DistrictCoverage } from "@/components/DistrictCoverage";
import { displayDay, ReleaseHeader } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, districtTable } from "@/lib/wqmisPublished";

export const metadata = { title: "Districts · EcoGene Watch" };

export default function Districts() {
  return <>
    <ReleaseHeader title="Karnataka districts" icon={Map}>
      <p>Financial year {ACTIVE_WATER_SCOPE.financialYearLabel}. WQMIS snapshots captured {displayDay(captureDay)}.</p>
    </ReleaseHeader>
    <DistrictCoverage districts={districtTable} />
  </>;
}
