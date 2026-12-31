import {Label,LocalDay} from "@/context/LanguageContext";
import { Map } from "lucide-react";
import { DistrictCoverage } from "@/components/DistrictCoverage";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, districtTable } from "@/lib/wqmisPublished";

export const metadata = { title: "Districts · EcoGene" };

export default function Districts() {
  return <>
    <ReleaseHeader title="Karnataka districts" icon={Map}>
      <p><Label>Financial year</Label> {ACTIVE_WATER_SCOPE.financialYearLabel}. WQMIS · <Label>Captured</Label> <LocalDay value={captureDay}/>.</p>
    </ReleaseHeader>
    <DistrictCoverage districts={districtTable} />
  </>;
}
