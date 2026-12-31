import {Label} from "@/context/LanguageContext";
import { canonicalDistrict } from "@/lib/karnatakaScope";
import { Waves } from "lucide-react";
import { GroundwaterRelease } from "@/components/GroundwaterRelease";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { districtTable } from "@/lib/wqmisPublished";

export const metadata = { title: "Groundwater · EcoGene" };

export default async function Groundwater({ searchParams }) {
  const query = await searchParams;
  return <>
    <ReleaseHeader title="Karnataka groundwater" icon={Waves}
      action={{ href: "#stations", label: "Go to station map" }}>
      <p><Label>Explore historical water levels and chemistry from the Central Ground Water Board through the National Water Data Portal.</Label></p>
    </ReleaseHeader>
    <GroundwaterRelease key={JSON.stringify([query.district,query.dataset])} initialDistrict={canonicalDistrict(query.district) || ""} initialType={query.dataset === "quality" ? "quality" : "levels"} districts={districtTable.map(row => row.name)} />
  </>;
}
