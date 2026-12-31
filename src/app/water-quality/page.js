import { isDemoDataMode } from "@/lib/supabase";
import { Droplets } from "lucide-react";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { WaterQualityResults } from "@/components/WaterQualityResults";
import { ACTIVE_WATER_SCOPE, canonicalDistrict } from "@/lib/karnatakaScope";
import { districtTable, captureDay } from "@/lib/wqmisPublished";

export const metadata = { title: "Water Quality · EcoGene" };

export default async function WaterQuality({ searchParams }) {
  const search = await searchParams;
  const district=canonicalDistrict(search.district) || "";
  const place=value=>typeof value==="string" && value.length<=150 && !value.includes("*") ? value.trim() : "";
  const block=place(search.block), village=place(search.village);
  if ((search.block && (!block || !district)) || (search.village && (!village || !block)) || (search.district && !district))
    return <p role="alert">Select a district, then a block and village. · ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು ಮತ್ತು ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ.</p>;
  return <>
    <ReleaseHeader title="Water quality results" icon={Droplets}>
      <p>Individual Karnataka measurements for FY {ACTIVE_WATER_SCOPE.financialYearLabel}. Field test kits provide screening results. The results below cover only the parameters measured in each sample.</p>
    </ReleaseHeader>
    <WaterQualityResults demo={isDemoDataMode()} uploads={isDemoDataMode() || process.env.ECOGENE_CITIZEN_LABS === "enabled"} districts={districtTable} captured={captureDay} key={JSON.stringify([district,block,village,search.source])} initialDistrict={district} initialBlock={block} initialVillage={village}
      initialSource={["laboratory", "ftk"].includes(search.source) ? search.source : ""} />
  </>;
}
