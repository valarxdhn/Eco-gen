import { isDemoDataMode } from "@/lib/supabase";
import { Droplets } from "lucide-react";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { WaterQualityResults } from "@/components/WaterQualityResults";
import { ACTIVE_WATER_SCOPE, canonicalDistrict } from "@/lib/karnatakaScope";
import { districtTable, captureDay } from "@/lib/wqmisPublished";

export const metadata = { title: "Water Quality · EcoGene" };

export default async function WaterQuality({ searchParams }) {
  const search = await searchParams;
  return <>
    <ReleaseHeader title="Water quality results" icon={Droplets}>
      <p>Individual Karnataka measurements for FY {ACTIVE_WATER_SCOPE.financialYearLabel}. Field test kits provide screening results. The results below cover only the parameters measured in each sample.</p>
    </ReleaseHeader>
    <WaterQualityResults demo={isDemoDataMode()} uploads={isDemoDataMode() || process.env.ECOGENE_CITIZEN_LABS === "enabled"} districts={districtTable} captured={captureDay} initialDistrict={canonicalDistrict(search.district) ?? ""}
      initialSource={["laboratory", "ftk"].includes(search.source) ? search.source : ""} />
  </>;
}
